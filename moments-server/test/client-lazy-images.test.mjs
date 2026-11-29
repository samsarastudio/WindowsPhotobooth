import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const source = fs.readFileSync(new URL('../client-public/lazy-images.js', import.meta.url), 'utf8').replace('export function', 'function');
function fixture(supported = true) {
  let callback, options, disconnected = false;
  const observed = new Set();
  const images = ['a', 'b', 'c'].map(src => ({ dataset: { src }, removeAttribute() { delete this.dataset.src; } }));
  const context = vm.createContext({ root: { querySelectorAll: () => images }, ...(supported ? {
    IntersectionObserver: class {
      constructor(cb, config) { callback = cb; options = config; }
      observe(image) { observed.add(image); }
      unobserve(image) { observed.delete(image); }
      disconnect() { disconnected = true; }
    },
  } : {}) });
  vm.runInContext(source + '\nvar stop = observeImages(root);', context);
  return { images, observed, options, emit: entries => callback(entries), stop: () => vm.runInContext('stop()', context), disconnected: () => disconnected };
}
test('Only approaching images receive URLs; each is observed until needed', () => {
  const f = fixture();
  assert.ok(f.images.every(image => !image.src));
  assert.equal(f.options.rootMargin, '1200px 0px');
  f.emit([{ target: f.images[0], isIntersecting: true }, { target: f.images[1], isIntersecting: false }]);
  assert.equal(f.images[0].src, 'a');
  assert.equal(f.images[0].loading, 'eager');
  assert.equal(f.images[1].src, undefined);
  assert.equal(f.observed.size, 2);
  f.stop();
  assert.equal(f.disconnected(), true);
});
test('Older browsers receive URLs for native lazy loading', () => {
  const f = fixture(false);
  assert.deepEqual(f.images.map(image => image.src), ['a', 'b', 'c']);
  f.stop();
});
