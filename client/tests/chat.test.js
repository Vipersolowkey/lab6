import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeMessages } from '../src/features/chat/messages.js';
import { subscribeToRoom } from '../src/features/chat/subscription.js';
import { CHAT_EVENT } from '../../shared/chatProtocol.js';

const msg = (id, roomId = 'general') => ({ _id: `67500000000000000000${String(id).padStart(4, '0')}`, roomId, senderUid: 'u1', senderName: 'Tester', role: 'member', text: 'Hello', createdAt: '2026-12-04T00:00:00.000Z' });
test('message merge deduplicates history/POST/Pusher races, keeps rooms isolated and caps 100', () => {
  assert.deepEqual(mergeMessages([msg(1)], [msg(2), msg(1), msg(3, 'valorant')], 'general').map(item => item._id), [msg(1)._id, msg(2)._id]);
  assert.equal(mergeMessages([], [{ text: 'invalid payload' }], 'general').length, 0);
  const all = Array.from({ length: 105 }, (_, i) => msg(i));
  assert.equal(mergeMessages([], all, 'general').length, 100);
  assert.equal(mergeMessages([], all, 'general')[0]._id, msg(5)._id);
});
function emitter() {
  const handlers = new Map();
  return { handlers,
    bind: (event, handler) => { handlers.set(event, handler); },
    unbind: (event, handler) => { assert.equal(handlers.get(event), handler); handlers.delete(event); },
  };
}
test('subscription uses latest callback; cleanup removes listeners/channel and rejects late events', () => {
  const channel = emitter(), connection = emitter(), calls = [], statuses = [];
  const client = { connection, subscribe: name => { calls.push(['subscribe', name]); return channel; }, unsubscribe: name => calls.push(['unsubscribe', name]) };
  const received = [];
  let handler = message => received.push(['old', message._id]);
  const cleanup = subscribeToRoom(client, 'general', () => handler, (...args) => statuses.push(args));
  const receive = channel.handlers.get(CHAT_EVENT);
  handler = message => received.push(['new', message._id]);
  receive(msg(1)); receive(msg(2, 'valorant'));
  assert.deepEqual(received, [['new', msg(1)._id]]);
  channel.handlers.get('pusher:subscription_succeeded')();
  assert.equal(statuses[0][0], 'subscribed');
  cleanup(); receive(msg(3));
  assert.equal(received.length, 1);
  assert.equal(channel.handlers.size, 0);
  assert.equal(connection.handlers.size, 0);
  assert.deepEqual(calls, [['subscribe', 'private-room-general'], ['unsubscribe', 'private-room-general']]);
});
