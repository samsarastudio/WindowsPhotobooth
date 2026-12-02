(() => {
  const key = 'inmoment.privacy.v1';
  const read = () => {
    try {
      const value = JSON.parse(localStorage.getItem(key));
      return value?.version === 1 && value.expires > Date.now() ? value : null;
    } catch { return null; }
  };
  window.inmomentExternalMediaAllowed = () => read()?.externalMedia === true;
  // Public walls and signage remain presentation-only. QR downloads are not intercepted.
  if (/^\/(wall|signage|admin|host|tablet)(\/|\.|$)/.test(location.pathname)) return;
  const footer = document.createElement('footer');
  footer.className = 'service-legal-footer';
  footer.innerHTML = '<nav aria-label="InMoment policies"><a href="/legal/privacy">Privacy</a><a href="/legal/terms">Terms</a><a href="/legal/refunds">Purchases & refunds</a><a href="/legal/cookies">Cookies</a><a href="/legal/business">Business details</a><a href="/legal/deletion">Request data deletion</a><button type="button" data-preferences>Privacy preferences</button></nav>';
  document.body.append(footer);
  const panel = document.createElement('dialog');
  panel.className = 'service-privacy-panel';
  panel.setAttribute('aria-labelledby', 'service-privacy-heading');
  panel.innerHTML = '<h2 id="service-privacy-heading">Your privacy choices</h2><p>Essential storage supports access, security and remembered choices. External videos are optional and may share device information with their provider. Photograph viewing and downloads work without them.</p><p><a href="/legal/cookies">Read the cookie policy</a></p><div class="service-privacy-actions"><button type="button" data-choice="false">Essential only</button><button type="button" data-choice="true">Allow external videos</button></div>';
  document.body.append(panel);
  const open = () => { if (!panel.open) panel.showModal(); };
  footer.querySelector('[data-preferences]').addEventListener('click', open);
  window.addEventListener('inmoment:privacy-open', open);
  panel.addEventListener('click', event => {
    const choice = event.target.closest('[data-choice]');
    if (!choice) return;
    const externalMedia = choice.dataset.choice === 'true';
    try { localStorage.setItem(key, JSON.stringify({ version: 1, externalMedia, expires: Date.now() + 180 * 86400000 })); } catch {}
    panel.close();
    window.dispatchEvent(new CustomEvent('inmoment:privacy-changed', { detail: { externalMedia } }));
    footer.querySelector('button').focus();
  });
  // No blocking first-visit prompt on direct-delivery routes.
  if (!read() && !/^\/(q|download|qr-scan)(\/|\.|$)/.test(location.pathname)) {
    const notice = document.createElement('aside');
    notice.className = 'service-cookie-notice';
    notice.setAttribute('aria-label', 'Privacy choices');
    notice.innerHTML = '<p>Optional external videos are off. Essential storage keeps this service working.</p><button type="button">Privacy preferences</button><button type="button">Essential only</button>';
    document.body.append(notice);
    const [preferences, reject] = notice.querySelectorAll('button');
    preferences.onclick = open;
    reject.onclick = () => panel.querySelector('[data-choice="false"]').click();
    window.addEventListener('inmoment:privacy-changed', () => notice.remove(), { once: true });
  }
})();
