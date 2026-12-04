import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { connectDatabase } from '../src/db.js';
import { Message } from '../src/models/Message.js';
import { createAppTools } from '../../client/src/features/webmcp/tools.js';
import { createConfirmationGate } from '../../client/src/features/webmcp/confirmation.js';
import { createChatApi } from '../../client/src/features/chat/api.js';

test('real HTTP/MongoDB: decline/close writes zero; simulated user approval writes exactly one', { timeout: 240000 }, async () => {
  const mongo = await MongoMemoryServer.create();
  let server;
  try {
    await connectDatabase(mongo.getUri('guildspace_confirmation_integration'));
    let requests = 0;
    server = createApp({ chat: { verifyToken: async token => {
      requests++;
      if (token !== 'integration-token') throw new Error('Invalid test token');
      return { uid: 'tool-user', name: 'Tool User' };
    } } }).listen(0, '127.0.0.1');
    await once(server, 'listening');
    const request = createChatApi(`http://127.0.0.1:${server.address().port}`);
    const confirmation = createConfirmationGate();
    const user = { uid: 'tool-user', displayName: 'Tool User', getIdToken: async () => 'integration-token' };
    const [, tool] = createAppTools({ getSnapshot: () => ({ user, apiConfigured: true, clips: [] }), confirmation,
      sendMessage: async (roomId, text, user, signal) => (await request(`/rooms/${roomId}/messages`, { user, signal, method: 'POST', body: { text } })).data,
    });
    for (const text of ['Declined', 'Closed']) {
      const pending = tool.execute({ roomId: 'general', text });
      confirmation.cancel();
      assert.equal((await pending).code, 'CANCELLED');
    }
    assert.equal(requests, 0);
    assert.equal(await Message.countDocuments(), 0);
    const sent = tool.execute({ roomId: 'valorant', text: 'Reviewed exact message' });
    assert.equal(requests, 0);
    confirmation.approve(confirmation.getSnapshot().id, { isTrusted: true });
    const result = await sent;
    assert.equal(result.ok, true);
    assert.equal(requests, 1);
    assert.equal(await Message.countDocuments(), 1);
    assert.equal((await Message.findById(result.message._id)).senderUid, user.uid);
    console.log('REAL HTTP/MONGODB: decline/close -> 0 requests/0 writes; simulated trusted approval -> 1 verified request/1 write. Native dialog/WebMCP/Firebase cloud NOT tested.');
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect(); await mongo.stop();
  }
});
