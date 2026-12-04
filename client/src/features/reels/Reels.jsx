import { useEffect, useRef, useState } from 'react';
import { Heart, Pause, Play, Volume2, VolumeX, MessagesSquare } from 'lucide-react';
import { sampleReels } from '../../../../shared/reelSamples';
import { useAppDispatch } from '../../state/contexts';
import { observeReelPlayback } from './playback';
import { createReelsApi } from './api';
import './reels.css';

const apiUrl = import.meta.env.VITE_API_URL?.trim();
const api = apiUrl ? createReelsApi(apiUrl) : null;

function ReelCard({ reel, sampleMode }) {
  const videoRef = useRef(null);
  const playbackRef = useRef(null);
  const pendingRef = useRef(false);
  const endorsementRequest = useRef(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);
  const [playbackProblem, setPlaybackProblem] = useState('');
  const [mediaError, setMediaError] = useState(false);
  const [count, setCount] = useState(reel.endorsements);
  const [pending, setPending] = useState(false);
  const [endorseError, setEndorseError] = useState('');

  useEffect(() => {
    const playback = observeReelPlayback(videoRef.current, { onProblem: setPlaybackProblem });
    playbackRef.current = playback;
    return () => {
      playback.disconnect();
      playbackRef.current = null;
      endorsementRequest.current?.abort();
    };
  }, []);

  async function endorse() {
    if (sampleMode || !api || pendingRef.current) return;
    pendingRef.current = true;
    const controller = new AbortController();
    endorsementRequest.current = controller;
    setPending(true);
    setEndorseError('');
    try {
      const updated = await api.endorse(reel._id, controller.signal);
      if (!controller.signal.aborted) setCount(previous => Math.max(previous, updated.endorsements));
    } catch (error) {
      if (!controller.signal.aborted) setEndorseError(error.message || 'Không xác nhận được endorsement. Tải lại danh sách để đối chiếu.');
    } finally {
      pendingRef.current = false;
      if (!controller.signal.aborted) setPending(false);
    }
  }

  return <article className="short-reel" aria-label={`${reel.title} — ${reel.author}`}>
    <video ref={videoRef} src={reel.videoUrl} poster={reel.posterUrl || undefined}
      muted={muted} playsInline loop controls preload="metadata" aria-label={`Video: ${reel.title}`}
      onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} onVolumeChange={event => setMuted(event.currentTarget.muted)}
      onError={() => setMediaError(true)} />
    <div className="reel-shade" aria-hidden="true"/>
    <div className="short-reel-meta"><span className="game-tag">{reel.game || 'COMMUNITY'}</span><h2>{reel.title}</h2><p>@{reel.author}</p><p>{reel.description}</p>
      {mediaError && <p className="reel-feedback" role="alert">Không tải được video. Kiểm tra Internet hoặc URL media; bạn vẫn có thể cuộn sang reel khác.</p>}
      {!mediaError && playbackProblem && <p className="reel-feedback" role="status">{playbackProblem}</p>}
      {endorseError && <p className="reel-feedback" role="alert">{endorseError}</p>}
    </div>
    <div className="reel-actions">
      <button onClick={() => void playbackRef.current?.toggle()} disabled={mediaError} aria-label={`${playing ? 'Tạm dừng' : 'Phát'} video ${reel.title}`}>{playing ? <Pause/> : <Play/>}<span>{playing ? 'Dừng' : 'Phát'}</span></button>
      <button onClick={() => { const video = videoRef.current; video.muted = !video.muted; setMuted(video.muted); }} aria-label={`${muted ? 'Bật' : 'Tắt'} âm thanh video ${reel.title}`} aria-pressed={!muted}>{muted ? <VolumeX/> : <Volume2/>}<span>{muted ? 'Bật tiếng' : 'Tắt tiếng'}</span></button>
      <button onClick={() => void endorse()} disabled={sampleMode || pending} aria-busy={pending} aria-label={sampleMode ? `Endorsement chỉ xem trong chế độ mẫu: ${count}` : `Endorse video ${reel.title}, hiện có ${count}`}><Heart/><span aria-live="polite">{pending ? 'Đang gửi…' : count}</span><small>{sampleMode ? 'Mẫu · chỉ xem' : 'Endorse'}</small></button>
    </div>
  </article>;
}

// Dispatch-only consumer, preserving the split-context exercise.
function GoToChat() {
  const dispatch = useAppDispatch();
  return <button className="reels-chat" onClick={() => dispatch({ type: 'tab/selected', payload: 'chat' })} aria-label="Mở phòng Chat"><MessagesSquare size={18}/><span>Chat</span></button>;
}

export default function Reels() {
  const [sampleMode, setSampleMode] = useState(!api);
  const [result, setResult] = useState({ status: api ? 'loading' : 'ready', reels: api ? [] : sampleReels, error: '' });
  const [revision, setRevision] = useState(0);
  useEffect(() => {
    if (sampleMode || !api) return;
    const controller = new AbortController();
    api.list(controller.signal).then(reels => {
      if (!controller.signal.aborted) setResult({ status: 'ready', reels, error: '' });
    }).catch(error => {
      if (!controller.signal.aborted) setResult({ status: 'error', reels: [], error: error.message || 'Không kết nối được API.' });
    });
    return () => controller.abort();
  }, [sampleMode, revision]);
  const reels = sampleMode ? sampleReels : result.reels;
  function reload() {
    setResult({ status: 'loading', reels: [], error: '' });
    setRevision(value => value + 1);
  }
  return <section className="reels-page" aria-label="Reels video ngắn">
    <header className="reels-header"><div><h1>Reels<span>.</span></h1><p>{sampleMode ? 'Dữ liệu mẫu · endorsement chỉ xem' : 'MongoDB API · endorsement được lưu'}</p></div><div className="reels-header-actions">{api && (sampleMode ? <button onClick={() => { reload(); setSampleMode(false); }}>Dùng API</button> : <button onClick={reload}>Tải lại</button>)}<GoToChat/></div></header>
    {!sampleMode && result.status === 'loading' ? <div className="reels-state" role="status">Đang tải Reels…</div>
      : !sampleMode && result.status === 'error' ? <div className="reels-state" role="alert"><h2>Không tải được Reels</h2><p>{result.error}</p><button onClick={reload}>Thử lại</button><button onClick={() => setSampleMode(true)}>Xem dữ liệu mẫu</button></div>
        : reels.length === 0 ? <div className="reels-state"><h2>Chưa có reel</h2><p>Database chưa có video. Chạy seed để thêm dữ liệu mẫu.</p></div>
          : <div className="reels-feed" tabIndex={0} role="region" aria-label="Danh sách Reels, cuộn dọc để chuyển video">{reels.map(reel => <ReelCard key={`${sampleMode ? 'sample' : 'api'}-${revision}-${reel._id}`} reel={reel} sampleMode={sampleMode}/>)}</div>}
  </section>;
}
