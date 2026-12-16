import { DatabaseSync } from 'node:sqlite';
import bcrypt from 'bcryptjs';
import fs from 'node:fs';
import path from 'node:path';

const dbPath = process.env.DB_PATH || path.join(process.cwd(), 'data', 'hacklab-ads.db');
fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);
db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

export function runTx<T>(fn: () => T): T {
  db.exec('BEGIN');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    db.exec('ROLLBACK');
    throw err;
  }
}

export function initDatabase(): void {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      email TEXT UNIQUE NOT NULL,
      name TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'advertiser', -- 'advertiser' | 'admin'
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ad_accounts (
      id TEXT PRIMARY KEY,
      owner_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      business_name TEXT NOT NULL,
      website_url TEXT DEFAULT '',
      currency TEXT NOT NULL DEFAULT 'INR',
      wallet_balance_paise INTEGER NOT NULL DEFAULT 0,
      total_spent_paise INTEGER NOT NULL DEFAULT 0,
      kyc_status TEXT NOT NULL DEFAULT 'VERIFIED',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS campaigns (
      id TEXT PRIMARY KEY,
      ad_account_id TEXT NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      objective TEXT NOT NULL, -- 'AWARENESS' | 'TRAFFIC' | 'ENGAGEMENT' | 'LEADS' | 'CONVERSIONS'
      buying_type TEXT NOT NULL DEFAULT 'AUCTION',
      status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'PAUSED' | 'ARCHIVED'
      daily_budget_paise INTEGER NOT NULL DEFAULT 50000,
      spent_paise INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ad_sets (
      id TEXT PRIMARY KEY,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      ad_account_id TEXT NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'PAUSED'
      billing_event TEXT NOT NULL DEFAULT 'CLICKS', -- 'IMPRESSIONS' | 'CLICKS'
      bid_amount_paise INTEGER NOT NULL DEFAULT 500, -- CPC or CPM in paise/cents
      daily_budget_paise INTEGER NOT NULL DEFAULT 25000,
      spent_paise INTEGER NOT NULL DEFAULT 0,
      targeting_interests TEXT NOT NULL DEFAULT '[]', -- JSON array of tech tags
      targeting_roles TEXT NOT NULL DEFAULT '[]',     -- JSON array of developer roles
      targeting_locations TEXT NOT NULL DEFAULT '["Global"]', -- JSON array
      placements TEXT NOT NULL DEFAULT '["in_feed","top_banner","sidebar_card","external_sdk"]', -- JSON array
      start_date TEXT,
      end_date TEXT,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ads (
      id TEXT PRIMARY KEY,
      ad_set_id TEXT NOT NULL REFERENCES ad_sets(id) ON DELETE CASCADE,
      campaign_id TEXT NOT NULL REFERENCES campaigns(id) ON DELETE CASCADE,
      ad_account_id TEXT NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      format TEXT NOT NULL DEFAULT 'SPONSORED_CARD', -- 'SPONSORED_CARD' | 'DISPLAY_BANNER' | 'SPOTLIGHT_POPUP'
      headline TEXT NOT NULL,
      primary_text TEXT NOT NULL,
      description TEXT DEFAULT '',
      cta_label TEXT NOT NULL DEFAULT 'Learn More',
      destination_url TEXT NOT NULL,
      media_url TEXT DEFAULT '',
      badge_text TEXT NOT NULL DEFAULT 'Sponsored',
      status TEXT NOT NULL DEFAULT 'ACTIVE', -- 'ACTIVE' | 'PAUSED'
      review_status TEXT NOT NULL DEFAULT 'PENDING_REVIEW', -- 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED'
      rejection_reason TEXT DEFAULT '',
      quality_score REAL NOT NULL DEFAULT 1.0,
      impressions INTEGER NOT NULL DEFAULT 0,
      clicks INTEGER NOT NULL DEFAULT 0,
      conversions INTEGER NOT NULL DEFAULT 0,
      spent_paise INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS ad_events (
      id TEXT PRIMARY KEY,
      ad_id TEXT NOT NULL REFERENCES ads(id) ON DELETE CASCADE,
      ad_set_id TEXT NOT NULL,
      campaign_id TEXT NOT NULL,
      ad_account_id TEXT NOT NULL,
      event_type TEXT NOT NULL, -- 'IMPRESSION' | 'CLICK' | 'CONVERSION'
      placement TEXT NOT NULL,
      app_id TEXT DEFAULT 'hacklab-main',
      cost_paise INTEGER NOT NULL DEFAULT 0,
      viewer_tags TEXT DEFAULT '[]',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pixels (
      id TEXT PRIMARY KEY,
      ad_account_id TEXT NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      domain TEXT NOT NULL DEFAULT '*',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS pixel_events (
      id TEXT PRIMARY KEY,
      pixel_id TEXT NOT NULL REFERENCES pixels(id) ON DELETE CASCADE,
      event_name TEXT NOT NULL,
      hlclid TEXT DEFAULT '',
      url TEXT DEFAULT '',
      value_paise INTEGER NOT NULL DEFAULT 0,
      metadata TEXT DEFAULT '{}',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS payment_transactions (
      id TEXT PRIMARY KEY,
      ad_account_id TEXT NOT NULL REFERENCES ad_accounts(id) ON DELETE CASCADE,
      provider TEXT NOT NULL, -- 'razorpay' | 'stripe' | 'sandbox'
      provider_order_id TEXT DEFAULT '',
      provider_payment_id TEXT DEFAULT '',
      amount_paise INTEGER NOT NULL,
      currency TEXT NOT NULL DEFAULT 'INR',
      status TEXT NOT NULL DEFAULT 'PENDING', -- 'PENDING' | 'PAID' | 'FAILED'
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );
  `);

  const ensureCol = (table: string, col: string, def: string) => {
    const cols = db.prepare(`PRAGMA table_info(${table})`).all() as Array<{ name: string }>;
    if (!cols.some((c) => c.name === col)) {
      db.exec(`ALTER TABLE ${table} ADD COLUMN ${col} ${def}`);
    }
  };
  ensureCol('campaigns', 'duration_days', 'INTEGER NOT NULL DEFAULT 7');
  ensureCol('campaigns', 'coupon_code', "TEXT NOT NULL DEFAULT ''");
  ensureCol('ad_sets', 'target_apps', `TEXT NOT NULL DEFAULT '["hacklab-main","settlr","hackradar","linksandqr"]'`);

  seedInitialData();
  cleanupSeededDemoData();
}

function cleanupSeededDemoData(): void {
  db.exec(`
    DELETE FROM ad_events WHERE id LIKE 'evt_seed_%';
    DELETE FROM ads WHERE id IN ('ad_1', 'ad_2', 'ad_3', 'ad_4');
    DELETE FROM ad_sets WHERE id IN ('set_1', 'set_2', 'set_3');
    DELETE FROM campaigns WHERE id IN ('cmp_1', 'cmp_2', 'cmp_3');
    DELETE FROM pixels WHERE id IN ('HL-PX-904210', 'HL-PX-100001');
    DELETE FROM payment_transactions WHERE id = 'txn_seed_1';
    DELETE FROM ad_accounts WHERE id IN ('act_1001', 'act_1002');
    DELETE FROM users WHERE id = 'usr_adv_1';
  `);
}

function seedInitialData(): void {
  const existingUser = db.prepare('SELECT id FROM users LIMIT 1').get();
  if (existingUser) return;

  const adminPass = bcrypt.hashSync('admin1234', 10);

  db.prepare(`
    INSERT INTO users (id, email, name, password_hash, role) VALUES
    ('usr_admin_1', 'admin@hacklab.dev', 'HackLab Ads Policy Admin', ?, 'admin')
  `).run(adminPass);
}
