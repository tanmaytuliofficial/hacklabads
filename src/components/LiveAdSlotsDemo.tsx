import React, { useEffect, useState } from 'react';
import { RefreshCw, ExternalLink, Code2, Sparkles, X, CheckCircle2, Zap } from 'lucide-react';
import { apiFetch } from '../api';
import type { ServedAd } from '../types';

interface Props {
  onEventTracked?: () => void;
}

export const LiveAdSlotsDemo: React.FC<Props> = ({ onEventTracked }) => {
  const [viewerTags, setViewerTags] = useState('AI/ML,Python,React,Hackathons');
  const [viewerRole, setViewerRole] = useState('Indie Hacker');
  const [viewerLocation, setViewerLocation] = useState('India');
  const [bannerAd, setBannerAd] = useState<ServedAd | null>(null);
  const [feedAd, setFeedAd] = useState<ServedAd | null>(null);
  const [spotlightAd, setSpotlightAd] = useState<ServedAd | null>(null);
  const [showSpotlight, setShowSpotlight] = useState(false);
  const [eventLog, setEventLog] = useState<string>('');
  const [lastClickedAd, setLastClickedAd] = useState<ServedAd | null>(null);

  const runAuction = async () => {
    const tags = viewerTags
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    const [b, f, s] = await Promise.all([
      apiFetch<{ ads: ServedAd[] }>('/api/serve', {
        method: 'POST',
        body: JSON.stringify({ placement: 'top_banner', tags, role: viewerRole, location: viewerLocation, appId: 'linksandqr' }),
      }),
      apiFetch<{ ads: ServedAd[] }>('/api/serve', {
        method: 'POST',
        body: JSON.stringify({ placement: 'in_feed', tags, role: viewerRole, location: viewerLocation, appId: 'linksandqr' }),
      }),
      apiFetch<{ ads: ServedAd[] }>('/api/serve', {
        method: 'POST',
        body: JSON.stringify({ placement: 'spotlight_popup', tags, role: viewerRole, location: viewerLocation, appId: 'linksandqr' }),
      }),
    ]);

    setBannerAd(b.ads[0] ?? null);
    setFeedAd(f.ads[0] ?? null);
    setSpotlightAd(s.ads[0] ?? null);
    onEventTracked?.();
  };

  useEffect(() => {
    runAuction().catch(console.error);
  }, []);

  const trackClick = async (ad: ServedAd) => {
    const res = await apiFetch<{ ok: boolean; chargedPaise: number }>('/api/track/click', {
      method: 'POST',
      body: JSON.stringify({
        adId: ad.adId,
        impressionId: ad.impressionId,
        placement: ad.placement,
        appId: 'linksandqr',
      }),
    });
    setLastClickedAd(ad);
    setEventLog(`Click tracked on "${ad.headline}" — CPC charged: ₹${(res.chargedPaise / 100).toFixed(2)} (hlclid: ${ad.impressionId})`);
    onEventTracked?.();
  };

  const simulateConversion = async () => {
    const targetAd = lastClickedAd || feedAd || bannerAd;
    if (!targetAd) return;
    await apiFetch('/api/pixel/collect', {
      method: 'POST',
      body: JSON.stringify({
        pixelId: 'HL-PX-904210',
        eventName: 'SignUp',
        hlclid: targetAd.impressionId,
        url: targetAd.destinationUrl,
        valuePaise: 0,
      }),
    });
    setEventLog(`Pixel Conversion (SignUp) attributed to "${targetAd.headline}" via hlclid=${targetAd.impressionId}`);
    onEventTracked?.();
  };

  const sdkSnippet = `<div data-hacklab-ad data-placement="in_feed" data-tags="${viewerTags}" data-role="${viewerRole}"></div>
<script src="${window.location.origin}/sdk/hacklab-ads.js" data-app-id="hacklab-main" async></script>`;

  return (
    <div className="space-y-6">
      {/* Auction Simulator Controls */}
      <div className="p-5 rounded-xl bg-white border border-slate-200 flex flex-wrap items-end gap-4">
        <div className="flex-1 min-w-[200px]">
          <label className="block text-xs text-slate-500 mb-1">Simulated Developer Interests</label>
          <input
            value={viewerTags}
            onChange={(e) => setViewerTags(e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
          />
        </div>
        <div className="w-44">
          <label className="block text-xs text-slate-500 mb-1">Builder Role</label>
          <select
            value={viewerRole}
            onChange={(e) => setViewerRole(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
          >
            <option>AI Engineer</option>
            <option>Full-Stack Dev</option>
            <option>Indie Hacker</option>
            <option>Student / Beginner</option>
            <option>Founder / CTO</option>
          </select>
        </div>
        <div className="w-36">
          <label className="block text-xs text-slate-500 mb-1">Location</label>
          <select
            value={viewerLocation}
            onChange={(e) => setViewerLocation(e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
          >
            <option>India</option>
            <option>Global</option>
            <option>US</option>
            <option>Europe</option>
          </select>
        </div>
        <button
          type="button"
          onClick={runAuction}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-[#0A7CFF] hover:bg-blue-500 text-slate-900 text-sm font-semibold"
        >
          <RefreshCw className="w-4 h-4" />
          Re-run Auction
        </button>
        {spotlightAd && (
          <button
            type="button"
            onClick={() => setShowSpotlight(true)}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 hover:bg-amber-500/25 text-amber-700 text-sm font-medium"
          >
            <Sparkles className="w-4 h-4" />
            Trigger Spotlight Popup
          </button>
        )}
      </div>

      {eventLog && (
        <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-700 flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            {eventLog}
          </span>
          <button
            type="button"
            onClick={simulateConversion}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold"
          >
            <Zap className="w-3.5 h-3.5" />
            Simulate Pixel Conversion
          </button>
        </div>
      )}

      {/* Placement 1: Top Display Banner */}
      <div className="space-y-2">
        <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
          Placement 1: Top Leaderboard Display Banner (<code>top_banner</code>)
        </div>
        {bannerAd ? (
          <div className="p-4 rounded-xl bg-gradient-to-r from-blue-950/60 via-zinc-900 to-indigo-950/50 border border-blue-500/30 flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[11px] text-[#0066E0]">
                <span className="px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30">{bannerAd.badgeText}</span>
                <span>{bannerAd.advertiser}</span>
              </div>
              <div className="text-base font-bold text-slate-900">{bannerAd.headline}</div>
              <div className="text-xs text-slate-700">{bannerAd.primaryText}</div>
            </div>
            <a
              href={bannerAd.destinationUrl}
              target="_blank"
              rel="noreferrer"
              onClick={() => trackClick(bannerAd)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A7CFF] hover:bg-blue-500 text-slate-900 text-xs font-semibold"
            >
              {bannerAd.ctaLabel}
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          </div>
        ) : (
          <div className="p-4 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
            No eligible ad won the top_banner auction.
          </div>
        )}
      </div>

      {/* Placement 2: In-Feed Sponsored Card + Placement 3: External SDK */}
      <div className="grid lg:grid-cols-2 gap-6">
        <div className="space-y-2">
          <div className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Placement 2: In-Feed Sponsored Card (<code>in_feed</code>)
          </div>
          {feedAd ? (
            <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
              {feedAd.mediaUrl && (
                <img src={feedAd.mediaUrl} alt={feedAd.headline} className="w-full h-44 object-cover" />
              )}
              <div className="p-5 space-y-3">
                <div className="flex items-center justify-between text-xs text-slate-500">
                  <span className="font-medium text-slate-800">{feedAd.advertiser}</span>
                  <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700">{feedAd.badgeText}</span>
                </div>
                <div className="text-lg font-bold text-slate-900">{feedAd.headline}</div>
                <p className="text-xs text-slate-700 leading-relaxed">{feedAd.primaryText}</p>
                <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                  <span className="text-[11px] font-mono text-slate-500">imp: {feedAd.impressionId}</span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => trackClick(feedAd)}
                      className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs text-slate-700 hover:text-slate-950"
                    >
                      Test Click
                    </button>
                    <a
                      href={feedAd.destinationUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => trackClick(feedAd)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-lg bg-[#0A7CFF] hover:bg-blue-500 text-slate-900 text-xs font-semibold"
                    >
                      {feedAd.ctaLabel}
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  </div>
                </div>
              </div>
            </div>
          ) : (
            <div className="p-6 rounded-xl border border-dashed border-slate-200 text-xs text-slate-500">
              No eligible ad won the in_feed auction.
            </div>
          )}
        </div>

        {/* External Embed SDK */}
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-500">
            <Code2 className="w-4 h-4 text-[#4da3ff]" />
            Placement 3: External HackLab App Embed SDK
          </div>
          <div className="p-5 rounded-xl bg-white border border-slate-200 space-y-3">
            <p className="text-xs text-slate-700 leading-relaxed">
              Drop these 2 lines into <strong>hacklabwebsite</strong> or any partner HackLab app to render live
              targeted ads and automatically track impressions & CPC clicks:
            </p>
            <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-[#0066E0] overflow-x-auto font-mono">
              {sdkSnippet}
            </pre>
            <button
              type="button"
              onClick={simulateConversion}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600/20 border border-emerald-500/30 hover:bg-emerald-600/30 text-emerald-700 text-xs font-semibold"
            >
              <Zap className="w-3.5 h-3.5" />
              Simulate Pixel Conversion on Served Ad
            </button>
          </div>
        </div>
      </div>

      {/* Placement 4: Spotlight Popup Modal */}
      {showSpotlight && spotlightAd && (
        <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="w-full max-w-md rounded-2xl bg-white border border-blue-500/40 overflow-hidden shadow-2xl">
            {spotlightAd.mediaUrl && (
              <img src={spotlightAd.mediaUrl} alt={spotlightAd.headline} className="w-full h-44 object-cover" />
            )}
            <div className="p-6 space-y-3">
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-700 text-xs font-medium">
                  {spotlightAd.badgeText}
                </span>
                <button onClick={() => setShowSpotlight(false)} className="text-slate-500 hover:text-slate-950">
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="text-lg font-bold text-slate-900">{spotlightAd.headline}</div>
              <p className="text-xs text-slate-700 leading-relaxed">{spotlightAd.primaryText}</p>
              <div className="pt-2 flex justify-end gap-2">
                <button
                  onClick={() => setShowSpotlight(false)}
                  className="px-4 py-2 rounded-xl border border-slate-300 text-xs text-slate-700"
                >
                  Dismiss
                </button>
                <a
                  href={spotlightAd.destinationUrl}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => {
                    trackClick(spotlightAd);
                    setShowSpotlight(false);
                  }}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0A7CFF] hover:bg-blue-500 text-slate-900 text-xs font-semibold"
                >
                  {spotlightAd.ctaLabel}
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
