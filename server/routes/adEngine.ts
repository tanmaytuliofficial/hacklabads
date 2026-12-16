import type { Express } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db, runTx } from '../db.js';
import { requireAuth, type AuthedRequest } from '../auth.js';

interface CandidateAdRow {
  id: string;
  ad_set_id: string;
  campaign_id: string;
  ad_account_id: string;
  format: string;
  headline: string;
  primary_text: string;
  description: string;
  cta_label: string;
  destination_url: string;
  media_url: string;
  badge_text: string;
  quality_score: number;
  billing_event: 'IMPRESSIONS' | 'CLICKS';
  bid_amount_paise: number;
  targeting_interests: string;
  targeting_roles: string;
  targeting_locations: string;
  placements: string;
  target_apps: string;
  duration_days: number;
  daily_budget_paise: number;
  campaign_spent_paise: number;
  campaign_created_at: string;
  wallet_balance_paise: number;
  business_name: string;
}

function parseArray(json: string): string[] {
  try {
    const parsed = JSON.parse(json);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

export function registerAdEngineRoutes(app: Express): void {
  // Real-time Ad Auction & Serving Endpoint
  app.post('/api/serve', (req, res) => {
    const {
      placement = 'in_feed',
      tags = [],
      role = '',
      location = 'Global',
      appId = 'hacklab-main',
      limit = 1,
    } = req.body ?? {};

    const viewerTags = Array.isArray(tags)
      ? tags.map((t) => String(t).toLowerCase())
      : String(tags || '')
          .split(',')
          .map((t) => t.trim().toLowerCase())
          .filter(Boolean);

    const candidates = db
      .prepare(
        `SELECT a.*, s.billing_event, s.bid_amount_paise, s.targeting_interests,
                s.targeting_roles, s.targeting_locations, s.placements, s.target_apps,
                c.duration_days, c.daily_budget_paise, c.spent_paise AS campaign_spent_paise, c.created_at AS campaign_created_at,
                act.wallet_balance_paise, act.business_name
         FROM ads a
         JOIN ad_sets s ON s.id = a.ad_set_id
         JOIN campaigns c ON c.id = a.campaign_id
         JOIN ad_accounts act ON act.id = a.ad_account_id
         WHERE a.status = 'ACTIVE'
           AND a.review_status = 'APPROVED'
           AND s.status = 'ACTIVE'
           AND c.status = 'ACTIVE'
           AND act.wallet_balance_paise >= 50`
      )
      .all() as unknown as CandidateAdRow[];

    const scored = candidates
      .filter((row) => {
        const allowedPlacements = parseArray(row.placements);
        if (!allowedPlacements.includes(String(placement))) return false;
        const allowedApps = parseArray(row.target_apps || '[]');
        if (allowedApps.length > 0 && !allowedApps.includes('all') && !allowedApps.includes(String(appId))) {
          return false;
        }
        if (row.duration_days && row.campaign_created_at) {
          const endMs = Date.parse(row.campaign_created_at + 'Z') + row.duration_days * 86400000;
          if (!Number.isNaN(endMs) && Date.now() > endMs) return false;
          const totalBudgetCap = row.daily_budget_paise * row.duration_days;
          if (totalBudgetCap > 0 && row.campaign_spent_paise >= totalBudgetCap) return false;
        }
        const locs = parseArray(row.targeting_locations);
        if (locs.length > 0 && !locs.includes('Global') && !locs.includes(String(location))) {
          return false;
        }
        return true;
      })
      .map((row) => {
        const interests = parseArray(row.targeting_interests).map((i) => i.toLowerCase());
        const roles = parseArray(row.targeting_roles).map((r) => r.toLowerCase());
        const tagMatches = viewerTags.filter((t) => interests.includes(t)).length;
        const roleMatch = role && roles.includes(String(role).toLowerCase()) ? 1.35 : 1.0;
        const relevanceMultiplier = (1 + tagMatches * 0.4) * roleMatch;
        // Meta-style Total Value = Bid * Relevance * QualityScore (+ small jitter)
        const effectiveBid =
          row.billing_event === 'IMPRESSIONS' ? row.bid_amount_paise / 10 : row.bid_amount_paise;
        const auctionScore = effectiveBid * relevanceMultiplier * row.quality_score * (0.95 + Math.random() * 0.1);
        return { row, auctionScore };
      })
      .sort((a, b) => b.auctionScore - a.auctionScore)
      .slice(0, Math.max(1, Math.min(Number(limit) || 1, 5)));

    const served = scored.map(({ row }) => {
      const impressionId = `imp_${uuidv4().slice(0, 12)}`;
      const cpmCost = row.billing_event === 'IMPRESSIONS' ? Math.max(1, Math.round(row.bid_amount_paise / 1000)) : 0;

      runTx(() => {
        db.prepare('UPDATE ads SET impressions = impressions + 1, spent_paise = spent_paise + ? WHERE id = ?').run(
          cpmCost,
          row.id
        );
        if (cpmCost > 0) {
          db.prepare('UPDATE ad_sets SET spent_paise = spent_paise + ? WHERE id = ?').run(cpmCost, row.ad_set_id);
          db.prepare('UPDATE campaigns SET spent_paise = spent_paise + ? WHERE id = ?').run(cpmCost, row.campaign_id);
          db.prepare(
            'UPDATE ad_accounts SET wallet_balance_paise = MAX(0, wallet_balance_paise - ?), total_spent_paise = total_spent_paise + ? WHERE id = ?'
          ).run(cpmCost, cpmCost, row.ad_account_id);
        }
        db.prepare(
          `INSERT INTO ad_events (id, ad_id, ad_set_id, campaign_id, ad_account_id, event_type, placement, app_id, cost_paise, viewer_tags)
           VALUES (?, ?, ?, ?, ?, 'IMPRESSION', ?, ?, ?, ?)`
        ).run(
          impressionId,
          row.id,
          row.ad_set_id,
          row.campaign_id,
          row.ad_account_id,
          String(placement),
          String(appId),
          cpmCost,
          JSON.stringify(viewerTags)
        );
      });

      const sep = row.destination_url.includes('?') ? '&' : '?';
      return {
        impressionId,
        adId: row.id,
        format: row.format,
        placement,
        advertiser: row.business_name,
        badgeText: row.badge_text,
        headline: row.headline,
        primaryText: row.primary_text,
        description: row.description,
        ctaLabel: row.cta_label,
        mediaUrl: row.media_url,
        destinationUrl: `${row.destination_url}${sep}hlclid=${impressionId}`,
      };
    });

    res.json({ ads: served });
  });

  // Click Tracking & CPC Billing
  app.post('/api/track/click', (req, res) => {
    const { adId, impressionId, placement = 'in_feed', appId = 'hacklab-main' } = req.body ?? {};
    if (!adId) {
      res.status(400).json({ error: 'adId is required' });
      return;
    }
    const row = db
      .prepare(
        `SELECT a.id, a.ad_set_id, a.campaign_id, a.ad_account_id, s.billing_event, s.bid_amount_paise
         FROM ads a JOIN ad_sets s ON s.id = a.ad_set_id WHERE a.id = ?`
      )
      .get(adId) as
      | {
          id: string;
          ad_set_id: string;
          campaign_id: string;
          ad_account_id: string;
          billing_event: string;
          bid_amount_paise: number;
        }
      | undefined;

    if (!row) {
      res.status(404).json({ error: 'Ad not found' });
      return;
    }

    const cpcCost = row.billing_event === 'CLICKS' ? row.bid_amount_paise : 0;
    const eventId = `clk_${uuidv4().slice(0, 10)}`;

    runTx(() => {
      db.prepare('UPDATE ads SET clicks = clicks + 1, spent_paise = spent_paise + ? WHERE id = ?').run(
        cpcCost,
        row.id
      );
      if (cpcCost > 0) {
        db.prepare('UPDATE ad_sets SET spent_paise = spent_paise + ? WHERE id = ?').run(cpcCost, row.ad_set_id);
        db.prepare('UPDATE campaigns SET spent_paise = spent_paise + ? WHERE id = ?').run(cpcCost, row.campaign_id);
        db.prepare(
          'UPDATE ad_accounts SET wallet_balance_paise = MAX(0, wallet_balance_paise - ?), total_spent_paise = total_spent_paise + ? WHERE id = ?'
        ).run(cpcCost, cpcCost, row.ad_account_id);
      }
      db.prepare(
        `INSERT INTO ad_events (id, ad_id, ad_set_id, campaign_id, ad_account_id, event_type, placement, app_id, cost_paise)
         VALUES (?, ?, ?, ?, ?, 'CLICK', ?, ?, ?)`
      ).run(eventId, row.id, row.ad_set_id, row.campaign_id, row.ad_account_id, String(placement), String(appId), cpcCost);
    });

    res.json({ ok: true, clickId: impressionId || eventId, chargedPaise: cpcCost });
  });

  // --- HACKLAB PIXEL & CONVERSIONS API ---
  app.get('/api/pixels', requireAuth, (req: AuthedRequest, res) => {
    const pixels = db
      .prepare('SELECT * FROM pixels WHERE ad_account_id = ? ORDER BY created_at DESC')
      .all(req.user!.adAccountId);
    const events = db
      .prepare(
        `SELECT pe.* FROM pixel_events pe
         JOIN pixels p ON p.id = pe.pixel_id
         WHERE p.ad_account_id = ?
         ORDER BY pe.created_at DESC LIMIT 50`
      )
      .all(req.user!.adAccountId);
    res.json({ pixels, events });
  });

  app.post('/api/pixel/collect', (req, res) => {
    const { pixelId, eventName = 'PageView', hlclid = '', url = '', valuePaise = 0, metadata = {} } = req.body ?? {};
    if (!pixelId) {
      res.status(400).json({ error: 'pixelId is required' });
      return;
    }
    const pixel = db.prepare('SELECT id, ad_account_id FROM pixels WHERE id = ?').get(pixelId) as
      | { id: string; ad_account_id: string }
      | undefined;
    if (!pixel) {
      res.status(404).json({ error: 'Unknown Pixel ID' });
      return;
    }

    const evtId = `pxe_${uuidv4().slice(0, 10)}`;
    runTx(() => {
      db.prepare(
        'INSERT INTO pixel_events (id, pixel_id, event_name, hlclid, url, value_paise, metadata) VALUES (?, ?, ?, ?, ?, ?, ?)'
      ).run(evtId, pixel.id, String(eventName), String(hlclid), String(url), Number(valuePaise) || 0, JSON.stringify(metadata));

      // Attribute conversion back to the ad if hlclid matches an impression/click
      if (hlclid) {
        const adEvent = db.prepare('SELECT ad_id, ad_set_id, campaign_id, ad_account_id FROM ad_events WHERE id = ?').get(String(hlclid)) as
          | { ad_id: string; ad_set_id: string; campaign_id: string; ad_account_id: string }
          | undefined;
        if (adEvent) {
          db.prepare('UPDATE ads SET conversions = conversions + 1 WHERE id = ?').run(adEvent.ad_id);
          db.prepare(
            `INSERT INTO ad_events (id, ad_id, ad_set_id, campaign_id, ad_account_id, event_type, placement, app_id, cost_paise)
             VALUES (?, ?, ?, ?, ?, 'CONVERSION', 'pixel', 'external', 0)`
          ).run(`conv_${uuidv4().slice(0, 10)}`, adEvent.ad_id, adEvent.ad_set_id, adEvent.campaign_id, adEvent.ad_account_id);
        }
      }
    });

    res.json({ ok: true, eventId: evtId });
  });
}
