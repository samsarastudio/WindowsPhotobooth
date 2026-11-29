// Attach after layout so off-screen masonry tiles never start at the origin.
export function observeImages(root) {
  const images = [...root.querySelectorAll('img[data-src]')];
  const load = (image) => {
    image.src = image.dataset.src;
    image.removeAttribute('data-src');
  };
  if (typeof IntersectionObserver === 'undefined') {
    // Native loading="lazy" remains the fallback for older browsers.
    images.forEach(load);
    return () => {};
  }
  const observer = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting || !entry.target.dataset.src) continue;
      // The observer already defers distant photos; fetch this nearby buffer now.
      entry.target.loading = 'eager';
      load(entry.target);
      observer.unobserve(entry.target);
    }
  }, { rootMargin: '1200px 0px', threshold: 0 });
  images.forEach((image) => observer.observe(image));
  return () => observer.disconnect();
}
