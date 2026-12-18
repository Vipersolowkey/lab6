import mongoose from 'mongoose';
const postSchema = new mongoose.Schema({
  authorId: { type: String, required: true, maxlength: 128 },
  uploadId: { type: String, required: true, unique: true },
  mediaUrl: { type: String, required: true },
  storageKey: { type: String, required: true },
  caption: { type: String, default: '', maxlength: 2000 },
  mimeType: { type: String, required: true, enum: ['image/webp'] },
  size: { type: Number, required: true, min: 1, max: 5242880 },
}, { timestamps: true, strict: 'throw' });
postSchema.index({ createdAt: -1, _id: -1 });
postSchema.index({ authorId: 1, createdAt: -1 });
export const Post = mongoose.model('Post', postSchema);
const uploadSchema = new mongoose.Schema({
  _id: String, authorId: { type: String, required: true }, key: { type: String, required: true },
  mimeType: String, size: Number, expiresAt: Date,
  state: { type: String, enum: ['pending', 'verifying', 'complete'], default: 'pending' },
}, { timestamps: true, strict: 'throw' });
uploadSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 86400 });
export const MediaUpload = mongoose.model('MediaUpload', uploadSchema);
