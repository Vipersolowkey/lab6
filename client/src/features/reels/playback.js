// Kept separate so observer transitions, rejected play promises and cleanup
// can be tested without claiming to simulate a browser's media pipeline.
export function observeReelPlayback(video, {
  Observer = globalThis.IntersectionObserver,
  page = globalThis.document,
  onProblem = () => {},
} = {}) {
  let disposed = false;
  let visible = !Observer;
  let userPaused = false;
  let request = 0;
  const eligible = () => !disposed && visible && !page.hidden;
  const pause = () => { request += 1; video.pause(); };
  const play = async () => {
    if (!eligible() || userPaused) return;
    const currentRequest = ++request;
    try {
      await video.play();
      // A pending play may resolve after a scroll, tab switch, or unmount.
      if (!eligible() || userPaused) video.pause();
      else if (currentRequest === request) onProblem('');
    } catch {
      if (eligible() && currentRequest === request) onProblem('Không thể tự phát. Nhấn Phát hoặc dùng điều khiển trên video.');
    }
  };
  const observer = Observer ? new Observer(entries => {
    for (const entry of entries) {
      if (entry.target !== video) continue;
      visible = entry.isIntersecting && entry.intersectionRatio >= 0.75;
      if (eligible() && !userPaused) void play();
      else pause();
    }
  }, { threshold: 0.75 }) : null;
  observer?.observe(video);
  const onVisibility = () => {
    if (eligible() && !userPaused) void play();
    else pause();
  };
  page.addEventListener('visibilitychange', onVisibility);
  return {
    async toggle() {
      if (!video.paused) { userPaused = true; pause(); }
      else { userPaused = false; await play(); }
    },
    disconnect() {
      disposed = true;
      observer?.disconnect();
      page.removeEventListener('visibilitychange', onVisibility);
      pause();
    },
  };
}
