import { test } from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { app } from '../src/app.js';
test('sample API: health, clips, rooms, messages, CORS and unsupported routes', async () => {
  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const base = `http://127.0.0.1:${server.address().port}`;
  try {
    const health = await fetch(`${base}/api/health`);
    assert.equal(health.status, 200);
    assert.equal(health.headers.get('access-control-allow-origin'), 'http://localhost:5173');
    assert.deepEqual(await health.json(), { status: 'ok', mode: 'sample' });
    const clips = await (await fetch(`${base}/api/clips`)).json();
    assert.equal(clips.mode, 'sample');
    assert.equal(clips.data.length, 15);
    assert.equal(new Set(clips.data.map(clip => clip._id)).size, 15);
    const rooms = await (await fetch(`${base}/api/rooms`)).json();
    assert.equal(rooms.data.length, 3);
    const messages = await (await fetch(`${base}/api/rooms/general/messages`)).json();
    assert.equal(messages.data.length, rooms.data[0].messageCount);
    for (const path of ['/api/rooms/missing/messages', '/api/missing']) {
      assert.equal((await fetch(base + path)).status, 404);
    }
    assert.equal((await fetch(`${base}/api/rooms/general/messages`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text: 'not implemented' }) })).status, 404);
  } finally {
    await new Promise((resolve, reject) => server.close(error => error ? reject(error) : resolve()));
  }
});
