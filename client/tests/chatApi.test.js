import test from 'node:test';
import assert from 'node:assert/strict';
import { createChatApi } from '../src/features/chat/api.js';

test('chat API fetches a fresh ID token per request and sends only text for POST', async () => {
  let tokens = 0;
  const user = { getIdToken: async () => `token-${++tokens}` };
  const calls = [];
  const request = createChatApi('http://localhost:3001', async (url, options) => {
    calls.push({ url, options }); return { ok: true, json: async () => ({ data: [] }) };
  });
  await request('/rooms/general/messages', { user });
  await request('/rooms/general/messages', { user, method: 'POST', body: { text: 'Hello' } });
  assert.equal(calls[0].options.headers.Authorization, 'Bearer token-1');
  assert.equal(calls[1].options.headers.Authorization, 'Bearer token-2');
  assert.equal(calls[1].options.body, '{"text":"Hello"}');
  assert.equal(calls[1].url, 'http://localhost:3001/api/v2/chat/rooms/general/messages');
});
test('chat API refuses anonymous calls and reports 401 instead of fake success', async () => {
  const request = createChatApi('http://localhost:3001', async () => ({ ok: false, status: 401 }));
  await assert.rejects(request('/rooms'), /đăng nhập/);
  await assert.rejects(request('/rooms', { user: { getIdToken: async () => 'invalid' } }), /không hợp lệ/);
});
