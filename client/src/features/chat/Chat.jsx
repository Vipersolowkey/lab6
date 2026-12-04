import { useEffect, useRef, useState } from 'react';
import { Hash, LogIn, LogOut, RefreshCw, Send } from 'lucide-react';
import { chatRooms, MAX_MESSAGE_LENGTH } from '../../../../shared/chatProtocol';
import { rooms as sampleRooms } from '../../../../shared/sampleData';
import { useChatAuth } from './AuthContext';
import { chatApiUrl, chatRequest } from './api';
import { isChatMessage, mergeMessages } from './messages';
import { useRealtimeRoom } from './useRealtimeRoom';
import ToolPanel from '../webmcp/ToolPanel';
import { subscribeSentMessage } from './messageEvents';
import './chat.css';

function RoomSession({ room, user }) {
  const [messages, setMessages] = useState([]);
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [revision, setRevision] = useState(0);
  const [relayWarning, setRelayWarning] = useState('');
  const sendRef = useRef(null);
  const realtime = useRealtimeRoom(room._id, message => setMessages(previous => mergeMessages(previous, [message], room._id)));
  // Load once on mount, then reconcile again after subscription/reconnect.
  // Merge instead of replace so an in-flight history response cannot erase a live event.
  useEffect(() => {
    const controller = new AbortController();
    chatRequest(`/rooms/${room._id}/messages`, { user, signal: controller.signal }).then(result => {
      if (!Array.isArray(result.data) || !result.data.every(isChatMessage)) throw new Error('Dữ liệu tin nhắn không hợp lệ.');
      if (!controller.signal.aborted) { setMessages(previous => mergeMessages(previous, result.data, room._id)); setError(''); }
    }).catch(error => { if (!controller.signal.aborted) setError(error.message || 'Không tải được tin nhắn.'); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    chatRequest('/status', { user, signal: controller.signal }).then(result => {
      if (!controller.signal.aborted) setRelayWarning(result.data?.state !== 'watching' || result.data?.deliveryWarning ? 'Relay server chưa sẵn sàng hoặc từng gián đoạn. Tin vẫn có thể lưu; dùng Tải lại để đối chiếu.' : '');
    }).catch(() => { if (!controller.signal.aborted) setRelayWarning('Không kiểm tra được trạng thái relay server.'); });
    return () => controller.abort();
  }, [room._id, user, revision, realtime.subscribedAt]);
  useEffect(() => () => sendRef.current?.abort(), []);
  useEffect(() => subscribeSentMessage(message => setMessages(previous => mergeMessages(previous, [message], room._id))), [room._id]);

  async function send(event) {
    event.preventDefault();
    const content = text.trim();
    if (!content || content.length > MAX_MESSAGE_LENGTH || sendRef.current) return;
    const controller = new AbortController(); sendRef.current = controller;
    setSending(true); setError('');
    try {
      const result = await chatRequest(`/rooms/${room._id}/messages`, { user, method: 'POST', body: { text: content }, signal: controller.signal });
      if (!isChatMessage(result.data) || result.data.roomId !== room._id) throw new Error('Phản hồi gửi tin không hợp lệ. Tải lại trước khi gửi lại.');
      if (!controller.signal.aborted) { setMessages(previous => mergeMessages(previous, [result.data], room._id)); setText(''); }
    } catch (error) { if (!controller.signal.aborted) setError(error.message || 'Chưa xác nhận gửi tin. Tải lại trước khi thử lại.'); }
    finally { if (!controller.signal.aborted) { sendRef.current = null; setSending(false); } }
  }
  return <section className="conversation live-conversation" aria-label={`Tin nhắn ${room.name}`}>
    <header><Hash size={21}/><h2>{room.name}</h2><button className="chat-refresh" onClick={() => { setLoading(true); setRevision(value => value + 1); }} aria-label="Tải lại lịch sử"><RefreshCw size={17}/></button></header>
    <div className="chat-status" role="status">{realtime.state === 'subscribed' ? 'Đã subscribe Pusher' : realtime.state === 'disabled' ? 'Chưa cấu hình Pusher · dùng Tải lại' : realtime.state === 'error' ? 'Realtime lỗi' : 'Đang kết nối realtime…'}<span> · Lịch sử 100 tin gần nhất</span></div>
    {(realtime.error || relayWarning) && <div className="chat-warning">{realtime.error || relayWarning}{realtime.configured && <button onClick={realtime.reconnect}>Kết nối lại</button>}</div>}
    {error && <p className="chat-error" role="alert">{error}</p>}
    <div className="messages" aria-live="polite" aria-relevant="additions text">{loading && <p role="status">Đang tải tin nhắn…</p>}{!loading && !messages.length && <p className="notice">Chưa có tin nhắn. Hãy bắt đầu cuộc trò chuyện.</p>}{messages.map(message => <article className={`message ${message.senderUid === user.uid ? 'own-message' : ''}`} key={message._id}><span className="avatar">{message.senderName[0] || 'G'}</span><div><strong>{message.senderName}</strong><span className="message-role">{message.role}</span><time dateTime={message.createdAt}>{new Date(message.createdAt).toLocaleString('vi-VN')}</time><p>{message.text}</p></div></article>)}</div>
    <form className="composer live-composer" onSubmit={send}><label className="chat-input-label" htmlFor={`message-${room._id}`}>Tin nhắn đến {room.name}</label><textarea id={`message-${room._id}`} value={text} onChange={event => setText(event.target.value)} maxLength={MAX_MESSAGE_LENGTH} disabled={sending} placeholder="Viết tin nhắn…" rows={2}/><button type="submit" disabled={sending || !text.trim()} aria-label={`Gửi tin nhắn đến ${room.name}`}><Send size={18}/><span>{sending ? 'Đang gửi…' : 'Gửi'}</span></button></form>
    <p className="composer-note">{text.length}/{MAX_MESSAGE_LENGTH} · Không tự gửi lại khi lỗi để tránh gửi trùng.</p>
  </section>;
}
function SampleConversation({ room }) {
  const messages = (sampleRooms.find(item => item.id === room._id)?.messages || []).map(message => ({ ...message, _id: `sample-${room._id}-${message.id}` }));
  return <section className="conversation live-conversation" aria-label={`Phòng mẫu ${room.name}`}><header><Hash size={21}/><h2>{room.name}</h2></header><div className="messages">{messages.length ? messages.map(message => <article key={message._id} className="message"><span className="avatar">{message.author[0]}</span><div><strong>{message.author}</strong><time>{message.time}</time><p>{message.text}</p></div></article>) : <p className="notice">Chưa có tin nhắn mẫu.</p>}</div><div className="composer"><input disabled aria-label="Tin nhắn mẫu chỉ xem" placeholder="Đăng nhập và cấu hình API để gửi tin"/><button disabled>Gửi</button></div><p className="composer-note">Chỉ xem dữ liệu mẫu, chưa lưu và không realtime.</p></section>;
}
function ChatContent() {
  const auth = useChatAuth();
  const [roomId, setRoomId] = useState(chatRooms[0]._id);
  const room = chatRooms.find(item => item._id === roomId);
  const live = Boolean(auth.user && chatApiUrl);
  return <><div className="section-heading"><div><span className="overline accent">FIND YOUR PARTY</span><h1>Chat cùng đồng đội</h1><p>Phòng cộng đồng cho mọi tài khoản đăng nhập. Không phải trò chuyện mã hóa đầu cuối.</p></div></div>
    <div className="chat-auth"><div>{auth.loading ? 'Đang kiểm tra đăng nhập…' : auth.user ? `Đã đăng nhập: ${auth.user.displayName || 'Game thủ'}` : 'Bạn chưa đăng nhập'}<small>{live ? 'MongoDB + Pusher private channel có xác thực' : 'Đang xem dữ liệu mẫu'}</small></div><button disabled={auth.loading || auth.busy || !auth.configured} onClick={auth.user ? auth.logout : auth.login}>{auth.user ? <LogOut size={18}/> : <LogIn size={18}/>}<span>{auth.busy ? 'Đang xử lý…' : auth.user ? 'Đăng xuất' : 'Đăng nhập Google'}</span></button></div>
    {auth.error && <p className="chat-warning" role="status">{auth.error}</p>}{!chatApiUrl && <p className="chat-warning">Chưa cấu hình VITE_API_URL. Gửi tin đang tắt.</p>}
    <ToolPanel mode="send"/>
    <div className="chat-layout"><nav className="room-list" aria-label="Phòng chat">{chatRooms.map(item => <button key={item._id} className={roomId === item._id ? 'room active-room' : 'room'} onClick={() => setRoomId(item._id)} aria-pressed={roomId === item._id}><Hash size={18}/><span><strong>{item.name}</strong><small>{item.description}</small></span></button>)}</nav>{live ? <RoomSession key={`${auth.user.uid}:${room._id}`} room={room} user={auth.user}/> : <SampleConversation room={room}/>}</div>
  </>;
}
export default function Chat() { return <ChatContent/>; }
