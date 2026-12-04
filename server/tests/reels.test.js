import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createApp } from '../src/app.js';
import { Reel } from '../src/models/Reel.js';

async function withServer(reels, run) {
  const server = createApp({ reels }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { await run(`http://127.0.0.1:${server.address().port}/api/v2/reels`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
test('Reel schema has numeric default endorsements and rejects negative count', async () => {
  const reel = new Reel({ title: 'Example', author: 'Player', videoUrl: 'https://example.com/video.mp4' });
  assert.equal(reel.endorsements, 0);
  await reel.validate();
  reel.endorsements = -1;
  await assert.rejects(reel.validate(), /less than minimum/);
});
test('HTTP contract: list, updated document, bad ID and missing reel (stub model)', async () => {
  const id = '675000000000000000000001';
  const updated = { _id: id, endorsements: 8 };
  const calls = [];
  await withServer({ isConnected: () => true, model: {
    find: () => ({ sort: () => ({ lean: async () => [updated] }) }),
    findByIdAndUpdate: async (...args) => { calls.push(args); return args[0] === id ? updated : null; },
  } }, async base => {
    assert.equal((await (await fetch(base)).json()).data[0]._id, id);
    const response = await fetch(`${base}/${id}/endorse`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: '{"endorsements":999}' });
    assert.equal(response.status, 200);
    assert.deepEqual(await response.json(), { data: updated });
    assert.deepEqual(calls[0], [id, { $inc: { endorsements: 1 } }, { new: true, runValidators: true }]);
    assert.equal((await fetch(`${base}/bad-id/endorse`, { method: 'PATCH' })).status, 400);
    assert.equal((await fetch(`${base}/675000000000000000000099/endorse`, { method: 'PATCH' })).status, 404);
    assert.equal(calls.length, 2);
  });
});
test('disconnected database returns 503; async database errors return sanitized 500', async () => {
  await withServer({ isConnected: () => false }, async base => {
    assert.equal((await fetch(base)).status, 503);
    assert.equal((await fetch(`${base}/675000000000000000000001/endorse`, { method: 'PATCH' })).status, 503);
  });
  await withServer({ isConnected: () => true, model: {
    find: () => ({ sort: () => ({ lean: async () => { throw new Error('private driver detail'); } }) }),
    findByIdAndUpdate: async () => { throw new Error('private driver detail'); },
  } }, async base => {
    for (const [url, method] of [[base, 'GET'], [`${base}/675000000000000000000001/endorse`, 'PATCH']]) {
      const response = await fetch(url, { method });
      assert.equal(response.status, 500);
      assert.deepEqual(await response.json(), { error: 'Internal server error' });
    }
  });
});
