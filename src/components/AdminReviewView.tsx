import React, { useEffect, useState } from 'react';
import { ShieldCheck, CheckCircle, XCircle, ExternalLink } from 'lucide-react';
import { apiFetch } from '../api';
import type { Ad } from '../types';

export const AdminReviewView: React.FC = () => {
  const [ads, setAds] = useState<Ad[]>([]);
  const [reasons, setReasons] = useState<Record<string, string>>({});

  const load = async () => {
    const res = await apiFetch<{ ads: Ad[] }>('/api/admin/review-queue');
    setAds(res.ads);
  };

  useEffect(() => {
    load().catch(console.error);
  }, []);

  const decide = async (adId: string, decision: 'APPROVED' | 'REJECTED') => {
    await apiFetch(`/api/admin/ads/${adId}/review`, {
      method: 'POST',
      body: JSON.stringify({
        decision,
        rejectionReason: reasons[adId] || 'Violates HackLab community ad guidelines',
      }),
    });
    await load();
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center gap-2.5">
        <ShieldCheck className="w-5 h-5 text-emerald-600" />
        <div>
          <h3 className="text-base font-semibold text-slate-900">HackLab Ad Policy & Review Queue</h3>
          <p className="text-xs text-slate-500">Approve or reject submitted creatives before they enter the live auction.</p>
        </div>
      </div>

      <div className="grid gap-4">
        {ads.map((ad) => (
          <div
            key={ad.id}
            className="p-5 rounded-2xl bg-white border border-slate-200 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
          >
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span
                  className={`px-2.5 py-0.5 rounded-full font-semibold ${
                    ad.review_status === 'APPROVED'
                      ? 'bg-emerald-500/15 text-emerald-600'
                      : ad.review_status === 'REJECTED'
                        ? 'bg-red-500/15 text-red-400'
                        : 'bg-amber-500/15 text-amber-700'
                  }`}
                >
                  {ad.review_status}
                </span>
                <span className="text-slate-500">Advertiser: <strong className="text-slate-800">{ad.business_name}</strong></span>
                <span className="text-slate-500">· Format: {ad.format}</span>
              </div>
              <div className="text-base font-bold text-slate-900">{ad.headline}</div>
              <p className="text-xs text-slate-700">{ad.primary_text}</p>
              <a
                href={ad.destination_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1 text-xs text-[#0066E0] hover:underline"
              >
                {ad.destination_url}
                <ExternalLink className="w-3 h-3" />
              </a>
              {ad.rejection_reason && (
                <div className="text-xs text-red-400">Rejection reason: {ad.rejection_reason}</div>
              )}
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 shrink-0">
              <input
                value={reasons[ad.id] || ''}
                onChange={(e) => setReasons((prev) => ({ ...prev, [ad.id]: e.target.value }))}
                placeholder="Rejection reason (optional)"
                className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-900"
              />
              <button
                type="button"
                onClick={() => decide(ad.id, 'APPROVED')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
              >
                <CheckCircle className="w-4 h-4" />
                Approve
              </button>
              <button
                type="button"
                onClick={() => decide(ad.id, 'REJECTED')}
                className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-xl bg-red-600/20 hover:bg-red-600/30 border border-red-500/30 text-red-700 text-xs font-semibold"
              >
                <XCircle className="w-4 h-4" />
                Reject
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
