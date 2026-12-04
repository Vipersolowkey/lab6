import { useEffect, useState } from 'react';
import { GoogleAuthProvider, onIdTokenChanged, signInWithPopup, signOut } from 'firebase/auth';
import { getChatAuth } from './firebase';
import { ChatAuthContext } from './AuthContext';

export default function ChatAuthProvider({ children }) {
  const { auth, error: configurationError } = getChatAuth();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(Boolean(auth));
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!auth) return;
    return onIdTokenChanged(auth, nextUser => { setUser(nextUser); setLoading(false); }, () => { setUser(null); setLoading(false); setError('Không đọc được trạng thái Firebase Auth.'); });
  }, [auth]);
  async function login() {
    if (!auth || busy) return;
    setBusy(true); setError('');
    try { await signInWithPopup(auth, new GoogleAuthProvider()); }
    catch { setError('Đăng nhập chưa thành công. Kiểm tra popup, provider Google và Authorized domains trong Firebase.'); }
    finally { setBusy(false); }
  }
  async function logout() {
    if (!auth || busy) return;
    setBusy(true); setError('');
    try { await signOut(auth); }
    catch { setError('Chưa đăng xuất được. Vui lòng thử lại.'); }
    finally { setBusy(false); }
  }
  return <ChatAuthContext.Provider value={{ user, loading, busy, error: error || configurationError, configured: Boolean(auth), login, logout }}>{children}</ChatAuthContext.Provider>;
}
