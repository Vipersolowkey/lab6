import test from 'node:test';
import assert from 'node:assert/strict';
import { appReducer, initialState } from '../src/state/appReducer.js';
test('starts on dark Reels', () => {
  assert.deepEqual(initialState, { theme: 'dark', activeTab: 'reels' });
});
test('theme toggles both directions without mutating the input', () => {
  const state = Object.freeze({ ...initialState });
  const next = appReducer(state, { type: 'theme/toggled' });
  assert.deepEqual(next, { theme: 'light', activeTab: 'reels' });
  assert.deepEqual(appReducer(next, { type: 'theme/toggled' }), state);
  assert.equal(state.theme, 'dark');
  assert.deepEqual(appReducer(state, { type: 'theme/toggled' }), next);
});
test('all tabs are supported and theme is preserved', () => {
  for (const payload of ['reels', 'evidence', 'chat']) {
    const next = appReducer(Object.freeze({ theme: 'light', activeTab: 'reels' }), { type: 'tab/selected', payload });
    assert.deepEqual(next, { theme: 'light', activeTab: payload });
  }
});
test('unknown, malformed, invalid and unchanged actions retain state identity', () => {
  for (const action of [{ type: 'unknown' }, null, {}, { type: 'tab/selected', payload: 'admin' }, { type: 'tab/selected', payload: 'reels' }]) {
    assert.equal(appReducer(initialState, action), initialState);
  }
});
