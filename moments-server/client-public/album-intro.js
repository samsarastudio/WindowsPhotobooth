import { popupActivity } from './album-intro-activity.js';
export function albumIntroEligible(collection, preview, search = '') {
  const params = new URLSearchParams(search);
  return !!collection?.settings?.albumsEnabled && !preview && (!collection.preview || params.get('album-intro') === '1') && !params.has('photo');
}
// Per-page guard only: a refresh should show the introduction again.
const shown = new Set();
export function scheduleAlbumIntro(collection, preview) {
  if (!albumIntroEligible(collection, preview, location.search)) return;
  const key = 'inmoment.album-intro.v1.' + (collection.id || collection.slug);
  const force = new URLSearchParams(location.search).get('album-intro') === '1';
  if (shown.has(key)) return;
  shown.add(key);
  // Give the gallery time to settle; never interrupt an open photo or another dialog.
  let timer;
  const attempt = () => {
    if (document.hidden || document.querySelector('dialog[open]')) { timer = setTimeout(attempt, 1000); return; }
    const prior = document.activeElement;
    const dialog = document.createElement('dialog');
    dialog.className = 'album-intro-popup';
    dialog.setAttribute('aria-labelledby', 'album-intro-title');
    dialog.innerHTML = `<button class="album-intro-close" aria-label="Close album introduction" autofocus>×</button><div class="album-intro-art"><img src="/client-assets/assets/album-introduction.webp" width="960" height="960" alt="An album spread filled with family and portrait photographs"><span>YOUR PHOTOS. YOUR STORY.</span></div><div class="album-intro-copy"><p class="album-intro-eyebrow">A little extra, just for you</p><h2 id="album-intro-title">Your moments. <br>Our little thank-you.</h2><p>Thank you for letting us be part of your story. We’ve added something special to your gallery: a beautiful album you can make your own.</p><ol><li><b>01</b> Choose your favourite photos</li><li><b>02</b> Pick a style & arrange your pages</li><li><b>03</b> Make something worth keeping</li></ol><a class="album-intro-start">Create your album <span aria-hidden="true">↗</span></a><button class="album-intro-later">Keep browsing photos</button><small>Explore the designs and download options in Album Studio.</small></div>`;
    dialog.querySelector('a').href = '/album-studio/' + encodeURIComponent(collection.slug);
    const track = popupActivity(collection, force);
    dialog.querySelector('a').onclick = () => track('create');
    dialog.querySelectorAll('button').forEach((button,index) => button.onclick = () => { track(index === 0 ? 'closed' : 'browse'); dialog.close(); });
    if (!force && collection.readyAlbums?.length) {
      const copy = dialog.querySelector('.album-intro-copy');
      copy.innerHTML = `<p class="album-intro-eyebrow">Approved by the studio</p>
        <h2 id="album-intro-title">${collection.readyAlbums.length===1?'Your approved album is ready.':'Your approved albums are ready.'}</h2>
        <p>Download your PDF to keep a copy of your story.</p>
        <div class="ready-books"></div><small>Open these private links in the browser where you created your album.</small>`;
      for (const book of collection.readyAlbums) {
        const row = document.createElement('section');
        row.className = 'ready-book';
        row.innerHTML = '<strong></strong><a class="album-intro-start">Download PDF <span aria-hidden="true">↓</span></a><div><input readonly aria-label="Private album URL"><button type="button">Copy link</button></div>';
        row.querySelector('strong').textContent = book.title;
        const link = row.querySelector('a'), input = row.querySelector('input'), button = row.querySelector('button');
        link.href = '/album-studio/' + encodeURIComponent(collection.slug) + '#download=' + encodeURIComponent(book.id) + '.' + book.revision;
        input.value = link.href;
        button.onclick = async () => {
          try { await navigator.clipboard.writeText(input.value); button.textContent = 'Copied'; }
          catch { input.focus(); input.select(); button.textContent = 'Select & copy'; }
        };
        copy.querySelector('.ready-books').append(row);
      }
      const browse = document.createElement('button');
      browse.className = 'album-intro-later';
      browse.textContent = 'Keep browsing photos';
      browse.onclick = () => { track('browse'); dialog.close(); };
      copy.append(browse);
    }
    dialog.addEventListener('close', () => { track('closed'); dialog.remove(); if (prior?.isConnected) prior.focus({preventScroll:true}); });
    dialog.addEventListener('click', event => { if(event.target === dialog){const r=dialog.getBoundingClientRect();if(event.clientX<r.left||event.clientX>r.right||event.clientY<r.top||event.clientY>r.bottom)dialog.close();} });
    document.body.append(dialog);
    dialog.showModal();
    track('opened');
  };
  timer = setTimeout(attempt, force ? 200 : 2500);
  return () => { clearTimeout(timer); shown.delete(key); };
}
