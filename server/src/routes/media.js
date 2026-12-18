import { Router } from 'express';
import mongoose from 'mongoose';
import { randomUUID, createHash } from 'node:crypto';
import { rateLimit } from 'express-rate-limit';
import { firebaseAuth } from '../middleware/firebaseAuth.js';
import { Post, MediaUpload } from '../models/Post.js';
import { createMediaStorage, MAX_MEDIA_BYTES, UPLOAD_SECONDS, mediaError } from '../services/mediaStorage.js';
import { verifyMedia, MEDIA_TYPES } from '../services/verifyMedia.js';
export function createMediaRouter({ storage = createMediaStorage(), verifyToken, ready = () => mongoose.connection.readyState === 1, requestLimit = 30 } = {}) {
  const router = Router();
  router.use(firebaseAuth(verifyToken));
  router.use(rateLimit({ windowMs: 60000, limit: requestLimit, keyGenerator: req => req.chatUser.uid,
    standardHeaders: 'draft-8', legacyHeaders: false, message: { error: 'Quá nhiều yêu cầu media. Thử lại sau.' } }));
  router.use((_req, _res, next) => { if (!ready()) throw mediaError(503, 'MongoDB chưa sẵn sàng.'); next(); });
  async function present(post) { return { ...post, displayUrl: await storage.view(post.storageKey) }; }
  router.post('/uploads/sign', async (req, res) => {
    const { mimeType, size } = req.body || {};
    if (!MEDIA_TYPES.includes(mimeType) || !Number.isInteger(size) || size < 1) throw mediaError(400, 'Định dạng hoặc dung lượng không hợp lệ.');
    if (size > MAX_MEDIA_BYTES) throw mediaError(413, 'File vượt quá 5 MiB.');
    const id = randomUUID();
    const owner = createHash('sha256').update(req.chatUser.uid).digest('hex');
    const key = `quarantine/${owner}/${id}`;
    const signed = await storage.sign(key, mimeType, size);
    await MediaUpload.create({ _id: id, authorId: req.chatUser.uid, key, mimeType, size,
      expiresAt: new Date(Date.now() + UPLOAD_SECONDS * 1000) });
    res.status(201).json({ uploadId: id, ...signed, expiresIn: UPLOAD_SECONDS });
  });
  router.post('/posts', async (req, res) => {
    const { uploadId, caption = '' } = req.body || {};
    if (typeof uploadId !== 'string' || !/^[0-9a-f-]{36}$/.test(uploadId) || typeof caption !== 'string' || caption.length > 2000
      || Object.keys(req.body).some(key => !['uploadId', 'caption'].includes(key))) throw mediaError(400, 'Chỉ chấp nhận uploadId và caption tối đa 2000 ký tự.');
    const owned = { _id: uploadId, authorId: req.chatUser.uid };
    const upload = await MediaUpload.findOne(owned).lean();
    if (!upload) throw mediaError(404, 'Upload không tồn tại hoặc không thuộc tài khoản.');
    const existing = await Post.findOne({ uploadId }).lean();
    if (existing) return res.json({ data: await present(existing) });
    if (upload.expiresAt <= new Date()) throw mediaError(410, 'Phiên upload hết hạn. Hãy chọn lại file.');
    const locked = await MediaUpload.findOneAndUpdate({ ...owned, state: 'pending' }, { $set: { state: 'verifying' } });
    if (!locked) throw mediaError(409, 'Upload đang được xác minh. Tải lại danh sách trước khi thử lại.');
    try {
      const clean = await verifyMedia(await storage.read(upload.key), upload.mimeType, upload.size);
      const storageKey = `verified/${randomUUID()}.webp`;
      await storage.save(storageKey, clean);
      // Never publish the mutable quarantine object. The browser cannot sign this key.
      const post = await Post.create({ authorId: req.chatUser.uid, uploadId, caption: caption.trim(),
        storageKey, mediaUrl: `/api/v2/media/posts/by-upload/${uploadId}/media`, mimeType: 'image/webp', size: clean.length });
      await MediaUpload.updateOne(owned, { $set: { state: 'complete' } });
      res.status(201).json({ data: await present(post.toObject()) });
    } catch (error) {
      await MediaUpload.updateOne({ ...owned, state: 'verifying' }, { $set: { state: 'pending' } });
      throw error;
    }
  });
  router.get('/posts', async (_req, res) => {
    const posts = await Post.find().sort({ createdAt: -1, _id: -1 }).limit(30).lean();
    res.set('Cache-Control', 'no-store').json({ data: await Promise.all(posts.map(present)) });
  });
  router.get('/posts/by-upload/:uploadId/media', async (req, res) => {
    const post = await Post.findOne({ uploadId: req.params.uploadId }).lean();
    if (!post) throw mediaError(404, 'Không tìm thấy bài đăng.');
    res.set('Cache-Control', 'no-store').redirect(await storage.view(post.storageKey));
  });
  return router;
}
