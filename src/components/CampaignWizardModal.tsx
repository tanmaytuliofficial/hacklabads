import React, { useState } from 'react';
import { X, Check, Target, Layers, Image as ImageIcon, ExternalLink } from 'lucide-react';
import { apiFetch } from '../api';
import type { CampaignObjective } from '../types';

interface Props {
  businessName?: string;
  onClose: () => void;
  onCreated: () => void;
}

const OBJECTIVES: { id: CampaignObjective; title: string; desc: string }[] = [
  { id: 'TRAFFIC', title: 'Traffic', desc: 'Send visitors to your website, app, or landing page' },
  { id: 'AWARENESS', title: 'Awareness', desc: 'Maximize reach across the HackLab ecosystem' },
  { id: 'ENGAGEMENT', title: 'Engagement', desc: 'Drive signups, registrations, and community activity' },
  { id: 'LEADS', title: 'Leads', desc: 'Collect qualified signups and waitlist leads' },
  { id: 'CONVERSIONS', title: 'Conversions', desc: 'Optimize for Pixel-tracked conversions and installs' },
];

const TECH_TAGS = ['AI/ML', 'React', 'TypeScript', 'Python', 'Rust', 'Cloudflare', 'Web3', 'DevOps', 'Open Source', 'Hackathons'];
const DEV_ROLES = ['Student / Beginner', 'Indie Hacker', 'Full-Stack Dev', 'AI Engineer', 'Founder / CTO'];
const LOCATIONS = ['Global', 'India', 'United States', 'Europe', 'APAC'];
const PLACEMENTS = [
  { id: 'in_feed', label: 'In-Feed Sponsored Card' },
  { id: 'top_banner', label: 'Top Display Banner' },
  { id: 'sidebar_card', label: 'Sidebar Card' },
  { id: 'spotlight_popup', label: 'Spotlight Popup' },
  { id: 'external_sdk', label: 'External Ecosystem SDK' },
];

const TARGET_APPS = [
  { id: 'linksandqr', label: 'HackLab Link & QR' },
  { id: 'settlr', label: 'Settlr' },
  { id: 'hackradar', label: 'HackRadar' },
  { id: 'hacklab-main', label: 'HackLab Main Website' },
];

