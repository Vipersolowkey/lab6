import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import mongoose from 'mongoose';
import sharp from 'sharp';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { createApp } from '../src/app.js';
import { Post, MediaUpload } from '../src/models/Post.js';
import { MAX_MEDIA_BYTES } from '../src/services/mediaStorage.js';
test('media HTTP + isolated real MongoDB + mocked S3: ownership, validation, verification, replay and concurrency', { timeout: 240000 }, async () => {
  const mongo = await MongoMemoryServer.create(); let server;
  try {
    await mongoose.connect(mongo.getUri()); await Post.init(); await MediaUpload.init();
    const objects = new Map(); const saved = new Map();
    const png = await sharp({ create: { width: 2, height: 2, channels: 3, background: 'red' } }).png().toBuffer();
    const storage = {
      async sign(key, mime, size) { return { url: 'https://storage.invalid', fields: { key, 'Content-Type': mime, size } }; },
      async read(key) { if (!objects.has(key)) throw Object.assign(new Error(), { status: 409 }); return objects.get(key); },
      async save(key, bytes) { saved.set(key, bytes); },
      async view(key) { assert.ok(key.startsWith('verified/')); return `https://storage.invalid/${key}?signed`; },
    };
    const verifyToken = async token => { if (token === 'invalid') throw new Error(); return { uid: token }; };
    server = createApp({ media: { storage, verifyToken } }).listen(0, '127.0.0.1'); await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/v2/media`;
    async function call(path, body, token = 'alice') {
      const response = await fetch(base + path, { method: body ? 'POST' : 'GET', headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }, ...(body ? { body: JSON.stringify(body) } : {}) });
      return { status: response.status, body: await response.json() };
    }
    assert.equal((await call('/posts', null, '')).status, 401);
    assert.equal((await call('/posts', null, 'invalid')).status, 401);
    assert.equal((await call('/uploads/sign', { mimeType: 'image/svg+xml', size: 30 })).status, 400);
    assert.equal((await call('/uploads/sign', { mimeType: 'image/png', size: MAX_MEDIA_BYTES + 1 })).status, 413);
    assert.equal((await call('/uploads/sign', { mimeType: 'image/png', size: 0 })).status, 400);
    async function sign(bytes = png, mimeType = 'image/png') {
      const response = await call('/uploads/sign', { mimeType, size: bytes.length });
      assert.equal(response.status, 201); assert.equal(response.body.expiresIn, 300);
      objects.set(response.body.fields.key, bytes); return response.body;
    }
    const upload = await sign();
    assert.match(upload.fields.key, /^quarantine\/[a-f0-9]{64}\//);
    assert.equal((await call('/posts', { uploadId: upload.uploadId }, 'bob')).status, 404);
    assert.equal((await call('/posts', { uploadId: upload.uploadId, mediaUrl: 'https://evil.invalid' })).status, 400);
    assert.equal((await call('/posts', { uploadId: upload.uploadId, caption: 'a'.repeat(2001) })).status, 400);
    const results = await Promise.all([call('/posts', { uploadId: upload.uploadId, caption: 'Ảnh thật' }), call('/posts', { uploadId: upload.uploadId })]);
    assert.ok(results.some(result => result.status === 201)); assert.ok(results.every(result => [200,201,409].includes(result.status)));
    assert.equal(await Post.countDocuments(), 1);
    assert.equal((await call('/posts', { uploadId: upload.uploadId })).status, 200);
    const list = await call('/posts'); assert.equal(list.body.data.length, 1);
    const post = list.body.data[0]; assert.equal(post.authorId, 'alice'); assert.equal(post.mimeType, 'image/webp');
    assert.ok(post.displayUrl.includes('verified/')); assert.equal((await sharp(saved.get(post.storageKey)).metadata()).format, 'webp');
    // Replacing the still-signable quarantine object cannot change published bytes.
    const clean = Buffer.from(saved.get(post.storageKey)); objects.set(upload.fields.key, Buffer.from('malware'));
    assert.deepEqual(saved.get(post.storageKey), clean);
    const spoof = await sign(Buffer.from('MZ executable'), 'image/png');
    assert.equal((await call('/posts', { uploadId: spoof.uploadId })).status, 422);
    const corrupt = await sign(Buffer.concat([png.subarray(0,8), Buffer.alloc(40)]));
    assert.equal((await call('/posts', { uploadId: corrupt.uploadId })).status, 422);
    const mismatch = await sign(); objects.set(mismatch.fields.key, Buffer.concat([png, Buffer.from('x')]));
    assert.equal((await call('/posts', { uploadId: mismatch.uploadId })).status, 422);
    const huge = await sign(); objects.set(huge.fields.key, Buffer.alloc(MAX_MEDIA_BYTES + 1));
    assert.equal((await call('/posts', { uploadId: huge.uploadId })).status, 413);
    const expired = await sign(); await MediaUpload.updateOne({ _id: expired.uploadId }, { $set: { expiresAt: new Date(0) } });
    assert.equal((await call('/posts', { uploadId: expired.uploadId })).status, 410);
    for (let i = 0; i < 31; i++) await call('/posts', null, 'rate-user');
    assert.equal((await call('/posts', null, 'rate-user')).status, 429);
    assert.equal(await Post.countDocuments(), 1);
  } finally { if (server) await new Promise(resolve => server.close(resolve)); await mongoose.disconnect(); await mongo.stop(); }
});
