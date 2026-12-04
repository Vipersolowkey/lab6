import test from 'node:test';
import assert from 'node:assert/strict';
import { createReelsApi } from '../src/features/reels/api.js';
import { sampleReels } from '../../shared/reelSamples.js';

test('client uses correct list/PATCH endpoints and accepts server-updated count', async () => {
  const calls = [];
  const api = createReelsApi('http://localhost:3001/', async (url, options) => {
    calls.push({ url, options });
    return { ok: true, json: async () => ({ data: options.method === 'PATCH' ? { ...sampleReels[0], endorsements: 12 } : sampleReels }) };
  });
  assert.equal((await api.list()).length, 3);
  assert.equal((await api.endorse(sampleReels[0]._id)).endorsements, 12);
  assert.equal(calls[0].url, 'http://localhost:3001/api/v2/reels');
  assert.equal(calls[1].url, `http://localhost:3001/api/v2/reels/${sampleReels[0]._id}/endorse`);
  assert.equal(calls[1].options.method, 'PATCH');
  assert.equal(calls[1].options.body, undefined);
});
test('client rejects server failure and malformed data without fake success', async () => {
  const failed = createReelsApi('http://localhost', async () => ({ ok: false, status: 503 }));
  await assert.rejects(failed.list(), /503/);
  await assert.rejects(failed.endorse(sampleReels[0]._id), /503/);
  const malformed = createReelsApi('http://localhost', async () => ({ ok: true, json: async () => ({ data: [{ ...sampleReels[0], endorsements: 'old string' }] }) }));
  await assert.rejects(malformed.list(), /không hợp lệ/);
});
