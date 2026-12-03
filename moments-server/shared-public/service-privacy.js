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
  const open = (externalVideos = false) => {
    panel.innerHTML = '<h2 id="service-privacy-heading">Your privacy</h2><p>We remember your choices so you can enjoy your gallery without entering them again.</p>' +
      (externalVideos ? '<p>Videos from other websites stay off until you allow them. Playing a video shares information with its provider.</p>' : '') +
      '<p><a href="/legal/privacy">Privacy policy</a> · <a href="/legal/cookies">Cookies</a></p><div class="service-privacy-actions"><button type="button" data-choice="false">' + (externalVideos ? 'Keep videos off' : 'Done') + '</button>' +
      (externalVideos ? '<button type="button" data-choice="true">Allow videos</button>' : '') + '</div>';
    if (!panel.open) panel.showModal();
  };
  document.body.append(panel);
  footer.querySelector('[data-preferences]').addEventListener('click', () => open(!!document.querySelector('[data-action="external-media"], iframe[src*="youtube"], iframe[src*="vimeo"]')));
  window.addEventListener('inmoment:privacy-open', () => open(true));
  panel.addEventListener('click', event => {
    const choice = event.target.closest('[data-choice]');
    if (!choice) return;
    const externalMedia = panel.querySelector('[data-choice="true"]') ? choice.dataset.choice === 'true' : window.inmomentExternalMediaAllowed();
    try { localStorage.setItem(key, JSON.stringify({ version: 1, externalMedia, expires: Date.now() + 180 * 86400000 })); } catch {}
    panel.close();
    window.dispatchEvent(new CustomEvent('inmoment:privacy-changed', { detail: { externalMedia } }));
    footer.querySelector('button').focus();
  });
  // Photo galleries need no video prompt. Ask when a guest chooses an external video.
})();
