import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import Pusher from 'pusher';
import { createApp } from '../src/app.js';
import { Message } from '../src/models/Message.js';
import { CHAT_EVENT, roomChannel, serializeMessage } from '../../shared/chatProtocol.js';

const doc = { _id: '675000000000000000000011', roomId: 'general', senderUid: 'verified-user', senderName: 'Verified Name', role: 'member', text: 'Hello', createdAt: new Date('2026-12-04T01:00:00Z'), updatedAt: new Date('2026-12-04T01:00:00Z') };
async function serve(chat, run) {
  const server = createApp({ chat }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  try { await run(`http://127.0.0.1:${server.address().port}/api/v2/chat`); }
  finally { await new Promise(resolve => server.close(resolve)); }
}
const headers = { Authorization: 'Bearer valid-test-token', 'Content-Type': 'application/json' };
const verifyToken = async token => {
  if (token !== 'valid-test-token') throw Object.assign(new Error('Invalid test token'), { code: 'auth/invalid-id-token' });
  return { uid: 'verified-user', name: 'Verified Name' };
};
test('Message schema rejects empty/too-long text, unknown room and unknown role', async () => {
  await new Message(doc).validate();
  for (const invalid of [{ text: '   ' }, { text: 'x'.repeat(2001) }, { roomId: 'unknown' }, { role: 'owner' }, { senderUid: '' }]) {
    await assert.rejects(new Message({ ...doc, ...invalid }).validate());
  }
  assert.equal(CHAT_EVENT, 'message:new');
  assert.equal(roomChannel('general'), 'private-room-general');
});
test('all chat endpoints reject missing/bad tokens, including Pusher auth', async () => {
  await serve({ verifyToken }, async base => {
    for (const [path, method] of [['/rooms', 'GET'], ['/rooms/general/messages', 'GET'], ['/rooms/general/messages', 'POST'], ['/pusher/auth', 'POST'], ['/status', 'GET']]) {
      assert.equal((await fetch(base + path, { method })).status, 401);
      assert.equal((await fetch(base + path, { method, headers: { Authorization: 'Bearer wrong-token' } })).status, 401);
    }
  });
});
test('messages use verified UID/name/role; reject spoofed fields and bad text', async () => {
  const created = [];
  const model = {
    create: async input => { created.push(input); return { ...doc, ...input }; },
    find: input => { assert.deepEqual(input, { roomId: 'general' }); return { sort: () => ({ limit: count => { assert.equal(count, 100); return { lean: async () => [doc] }; } }) }; },
  };
  await serve({ model, verifyToken, isConnected: () => true }, async base => {
    const response = await fetch(`${base}/rooms/general/messages`, { method: 'POST', headers, body: JSON.stringify({ text: '  Hello  ' }) });
    assert.equal(response.status, 201);
    assert.deepEqual(created[0], { roomId: 'general', senderUid: 'verified-user', senderName: 'Verified Name', role: 'member', text: 'Hello' });
    assert.deepEqual((await response.json()).data, serializeMessage(doc));
    for (const body of [{ text: 'Hello', senderUid: 'attacker' }, { text: 'Hello', role: 'admin' }, { text: 'Hello', senderName: 'Fake' }, { text: 'Hello', roomId: 'valorant' }, {}, { text: '' }, { text: '   ' }, { text: 123 }, { text: 'x'.repeat(2001) }, []]) {
      assert.equal((await fetch(`${base}/rooms/general/messages`, { method: 'POST', headers, body: JSON.stringify(body) })).status, 400);
    }
    assert.equal(created.length, 1);
    const history = await fetch(`${base}/rooms/general/messages`, { headers });
    assert.equal(history.status, 200);
    assert.deepEqual((await history.json()).data, [serializeMessage(doc)]);
    assert.equal((await fetch(`${base}/rooms/unknown/messages`, { headers })).status, 404);
  });
});
test('Pusher auth signs only allowed private channels, server checks identity first', async () => {
  // Dummy credentials: local signature only; makes no Pusher network calls.
  const publisher = new Pusher({ appId: '123', key: 'test-public-key', secret: 'test-only-secret', cluster: 'ap1', useTLS: true });
  await serve({ verifyToken, getPublisher: () => publisher }, async base => {
    const request = body => fetch(`${base}/pusher/auth`, { method: 'POST', headers, body: JSON.stringify(body) });
    const authorized = await request({ socket_id: '123.456', channel_name: 'private-room-general' });
    assert.equal(authorized.status, 200);
    assert.deepEqual(await authorized.json(), publisher.authorizeChannel('123.456', 'private-room-general'));
    for (const channel_name of ['room-general', 'private-room-unknown', 'private-room-admin']) {
      assert.equal((await request({ socket_id: '123.456', channel_name })).status, 403);
    }
    assert.equal((await request({ socket_id: 'bad', channel_name: 'private-room-general' })).status, 400);
  });
});
test('chat reports unavailable configuration/database and sanitized server errors', async () => {
  await serve({ verifyToken: async () => { throw Object.assign(new Error('not configured'), { code: 'chat/auth-unavailable' }); } }, async base => {
    assert.equal((await fetch(`${base}/rooms`, { headers })).status, 503);
  });
  await serve({ verifyToken, isConnected: () => false, getPublisher: () => null }, async base => {
    assert.equal((await fetch(`${base}/rooms/general/messages`, { headers })).status, 503);
    assert.equal((await fetch(`${base}/pusher/auth`, { method: 'POST', headers, body: JSON.stringify({ socket_id: '1.2', channel_name: 'private-room-general' }) })).status, 503);
  });
  await serve({ verifyToken, isConnected: () => true, model: { create: async () => { throw new Error('secret db detail'); } } }, async base => {
    const response = await fetch(`${base}/rooms/general/messages`, { method: 'POST', headers, body: '{"text":"Hello"}' });
    assert.equal(response.status, 500);
    assert.deepEqual(await response.json(), { error: 'Internal server error' });
  });
});
