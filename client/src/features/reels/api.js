function validReel(reel) {
  return reel && typeof reel._id === 'string' && /^[a-f\d]{24}$/i.test(reel._id) &&
    typeof reel.title === 'string' && typeof reel.author === 'string' &&
    typeof reel.videoUrl === 'string' && /^https?:\/\//i.test(reel.videoUrl) &&
    Number.isFinite(reel.endorsements) && reel.endorsements >= 0;
}

export function createReelsApi(baseUrl, fetcher = globalThis.fetch) {
  const base = baseUrl.replace(/\/+$/, '');
  async function request(path, options = {}) {
    const response = await fetcher(`${base}/api/v2/reels${path}`, {
      ...options, signal: options.signal
        ? AbortSignal.any([options.signal, AbortSignal.timeout(10000)])
        : AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`API trả HTTP ${response.status}. Chưa xác nhận thay đổi; tải lại danh sách để đối chiếu.`);
    return response.json();
  }
  return {
    async list(signal) {
      const result = await request('', { signal });
      if (!Array.isArray(result.data) || !result.data.every(validReel)) throw new Error('Dữ liệu Reels API không hợp lệ.');
      return result.data;
    },
    async endorse(id, signal) {
      const result = await request(`/${encodeURIComponent(id)}/endorse`, { method: 'PATCH', signal });
      if (!validReel(result.data) || result.data._id !== id) throw new Error('Phản hồi endorsement không hợp lệ; tải lại để đối chiếu.');
      return result.data;
    },
  };
}
