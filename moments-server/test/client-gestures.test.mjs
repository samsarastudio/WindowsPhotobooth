import test from 'node:test';
import assert from 'node:assert/strict';
import { bindViewerGestures } from '../client-public/viewer-gestures.js';

function fixture() {
  const handlers = {}, navigations = [];
  const image = { tagName: 'IMG', style: {}, clientWidth: 390, clientHeight: 600,
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 390, height: 600 }) };
  const reset = bindViewerGestures({ addEventListener: (name, fn) => handlers[name] = fn, setPointerCapture() {} }, delta => navigations.push(delta));
  const emit = (type, x, y, timeStamp = 100, pointerId = 1) => handlers[type]({ target: image, button: 0, pointerId, clientX: x, clientY: y, timeStamp });
  const tap = time => { emit('pointerdown', 195, 300, time); emit('pointerup', 195, 300, time + 20); };
  return { image, navigations, emit, tap, reset };
}
test('Double tap zooms the photo, pan does not navigate, and double tap resets', () => {
  const f = fixture(); f.tap(100); f.tap(250);
  assert.match(f.image.style.transform, /scale\(2\)/);
  f.emit('pointerdown', 195, 300, 600); f.emit('pointermove', 80, 300, 650); f.emit('pointerup', 80, 300, 700);
  assert.equal(f.navigations.length, 0);
  f.tap(900); f.tap(1050);
  assert.match(f.image.style.transform, /scale\(1\)/);
});
test('Horizontal swipe navigates once; pinch never navigates', () => {
  const f = fixture();
  f.emit('pointerdown', 300, 200); f.emit('pointerup', 100, 210);
  assert.deepEqual(f.navigations, [1]);
  f.reset();
  f.emit('pointerdown', 100, 200, 500, 1); f.emit('pointerdown', 200, 200, 510, 2);
  f.emit('pointermove', 350, 200, 600, 2);
  f.emit('pointerup', 350, 200, 700, 2); f.emit('pointerup', 20, 200, 710, 1);
  assert.deepEqual(f.navigations, [1]);
  assert.match(f.image.style.transform, /scale\(2.5\)/);
  f.reset(); assert.equal(f.image.style.transform, '');
});
