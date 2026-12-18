import { Gamepad2, Clapperboard, Library, MessagesSquare, SunMoon, ChevronRight } from 'lucide-react';
import { useAppDispatch, useAppState } from './state/contexts';
import Chat from './features/chat/Chat';
import ChatAuthProvider from './features/chat/ChatAuthProvider';
import { useChatAuth } from './features/chat/AuthContext';
import WebMcpProvider from './features/webmcp/WebMcpProvider';
import Evidence from './features/evidence/Evidence';
import Reels from './features/reels/Reels';
import MediaPosts from './features/media/MediaPosts';

const sections = [
  { id: 'reels', title: 'Reels', Icon: Clapperboard },
  { id: 'evidence', title: 'Evidence', Icon: Library },
  { id: 'chat', title: 'Chat', Icon: MessagesSquare },
];

// Dispatch only: this component does not read AppStateContext.
function ThemeToggle() {
  const dispatch = useAppDispatch();
  return <button className="theme-button" onClick={() => dispatch({ type: 'theme/toggled' })} aria-label="Đổi giao diện sáng hoặc tối"><SunMoon size={19} /><span>Đổi giao diện</span></button>;
}
function Navigation() {
  const { activeTab } = useAppState();
  const dispatch = useAppDispatch();
  return <nav aria-label="Điều hướng chính">{sections.map(({ id, title, Icon }) => <button key={id} className={`nav-item ${activeTab === id ? 'active' : ''}`} aria-current={activeTab === id ? 'page' : undefined} onClick={() => dispatch({ type: 'tab/selected', payload: id })}><Icon size={20} /><span>{title}</span>{activeTab === id && <ChevronRight size={16} />}</button>)}</nav>;
}
function Sidebar() {
  return <aside className="sidebar"><a href="#main" className="brand"><span className="brand-mark"><Gamepad2 /></span>guildspace<span className="brand-dot">.</span></a><p className="overline nav-label">KHÔNG GIAN CỦA BẠN</p><Navigation /><div className="sidebar-bottom"><div className="lab-card"><span className="small-badge">LAB 5 / EXERCISE 0-3</span><p>Chơi cùng nhau.<br />Kết nối nhiều hơn.</p><span className="muted">Dữ liệu và kết nối được ghi rõ ở từng trang</span></div><ThemeToggle /><AccountProfile/></div></aside>;
}
function AccountProfile() {
  const { user, loading } = useChatAuth();
  const name = user?.displayName || (user ? 'Game thủ' : 'Game thủ khách');
  return <div className="profile"><span className="avatar">{name[0]}</span><div><strong>{name}</strong><small>{loading ? 'Đang xác minh phiên…' : user ? 'Đã đăng nhập Firebase' : 'Chưa đăng nhập'}</small></div></div>;
}
function MainContent() {
  const { activeTab, theme } = useAppState();
  return <main id="main" className={activeTab === 'reels' ? 'reels-main' : undefined}><header className="topbar"><span>Cộng đồng <ChevronRight size={14}/><strong>{sections.find(item => item.id === activeTab).title}</strong></span><span className="theme-status">{theme === 'dark' ? 'Giao diện tối' : 'Giao diện sáng'}<span className="separator">/</span> GUILDSPACE</span></header><div className="content">{activeTab === 'reels' ? <Reels/> : activeTab === 'evidence' ? <><Evidence/><MediaPosts/></> : <Chat/>}<footer>guildspace <span>Không gian dành cho những người yêu game.</span><span>Lab 5 · Exercise 0.1 / 0.2 / 1.1 / 1.2 / 2.1 / 2.2 / 3.1 / 3.2</span></footer></div></main>;
}
export default function App() {
  return <ChatAuthProvider><WebMcpProvider><div className="app-shell"><Sidebar/><MainContent/></div></WebMcpProvider></ChatAuthProvider>;
}

