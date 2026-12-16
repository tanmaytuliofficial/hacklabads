import React, { useEffect, useState } from 'react';
import { Activity, Copy, Check, Send } from 'lucide-react';
import { apiFetch } from '../api';
import type { Pixel, PixelEvent } from '../types';

export const PixelsView: React.FC = () => {
  const [pixels, setPixels] = useState<Pixel[]>([]);
  const [events, setEvents] = useState<PixelEvent[]>([]);
  const [copied, setCopied] = useState(false);
  const [testStatus, setTestStatus] = useState('');

  const load = async () => {
    const res = await apiFetch<{ pixels: Pixel[]; events: PixelEvent[] }>('/api/pixels');
    setPixels(res.pixels);
    setEvents(res.events);
  };

  useEffect(() => {
    load().catch(console.error);
  }, []);

  const primaryPixel = pixels[0];
  const snippet = primaryPixel
    ? `<script>
  window.hacklabPixel = function(eventName, valuePaise) {
    var hlclid = new URLSearchParams(location.search).get('hlclid') || '';
    fetch('${window.location.origin}/api/pixel/collect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pixelId: '${primaryPixel.id}',
        eventName: eventName || 'PageView',
        hlclid: hlclid,
        url: location.href,
        valuePaise: valuePaise || 0
      })
    });
  };
  hacklabPixel('PageView');
</script>`
    : '';

  const sendTestEvent = async () => {
    if (!primaryPixel) return;
    await apiFetch('/api/pixel/collect', {
      method: 'POST',
      body: JSON.stringify({
        pixelId: primaryPixel.id,
        eventName: 'SignUp',
        url: 'https://devcloud.io/signup',
        valuePaise: 0,
      }),
    });
    setTestStatus('Test SignUp event recorded!');
    await load();
  };

  return (
    <div className="space-y-6">
      {primaryPixel && (
        <div className="p-6 rounded-2xl bg-white border border-slate-200 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <div className="flex items-center gap-2">
                <Activity className="w-5 h-5 text-[#0066E0]" />
                <h3 className="text-base font-semibold text-slate-900">{primaryPixel.name}</h3>
                <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-xs font-mono text-[#0066E0]">
                  {primaryPixel.id}
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Install this snippet on your landing page to attribute conversions from <code>?hlclid=...</code> clicks.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={sendTestEvent}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-zinc-700 text-xs font-medium text-slate-900"
              >
                <Send className="w-3.5 h-3.5" />
                Fire Test Event
              </button>
              <button
                type="button"
                onClick={() => {
                  navigator.clipboard.writeText(snippet);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 1800);
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-xs font-semibold text-white"
              >
                {copied ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copied ? 'Copied' : 'Copy Snippet'}
              </button>
            </div>
          </div>

          {testStatus && <div className="text-xs text-emerald-600">{testStatus}</div>}

          <pre className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 overflow-x-auto font-mono">
            {snippet}
          </pre>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 text-sm font-semibold text-slate-900">
          Recent Pixel Events ({events.length})
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 text-slate-500 border-b border-slate-200">
              <tr>
                <th className="px-5 py-3">Event</th>
                <th className="px-5 py-3">URL</th>
                <th className="px-5 py-3">Attribution (hlclid)</th>
                <th className="px-5 py-3">Timestamp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {events.length === 0 ? (
                <tr>
                  <td colSpan={4} className="px-5 py-8 text-center text-slate-500">
                    No pixel events yet. Click "Fire Test Event" above to verify tracking.
                  </td>
                </tr>
              ) : (
                events.map((ev) => (
                  <tr key={ev.id} className="hover:bg-slate-100/30">
                    <td className="px-5 py-3 font-semibold text-emerald-600">{ev.event_name}</td>
                    <td className="px-5 py-3 text-slate-700 truncate max-w-xs">{ev.url || '—'}</td>
                    <td className="px-5 py-3 font-mono text-slate-500">{ev.hlclid || 'Organic / Direct'}</td>
                    <td className="px-5 py-3 text-slate-500">{new Date(ev.created_at).toLocaleString()}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
