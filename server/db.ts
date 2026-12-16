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
}

function seedInitialData(): void {
  const existingUser = db.prepare('SELECT id FROM users LIMIT 1').get();
  if (existingUser) return;

  const advertiserPass = bcrypt.hashSync('demo1234', 10);
  const adminPass = bcrypt.hashSync('admin1234', 10);

  db.prepare(`
    INSERT INTO users (id, email, name, password_hash, role) VALUES
    ('usr_adv_1', 'founder@devcloud.io', 'Aarav Sharma (DevCloud)', ?, 'advertiser'),
    ('usr_admin_1', 'admin@hacklab.dev', 'HackLab Ads Policy Admin', ?, 'admin')
  `).run(advertiserPass, adminPass);

  db.prepare(`
    INSERT INTO ad_accounts (id, owner_user_id, business_name, website_url, currency, wallet_balance_paise, total_spent_paise) VALUES
    ('act_1001', 'usr_adv_1', 'DevCloud AI Infrastructure', 'https://devcloud.io', 'INR', 1250000, 245000),
    ('act_1002', 'usr_admin_1', 'HackLab Official Promotions', 'https://hacklab.dev', 'INR', 5000000, 120000)
  `).run();

  db.prepare(`
    INSERT INTO pixels (id, ad_account_id, name, domain) VALUES
    ('HL-PX-904210', 'act_1001', 'DevCloud Main Web Pixel', 'devcloud.io'),
    ('HL-PX-100001', 'act_1002', 'HackLab Community Pixel', 'hacklab.dev')
  `).run();

  db.prepare(`
    INSERT INTO campaigns (id, ad_account_id, name, objective, status, daily_budget_paise, spent_paise) VALUES
    ('cmp_1', 'act_1001', 'GPU Cloud Launch — AI Engineers', 'TRAFFIC', 'ACTIVE', 150000, 142000),
    ('cmp_2', 'act_1001', 'DevCloud Hackathon Sponsorship', 'ENGAGEMENT', 'ACTIVE', 100000, 103000),
    ('cmp_3', 'act_1002', 'HackLab Winter Buildathon 2026', 'CONVERSIONS', 'ACTIVE', 200000, 120000)
  `).run();

  db.prepare(`
    INSERT INTO ad_sets (id, campaign_id, ad_account_id, name, status, billing_event, bid_amount_paise, daily_budget_paise, spent_paise, targeting_interests, targeting_roles, targeting_locations, placements) VALUES
    ('set_1', 'cmp_1', 'act_1001', 'AI / Python / Rust Builders (India + Global)', 'ACTIVE', 'CLICKS', 1200, 100000, 142000, '["AI/ML","Python","Rust","Cloudflare"]', '["AI Engineer","Full-Stack Dev","Founder / CTO"]', '["India","Global"]', '["in_feed","top_banner","sidebar_card","external_sdk"]'),
    ('set_2', 'cmp_2', 'act_1001', 'Student & Indie Hackers — Spotlight', 'ACTIVE', 'IMPRESSIONS', 4500, 80000, 103000, '["React","TypeScript","Hackathons","Open Source"]', '["Student / Beginner","Indie Hacker"]', '["India"]', '["spotlight_popup","in_feed","external_sdk"]'),
    ('set_3', 'cmp_3', 'act_1002', 'All HackLab Developers', 'ACTIVE', 'CLICKS', 800, 150000, 120000, '["React","AI/ML","Web3","DevOps","Open Source"]', '["Full-Stack Dev","Student / Beginner","Indie Hacker"]', '["Global"]', '["top_banner","in_feed","sidebar_card","spotlight_popup","external_sdk"]')
  `).run();

  db.prepare(`
    INSERT INTO ads (id, ad_set_id, campaign_id, ad_account_id, name, format, headline, primary_text, description, cta_label, destination_url, media_url, badge_text, status, review_status, quality_score, impressions, clicks, conversions, spent_paise) VALUES
    ('ad_1', 'set_1', 'cmp_1', 'act_1001', 'H100 Serverless Inference Card', 'SPONSORED_CARD', 'Deploy LLMs on H100s in 12 Seconds — Zero Cold Starts', 'Built for HackLab engineers: pay-per-millisecond GPU inference with native OpenAI-compatible SDKs and ₹5,000 free builder credits.', 'devcloud.io/hacklab-credits', 'Claim ₹5,000 Credits', 'https://devcloud.io/?utm_source=hacklab_ads', 'https://images.unsplash.com/photo-1639322537228-f710d846310a?auto=format&fit=crop&w=900&q=80', 'Sponsored · AI Infra', 'ACTIVE', 'APPROVED', 1.25, 18420, 412, 48, 142000),
    ('ad_2', 'set_1', 'cmp_1', 'act_1001', 'Top Leaderboard Banner', 'DISPLAY_BANNER', 'Ship Faster with DevCloud Edge GPUs', 'Scale your inference endpoints globally on HackLab developer infrastructure.', 'devcloud.io', 'Try Free', 'https://devcloud.io/edge', '', 'Sponsored', 'ACTIVE', 'APPROVED', 1.15, 24100, 318, 22, 64000),
    ('ad_3', 'set_2', 'cmp_2', 'act_1001', 'Spotlight Hackathon Grants', 'SPOTLIGHT_POPUP', 'Building at HackLab? Get $500 Cloud Grants Instantly', 'Every HackLab verified builder gets instant GPU & database credits for weekend hackathons and open-source launches.', 'devcloud.io/grants', 'Unlock Grant', 'https://devcloud.io/grants', 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=900&q=80', 'Builder Grant', 'ACTIVE', 'APPROVED', 1.2, 9200, 265, 61, 103000),
    ('ad_4', 'set_3', 'cmp_3', 'act_1002', 'Winter Buildathon Pending Review', 'SPONSORED_CARD', 'HackLab Winter Buildathon 2026 — ₹10L Prize Pool', '48 hours of shipping AI agents, dev tools, and open-source apps with mentors from top engineering teams.', 'hacklab.dev/buildathon', 'Register Team', 'https://hacklab.dev/events', 'https://images.unsplash.com/photo-1504384308090-c894fdcc538d?auto=format&fit=crop&w=900&q=80', 'Featured Event', 'ACTIVE', 'PENDING_REVIEW', 1.1, 0, 0, 0, 0)
  `).run();

  // Seed a paid transaction so billing history looks realistic
  db.prepare(`
    INSERT INTO payment_transactions (id, ad_account_id, provider, provider_order_id, provider_payment_id, amount_paise, currency, status) VALUES
    ('txn_seed_1', 'act_1001', 'razorpay', 'order_RZP_99182', 'pay_RZP_77412', 1500000, 'INR', 'PAID')
  `).run();

  // Seed 7-day historical ad_events for Meta-style performance chart
  const insertEvt = db.prepare(
    `INSERT INTO ad_events (id, ad_id, ad_set_id, campaign_id, ad_account_id, event_type, placement, app_id, cost_paise, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, 'hacklab-main', ?, datetime('now', ?))`
  );
  for (let d = 6; d >= 0; d--) {
    const offset = `-${d} days`;
    const imps = 8 + ((6 - d) * 3);
    for (let i = 0; i < imps; i++) {
      insertEvt.run(`evt_seed_i_${d}_${i}`, 'ad_1', 'set_1', 'cmp_1', 'act_1001', 'IMPRESSION', 'in_feed', 15, offset);
    }
    const clks = 2 + (d % 4);
    for (let c = 0; c < clks; c++) {
      insertEvt.run(`evt_seed_c_${d}_${c}`, 'ad_1', 'set_1', 'cmp_1', 'act_1001', 'CLICK', 'in_feed', 1200, offset);
    }
  }
}
