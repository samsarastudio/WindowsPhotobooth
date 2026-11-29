// Keep photo zoom independent of browser page zoom and gallery navigation.
export function bindViewerGestures(media, navigate) {
  const points = new Map();
  let image, scale = 1, x = 0, y = 0, start, pinch, moved, multiple;
  let lastTap = 0, tapX = 0, tapY = 0;
  const distance = () => {
    const [a, b] = [...points.values()];
    return Math.hypot(a.x - b.x, a.y - b.y);
  };
  const paint = () => {
    if (!image) return;
    const maxX = image.clientWidth * (scale - 1) / 2;
    const maxY = image.clientHeight * (scale - 1) / 2;
    x = Math.max(-maxX, Math.min(maxX, x));
    y = Math.max(-maxY, Math.min(maxY, y));
    image.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
  };
  const reset = () => {
    if (image) image.style.transform = '';
    points.clear(); image = null; scale = 1; x = y = lastTap = 0;
    start = pinch = null;
  };
  media.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target.closest('button, a, input, select, textarea, video, iframe')) return;
    const currentImage = media.querySelector('#viewer-media img');
    if (!currentImage) return;
    if (image !== currentImage) { reset(); image = currentImage; }
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    media.setPointerCapture(e.pointerId);
    if (points.size === 1) {
      start = { x: e.clientX, y: e.clientY, offsetX: x, offsetY: y, onPhoto: e.target === image };
      moved = multiple = false;
    } else {
      multiple = true; lastTap = 0;
      pinch = { distance: Math.max(1, distance()), scale };
    }
  });
  media.addEventListener('pointermove', e => {
    if (!points.has(e.pointerId)) return;
    points.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (points.size >= 2 && pinch) {
      scale = Math.max(1, Math.min(3, pinch.scale * distance() / pinch.distance));
      paint(); return;
    }
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (Math.hypot(dx, dy) > 10) moved = true;
    if (scale > 1 && !multiple) {
      x = start.offsetX + dx; y = start.offsetY + dy; paint();
    }
  });
  media.addEventListener('pointerup', e => {
    if (!points.has(e.pointerId)) return;
    points.delete(e.pointerId);
    if (multiple) { if (!points.size) pinch = null; return; }
    const dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (scale === 1 && Math.abs(dx) > 65 && Math.abs(dx) > Math.abs(dy) * 1.3) {
      lastTap = 0; navigate(dx < 0 ? 1 : -1); return;
    }
    if (moved || Math.hypot(dx, dy) > 10) { lastTap = 0; return; }
    if (!start.onPhoto) { lastTap = 0; return; }
    if (lastTap && e.timeStamp - lastTap < 320 && Math.hypot(e.clientX - tapX, e.clientY - tapY) < 35) {
      scale = scale > 1 ? 1 : 2;
      const rect = image.getBoundingClientRect();
      x = scale === 1 ? 0 : (rect.left + rect.width / 2 - e.clientX);
      y = scale === 1 ? 0 : (rect.top + rect.height / 2 - e.clientY);
      lastTap = 0; paint();
    } else { lastTap = e.timeStamp; tapX = e.clientX; tapY = e.clientY; }
  });
  media.addEventListener('pointercancel', reset);
  return reset;
}
