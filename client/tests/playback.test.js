import test from 'node:test';
import assert from 'node:assert/strict';
import { observeReelPlayback } from '../src/features/reels/playback.js';

function fixture(playImpl) {
  let callback, options, observed, disconnected = false;
  const events = new Map();
  const page = { hidden: false, addEventListener: (name, fn) => events.set(name, fn), removeEventListener: name => events.delete(name) };
  const video = { paused: true, plays: 0, pauses: 0, play() { this.plays++; this.paused = false; return playImpl?.() ?? Promise.resolve(); }, pause() { this.pauses++; this.paused = true; } };
  class Observer {
    constructor(cb, opts) { callback = cb; options = opts; }
    observe(target) { observed = target; }
    disconnect() { disconnected = true; }
  }
  const problems = [];
  const controller = observeReelPlayback(video, { Observer, page, onProblem: value => problems.push(value) });
  return { video, page, problems, controller, events,
    get options() { return options; }, get observed() { return observed; }, get disconnected() { return disconnected; },
    intersect: ratio => callback([{ target: video, isIntersecting: ratio > 0, intersectionRatio: ratio }]),
  };
}
test('threshold .75 plays; below threshold pauses; observer and media cleaned up', async () => {
  const f = fixture();
  assert.equal(f.options.threshold, 0.75);
  assert.equal(f.observed, f.video);
  f.intersect(0.74); assert.equal(f.video.plays, 0);
  f.intersect(0.75); await Promise.resolve(); assert.equal(f.video.paused, false);
  f.intersect(0.5); assert.equal(f.video.paused, true);
  f.intersect(1); await Promise.resolve(); assert.equal(f.video.paused, false);
  f.controller.disconnect();
  assert.equal(f.disconnected, true);
  assert.equal(f.events.size, 0);
  assert.equal(f.video.paused, true);
});
test('rejected autoplay reports manual recovery without unhandled rejection', async () => {
  const f = fixture(() => Promise.reject(new Error('NotAllowedError')));
  f.intersect(1); await Promise.resolve(); await Promise.resolve();
  assert.ok(f.problems[0].includes('Không thể tự phát'));
  f.controller.disconnect();
});
test('late play promise after leaving the viewport cannot leave video playing', async () => {
  let resolvePlay;
  const f = fixture(() => new Promise(resolve => { resolvePlay = resolve; }));
  f.intersect(1); f.intersect(0);
  f.video.paused = false; resolvePlay(); await Promise.resolve();
  assert.equal(f.video.paused, true);
  f.controller.disconnect();
});
test('manual pause is respected and a hidden document pauses playback', async () => {
  const f = fixture(); f.intersect(1); await Promise.resolve();
  await f.controller.toggle(); assert.equal(f.video.paused, true);
  f.intersect(1); assert.equal(f.video.paused, true);
  await f.controller.toggle(); assert.equal(f.video.paused, false);
  f.page.hidden = true; f.events.get('visibilitychange')(); assert.equal(f.video.paused, true);
  f.controller.disconnect();
});
