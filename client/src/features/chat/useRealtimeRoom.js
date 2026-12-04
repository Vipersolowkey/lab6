import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Pusher from 'pusher-js';
import { useChatAuth } from './AuthContext';
import { chatApiUrl, chatRequest } from './api';
import { subscribeToRoom } from './subscription';
import { isChatRoom } from '../../../../shared/chatProtocol';

const key = import.meta.env.VITE_PUSHER_KEY?.trim();
const cluster = import.meta.env.VITE_PUSHER_CLUSTER?.trim();

export function useRealtimeRoom(roomId, onMessage) {
  const { user } = useChatAuth();
  const callbackRef = useRef(onMessage);
  useLayoutEffect(() => { callbackRef.current = onMessage; }, [onMessage]);
  const [revision, setRevision] = useState(0);
  const identity = `${user?.uid || ''}:${roomId}:${revision}`;
  const [status, setStatus] = useState({ identity: '', state: 'idle', error: '', subscribedAt: 0 });
  const configured = Boolean(key && cluster && chatApiUrl);
  useEffect(() => {
    if (!user || !isChatRoom(roomId) || !configured) return;
    let disposed = false;
    const controller = new AbortController();
    const client = new Pusher(key, { cluster, forceTLS: true, channelAuthorization: {
      customHandler: (params, callback) => {
        chatRequest('/pusher/auth', { user, method: 'POST', body: { socket_id: params.socketId, channel_name: params.channelName }, signal: controller.signal })
          .then(data => { if (!disposed) callback(null, data); })
          .catch(error => { if (!disposed) callback(error, null); });
      },
    } });
    const cleanup = subscribeToRoom(client, roomId, () => callbackRef.current, (state, error) => {
      if (!disposed) setStatus(previous => ({ identity, state, error, subscribedAt: state === 'subscribed' ? previous.subscribedAt + 1 : previous.subscribedAt }));
    });
    return () => {
      disposed = true; controller.abort(); cleanup(); client.disconnect();
    };
  }, [user, roomId, configured, identity]);
  return {
    ...(status.identity === identity ? status : { state: configured && user ? 'connecting' : 'disabled', error: '', subscribedAt: 0 }),
    configured, reconnect: () => setRevision(value => value + 1),
  };
}
