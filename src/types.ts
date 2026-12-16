export interface AuthUser {
  id: string;
  email: string;
  name: string;
  role: 'advertiser' | 'admin';
  adAccountId: string;
}

export interface AdAccount {
  id: string;
  owner_user_id: string;
  business_name: string;
  website_url: string;
  currency: 'INR' | 'USD';
  wallet_balance_paise: number;
  total_spent_paise: number;
  kyc_status: string;
}

export type CampaignObjective = 'AWARENESS' | 'TRAFFIC' | 'ENGAGEMENT' | 'LEADS' | 'CONVERSIONS';

export interface Campaign {
  id: string;
  ad_account_id: string;
  name: string;
  objective: CampaignObjective;
  buying_type: string;
  status: 'ACTIVE' | 'PAUSED' | 'ARCHIVED';
  daily_budget_paise: number;
  ad_set_count: number;
  impressions: number;
  clicks: number;
  conversions: number;
  total_spent_paise: number;
  created_at: string;
}

export interface AdSet {
  id: string;
  campaign_id: string;
  campaign_name?: string;
  name: string;
  status: 'ACTIVE' | 'PAUSED';
  billing_event: 'IMPRESSIONS' | 'CLICKS';
  bid_amount_paise: number;
  daily_budget_paise: number;
  targeting_interests: string;
  targeting_roles: string;
  targeting_locations: string;
  placements: string;
  impressions: number;
  clicks: number;
  total_spent_paise: number;
}

export interface Ad {
  id: string;
  ad_set_id: string;
  ad_set_name?: string;
  campaign_id: string;
  campaign_name?: string;
  business_name?: string;
  name: string;
  format: 'SPONSORED_CARD' | 'DISPLAY_BANNER' | 'SPOTLIGHT_POPUP';
  headline: string;
  primary_text: string;
  description: string;
  cta_label: string;
  destination_url: string;
  media_url: string;
  badge_text: string;
  status: 'ACTIVE' | 'PAUSED';
  review_status: 'PENDING_REVIEW' | 'APPROVED' | 'REJECTED';
  rejection_reason: string;
  impressions: number;
  clicks: number;
  conversions: number;
  spent_paise: number;
}

export interface ServedAd {
  impressionId: string;
  adId: string;
  format: string;
  placement: string;
  advertiser: string;
  badgeText: string;
  headline: string;
  primaryText: string;
  description: string;
  ctaLabel: string;
  mediaUrl: string;
  destinationUrl: string;
}

export interface Pixel {
  id: string;
  name: string;
  domain: string;
  created_at: string;
}

export interface PixelEvent {
  id: string;
  pixel_id: string;
  event_name: string;
  hlclid: string;
  url: string;
  value_paise: number;
  created_at: string;
}

export interface PaymentTransaction {
  id: string;
  provider: string;
  provider_order_id: string;
  provider_payment_id: string;
  amount_paise: number;
  currency: string;
  status: string;
  created_at: string;
}

export interface DailyMetric {
  day: string;
  impressions: number;
  clicks: number;
  conversions: number;
  spent_paise: number;
}
