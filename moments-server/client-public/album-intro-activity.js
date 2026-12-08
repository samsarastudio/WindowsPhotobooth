// No persistent tracking identifier; one random reference per displayed popup.
export function popupActivity(collection, preview) {
  const id = globalThis.crypto?.randomUUID?.();
  const started = Date.now();
  const width = globalThis.innerWidth || 0;
  let finished = false;
  return action => {
    if (!id || typeof window === 'undefined' || finished) return;
    if (action !== 'opened') finished = true;
    const ua = navigator.userAgent || '';
    const browser = /Edg/i.test(ua) ? 'Edge' : /Firefox|FxiOS/i.test(ua) ? 'Firefox' : /Chrome|CriOS/i.test(ua) ? 'Chrome' : /Safari/i.test(ua) ? 'Safari' : 'Other';
    const platform = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1) ? 'iOS / iPadOS' : /Android/i.test(ua) ? 'Android' : /Windows/i.test(ua) ? 'Windows' : /Mac/i.test(ua) ? 'macOS' : /Linux/i.test(ua) ? 'Linux' : 'Other';
    fetch('/api/albums/' + encodeURIComponent(collection.slug) + '/popup-activity', {
      method: 'POST', keepalive: true, headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({id, action, source: preview ? 'preview' : 'automatic',
        device: width <= 600 ? 'Mobile' : width <= 1024 ? 'Tablet' : 'Desktop',
        browser, platform, seconds: Math.min(3600, Math.round((Date.now() - started) / 1000))})
    }).catch(() => {}); // Tracking failure must never interrupt gallery browsing.
  };
}
