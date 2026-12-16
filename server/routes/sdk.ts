import type { Express } from 'express';

export function registerSdkRoute(app: Express): void {
  app.get('/sdk/hacklab-ads.js', (req, res) => {
    const origin = `${req.protocol}://${req.get('host')}`;
    res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=60');
    res.send(`(function () {
  var scriptEl = document.currentScript;
  var appId = (scriptEl && scriptEl.getAttribute('data-app-id')) || 'hacklab-partner';
  var apiBase = '${origin}';

  function renderSlot(el) {
    var placement = el.getAttribute('data-placement') || 'in_feed';
    var tags = el.getAttribute('data-tags') || 'react,ai/ml';
    var role = el.getAttribute('data-role') || '';

    fetch(apiBase + '/api/serve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ placement: placement, tags: tags, role: role, appId: appId, limit: 1 })
    })
      .then(function (r) { return r.json(); })
      .then(function (data) {
        if (!data.ads || !data.ads.length) return;
        var ad = data.ads[0];
        el.innerHTML =
          '<div style="font-family:system-ui,-apple-system,sans-serif;border:1px solid #27272a;background:#09090b;color:#f4f4f5;border-radius:12px;padding:14px;max-width:460px;">' +
            '<div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:#a1a1aa;margin-bottom:8px;">' +
              '<span>' + ad.advertiser + '</span>' +
              '<span style="background:#18181b;border:1px solid #27272a;padding:2px 8px;border-radius:999px;">' + ad.badgeText + '</span>' +
            '</div>' +
            '<div style="font-weight:700;font-size:15px;margin-bottom:6px;color:#ffffff;">' + ad.headline + '</div>' +
            '<div style="font-size:13px;color:#d4d4d8;margin-bottom:12px;line-height:1.45;">' + ad.primaryText + '</div>' +
            '<a href="' + ad.destinationUrl + '" target="_blank" rel="noopener noreferrer" data-hl-cta="1" ' +
               'style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;font-size:13px;font-weight:600;padding:8px 14px;border-radius:8px;">' +
              ad.ctaLabel +
            '</a>' +
          '</div>';

        var cta = el.querySelector('[data-hl-cta]');
        if (cta) {
          cta.addEventListener('click', function () {
            fetch(apiBase + '/api/track/click', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({ adId: ad.adId, impressionId: ad.impressionId, placement: placement, appId: appId }),
              keepalive: true
            });
          });
        }
      })
      .catch(function () {});
  }

  function init() {
    var slots = document.querySelectorAll('[data-hacklab-ad]');
    for (var i = 0; i < slots.length; i++) renderSlot(slots[i]);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();`);
  });
}
