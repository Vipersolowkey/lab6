import { Message } from '../models/Message.js';
import { getPusherServer } from './pusher.js';
import { CHAT_EVENT, isChatRoom, roomChannel, serializeMessage } from '../../../shared/chatProtocol.js';

export const relayStatus = { state: 'disabled', deliveryWarning: false };

export function startMessageRelay({ model = Message, publisher = getPusherServer(), status = relayStatus, retryMs = 3000, log = console.warn } = {}) {
  let stopped = false, cursor, timer, wake;
  let readyResolve;
  const ready = new Promise(resolve => { readyResolve = resolve; });
  async function publish(change) {
    if (change?.operationType !== 'insert' || !isChatRoom(change.fullDocument?.roomId)) return;
    try {
      const payload = serializeMessage(change.fullDocument);
      await publisher.trigger(roomChannel(payload.roomId), CHAT_EVENT, payload);
    } catch {
      status.deliveryWarning = true;
      log('Chat publication failed; message remains in MongoDB. Reload history to reconcile.');
    }
  }
  async function run() {
    if (!publisher) { status.state = 'disabled'; readyResolve(false); return; }
    while (!stopped) {
      try {
        status.state = 'connecting';
        // Native driver cursor supports tryNext and surfaces standalone errors here.
        cursor = model.collection.watch([{ $match: { operationType: 'insert' } }], { maxAwaitTimeMS: 500 });
        const first = await cursor.tryNext();
        if (stopped) break;
        status.state = 'watching'; readyResolve(true);
        if (first) await publish(first);
        while (!stopped) {
          const change = await cursor.tryNext();
          if (change && !stopped) await publish(change);
        }
      } catch {
        if (!stopped) {
          status.state = 'error'; status.deliveryWarning = true; readyResolve(false);
          log('Chat change stream unavailable. MongoDB must support change streams (replica set/Atlas). Retrying; delivery may have gaps.');
        }
      } finally { await cursor?.close().catch(() => {}); }
      if (!stopped) await new Promise(resolve => { wake = resolve; timer = setTimeout(resolve, retryMs); });
    }
  }
  const done = run();
  return {
    ready,
    async close() {
      stopped = true; clearTimeout(timer); wake?.();
      await cursor?.close().catch(() => {});
      await done;
      status.state = 'stopped';
    },
  };
}
