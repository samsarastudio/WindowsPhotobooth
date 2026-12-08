// One controller per gallery render, including re-renders after photo management.
let dispose;
export function mountGalleryShortcuts(collection, preview) {
  dispose?.();
  dispose = undefined;
  if (preview || collection.preview || collection.status === 'pre-release') return;
  const bar = document.createElement('nav');
  bar.className = 'gallery-shortcuts';
  bar.setAttribute('aria-label', 'Gallery shortcuts');
  const top = document.createElement('button');
  top.type = 'button';
  top.className = 'gallery-back-top';
  top.setAttribute('aria-label', 'Back to top');
  top.title = 'Back to top';
  top.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" aria-hidden="true"><path d="m6 12 6-6 6 6M12 6v14"/></svg>';
  top.onclick = () => window.scrollTo({top: 0, behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'});
  bar.append(top);
  const update = () => { top.hidden = window.scrollY < Math.max(400, window.innerHeight * 0.6); };
  update();
  window.addEventListener('scroll', update, {passive: true});
  document.body.append(bar);
  dispose = () => { window.removeEventListener('scroll', update); bar.remove(); };
}
