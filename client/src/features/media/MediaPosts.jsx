import { useEffect, useMemo, useRef, useState } from 'react';
import { useChatAuth } from '../chat/AuthContext';
import { createMediaApi } from './api';
import './media.css';
export default function MediaPosts() {
  const { user, login, configured, busy: authBusy, error: authError } = useChatAuth();
  const base = (import.meta.env.VITE_API_URL || '').replace(/\/$/, '');
  const api = useMemo(() => user && base ? createMediaApi({ base, getToken: () => user.getIdToken() }) : null, [user, base]);
  const [posts, setPosts] = useState([]);
  const [error, setError] = useState('');
  const [phase, setPhase] = useState('');
  const [busy, setBusy] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const fileInput = useRef(null);
  const currentApi = useRef(api);
  useEffect(() => {
    currentApi.current = api;
    if (!api) return;
    let active = true;
    api.list().then(result => { if (active) { setPosts(result.data); setError(''); } }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [api, refresh]);
  async function submit(event) {
    event.preventDefault();
    if (!api || busy) return;
    const form = event.currentTarget;
    const file = fileInput.current.files[0];
    const caption = new FormData(form).get('caption');
    setBusy(true); setError('');
    try {
      const result = await api.upload(file, caption, setPhase);
      if (currentApi.current !== api) return;
      setPosts(items => [result.data, ...items.filter(item => item._id !== result.data._id)]);
      form.reset(); setPhase('Đã xác minh và lưu bài đăng.');
    } catch (err) { if (currentApi.current === api) { setPhase(''); setError(`${err.message} Nếu lỗi xảy ra ở bước lưu bài, tải lại danh sách trước khi đăng lại.`); } }
    finally { setBusy(false); }
  }
  return <section className="media-posts" aria-labelledby="media-heading"><h2 id="media-heading">Chia sẻ ảnh · Lab 6</h2>
    <p>JPEG, PNG, WebP · tối đa 5 MiB · ảnh được kiểm tra và chuyển sang WebP trước khi hiển thị.</p>
    {!user ? <><p>{authError || 'Đăng nhập để đăng và xem ảnh cộng đồng.'}</p><button disabled={!configured || authBusy} onClick={login}>Đăng nhập Google</button></> : !base ? <p role="status">Cần cấu hình VITE_API_URL để kết nối backend.</p> : <>
      <form onSubmit={submit} aria-busy={busy}><label>Ảnh<input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" required disabled={busy}/></label>
      <label>Chú thích<textarea name="caption" maxLength={2000} disabled={busy}/></label>
      <button disabled={busy}>{busy ? 'Đang xử lý…' : 'Upload và đăng bài'}</button></form>
      <p role="status" aria-live="polite">{phase}</p><p role="alert">{error}</p>
      <button disabled={busy} onClick={() => setRefresh(value => value + 1)}>Tải lại ảnh / làm mới liên kết</button>
      <div className="media-grid">{posts.map(post => <article key={post._id}><img src={post.displayUrl} alt={post.caption || 'Ảnh cộng đồng'} loading="lazy" onError={() => setError('Không tải được ảnh hoặc liên kết đã hết hạn. Bấm Tải lại ảnh.')}/><p>{post.caption}</p><small>{new Date(post.createdAt).toLocaleString('vi-VN')}</small></article>)}</div>
      {!posts.length && <p>Chưa có bài đăng được tải. Không sử dụng dữ liệu upload giả.</p>}
    </>}
  </section>;
}
