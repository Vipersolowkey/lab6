export const chatApiUrl = import.meta.env?.VITE_API_URL?.trim().replace(/\/+$/, '') || '';

export function createChatApi(baseUrl, fetcher = globalThis.fetch) {
  return async function request(path, { user, method = 'GET', body, signal } = {}) {
    if (!user) throw new Error('Bạn cần đăng nhập để sử dụng Chat.');
    const token = await user.getIdToken();
    const response = await fetcher(`${baseUrl}/api/v2/chat${path}`, {
      method, headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      ...(body ? { body: JSON.stringify(body) } : {}),
      signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(12000)]) : AbortSignal.timeout(12000),
    });
    if (!response.ok) throw new Error(response.status === 401 ? 'Phiên đăng nhập không hợp lệ. Đăng nhập lại để tiếp tục.' : `Chat API trả HTTP ${response.status}. Nếu vừa gửi tin, tải lại lịch sử trước khi gửi lại.`);
    return response.json();
  };
}
export const chatRequest = createChatApi(chatApiUrl);
