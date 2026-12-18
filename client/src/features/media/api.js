export const MAX_MEDIA_BYTES = 5242880;
export function validateMediaFile(file) {
  if (!file || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('Chọn ảnh JPEG, PNG hoặc WebP.');
  if (!file.size || file.size > MAX_MEDIA_BYTES) throw new Error('Ảnh phải từ 1 byte đến 5 MiB.');
}
export function createMediaApi({ base, getToken, fetchImpl = fetch }) {
  async function request(path, body) {
    const token = await getToken();
    const response = await fetchImpl(`${base}/api/v2/media${path}`, {
      method: body ? 'POST' : 'GET', signal: AbortSignal.timeout(60000),
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.error || 'Yêu cầu media thất bại.');
    return result;
  }
  return {
    list: () => request('/posts'),
    async upload(file, caption, phase) {
      validateMediaFile(file); phase('Đang xin quyền upload…');
      const signed = await request('/uploads/sign', { mimeType: file.type, size: file.size });
      const form = new FormData();
      for (const [key, value] of Object.entries(signed.fields)) form.append(key, value);
      form.append('file', file);
      phase('Đang upload trực tiếp lên S3…');
      // Never send Firebase credentials to the storage provider.
      const response = await fetchImpl(signed.url, { method: 'POST', body: form, signal: AbortSignal.timeout(60000) });
      if (!response.ok) throw new Error('S3 từ chối upload. Kiểm tra CORS, policy và thời hạn.');
      phase('Đang kiểm tra nội dung ảnh và lưu bài…');
      return request('/posts', { uploadId: signed.uploadId, caption });
    },
  };
}
