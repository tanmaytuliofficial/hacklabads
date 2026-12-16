import React, { useState } from 'react';
import { X } from 'lucide-react';
import { apiFetch } from '../api';
import type { Ad, AdSet, Campaign } from '../types';

export type EditTarget =
  | { type: 'campaign'; item: Campaign }
  | { type: 'ad_set'; item: AdSet }
  | { type: 'ad'; item: Ad };

interface Props {
  target: EditTarget;
  onClose: () => void;
  onSaved: () => void;
}

export const EditEntityModal: React.FC<Props> = ({ target, onClose, onSaved }) => {
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  // Campaign fields
  const [cmpName, setCmpName] = useState(target.type === 'campaign' ? target.item.name : '');
  const [cmpBudget, setCmpBudget] = useState(
    target.type === 'campaign' ? String(Math.round(target.item.daily_budget_paise / 100)) : '500'
  );

  // Ad Set fields
  const [setName, setSetName] = useState(target.type === 'ad_set' ? target.item.name : '');
  const [setBilling, setSetBilling] = useState<'CLICKS' | 'IMPRESSIONS'>(
    target.type === 'ad_set' ? target.item.billing_event : 'CLICKS'
  );
  const [setBid, setSetBid] = useState(
    target.type === 'ad_set' ? String(Math.round(target.item.bid_amount_paise / 100)) : '10'
  );
  const [setBudget, setSetBudget] = useState(
    target.type === 'ad_set' ? String(Math.round(target.item.daily_budget_paise / 100)) : '500'
  );

  // Ad fields
  const [adName, setAdName] = useState(target.type === 'ad' ? target.item.name : '');
  const [adHeadline, setAdHeadline] = useState(target.type === 'ad' ? target.item.headline : '');
  const [adPrimary, setAdPrimary] = useState(target.type === 'ad' ? target.item.primary_text : '');
  const [adCta, setAdCta] = useState(target.type === 'ad' ? target.item.cta_label : '');
  const [adUrl, setAdUrl] = useState(target.type === 'ad' ? target.item.destination_url : '');

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (target.type === 'campaign') {
        await apiFetch(`/api/manager/campaigns/${target.item.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: cmpName,
            dailyBudgetPaise: Math.max(10000, Math.round(Number(cmpBudget) * 100)),
          }),
        });
      } else if (target.type === 'ad_set') {
        await apiFetch(`/api/manager/ad-sets/${target.item.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: setName,
            billingEvent: setBilling,
            bidAmountPaise: Math.max(100, Math.round(Number(setBid) * 100)),
            dailyBudgetPaise: Math.max(10000, Math.round(Number(setBudget) * 100)),
          }),
        });
      } else {
        await apiFetch(`/api/manager/ads/${target.item.id}`, {
          method: 'PATCH',
          body: JSON.stringify({
            name: adName,
            headline: adHeadline,
            primaryText: adPrimary,
            ctaLabel: adCta,
            destinationUrl: adUrl,
          }),
        });
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save changes');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4">
      <form onSubmit={save} className="w-full max-w-lg bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-2xl">
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
          <h3 className="text-base font-bold text-slate-900">
            Edit {target.type === 'campaign' ? 'Campaign' : target.type === 'ad_set' ? 'Ad Set' : 'Ad Creative'}
          </h3>
          <button type="button" onClick={onClose} className="p-1.5 rounded-lg text-slate-500 hover:text-slate-950">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4">
          {target.type === 'campaign' && (
            <>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Campaign Name</label>
                <input
                  required
                  value={cmpName}
                  onChange={(e) => setCmpName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Daily Budget (₹ / $)</label>
                <input
                  type="number"
                  min={100}
                  required
                  value={cmpBudget}
                  onChange={(e) => setCmpBudget(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
            </>
          )}

          {target.type === 'ad_set' && (
            <>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Ad Set Name</label>
                <input
                  required
                  value={setName}
                  onChange={(e) => setSetName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Billing</label>
                  <select
                    value={setBilling}
                    onChange={(e) => setSetBilling(e.target.value as 'CLICKS' | 'IMPRESSIONS')}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  >
                    <option value="CLICKS">CPC</option>
                    <option value="IMPRESSIONS">CPM</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Bid</label>
                  <input
                    type="number"
                    min={1}
                    required
                    value={setBid}
                    onChange={(e) => setSetBid(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Daily Budget</label>
                  <input
                    type="number"
                    min={100}
                    required
                    value={setBudget}
                    onChange={(e) => setSetBudget(e.target.value)}
                    className="w-full px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>
            </>
          )}

          {target.type === 'ad' && (
            <>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Ad Name</label>
                <input
                  required
                  value={adName}
                  onChange={(e) => setAdName(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Headline</label>
                <input
                  required
                  value={adHeadline}
                  onChange={(e) => setAdHeadline(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-500 mb-1">Primary Text</label>
                <textarea
                  rows={3}
                  required
                  value={adPrimary}
                  onChange={(e) => setAdPrimary(e.target.value)}
                  className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-500 mb-1">CTA Label</label>
                  <input
                    required
                    value={adCta}
                    onChange={(e) => setAdCta(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
                <div>
                  <label className="block text-xs text-slate-500 mb-1">Destination URL</label>
                  <input
                    required
                    value={adUrl}
                    onChange={(e) => setAdUrl(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-sm text-slate-900"
                  />
                </div>
              </div>
              <p className="text-[11px] text-amber-600/90">
                Editing creative text or destination URL sends the ad back to Pending Review.
              </p>
            </>
          )}

          {error && <div className="p-2.5 rounded-xl bg-red-500/10 border border-red-500/30 text-xs text-red-400">{error}</div>}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 flex justify-end gap-2 bg-slate-50">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl border border-slate-300 text-xs text-slate-700">
            Cancel
          </button>
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-xl bg-[#0A7CFF] hover:bg-blue-500 text-slate-900 text-xs font-semibold disabled:opacity-50"
          >
            {saving ? 'Saving...' : 'Publish Changes'}
          </button>
        </div>
      </form>
    </div>
  );
};
