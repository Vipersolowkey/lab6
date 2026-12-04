import { useState } from 'react';
import { Bot, Search, Send } from 'lucide-react';
import { chatRooms, MAX_MESSAGE_LENGTH } from '../../../../shared/chatProtocol';
import { useChatAuth } from '../chat/AuthContext';
import { chatApiUrl } from '../chat/api';
import { useWebMcp } from './WebMcpContext';
import styles from './WebMcp.module.css';

export default function ToolPanel({ mode = 'search' }) {
  const { tools, gate, status } = useWebMcp();
  const { user } = useChatAuth();
  const [playerName, setPlayerName] = useState('Minh');
  const [roomId, setRoomId] = useState('general');
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  async function run(event) {
    event.preventDefault(); if (busy) return;
    setBusy(true);
    try { setResult(await tools.find(tool => tool.name === (mode === 'search' ? 'searchEvidenceClips' : 'sendRoomMessage')).execute(mode === 'search' ? { playerName } : { roomId, text })); }
    catch { setResult({ ok: false, message: 'Không thực thi được tool. Không tự gửi lại request.' }); }
    finally { setBusy(false); }
  }
  async function preview() {
    const accepted = await gate.request({ roomId, roomName: chatRooms.find(room => room._id === roomId).name, senderName: user?.displayName || 'Khách xem trước', text: text.trim() || 'Tin nhắn mẫu để xem hộp thoại xác nhận.', preview: true });
    setResult({ ok: true, previewOnly: true, approved: accepted, message: 'Chỉ xem trước hộp thoại. Không có request gửi tin.' });
  }
  return <details className={styles.panel}><summary><Bot size={19}/> Công cụ hỗ trợ · Exercise 3</summary>
    <p className={styles.note}>{status.surface || 'WebMCP chưa được phát hiện'} · {status.message}</p>
    <p className={styles.note}>Các nút dưới đây chạy cùng logic tool bằng thao tác local, không phải bằng chứng browser đã thực thi WebMCP.</p>
    <form className={styles.form} onSubmit={run}>{mode === 'search' ? <label>Tên người chơi<input value={playerName} onChange={event => setPlayerName(event.target.value)} maxLength={80} required/></label> : <><label>Phòng nhận<select value={roomId} onChange={event => setRoomId(event.target.value)}>{chatRooms.map(room => <option key={room._id} value={room._id}>{room.name}</option>)}</select></label><label>Nội dung tin nhắn<textarea value={text} onChange={event => setText(event.target.value)} maxLength={MAX_MESSAGE_LENGTH} rows={3} required/></label></>}
      <div className={styles.actions}><button disabled={busy || (mode === 'send' && (!user || !chatApiUrl))}>{mode === 'search' ? <Search size={17}/> : <Send size={17}/>} {busy ? 'Đang xử lý…' : mode === 'search' ? 'Tìm qua logic tool' : 'Xem và xác nhận gửi'}</button>{mode === 'send' && <button type="button" onClick={() => void preview()} disabled={busy}>Xem trước xác nhận (không gửi)</button>}</div>
    </form>{result && <pre className={styles.result} role="status">{JSON.stringify(result, null, 2)}</pre>}
  </details>;
}
