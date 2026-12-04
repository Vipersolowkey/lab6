import { useState } from 'react';
import { Library } from 'lucide-react';
import { clips as sampleClips } from '../../../../shared/sampleData';
import { paginateClips } from './pagination';
import ToolPanel from '../webmcp/ToolPanel';

export default function Evidence({ clips = sampleClips }) {
  const [page, setPage] = useState(1);
  const [game, setGame] = useState('all');
  const [query, setQuery] = useState('');
  const games = [...new Set(clips.map(clip => clip.game))];
  const filteredClips = clips.filter(clip =>
    (game === 'all' || clip.game === game) &&
    `${clip.title} ${clip.author} ${clip.description}`.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')),
  );
  const { totalPages, currentPage, startIdx, visibleItems } = paginateClips(filteredClips, page);
  // Correct this component's own state when input data shrinks, before commit.
  // No effect, no transient empty page, and no stale page to restore on growth.
  if (page !== currentPage) setPage(currentPage);

  return <section className="evidence-container" aria-labelledby="evidence-title">
    <div className="section-heading">
      <div><span className="overline accent">YOUR PLAYBOOK</span><h1 id="evidence-title">Evidence</h1><p>Khám phá khoảnh khắc của cộng đồng game thủ.</p></div>
      <span className="pill">{clips.length} clip mẫu</span>
    </div>
    <ToolPanel/>
    <div className="evidence-toolbar">
      <label>Tìm clip hoặc người chơi<input type="search" value={query} placeholder="Nhập tiêu đề, tên hoặc mô tả…" onChange={event => setQuery(event.target.value)} /></label>
      <label>Trò chơi<select value={game} onChange={event => setGame(event.target.value)}><option value="all">Tất cả trò chơi</option>{games.map(item => <option key={item} value={item}>{item}</option>)}</select></label>
    </div>
    <p className="evidence-summary" role="status">{filteredClips.length ? `Hiển thị ${startIdx + 1}–${startIdx + visibleItems.length} trong ${filteredClips.length} clip` : '0 clip phù hợp'}</p>
    {visibleItems.length ? <div className="evidence-grid">{visibleItems.map(clip =>
      <article className="evidence-card" key={clip._id}>
        <div className={`evidence-art ${clip.color}`}><img src={clip.thumbnailUrl} alt={`Ảnh minh họa ${clip.game}`} loading="lazy" width="640" height="360"/><span className="glass-tag">Ảnh minh họa · {clip.duration}</span></div>
        <div className="evidence-body"><small className="accent">{clip.game}</small><h2>{clip.title}</h2><p>{clip.description}</p><span className="muted">Người chơi: @{clip.author}</span></div>
      </article>,
    )}</div> : <div className="evidence-empty"><Library size={40} aria-hidden="true"/><h2>Chưa có clip phù hợp</h2><p>{clips.length ? 'Thử đổi trò chơi hoặc xóa nội dung tìm kiếm.' : 'Thư viện hiện chưa có clip. Hãy quay lại sau.'}</p>{(query || game !== 'all') && <button onClick={() => { setQuery(''); setGame('all'); setPage(1); }}>Xóa bộ lọc</button>}</div>}
    <nav className="pagination" aria-label="Phân trang Evidence">
      <button onClick={() => setPage(currentPage - 1)} disabled={totalPages === 0 || currentPage <= 1}>Previous</button>
      <span aria-live="polite" aria-atomic="true">Trang {totalPages ? currentPage : 0} / {totalPages}</span>
      <button onClick={() => setPage(currentPage + 1)} disabled={totalPages === 0 || currentPage >= totalPages}>Next</button>
    </nav>
    <p className="notice">Các clip và thời lượng là dữ liệu mẫu; ảnh minh họa được lưu cùng dự án. Chưa có gameplay thật, upload, bình luận hoặc lưu clip.</p>
  </section>;
}
