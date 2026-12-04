import { CHAT_EVENT, roomChannel } from '../../../../shared/chatProtocol.js';

// Caller owns the Pusher connection. Cleanup removes only handlers owned here.
export function subscribeToRoom(client, roomId, getHandler, onStatus) {
  const name = roomChannel(roomId);
  const channel = client.subscribe(name);
  let active = true;
  const receive = message => { if (active && message?.roomId === roomId) getHandler()(message); };
  const subscribed = () => { if (active) onStatus('subscribed', ''); };
  const failed = () => { if (active) onStatus('error', 'Không được cấp quyền subscribe hoặc Pusher chưa cấu hình đúng.'); };
  const connection = change => {
    if (active && change.current !== 'connected') onStatus('connecting', 'Realtime chưa kết nối. Có thể tải lại lịch sử từ MongoDB.');
  };
  const connectionError = () => { if (active) onStatus('error', 'Kết nối Pusher gặp lỗi. Kiểm tra key, cluster hoặc mạng.'); };
  channel.bind(CHAT_EVENT, receive);
  channel.bind('pusher:subscription_succeeded', subscribed);
  channel.bind('pusher:subscription_error', failed);
  client.connection.bind('state_change', connection);
  client.connection.bind('error', connectionError);
  return () => {
    active = false;
    channel.unbind(CHAT_EVENT, receive);
    channel.unbind('pusher:subscription_succeeded', subscribed);
    channel.unbind('pusher:subscription_error', failed);
    client.connection.unbind('state_change', connection);
    client.connection.unbind('error', connectionError);
    client.unsubscribe(name);
  };
}
