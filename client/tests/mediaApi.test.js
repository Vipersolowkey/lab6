import test from 'node:test';
import assert from 'node:assert/strict';
import { createMediaApi, validateMediaFile } from '../src/features/media/api.js';
test('direct upload sends token only to backend and waits for storage success', async () => {
  const calls = []; const file = new File(['png'], 'photo.png', { type: 'image/png' });
  const api = createMediaApi({ base: 'https://api.invalid', getToken: async () => 'secret', fetchImpl: async (url, options) => {
    calls.push({ url, options });
    if (url.endsWith('/sign')) return { ok: true, json: async () => ({ uploadId: 'id', url: 'https://s3.invalid', fields: { key: 'quarantine/id' } }) };
    if (url === 'https://s3.invalid') return { ok: true };
    return { ok: true, json: async () => ({ data: { caption: 'hello' } }) };
  } });
  const result = await api.upload(file, 'hello', () => {});
  assert.equal(result.data.caption, 'hello'); assert.equal(calls.length, 3);
  assert.equal(calls[0].options.headers.Authorization, 'Bearer secret');
  assert.equal(calls[1].options.headers, undefined); assert.ok(calls[1].options.body instanceof FormData);
  assert.deepEqual(JSON.parse(calls[2].options.body), { uploadId: 'id', caption: 'hello' });
});
test('client rejects invalid files and never completes failed S3 upload', async () => {
  assert.throws(() => validateMediaFile({ type: 'image/svg+xml', size: 4 }));
  assert.throws(() => validateMediaFile({ type: 'image/png', size: 5242881 }));
  let calls = 0;
  const api = createMediaApi({ base: '', getToken: async () => 'token', fetchImpl: async () => {
    calls++; return calls === 1 ? { ok: true, json: async () => ({ url: 'https://s3.invalid', fields: {} }) } : { ok: false };
  } });
  await assert.rejects(api.upload(new File(['x'], 'a.png', { type: 'image/png' }), '', () => {}));
  assert.equal(calls, 2);
});
