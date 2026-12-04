import test from 'node:test';
import assert from 'node:assert/strict';
import { clips } from '../../shared/sampleData.js';
import { paginateClips } from '../src/features/evidence/pagination.js';

test('fixtures have stable unique IDs and usable local thumbnail URLs', () => {
  assert.ok(clips.length >= 15);
  assert.equal(new Set(clips.map(clip => clip._id)).size, clips.length);
  for (const clip of clips) {
    for (const field of ['_id', 'title', 'author', 'description', 'thumbnailUrl']) assert.ok(clip[field]);
    assert.match(clip.thumbnailUrl, /^\/images\/[a-z]+-arena\.svg$/);
  }
});
test('three pages cover every clip once, including a partial final page', () => {
  const pages = [1, 2, 3].map(page => paginateClips(clips, page));
  assert.deepEqual(pages.map(page => page.visibleItems.length), [6, 6, 3]);
  assert.deepEqual(pages.map(page => page.startIdx), [0, 6, 12]);
  assert.ok(pages.every(page => page.totalPages === 3));
  assert.deepEqual(pages.flatMap(page => page.visibleItems), clips);
});
test('shrinking data clamps the old page immediately without an effect', () => {
  const smaller = clips.slice(0, 5);
  const result = paginateClips(smaller, 3);
  assert.equal(result.currentPage, 1);
  assert.equal(result.totalPages, 1);
  assert.deepEqual(result.visibleItems, smaller);
  const twoPages = paginateClips(clips.slice(0, 7), 3);
  assert.equal(twoPages.currentPage, 2);
  assert.equal(twoPages.visibleItems[0]._id, clips[6]._id);
});
test('empty input reports zero pages and no items even from a later page', () => {
  const result = paginateClips([], 3);
  assert.deepEqual(result, { totalPages: 0, currentPage: 1, startIdx: 0, visibleItems: [] });
});
test('boundary pages and unchanged input are handled without mutation', () => {
  const input = Object.freeze(clips.slice(0, 12));
  assert.equal(paginateClips(input, 99).currentPage, 2);
  assert.equal(paginateClips(input, -1).currentPage, 1);
  assert.equal(paginateClips(input, NaN).currentPage, 1);
  assert.equal(paginateClips(input, 2).visibleItems.length, 6);
  assert.equal(input.length, 12);
  assert.throws(() => paginateClips(input, 1, 0), RangeError);
});
