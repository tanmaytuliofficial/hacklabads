import React, { useEffect, useState } from 'react';
import {
  Plus,
  BarChart3,
  Layers,
  Image as ImageIcon,
  Wallet,
  Activity,
  ShieldCheck,
  Radio,
  LogOut,
  Search,
  Pencil,
  Trash2,
  X,
  ChevronRight,
} from 'lucide-react';
import { apiFetch, formatMoney, getToken, setToken } from './api';
import type { Ad, AdAccount, AdSet, AuthUser, Campaign, DailyMetric } from './types';
import { AuthScreen } from './components/AuthScreen';
import { CampaignWizardModal } from './components/CampaignWizardModal';
import { EditEntityModal, type EditTarget } from './components/EditEntityModal';
import { BillingView } from './components/BillingView';
import { PixelsView } from './components/PixelsView';
import { AdminReviewView } from './components/AdminReviewView';
import { LiveAdSlotsDemo } from './components/LiveAdSlotsDemo';
import { HackLabAdsLogo } from './components/HackLabAdsLogo';
import { PerformanceChart } from './components/PerformanceChart';

type NavSection = 'manager' | 'slots' | 'billing' | 'pixels' | 'admin';
type ManagerLevel = 'campaigns' | 'ad_sets' | 'ads';

export function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [adAccount, setAdAccount] = useState<AdAccount | null>(null);
  const [booting, setBooting] = useState(true);

  const [section, setSection] = useState<NavSection>('manager');
  const [level, setLevel] = useState<ManagerLevel>('campaigns');
  const [showWizard, setShowWizard] = useState(false);
  const [editTarget, setEditTarget] = useState<EditTarget | null>(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [filterCampaign, setFilterCampaign] = useState<{ id: string; name: string } | null>(null);
  const [filterAdSet, setFilterAdSet] = useState<{ id: string; name: string } | null>(null);

  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [adSets, setAdSets] = useState<AdSet[]>([]);
  const [ads, setAds] = useState<Ad[]>([]);
  const [dailySeries, setDailySeries] = useState<DailyMetric[]>([]);
  const [totals, setTotals] = useState({ impressions: 0, clicks: 0, conversions: 0, spent_paise: 0 });

  const loadAll = async () => {
    const [ov, cmp, sets, adList] = await Promise.all([
      apiFetch<{ adAccount: AdAccount; totals: typeof totals; dailySeries: DailyMetric[] }>('/api/manager/overview'),
      apiFetch<{ campaigns: Campaign[] }>('/api/manager/campaigns'),
      apiFetch<{ adSets: AdSet[] }>('/api/manager/ad-sets'),
      apiFetch<{ ads: Ad[] }>('/api/manager/ads'),
    ]);
    setAdAccount(ov.adAccount);
    setTotals(ov.totals);
    setDailySeries(ov.dailySeries || []);
    setCampaigns(cmp.campaigns);
    setAdSets(sets.adSets);
    setAds(adList.ads);
  };

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setBooting(false);
      return;
    }
    apiFetch<{ user: AuthUser; adAccount: AdAccount }>('/api/auth/me')
      .then((res) => {
        setUser(res.user);
        setAdAccount(res.adAccount);
        return loadAll();
      })
      .catch(() => setToken(null))
      .finally(() => setBooting(false));
  }, []);

  const handleAuthSuccess = (authedUser: AuthUser) => {
    setUser(authedUser);
    loadAll().catch(console.error);
  };

  const toggleStatus = async (entity: 'campaigns' | 'ad-sets' | 'ads', id: string, current: string) => {
    const next = current === 'ACTIVE' ? 'PAUSED' : 'ACTIVE';
    await apiFetch(`/api/manager/${entity}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: next }),
    });
    await loadAll();
  };

  const deleteEntity = async (entity: 'campaigns' | 'ad-sets' | 'ads', id: string, label: string) => {
    if (!window.confirm(`Delete "${label}"? This cannot be undone.`)) return;
    await apiFetch(`/api/manager/${entity}/${id}`, { method: 'DELETE' });
    await loadAll();
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-zinc-950 flex items-center justify-center text-sm text-zinc-400">
        Loading HackLab Ads Manager...
      </div>
    );
  }

  if (!user) {
    return <AuthScreen onSuccess={handleAuthSuccess} />;
  }

  const currency = adAccount?.currency || 'INR';
  const ctr = totals.impressions > 0 ? ((totals.clicks / totals.impressions) * 100).toFixed(2) : '0.00';
  const avgCpc = totals.clicks > 0 ? Math.round(totals.spent_paise / totals.clicks) : 0;

  const q = searchQuery.trim().toLowerCase();
  const visibleCampaigns = campaigns.filter((c) => !q || c.name.toLowerCase().includes(q) || c.objective.toLowerCase().includes(q));
  const visibleAdSets = adSets.filter((s) => {
    if (filterCampaign && s.campaign_id !== filterCampaign.id) return false;
    if (!q) return true;
    return s.name.toLowerCase().includes(q) || (s.campaign_name || '').toLowerCase().includes(q);
  });
  const visibleAds = ads.filter((a) => {
    if (filterCampaign && a.campaign_id !== filterCampaign.id) return false;
    if (filterAdSet && a.ad_set_id !== filterAdSet.id) return false;
    if (!q) return true;
    return a.name.toLowerCase().includes(q) || a.headline.toLowerCase().includes(q);
  });

  const ToggleSwitch = ({ active, onClick }: { active: boolean; onClick: () => void }) => (
    <button
      type="button"
      onClick={onClick}
      aria-label={active ? 'Pause' : 'Activate'}
      className={`w-9 h-5 rounded-full p-0.5 transition-colors flex items-center ${
        active ? 'bg-[#0A7CFF] justify-end' : 'bg-zinc-700 justify-start'
      }`}
    >
      <span className="w-4 h-4 rounded-full bg-white shadow-sm" />
    </button>
  );

  return (
    <div className="min-h-screen bg-[#050507] text-zinc-100 flex">
      {/* Left Navigation Rail */}
      <aside className="w-64 border-r border-white/[0.07] bg-[#09090D] flex flex-col justify-between shrink-0">
        <div>
          <div className="px-5 py-4 border-b border-white/[0.07]">
            <HackLabAdsLogo size="sm" />
            <div className="text-[11px] text-zinc-500 mt-2">Business &amp; Ads Manager</div>
          </div>

          <nav className="p-3 space-y-1">
            {[
              { id: 'manager', label: 'Ads Manager', icon: BarChart3 },
              { id: 'slots', label: 'Live Ad Slots & SDK', icon: Radio },
              { id: 'billing', label: 'Billing & Wallet', icon: Wallet },
              { id: 'pixels', label: 'Events Manager (Pixel)', icon: Activity },
              ...(user.role === 'admin' ? [{ id: 'admin', label: 'Policy Review Queue', icon: ShieldCheck }] : []),
            ].map((item) => {
              const Icon = item.icon;
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id as NavSection)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm font-medium transition ${
                    active
                      ? 'bg-[#0A7CFF]/15 text-[#4da3ff] border border-[#0A7CFF]/30'
                      : 'text-zinc-400 hover:text-white hover:bg-zinc-800/50'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" />
                  {item.label}
                </button>
              );
            })}
          </nav>
        </div>

        <div className="p-4 border-t border-zinc-800 space-y-3">
          <div className="p-3 rounded-xl bg-zinc-950 border border-zinc-800">
            <div className="text-[11px] text-zinc-400">Ad Account</div>
            <div className="text-xs font-semibold text-white truncate">{adAccount?.business_name || user.name}</div>
            <div className="text-[11px] font-mono text-zinc-500 mt-0.5">{adAccount?.id}</div>
          </div>
          <button
            type="button"
            onClick={() => {
              setToken(null);
              setUser(null);
            }}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-xl border border-zinc-800 text-xs text-zinc-400 hover:text-white hover:bg-zinc-800"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 min-w-0 flex flex-col">
        <header className="px-6 py-3.5 border-b border-zinc-800 bg-zinc-900/30 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-base font-bold text-white">
              {section === 'manager' && 'Ads Manager'}
              {section === 'slots' && 'Live Community Ad Slots & Embed SDK'}
              {section === 'billing' && 'Billing, Razorpay & Stripe Wallet'}
              {section === 'pixels' && 'Events Manager — HackLab Pixel'}
              {section === 'admin' && 'Admin Ad Policy Review Queue'}
            </h1>
            <p className="text-xs text-zinc-400">Signed in as {user.email}</p>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSection('billing')}
              className="px-3.5 py-2 rounded-xl bg-zinc-900 border border-zinc-800 text-xs flex items-center gap-2 hover:border-zinc-700"
            >
              <Wallet className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-zinc-400">Prepaid Balance:</span>
              <span className="font-bold text-white">
                {adAccount ? formatMoney(adAccount.wallet_balance_paise, currency) : '—'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setShowWizard(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0066FF] hover:bg-[#1a75ff] text-white text-xs font-semibold shadow-[0_4px_16px_rgba(0,102,255,0.28)] transition"
            >
              <Plus className="w-4 h-4" />
              Create Campaign
            </button>
          </div>
        </header>

        <div className="p-6 space-y-5 flex-1 overflow-y-auto">
          {section === 'manager' && (
            <>
              {/* KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-5 gap-3.5">
                <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">Impressions</div>
                  <div className="text-xl font-bold text-white mt-1">{totals.impressions.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">Link Clicks</div>
                  <div className="text-xl font-bold text-white mt-1">{totals.clicks.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">CTR / Avg CPC</div>
                  <div className="text-xl font-bold text-white mt-1">
                    {ctr}% <span className="text-xs font-normal text-zinc-400">· {formatMoney(avgCpc, currency)}</span>
                  </div>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">Pixel Conversions</div>
                  <div className="text-xl font-bold text-emerald-400 mt-1">{totals.conversions.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-xl bg-zinc-900/90 border border-zinc-800">
                  <div className="text-[11px] uppercase tracking-wider text-zinc-400">Amount Spent</div>
                  <div className="text-xl font-bold text-white mt-1">{formatMoney(totals.spent_paise, currency)}</div>
                </div>
              </div>

              <PerformanceChart series={dailySeries} currency={currency} />

              {/* Meta-style 3-Level Table */}
              <div className="rounded-xl bg-zinc-900 border border-zinc-800 overflow-hidden">
                <div className="px-4 pt-3 border-b border-zinc-800 flex flex-wrap items-center justify-between gap-3 bg-zinc-950/50">
                  <div className="flex items-center gap-1">
                    {[
                      { id: 'campaigns', label: `Campaigns (${visibleCampaigns.length})`, icon: BarChart3 },
                      { id: 'ad_sets', label: `Ad Sets (${visibleAdSets.length})`, icon: Layers },
                      { id: 'ads', label: `Ads (${visibleAds.length})`, icon: ImageIcon },
                    ].map((tab) => {
                      const Icon = tab.icon;
                      const active = level === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          onClick={() => setLevel(tab.id as ManagerLevel)}
                          className={`flex items-center gap-2 px-4 py-2.5 text-xs font-semibold border-b-2 transition ${
                            active
                              ? 'border-[#0A7CFF] text-[#4da3ff] bg-zinc-900 rounded-t-lg'
                              : 'border-transparent text-zinc-400 hover:text-white'
                          }`}
                        >
                          <Icon className="w-3.5 h-3.5" />
                          {tab.label}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex items-center gap-2 pb-2">
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-zinc-500 absolute left-3 top-1/2 -translate-y-1/2" />
                      <input
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        placeholder="Search by name..."
                        className="pl-8 pr-3 py-1.5 rounded-lg bg-zinc-950 border border-zinc-800 text-xs text-white focus:outline-none focus:border-[#0A7CFF]"
                      />
                    </div>
                  </div>
                </div>

                {/* Drill-down Filter Breadcrumbs */}
                {(filterCampaign || filterAdSet) && (
                  <div className="px-4 py-2 bg-zinc-950/80 border-b border-zinc-800 flex flex-wrap items-center gap-2 text-xs">
                    <span className="text-zinc-500">Filtered by:</span>
                    {filterCampaign && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0A7CFF]/15 border border-[#0A7CFF]/30 text-[#4da3ff]">
                        Campaign: {filterCampaign.name}
                        <button
                          type="button"
                          onClick={() => {
                            setFilterCampaign(null);
                            setFilterAdSet(null);
                          }}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                    {filterAdSet && (
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-emerald-500/15 border border-emerald-500/30 text-emerald-300">
                        Ad Set: {filterAdSet.name}
                        <button type="button" onClick={() => setFilterAdSet(null)}>
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    )}
                  </div>
                )}

                <div className="overflow-x-auto">
                  {level === 'campaigns' && (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-zinc-950/60 text-zinc-400 border-b border-zinc-800">
                        <tr>
                          <th className="px-4 py-3">Off/On</th>
                          <th className="px-4 py-3">Campaign</th>
                          <th className="px-4 py-3">Delivery</th>
                          <th className="px-4 py-3">Budget</th>
                          <th className="px-4 py-3">Results</th>
                          <th className="px-4 py-3">Impressions</th>
                          <th className="px-4 py-3">CTR</th>
                          <th className="px-4 py-3">Amount Spent</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800">
                        {visibleCampaigns.map((c) => {
                          const cCtr = c.impressions > 0 ? ((c.clicks / c.impressions) * 100).toFixed(2) : '0.00';
                          return (
                            <tr key={c.id} className="hover:bg-zinc-800/30">
                              <td className="px-4 py-3">
                                <ToggleSwitch active={c.status === 'ACTIVE'} onClick={() => toggleStatus('campaigns', c.id, c.status)} />
                              </td>
                              <td className="px-4 py-3">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setFilterCampaign({ id: c.id, name: c.name });
                                    setFilterAdSet(null);
                                    setLevel('ad_sets');
                                  }}
                                  className="font-semibold text-white hover:text-[#4da3ff] flex items-center gap-1 text-left"
                                >
                                  {c.name}
                                  <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                                </button>
                                <div className="text-[11px] text-zinc-500">{c.objective} · {c.ad_set_count} Ad Set(s)</div>
                              </td>
                              <td className="px-4 py-3">
                                <span className="inline-flex items-center gap-1.5 text-xs">
                                  <span className={`w-2 h-2 rounded-full ${c.status === 'ACTIVE' ? 'bg-emerald-400' : 'bg-zinc-500'}`} />
                                  {c.status === 'ACTIVE' ? 'Active' : 'Paused'}
                                </span>
                              </td>
                              <td className="px-4 py-3 text-zinc-300">{formatMoney(c.daily_budget_paise, currency)}/day</td>
                              <td className="px-4 py-3 text-white font-medium">{c.clicks.toLocaleString()} Clicks</td>
                              <td className="px-4 py-3 text-zinc-300">{c.impressions.toLocaleString()}</td>
                              <td className="px-4 py-3 text-zinc-300">{cCtr}%</td>
                              <td className="px-4 py-3 font-medium text-white">{formatMoney(c.total_spent_paise, currency)}</td>
                              <td className="px-4 py-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditTarget({ type: 'campaign', item: c })}
                                    className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                                    title="Edit Campaign"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteEntity('campaigns', c.id, c.name)}
                                    className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800"
                                    title="Delete Campaign"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  )}

                  {level === 'ad_sets' && (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-zinc-950/60 text-zinc-400 border-b border-zinc-800">
                        <tr>
                          <th className="px-4 py-3">Off/On</th>
                          <th className="px-4 py-3">Ad Set</th>
                          <th className="px-4 py-3">Bid Strategy</th>
                          <th className="px-4 py-3">Budget</th>
                          <th className="px-4 py-3">Targeting</th>
                          <th className="px-4 py-3">Clicks</th>
                          <th className="px-4 py-3">Spent</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800">
                        {visibleAdSets.map((s) => (
                          <tr key={s.id} className="hover:bg-zinc-800/30">
                            <td className="px-4 py-3">
                              <ToggleSwitch active={s.status === 'ACTIVE'} onClick={() => toggleStatus('ad-sets', s.id, s.status)} />
                            </td>
                            <td className="px-4 py-3">
                              <button
                                type="button"
                                onClick={() => {
                                  setFilterAdSet({ id: s.id, name: s.name });
                                  setLevel('ads');
                                }}
                                className="font-semibold text-white hover:text-[#4da3ff] flex items-center gap-1 text-left"
                              >
                                {s.name}
                                <ChevronRight className="w-3.5 h-3.5 text-zinc-500" />
                              </button>
                              <div className="text-[11px] text-zinc-500">{s.campaign_name}</div>
                            </td>
                            <td className="px-4 py-3 text-zinc-300">
                              {s.billing_event === 'CLICKS' ? 'CPC' : 'CPM'} · {formatMoney(s.bid_amount_paise, currency)}
                            </td>
                            <td className="px-4 py-3 text-zinc-300">{formatMoney(s.daily_budget_paise, currency)}/day</td>
                            <td className="px-4 py-3 text-blue-300 max-w-xs truncate">{s.targeting_interests}</td>
                            <td className="px-4 py-3 text-zinc-300">{s.clicks.toLocaleString()}</td>
                            <td className="px-4 py-3 font-medium text-white">{formatMoney(s.total_spent_paise, currency)}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditTarget({ type: 'ad_set', item: s })}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteEntity('ad-sets', s.id, s.name)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}

                  {level === 'ads' && (
                    <table className="w-full text-left text-xs">
                      <thead className="bg-zinc-950/60 text-zinc-400 border-b border-zinc-800">
                        <tr>
                          <th className="px-4 py-3">Off/On</th>
                          <th className="px-4 py-3">Ad Creative</th>
                          <th className="px-4 py-3">Delivery / Review</th>
                          <th className="px-4 py-3">Format</th>
                          <th className="px-4 py-3">Impr.</th>
                          <th className="px-4 py-3">Clicks</th>
                          <th className="px-4 py-3">Conv.</th>
                          <th className="px-4 py-3">Spent</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-zinc-800">
                        {visibleAds.map((a) => (
                          <tr key={a.id} className="hover:bg-zinc-800/30">
                            <td className="px-4 py-3">
                              <ToggleSwitch active={a.status === 'ACTIVE'} onClick={() => toggleStatus('ads', a.id, a.status)} />
                            </td>
                            <td className="px-4 py-3">
                              <div className="font-semibold text-white">{a.name}</div>
                              <div className="text-[11px] text-zinc-400 truncate max-w-xs">{a.headline}</div>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[11px] font-medium ${
                                  a.review_status === 'APPROVED'
                                    ? 'bg-emerald-500/15 text-emerald-400'
                                    : a.review_status === 'REJECTED'
                                      ? 'bg-red-500/15 text-red-400'
                                      : 'bg-amber-500/15 text-amber-300'
                                }`}
                              >
                                {a.review_status}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-zinc-300">{a.format}</td>
                            <td className="px-4 py-3 text-zinc-300">{a.impressions.toLocaleString()}</td>
                            <td className="px-4 py-3 text-zinc-300">{a.clicks.toLocaleString()}</td>
                            <td className="px-4 py-3 text-emerald-400 font-medium">{a.conversions.toLocaleString()}</td>
                            <td className="px-4 py-3 font-medium text-white">{formatMoney(a.spent_paise, currency)}</td>
                            <td className="px-4 py-3 text-right">
                              <div className="inline-flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => setEditTarget({ type: 'ad', item: a })}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800"
                                >
                                  <Pencil className="w-3.5 h-3.5" />
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteEntity('ads', a.id, a.name)}
                                  className="p-1.5 rounded-lg text-zinc-400 hover:text-red-400 hover:bg-zinc-800"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </>
          )}

          {section === 'slots' && <LiveAdSlotsDemo onEventTracked={() => loadAll().catch(console.error)} />}
          {section === 'billing' && <BillingView onBalanceUpdated={() => loadAll().catch(console.error)} />}
          {section === 'pixels' && <PixelsView />}
          {section === 'admin' && <AdminReviewView />}
        </div>
      </main>

      {showWizard && (
        <CampaignWizardModal
          businessName={adAccount?.business_name}
          onClose={() => setShowWizard(false)}
          onCreated={() => {
            loadAll().catch(console.error);
          }}
        />
      )}

      {editTarget && (
        <EditEntityModal
          target={editTarget}
          onClose={() => setEditTarget(null)}
          onSaved={() => {
            loadAll().catch(console.error);
          }}
        />
      )}
    </div>
  );
}

export default App;
