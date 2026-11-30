import test from 'node:test';
import assert from 'node:assert/strict';
import { galleryCovers } from '../client-public/gallery-covers.js';

test('Separate covers keep independent focal positions', () => {
  const c = { coverId: 'wide', photos: [{ id: 'wide' }, { id: 'tall' }], design: {
    mobileCoverId: 'tall', focalX: 20, focalY: 30, mobileFocalX: 75, mobileFocalY: 60,
  } };
  const covers = galleryCovers(c);
  assert.equal(covers.desktop.id, 'wide');
  assert.equal(covers.mobile.id, 'tall');
  assert.equal(covers.mobileFocalX, 75);
  assert.equal(covers.mobileFocalY, 60);
});
test('Unset, removed or inaccessible mobile covers fall back to desktop and its focal point', () => {
  for (const mobileCoverId of ['', 'deleted']) {
    const c = { coverId: 'wide', photos: [{ id: 'wide' }], design: { mobileCoverId, focalX: 20, focalY: 30, mobileFocalX: 80 } };
    const covers = galleryCovers(c);
    assert.equal(covers.mobile.id, 'wide');
    assert.equal(covers.mobileFocalX, 20);
    assert.equal(covers.mobileFocalY, 30);
  }
  assert.equal(galleryCovers({ photos: [] }).mobile, undefined);
});
