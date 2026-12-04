import test from 'node:test';
import assert from 'node:assert/strict';
import { startMessageRelay } from '../src/services/messageRelay.js';

test('unavailable publisher disables relay without opening a stream', async () => {
  const status = {};
  const relay = startMessageRelay({ publisher: null, status, model: { collection: { watch: () => { throw new Error('must not open'); } } } });
  assert.equal(await relay.ready, false);
  assert.equal(status.state, 'disabled');
  await relay.close(); assert.equal(status.state, 'stopped');
});
test('stream errors are reported, cursor closed and retry timer cancelled on shutdown', async () => {
  let closed = 0, opened = 0;
  const status = {}, warnings = [];
  const relay = startMessageRelay({
    model: { collection: { watch: () => { opened++; return {
      tryNext: async () => { throw new Error('replica set unavailable'); },
      close: async () => { closed++; },
    }; } } },
    publisher: { trigger: async () => {} }, status, retryMs: 10000, log: value => warnings.push(value),
  });
  assert.equal(await relay.ready, false);
  await relay.close();
  assert.equal(status.state, 'stopped');
  assert.equal(status.deliveryWarning, true);
  assert.ok(closed >= 1);
  assert.equal(opened, 1);
  assert.equal(warnings.length, 1);
});
