import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { MongoMemoryReplSet } from 'mongodb-memory-server';
import { connectDatabase } from '../src/db.js';
import { createApp } from '../src/app.js';
import { Message } from '../src/models/Message.js';
import { startMessageRelay } from '../src/services/messageRelay.js';

async function waitFor(condition, limit = 12000) {
  const start = Date.now();
  while (!condition()) {
    if (Date.now() - start > limit) throw new Error('Timed out waiting for real change stream');
    await new Promise(resolve => setTimeout(resolve, 30));
  }
}
test('real isolated replica set: authenticated HTTP persistence -> change stream -> publisher', { timeout: 240000 }, async () => {
  const mongo = await MongoMemoryReplSet.create({ replSet: { count: 1, storageEngine: 'wiredTiger' } });
  let server, relay;
  const events = [], status = {}, warnings = [];
  let failPublish = false;
  try {
    await connectDatabase(mongo.getUri('guildspace_chat_integration'));
    await Message.init();
    relay = startMessageRelay({ status, log: value => warnings.push(value), publisher: { trigger: async (...args) => { if (failPublish) throw new Error('test failure'); events.push(args); } } });
    assert.equal(await relay.ready, true);
    server = createApp({ chat: { verifyToken: async token => {
      if (token !== 'test-token') throw new Error('Invalid test token');
      return { uid: 'real-db-test-user', name: 'Integration Tester', chatRole: 'moderator' };
    }, getStatus: () => status } }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/v2/chat`;
    const headers = { Authorization: 'Bearer test-token', 'Content-Type': 'application/json' };
    const send = (room, text) => fetch(`${base}/rooms/${room}/messages`, { method: 'POST', headers, body: JSON.stringify({ text }) });
    const response = await send('general', 'Real MongoDB message');
    assert.equal(response.status, 201);
    const message = (await response.json()).data;
    assert.equal(message.senderUid, 'real-db-test-user');
    assert.equal(message.role, 'moderator');
    await waitFor(() => events.length === 1);
    assert.deepEqual(events[0], ['private-room-general', 'message:new', message]);
    assert.equal((await Message.findById(message._id)).text, 'Real MongoDB message');
    const second = await send('valorant', 'Other room');
    assert.equal(second.status, 201);
    await waitFor(() => events.length === 2);
    assert.equal(events[1][0], 'private-room-valorant');
    const history = await (await fetch(`${base}/rooms/general/messages`, { headers })).json();
    assert.equal(history.data.length, 1);
    assert.equal(history.data[0]._id, message._id);
    assert.equal((await fetch(`${base}/rooms/general/messages`)).status, 401);
    assert.equal((await fetch(`${base}/rooms/general/messages`, { headers: { Authorization: 'Bearer wrong' } })).status, 401);
    failPublish = true;
    assert.equal((await send('general', 'Persist even if publisher fails')).status, 201);
    await waitFor(() => status.deliveryWarning);
    assert.equal(await Message.countDocuments({ roomId: 'general' }), 2);
    assert.equal(events.length, 2);
    assert.equal(warnings.length, 1);
    await relay.close(); relay = null;
    assert.equal(status.state, 'stopped');
    console.log('REAL REPLICA SET: POST saved verified identity; insert stream delivered room-specific payload to fake publisher; publish failure retained DB message; clean shutdown passed. Firebase/Pusher cloud NOT tested.');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await relay?.close();
    await mongoose.disconnect(); await mongo.stop();
  }
});
