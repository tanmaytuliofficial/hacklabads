import React, { useState } from 'react';
import { formatMoney } from '../api';
import type { DailyMetric } from '../types';

interface Props {
  series: DailyMetric[];
  currency: 'INR' | 'USD';
}

export const PerformanceChart: React.FC<Props> = ({ series, currency }) => {
  const [metric, setMetric] = useState<'impressions' | 'clicks' | 'spent_paise'>('impressions');

  if (!series || series.length === 0) {
    return null;
  }

  const values = series.map((d) => Number(d[metric] || 0));
  const maxVal = Math.max(1, ...values);

  return (
    <div className="p-5 rounded-xl bg-white border border-slate-200 shadow-xs">
      <div className="flex flex-wrap items-center justify-between gap-3 mb-4">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">7-Day Delivery Performance</h3>
          <p className="text-xs text-slate-500">Live time-series from HackLab Ad Engine</p>
        </div>
        <div className="inline-flex p-1 rounded-lg bg-slate-100 border border-slate-200 text-xs">
          {[
            { id: 'impressions', label: 'Impressions' },
            { id: 'clicks', label: 'Clicks' },
            { id: 'spent_paise', label: 'Spend' },
          ].map((m) => (
            <button
              key={m.id}
              type="button"
              onClick={() => setMetric(m.id as typeof metric)}
              className={`px-3 py-1 rounded-md font-medium transition ${
                metric === m.id ? 'bg-white text-slate-950 shadow-xs' : 'text-slate-600 hover:text-slate-950'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
        {series.map((d) => {
          const val = Number(d[metric] || 0);
          const pct = Math.max(6, Math.round((val / maxVal) * 100));
          const label =
            metric === 'spent_paise' ? formatMoney(val, currency) : val.toLocaleString();
          return (
            <div key={d.day} className="flex flex-col items-center gap-1.5 h-full justify-end group">
              <div className="text-[10px] text-slate-500 opacity-0 group-hover:opacity-100 transition truncate max-w-full">
                {label}
              </div>
              <div className="w-full max-w-[42px] bg-slate-100 rounded-t-md h-24 flex items-end overflow-hidden border border-slate-200/80">
                <div
                  style={{ height: `${pct}%` }}
                  className="w-full bg-gradient-to-t from-[#0066FF] to-[#3898FF] rounded-t-sm transition-all duration-300"
                />
              </div>
              <div className="text-[10px] text-slate-500 font-mono">{d.day.slice(5)}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
