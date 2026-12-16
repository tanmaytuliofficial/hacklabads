import type { Express } from 'express';
import { v4 as uuidv4 } from 'uuid';
import { db } from '../db.js';
import { requireAuth, requireAdmin, type AuthedRequest } from '../auth.js';

export function registerAdsManagerRoutes(app: Express): void {
  // Overview metrics + Account summary
  app.get('/api/manager/overview', requireAuth, (req: AuthedRequest, res) => {
    const accountId = req.user!.adAccountId;
    const adAccount = db.prepare('SELECT * FROM ad_accounts WHERE id = ?').get(accountId);
    const totals = db
      .prepare(
        `SELECT
          COALESCE(SUM(impressions), 0) AS impressions,
          COALESCE(SUM(clicks), 0) AS clicks,
          COALESCE(SUM(conversions), 0) AS conversions,
          COALESCE(SUM(spent_paise), 0) AS spent_paise
        FROM ads WHERE ad_account_id = ?`
      )
      .get(accountId) as { impressions: number; clicks: number; conversions: number; spent_paise: number };

    const recentEvents = db
      .prepare(
        `SELECT event_type, placement, COUNT(*) AS count, COALESCE(SUM(cost_paise), 0) AS cost_paise
         FROM ad_events
         WHERE ad_account_id = ?
         GROUP BY event_type, placement`
      )
      .all(accountId);

    const dailySeries = db
      .prepare(
        `SELECT date(created_at) AS day,
                SUM(CASE WHEN event_type = 'IMPRESSION' THEN 1 ELSE 0 END) AS impressions,
                SUM(CASE WHEN event_type = 'CLICK' THEN 1 ELSE 0 END) AS clicks,
                SUM(CASE WHEN event_type = 'CONVERSION' THEN 1 ELSE 0 END) AS conversions,
                COALESCE(SUM(cost_paise), 0) AS spent_paise
         FROM ad_events
         WHERE ad_account_id = ? AND created_at >= datetime('now', '-7 days')
         GROUP BY date(created_at)
         ORDER BY day ASC`
      )
      .all(accountId);

    res.json({ adAccount, totals, recentEvents, dailySeries });
  });

  // --- LEVEL 1: CAMPAIGNS ---
  app.get('/api/manager/campaigns', requireAuth, (req: AuthedRequest, res) => {
    const rows = db
      .prepare(
        `SELECT c.*,
          (SELECT COUNT(*) FROM ad_sets s WHERE s.campaign_id = c.id) AS ad_set_count,
          (SELECT COALESCE(SUM(impressions), 0) FROM ads a WHERE a.campaign_id = c.id) AS impressions,
          (SELECT COALESCE(SUM(clicks), 0) FROM ads a WHERE a.campaign_id = c.id) AS clicks,
          (SELECT COALESCE(SUM(conversions), 0) FROM ads a WHERE a.campaign_id = c.id) AS conversions,
          (SELECT COALESCE(SUM(spent_paise), 0) FROM ads a WHERE a.campaign_id = c.id) AS total_spent_paise
         FROM campaigns c
         WHERE c.ad_account_id = ?
         ORDER BY c.created_at DESC`
      )
      .all(req.user!.adAccountId);
    res.json({ campaigns: rows });
  });

  app.post('/api/manager/campaigns', requireAuth, (req: AuthedRequest, res) => {
    const { name, objective, dailyBudgetPaise, status, durationDays, couponCode } = req.body ?? {};
    if (!name || !objective) {
      res.status(400).json({ error: 'name and objective are required' });
      return;
    }
    const days = Math.max(1, Math.min(365, Number(durationDays) || 7));
    const budget = Number(dailyBudgetPaise) || 50000;
    const coupon = typeof couponCode === 'string' ? couponCode.trim().toUpperCase() : '';
    const isDemoCoupon = coupon === 'DEMO';

    if (coupon && !isDemoCoupon) {
      res.status(400).json({ error: `Invalid coupon code "${coupon}". Try "DEMO" to run a free demo campaign.` });
      return;
    }

    const id = `cmp_${uuidv4().slice(0, 8)}`;
    db.prepare(
      'INSERT INTO campaigns (id, ad_account_id, name, objective, status, daily_budget_paise, duration_days, coupon_code) VALUES (?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(
      id,
      req.user!.adAccountId,
      String(name).trim(),
      String(objective),
      isDemoCoupon ? 'ACTIVE' : status === 'PAUSED' ? 'PAUSED' : 'ACTIVE',
      budget,
      days,
      coupon
    );

    if (isDemoCoupon) {
      const creditPaise = Math.max(500000, budget * days);
      db.prepare('UPDATE ad_accounts SET wallet_balance_paise = wallet_balance_paise + ? WHERE id = ?').run(
        creditPaise,
        req.user!.adAccountId
      );
    }

    const created = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id);
    res.status(201).json({ campaign: created, couponApplied: isDemoCoupon });
  });

  app.patch('/api/manager/campaigns/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const { status, name, dailyBudgetPaise } = req.body ?? {};
    const existing = db
      .prepare('SELECT * FROM campaigns WHERE id = ? AND ad_account_id = ?')
      .get(id, req.user!.adAccountId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }
    db.prepare('UPDATE campaigns SET status = ?, name = ?, daily_budget_paise = ? WHERE id = ?').run(
      String(status ?? existing.status),
      String(name ?? existing.name),
      Number(dailyBudgetPaise ?? existing.daily_budget_paise),
      id
    );
    res.json({ campaign: db.prepare('SELECT * FROM campaigns WHERE id = ?').get(id) });
  });

  app.delete('/api/manager/campaigns/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const result = db.prepare('DELETE FROM campaigns WHERE id = ? AND ad_account_id = ?').run(id, req.user!.adAccountId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Campaign not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- LEVEL 2: AD SETS ---
  app.get('/api/manager/ad-sets', requireAuth, (req: AuthedRequest, res) => {
    const { campaignId } = req.query;
    const rows = campaignId
      ? db
          .prepare(
            `SELECT s.*, c.name AS campaign_name,
              (SELECT COALESCE(SUM(impressions), 0) FROM ads a WHERE a.ad_set_id = s.id) AS impressions,
              (SELECT COALESCE(SUM(clicks), 0) FROM ads a WHERE a.ad_set_id = s.id) AS clicks,
              (SELECT COALESCE(SUM(spent_paise), 0) FROM ads a WHERE a.ad_set_id = s.id) AS total_spent_paise
             FROM ad_sets s
             JOIN campaigns c ON c.id = s.campaign_id
             WHERE s.ad_account_id = ? AND s.campaign_id = ?
             ORDER BY s.created_at DESC`
          )
          .all(req.user!.adAccountId, String(campaignId))
      : db
          .prepare(
            `SELECT s.*, c.name AS campaign_name,
              (SELECT COALESCE(SUM(impressions), 0) FROM ads a WHERE a.ad_set_id = s.id) AS impressions,
              (SELECT COALESCE(SUM(clicks), 0) FROM ads a WHERE a.ad_set_id = s.id) AS clicks,
              (SELECT COALESCE(SUM(spent_paise), 0) FROM ads a WHERE a.ad_set_id = s.id) AS total_spent_paise
             FROM ad_sets s
             JOIN campaigns c ON c.id = s.campaign_id
             WHERE s.ad_account_id = ?
             ORDER BY s.created_at DESC`
          )
          .all(req.user!.adAccountId);
    res.json({ adSets: rows });
  });

  app.post('/api/manager/ad-sets', requireAuth, (req: AuthedRequest, res) => {
    const {
      campaignId,
      name,
      billingEvent,
      bidAmountPaise,
      dailyBudgetPaise,
      targetingInterests,
      targetingRoles,
      targetingLocations,
      placements,
      targetApps,
    } = req.body ?? {};

    if (!campaignId || !name) {
      res.status(400).json({ error: 'campaignId and name are required' });
      return;
    }
    const campaign = db
      .prepare('SELECT id FROM campaigns WHERE id = ? AND ad_account_id = ?')
      .get(campaignId, req.user!.adAccountId);
    if (!campaign) {
      res.status(404).json({ error: 'Parent campaign not found' });
      return;
    }

    const id = `set_${uuidv4().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO ad_sets (
        id, campaign_id, ad_account_id, name, billing_event, bid_amount_paise,
        daily_budget_paise, targeting_interests, targeting_roles, targeting_locations, placements, target_apps
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    ).run(
      id,
      campaignId,
      req.user!.adAccountId,
      String(name).trim(),
      billingEvent === 'IMPRESSIONS' ? 'IMPRESSIONS' : 'CLICKS',
      Number(bidAmountPaise) || 1000,
      Number(dailyBudgetPaise) || 25000,
      JSON.stringify(Array.isArray(targetingInterests) ? targetingInterests : ['AI/ML', 'React']),
      JSON.stringify(Array.isArray(targetingRoles) ? targetingRoles : ['Full-Stack Dev']),
      JSON.stringify(Array.isArray(targetingLocations) ? targetingLocations : ['Global']),
      JSON.stringify(
        Array.isArray(placements) && placements.length > 0
          ? placements
          : ['in_feed', 'top_banner', 'sidebar_card', 'external_sdk']
      ),
      JSON.stringify(
        Array.isArray(targetApps) && targetApps.length > 0
          ? targetApps
          : ['hacklab-main', 'settlr', 'hackradar', 'linksandqr']
      )
    );
    res.status(201).json({ adSet: db.prepare('SELECT * FROM ad_sets WHERE id = ?').get(id) });
  });

  app.patch('/api/manager/ad-sets/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const existing = db
      .prepare('SELECT * FROM ad_sets WHERE id = ? AND ad_account_id = ?')
      .get(id, req.user!.adAccountId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Ad Set not found' });
      return;
    }
    const {
      name,
      status,
      billingEvent,
      bidAmountPaise,
      dailyBudgetPaise,
      targetingInterests,
      targetingRoles,
      targetingLocations,
      placements,
    } = req.body ?? {};
    db.prepare(
      `UPDATE ad_sets SET
        name = ?, status = ?, billing_event = ?, bid_amount_paise = ?, daily_budget_paise = ?,
        targeting_interests = ?, targeting_roles = ?, targeting_locations = ?, placements = ?
       WHERE id = ?`
    ).run(
      String(name ?? existing.name),
      String(status ?? existing.status),
      String(billingEvent ?? existing.billing_event),
      Number(bidAmountPaise ?? existing.bid_amount_paise),
      Number(dailyBudgetPaise ?? existing.daily_budget_paise),
      targetingInterests ? JSON.stringify(targetingInterests) : String(existing.targeting_interests),
      targetingRoles ? JSON.stringify(targetingRoles) : String(existing.targeting_roles),
      targetingLocations ? JSON.stringify(targetingLocations) : String(existing.targeting_locations),
      placements ? JSON.stringify(placements) : String(existing.placements),
      id
    );
    res.json({ adSet: db.prepare('SELECT * FROM ad_sets WHERE id = ?').get(id) });
  });

  app.delete('/api/manager/ad-sets/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const result = db.prepare('DELETE FROM ad_sets WHERE id = ? AND ad_account_id = ?').run(id, req.user!.adAccountId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Ad Set not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- LEVEL 3: ADS (CREATIVES) ---
  app.get('/api/manager/ads', requireAuth, (req: AuthedRequest, res) => {
    const { adSetId } = req.query;
    const rows = adSetId
      ? db
          .prepare(
            `SELECT a.*, s.name AS ad_set_name, c.name AS campaign_name
             FROM ads a
             JOIN ad_sets s ON s.id = a.ad_set_id
             JOIN campaigns c ON c.id = a.campaign_id
             WHERE a.ad_account_id = ? AND a.ad_set_id = ?
             ORDER BY a.created_at DESC`
          )
          .all(req.user!.adAccountId, String(adSetId))
      : db
          .prepare(
            `SELECT a.*, s.name AS ad_set_name, c.name AS campaign_name
             FROM ads a
             JOIN ad_sets s ON s.id = a.ad_set_id
             JOIN campaigns c ON c.id = a.campaign_id
             WHERE a.ad_account_id = ?
             ORDER BY a.created_at DESC`
          )
          .all(req.user!.adAccountId);
    res.json({ ads: rows });
  });

  app.post('/api/manager/ads', requireAuth, (req: AuthedRequest, res) => {
    const {
      adSetId,
      name,
      format,
      headline,
      primaryText,
      description,
      ctaLabel,
      destinationUrl,
      mediaUrl,
      badgeText,
    } = req.body ?? {};

    if (!adSetId || !name || !headline || !primaryText || !destinationUrl) {
      res.status(400).json({ error: 'adSetId, name, headline, primaryText, and destinationUrl are required' });
      return;
    }
    const adSet = db
      .prepare('SELECT id, campaign_id FROM ad_sets WHERE id = ? AND ad_account_id = ?')
      .get(adSetId, req.user!.adAccountId) as { id: string; campaign_id: string } | undefined;

    if (!adSet) {
      res.status(404).json({ error: 'Parent Ad Set not found' });
      return;
    }

    const parentCampaign = db
      .prepare('SELECT coupon_code FROM campaigns WHERE id = ?')
      .get(adSet.campaign_id) as { coupon_code?: string } | undefined;
    const reviewStatus = parentCampaign?.coupon_code === 'DEMO' ? 'APPROVED' : 'PENDING_REVIEW';

    const id = `ad_${uuidv4().slice(0, 8)}`;
    db.prepare(
      `INSERT INTO ads (
        id, ad_set_id, campaign_id, ad_account_id, name, format, headline, primary_text,
        description, cta_label, destination_url, media_url, badge_text, status, review_status
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'ACTIVE', ?)`
    ).run(
      id,
      adSet.id,
      adSet.campaign_id,
      req.user!.adAccountId,
      String(name).trim(),
      format || 'SPONSORED_CARD',
      String(headline).trim(),
      String(primaryText).trim(),
      String(description || ''),
      String(ctaLabel || 'Learn More'),
      String(destinationUrl).trim(),
      String(mediaUrl || ''),
      String(badgeText || 'Sponsored'),
      reviewStatus
    );

    res.status(201).json({ ad: db.prepare('SELECT * FROM ads WHERE id = ?').get(id) });
  });

  app.patch('/api/manager/ads/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const existing = db
      .prepare('SELECT * FROM ads WHERE id = ? AND ad_account_id = ?')
      .get(id, req.user!.adAccountId) as Record<string, unknown> | undefined;
    if (!existing) {
      res.status(404).json({ error: 'Ad not found' });
      return;
    }
    const { status, name, headline, primaryText, ctaLabel, destinationUrl, mediaUrl, badgeText } = req.body ?? {};
    const creativeEdited = headline !== undefined || primaryText !== undefined || destinationUrl !== undefined;
    db.prepare(
      `UPDATE ads SET
        status = ?, name = ?, headline = ?, primary_text = ?, cta_label = ?,
        destination_url = ?, media_url = ?, badge_text = ?,
        review_status = ?
       WHERE id = ?`
    ).run(
      String(status ?? existing.status),
      String(name ?? existing.name),
      String(headline ?? existing.headline),
      String(primaryText ?? existing.primary_text),
      String(ctaLabel ?? existing.cta_label),
      String(destinationUrl ?? existing.destination_url),
      String(mediaUrl ?? existing.media_url),
      String(badgeText ?? existing.badge_text),
      creativeEdited ? 'PENDING_REVIEW' : String(existing.review_status),
      id
    );
    res.json({ ad: db.prepare('SELECT * FROM ads WHERE id = ?').get(id) });
  });

  app.delete('/api/manager/ads/:id', requireAuth, (req: AuthedRequest, res) => {
    const id = String(req.params.id);
    const result = db.prepare('DELETE FROM ads WHERE id = ? AND ad_account_id = ?').run(id, req.user!.adAccountId);
    if (result.changes === 0) {
      res.status(404).json({ error: 'Ad not found' });
      return;
    }
    res.json({ ok: true });
  });

  // --- ADMIN POLICY & AD REVIEW QUEUE ---
  app.get('/api/admin/review-queue', requireAuth, requireAdmin, (_req, res) => {
    const rows = db
      .prepare(
        `SELECT a.*, s.name AS ad_set_name, s.targeting_interests, s.placements,
                c.name AS campaign_name, c.objective, act.business_name
         FROM ads a
         JOIN ad_sets s ON s.id = a.ad_set_id
         JOIN campaigns c ON c.id = a.campaign_id
         JOIN ad_accounts act ON act.id = a.ad_account_id
         ORDER BY CASE WHEN a.review_status = 'PENDING_REVIEW' THEN 0 ELSE 1 END, a.created_at DESC`
      )
      .all();
    res.json({ ads: rows });
  });

  app.post('/api/admin/ads/:id/review', requireAuth, requireAdmin, (req, res) => {
    const id = String(req.params.id);
    const { decision, rejectionReason } = req.body ?? {};
    if (decision !== 'APPROVED' && decision !== 'REJECTED') {
      res.status(400).json({ error: 'decision must be APPROVED or REJECTED' });
      return;
    }
    const ad = db.prepare('SELECT id FROM ads WHERE id = ?').get(id);
    if (!ad) {
      res.status(404).json({ error: 'Ad not found' });
      return;
    }
    db.prepare('UPDATE ads SET review_status = ?, rejection_reason = ? WHERE id = ?').run(
      decision,
      decision === 'REJECTED' ? String(rejectionReason || 'Policy violation') : '',
      id
    );
    res.json({ ad: db.prepare('SELECT * FROM ads WHERE id = ?').get(id) });
  });
}