export const CampaignWizardModal: React.FC<Props> = ({ businessName, onClose, onCreated }) => {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  // Level 1: Campaign (no prefilled dummy names)
  const [campaignName, setCampaignName] = useState('');
  const [objective, setObjective] = useState<CampaignObjective>('TRAFFIC');
  const [dailyBudgetMajor, setDailyBudgetMajor] = useState('');
  const [durationDays, setDurationDays] = useState('7');
  const [couponCode, setCouponCode] = useState('');

  // Level 2: Ad Set
  const [adSetName, setAdSetName] = useState('');
  const [billingEvent, setBillingEvent] = useState<'CLICKS' | 'IMPRESSIONS'>('CLICKS');
  const [bidMajor, setBidMajor] = useState('');
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [selectedRoles, setSelectedRoles] = useState<string[]>([]);
  const [selectedLocations, setSelectedLocations] = useState<string[]>(['Global']);
  const [selectedPlacements, setSelectedPlacements] = useState<string[]>(['in_feed', 'top_banner', 'sidebar_card']);
  const [selectedApps, setSelectedApps] = useState<string[]>(['linksandqr']);

  // Level 3: Ad Creative
  const [adName, setAdName] = useState('');
  const [format, setFormat] = useState<'SPONSORED_CARD' | 'DISPLAY_BANNER' | 'SPOTLIGHT_POPUP'>('SPONSORED_CARD');
  const [headline, setHeadline] = useState('');
  const [primaryText, setPrimaryText] = useState('');
  const [ctaLabel, setCtaLabel] = useState('Learn More');
  const [destinationUrl, setDestinationUrl] = useState('');
  const [mediaUrl, setMediaUrl] = useState('');
  const [badgeText, setBadgeText] = useState('Sponsored');

  const toggleItem = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const validateStep = (targetStep: 1 | 2 | 3): boolean => {
    setError('');
    if (step === 1 && targetStep > 1) {
      if (!campaignName.trim()) {
        setError('Please enter a campaign name.');
        return false;
      }
      if (!dailyBudgetMajor || Number(dailyBudgetMajor) < 100) {
        setError('Daily budget must be at least 100.');
        return false;
      }
      if (!durationDays || Number(durationDays) < 1) {
        setError('Duration must be at least 1 day.');
        return false;
      }
    }
    if (step === 2 && targetStep > 2) {
      if (!adSetName.trim()) {
        setError('Please enter an ad set name.');
        return false;
      }
      if (!bidMajor || Number(bidMajor) < 1) {
        setError('Please enter a valid max bid (minimum 1).');
        return false;
      }
      if (selectedApps.length === 0) {
        setError('Select at least one target HackLab app.');
        return false;
      }
      if (selectedPlacements.length === 0) {
        setError('Select at least one ad placement.');
        return false;
      }
      if (selectedLocations.length === 0) {
        setError('Select at least one target location.');
        return false;
      }
    }
    return true;
  };

  const goToStep = (next: 1 | 2 | 3) => {
    if (next <= step || validateStep(next)) {
      setStep(next);
    }
  };

  const handlePublish = async () => {
    setError('');
    if (!campaignName.trim() || !dailyBudgetMajor || Number(dailyBudgetMajor) < 100) {
      setStep(1);
      setError('Complete campaign name and daily budget (minimum 100).');
      return;
    }
    if (!adSetName.trim() || !bidMajor || Number(bidMajor) < 1 || selectedApps.length === 0 || selectedPlacements.length === 0) {
      setStep(2);
      setError('Complete ad set name, bid, target apps, and placements.');
      return;
    }
    if (!adName.trim() || !headline.trim() || !primaryText.trim() || !destinationUrl.trim()) {
      setError('Please fill in Ad Name, Headline, Primary Text, and Destination URL.');
      return;
    }

    const normalizedUrl = /^https?:\/\//i.test(destinationUrl.trim())
      ? destinationUrl.trim()
      : `https://${destinationUrl.trim()}`;

    setSubmitting(true);
    try {
      const budgetPaise = Math.max(10000, Math.round(Number(dailyBudgetMajor) * 100));
      const bidPaise = Math.max(100, Math.round(Number(bidMajor) * 100));

      const { campaign } = await apiFetch<{ campaign: { id: string } }>('/api/manager/campaigns', {
        method: 'POST',
        body: JSON.stringify({
          name: campaignName.trim(),
          objective,
          dailyBudgetPaise: budgetPaise,
          durationDays: Math.max(1, Number(durationDays) || 7),
          couponCode: couponCode.trim() || undefined,
        }),
      });

      const { adSet } = await apiFetch<{ adSet: { id: string } }>('/api/manager/ad-sets', {
        method: 'POST',
        body: JSON.stringify({
          campaignId: campaign.id,
          name: adSetName.trim(),
          billingEvent,
          bidAmountPaise: bidPaise,
          dailyBudgetPaise: budgetPaise,
          targetingInterests: selectedTags,
          targetingRoles: selectedRoles,
          targetingLocations: selectedLocations,
          placements: selectedPlacements,
          targetApps: selectedApps,
        }),
      });

      await apiFetch('/api/manager/ads', {
        method: 'POST',
        body: JSON.stringify({
          adSetId: adSet.id,
          name: adName.trim(),
          format,
          headline: headline.trim(),
          primaryText: primaryText.trim(),
          description: normalizedUrl,
          ctaLabel: ctaLabel.trim() || 'Learn More',
          destinationUrl: normalizedUrl,
          mediaUrl: mediaUrl.trim(),
          badgeText: badgeText.trim() || 'Sponsored',
        }),
      });

      onCreated();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to publish campaign');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-4xl bg-[#0A0A0F] border border-white/[0.08] rounded-2xl overflow-hidden shadow-[0_24px_80px_rgba(0,0,0,0.85)] flex flex-col max-h-[90vh]">
        <div className="px-6 py-4 border-b border-white/[0.07] flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold text-white">Create Campaign</h2>
            <p className="text-xs text-zinc-400">Configure campaign objective, audience &amp; budget, and creative</p>
          </div>
          <button onClick={onClose} className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/[0.06] transition">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Stepper */}
        <div className="px-6 py-3 bg-[#050507] border-b border-white/[0.07] flex items-center gap-3 text-xs font-medium">
          {[
            { n: 1, label: 'Campaign', icon: Target },
            { n: 2, label: 'Ad Set & Targeting', icon: Layers },
            { n: 3, label: 'Ad Creative', icon: ImageIcon },
          ].map(({ n, label, icon: Icon }) => (
            <button
              key={n}
              type="button"
              onClick={() => goToStep(n as 1 | 2 | 3)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg transition ${
                step === n
                  ? 'bg-[#0066FF] text-white'
                  : step > n
                  ? 'text-emerald-400 bg-emerald-500/10'
                  : 'text-zinc-400 hover:text-zinc-200'
              }`}
            >
              {step > n ? <Check className="w-3.5 h-3.5" /> : <Icon className="w-3.5 h-3.5" />}
              <span>
                {n}. {label}
              </span>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {step === 1 && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-1.5">Campaign Name</label>
                <input
                  value={campaignName}
                  onChange={(e) => setCampaignName(e.target.value)}
                  placeholder="Enter campaign name"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">Campaign Objective</label>
                <div className="grid sm:grid-cols-2 gap-3">
                  {OBJECTIVES.map((obj) => (
                    <button
                      key={obj.id}
                      type="button"
                      onClick={() => setObjective(obj.id)}
                      className={`p-3.5 rounded-xl border text-left transition ${
                        objective === obj.id
                          ? 'bg-[#0078FF]/10 border-[#0078FF] text-white'
                          : 'bg-[#050507] border-white/[0.07] text-zinc-300 hover:border-white/20'
                      }`}
                    >
                      <div className="font-semibold text-sm">{obj.title}</div>
                      <div className="text-xs text-zinc-400 mt-0.5">{obj.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Daily Budget (₹ / $)</label>
                  <input
                    type="number"
                    min={100}
                    value={dailyBudgetMajor}
                    onChange={(e) => setDailyBudgetMajor(e.target.value)}
                    placeholder="e.g. 500"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Duration (Days)</label>
                  <input
                    type="number"
                    min={1}
                    max={365}
                    value={durationDays}
                    onChange={(e) => setDurationDays(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Coupon Code (Optional)</label>
                  <input
                    placeholder="Enter promo code"
                    value={couponCode}
                    onChange={(e) => setCouponCode(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/[0.08] text-sm font-mono uppercase text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
              </div>

              {Number(dailyBudgetMajor) > 0 && Number(bidMajor) > 0 && (
                <div className="p-3.5 rounded-xl bg-[#050507] border border-white/[0.08] grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-zinc-400">Total Cap</div>
                    <div className="font-semibold text-white mt-0.5">
                      ₹{(Number(dailyBudgetMajor) * (Number(durationDays) || 7)).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-400">Est. Daily Delivery</div>
                    <div className="font-semibold text-[#38BDF8] mt-0.5">
                      {billingEvent === 'CLICKS'
                        ? `~${Math.floor(Number(dailyBudgetMajor) / Number(bidMajor)).toLocaleString()} clicks/day`
                        : `~${Math.floor((Number(dailyBudgetMajor) / Number(bidMajor)) * 1000).toLocaleString()} impr/day`}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-400">Est. Total ({durationDays || 7}d)</div>
                    <div className="font-semibold text-emerald-400 mt-0.5">
                      {billingEvent === 'CLICKS'
                        ? `~${(Math.floor(Number(dailyBudgetMajor) / Number(bidMajor)) * (Number(durationDays) || 7)).toLocaleString()} clicks`
                        : `~${(Math.floor((Number(dailyBudgetMajor) / Number(bidMajor)) * 1000) * (Number(durationDays) || 7)).toLocaleString()} impr`}
                    </div>
                  </div>
                </div>
              )}
              {Number(dailyBudgetMajor) > 0 && Number(durationDays) > 0 && (
                <div className="px-4 py-3 rounded-xl bg-[#050507] border border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="text-zinc-400">
                    Total Campaign Cap ({durationDays} days × {Number(dailyBudgetMajor).toLocaleString()}/day):
                  </span>
                  <span className="font-semibold text-white">
                    ₹{(Number(dailyBudgetMajor) * Number(durationDays)).toLocaleString()} max spend
                  </span>
                </div>
              )}
              {couponCode.trim().toUpperCase() === 'DEMO' && (
                <div className="px-3.5 py-2.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-300">
                  Promo code <strong>DEMO</strong> applied — campaign is auto-funded, auto-approved, and goes live immediately.
                </div>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-5">
              <div className="grid sm:grid-cols-3 gap-4">
                <div className="sm:col-span-1">
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Ad Set Name</label>
                  <input
                    value={adSetName}
                    onChange={(e) => setAdSetName(e.target.value)}
                    placeholder="Enter ad set name"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">Billing Event</label>
                  <select
                    value={billingEvent}
                    onChange={(e) => setBillingEvent(e.target.value as 'CLICKS' | 'IMPRESSIONS')}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-[#0078FF]"
                  >
                    <option value="CLICKS">CPC (Cost per Click)</option>
                    <option value="IMPRESSIONS">CPM (Per 1,000 Impressions)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1.5">
                    Max Bid ({billingEvent === 'CLICKS' ? 'CPC' : 'CPM'})
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={bidMajor}
                    onChange={(e) => setBidMajor(e.target.value)}
                    placeholder="e.g. 10"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
              </div>

              {Number(dailyBudgetMajor) > 0 && Number(bidMajor) > 0 && (
                <div className="p-3.5 rounded-xl bg-[#050507] border border-white/[0.08] grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-zinc-400">Total Cap</div>
                    <div className="font-semibold text-white mt-0.5">
                      ₹{(Number(dailyBudgetMajor) * (Number(durationDays) || 7)).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-400">Est. Daily Delivery</div>
                    <div className="font-semibold text-[#38BDF8] mt-0.5">
                      {billingEvent === 'CLICKS'
                        ? `~${Math.floor(Number(dailyBudgetMajor) / Number(bidMajor)).toLocaleString()} clicks/day`
                        : `~${Math.floor((Number(dailyBudgetMajor) / Number(bidMajor)) * 1000).toLocaleString()} impr/day`}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-400">Est. Total ({durationDays || 7}d)</div>
                    <div className="font-semibold text-emerald-400 mt-0.5">
                      {billingEvent === 'CLICKS'
                        ? `~${(Math.floor(Number(dailyBudgetMajor) / Number(bidMajor)) * (Number(durationDays) || 7)).toLocaleString()} clicks`
                        : `~${(Math.floor((Number(dailyBudgetMajor) / Number(bidMajor)) * 1000) * (Number(durationDays) || 7)).toLocaleString()} impr`}
                    </div>
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">Target HackLab Apps (Multi-App Delivery)</label>
                <div className="grid sm:grid-cols-2 gap-2">
                  {TARGET_APPS.map((app) => (
                    <label
                      key={app.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#050507] border border-white/[0.08] cursor-pointer hover:border-white/20 transition"
                    >
                      <input
                        type="checkbox"
                        checked={selectedApps.includes(app.id)}
                        onChange={() => toggleItem(selectedApps, setSelectedApps, app.id)}
                        className="accent-[#0078FF]"
                      />
                      <span className="text-xs text-zinc-200">{app.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">Placements</label>
                <div className="grid sm:grid-cols-2 gap-2">
                  {PLACEMENTS.map((p) => (
                    <label
                      key={p.id}
                      className="flex items-center gap-2.5 p-2.5 rounded-xl bg-[#050507] border border-white/[0.08] cursor-pointer hover:border-white/20 transition"
                    >
                      <input
                        type="checkbox"
                        checked={selectedPlacements.includes(p.id)}
                        onChange={() => toggleItem(selectedPlacements, setSelectedPlacements, p.id)}
                        className="accent-[#0078FF]"
                      />
                      <span className="text-xs text-zinc-200">{p.label}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">Locations</label>
                <div className="flex flex-wrap gap-2">
                  {LOCATIONS.map((loc) => (
                    <button
                      key={loc}
                      type="button"
                      onClick={() => toggleItem(selectedLocations, setSelectedLocations, loc)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                        selectedLocations.includes(loc)
                          ? 'bg-[#0078FF]/15 border-[#0078FF] text-blue-300'
                          : 'bg-[#050507] border-white/[0.08] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {loc}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">Tech Stack &amp; Interest Targeting (Optional)</label>
                <div className="flex flex-wrap gap-2">
                  {TECH_TAGS.map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleItem(selectedTags, setSelectedTags, tag)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                        selectedTags.includes(tag)
                          ? 'bg-[#0078FF]/15 border-[#0078FF] text-blue-300'
                          : 'bg-[#050507] border-white/[0.08] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-zinc-300 mb-2">Developer Roles (Optional)</label>
                <div className="flex flex-wrap gap-2">
                  {DEV_ROLES.map((role) => (
                    <button
                      key={role}
                      type="button"
                      onClick={() => toggleItem(selectedRoles, setSelectedRoles, role)}
                      className={`px-3 py-1.5 rounded-full text-xs font-medium border transition ${
                        selectedRoles.includes(role)
                          ? 'bg-emerald-500/15 border-emerald-500 text-emerald-300'
                          : 'bg-[#050507] border-white/[0.08] text-zinc-400 hover:text-white'
                      }`}
                    >
                      {role}
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="grid md:grid-cols-2 gap-6">
              <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">Ad Name</label>
                    <input
                      value={adName}
                      onChange={(e) => setAdName(e.target.value)}
                      placeholder="Enter ad name"
                      className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">Format</label>
                    <select
                      value={format}
                      onChange={(e) => setFormat(e.target.value as typeof format)}
                      className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white focus:outline-none focus:border-[#0078FF]"
                    >
                      <option value="SPONSORED_CARD">Sponsored Card</option>
                      <option value="DISPLAY_BANNER">Display Banner</option>
                      <option value="SPOTLIGHT_POPUP">Spotlight Popup</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Headline</label>
                  <input
                    value={headline}
                    onChange={(e) => setHeadline(e.target.value)}
                    placeholder="Concise ad headline"
                    className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Primary Text</label>
                  <textarea
                    rows={3}
                    value={primaryText}
                    onChange={(e) => setPrimaryText(e.target.value)}
                    placeholder="Describe your product or offer"
                    className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">CTA Label</label>
                    <input
                      value={ctaLabel}
                      onChange={(e) => setCtaLabel(e.target.value)}
                      placeholder="Learn More"
                      className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-300 mb-1">Badge Text</label>
                    <input
                      value={badgeText}
                      onChange={(e) => setBadgeText(e.target.value)}
                      placeholder="Sponsored"
                      className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Destination URL</label>
                  <input
                    value={destinationUrl}
                    onChange={(e) => setDestinationUrl(e.target.value)}
                    placeholder="https://yourproduct.com"
                    className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-zinc-300 mb-1">Image URL (Optional)</label>
                  <input
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 rounded-xl bg-[#050507] border border-white/[0.08] text-sm text-white placeholder:text-zinc-600 focus:outline-none focus:border-[#0078FF]"
                  />
                </div>
              </div>

              {Number(dailyBudgetMajor) > 0 && Number(bidMajor) > 0 && (
                <div className="p-3.5 rounded-xl bg-[#050507] border border-white/[0.08] grid grid-cols-3 gap-3 text-xs">
                  <div>
                    <div className="text-zinc-400">Total Cap</div>
                    <div className="font-semibold text-white mt-0.5">
                      ₹{(Number(dailyBudgetMajor) * (Number(durationDays) || 7)).toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-400">Est. Daily Delivery</div>
                    <div className="font-semibold text-[#38BDF8] mt-0.5">
                      {billingEvent === 'CLICKS'
                        ? `~${Math.floor(Number(dailyBudgetMajor) / Number(bidMajor)).toLocaleString()} clicks/day`
                        : `~${Math.floor((Number(dailyBudgetMajor) / Number(bidMajor)) * 1000).toLocaleString()} impr/day`}
                    </div>
                  </div>
                  <div>
                    <div className="text-zinc-400">Est. Total ({durationDays || 7}d)</div>
                    <div className="font-semibold text-emerald-400 mt-0.5">
                      {billingEvent === 'CLICKS'
                        ? `~${(Math.floor(Number(dailyBudgetMajor) / Number(bidMajor)) * (Number(durationDays) || 7)).toLocaleString()} clicks`
                        : `~${(Math.floor((Number(dailyBudgetMajor) / Number(bidMajor)) * 1000) * (Number(durationDays) || 7)).toLocaleString()} impr`}
                    </div>
                  </div>
                </div>
              )}

              {/* Live Creative Preview */}
              <div>
                <div className="text-xs font-semibold uppercase tracking-wider text-zinc-400 mb-2">
                  Live Ad Preview
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-[#050507] p-4 space-y-3">
                  <div className="flex items-center justify-between text-xs text-zinc-400">
                    <span className="font-medium text-zinc-200">{businessName || 'Advertiser'}</span>
                    <span className="px-2 py-0.5 rounded-full bg-white/[0.04] border border-white/[0.08]">{badgeText || 'Sponsored'}</span>
                  </div>
                  {mediaUrl && (
                    <img src={mediaUrl} alt="Preview" className="w-full h-36 object-cover rounded-xl border border-white/[0.08]" />
                  )}
                  <div className="text-base font-bold text-white leading-snug">
                    {headline || <span className="text-zinc-600">Ad headline preview</span>}
                  </div>
                  <p className="text-xs text-zinc-300 leading-relaxed">
                    {primaryText || <span className="text-zinc-600">Primary ad copy will appear here.</span>}
                  </p>
                  <div className="pt-2 border-t border-white/[0.07] flex items-center justify-between">
                    <span className="text-[11px] text-zinc-500 truncate max-w-[180px]">
                      {destinationUrl || 'https://...'}
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#0066FF] text-white text-xs font-semibold">
                      {ctaLabel || 'Learn More'}
                      <ExternalLink className="w-3 h-3" />
                    </span>
                  </div>
                </div>
                {couponCode.trim().toUpperCase() !== 'DEMO' && (
                  <p className="text-[11px] text-zinc-400 mt-3">
                    Ads enter <strong>Pending Review</strong> upon publishing and begin serving once approved.
                  </p>
                )}
              </div>
            </div>
          )}

          {error && <div className="p-3 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">{error}</div>}
        </div>

        <div className="px-6 py-4 border-t border-white/[0.07] flex items-center justify-between bg-[#050507]">
          <button
            type="button"
            onClick={() => (step > 1 ? setStep((step - 1) as 1 | 2) : onClose())}
            className="px-4 py-2 rounded-xl border border-white/[0.1] text-sm text-zinc-300 hover:text-white transition"
          >
            {step > 1 ? 'Back' : 'Cancel'}
          </button>
          {step < 3 ? (
            <button
              type="button"
              onClick={() => goToStep((step + 1) as 2 | 3)}
              className="px-5 py-2 rounded-xl bg-[#0066FF] hover:bg-[#1a75ff] text-white text-sm font-semibold transition"
            >
              Continue
            </button>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handlePublish}
              className="px-5 py-2 rounded-xl bg-[#0066FF] hover:bg-[#1a75ff] text-white text-sm font-semibold disabled:opacity-50 transition"
            >
              {submitting ? 'Publishing...' : 'Publish Campaign'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
