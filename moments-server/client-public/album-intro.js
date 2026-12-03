export function albumIntroEligible(collection, preview, search = '') {
  const params = new URLSearchParams(search);
  return !!collection?.settings?.albumsEnabled && !preview && (!collection.preview || params.get('album-intro') === '1') && !params.has('photo');
}
const shown = new Set();
export function scheduleAlbumIntro(collection, preview) {
  if (!albumIntroEligible(collection, preview, location.search)) return;
  const key = 'inmoment.album-intro.v1.' + (collection.id || collection.slug);
  const force = new URLSearchParams(location.search).get('album-intro') === '1';
  if (shown.has(key)) return;
  try { if (!force && localStorage.getItem(key)) return; } catch {}
  shown.add(key);
  // Give the gallery time to settle; never interrupt an open photo or another dialog.
  let timer;
  const attempt = () => {
    if (document.hidden || document.querySelector('dialog[open]')) { timer = setTimeout(attempt, 1000); return; }
    const prior = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'album-intro-popup';
    dialog.setAttribute('aria-labelledby', 'album-intro-title');
    dialog.innerHTML = `<button class="album-intro-close" aria-label="Close album introduction" autofocus>×</button><div class="album-intro-art"><img src="/client-assets/assets/album-introduction.webp" width="960" height="960" alt="An album spread filled with family and portrait photographs"><span>YOUR PHOTOS. YOUR STORY.</span></div><div class="album-intro-copy"><p class="album-intro-eyebrow">A little more than a gallery</p><h2 id="album-intro-title">Make a story <br>worth keeping.</h2><p>Bring your favourite people and moments together in a beautifully designed digital album.</p><ol><li><b>01</b> Choose your favourite photos</li><li><b>02</b> Pick a style & arrange your pages</li><li><b>03</b> Send it to us for approval</li></ol><a class="album-intro-start">Create your album <span aria-hidden="true">↗</span></a><button class="album-intro-later">Keep browsing photos</button><small>Digital PDF download available after studio approval.</small></div>`;
    dialog.querySelector('a').href = '/album-studio/' + encodeURIComponent(collection.slug);
    const remember = () => { try { localStorage.setItem(key, 'dismissed'); } catch {} };
    dialog.querySelectorAll('button').forEach(button => button.onclick = () => dialog.close());
    dialog.querySelector('a').onclick = remember;
    dialog.addEventListener('close', () => { remember(); dialog.remove(); if (prior?.isConnected) prior.focus({preventScroll:true}); });
    dialog.addEventListener('click', event => { if(event.target === dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();} });
    document.body.append(dialog);
    dialog.showModal();
  };
  timer = setTimeout(attempt, force ? 200 : 2500);
  return () => { clearTimeout(timer); shown.delete(key); };
}
