import mongoose from 'mongoose';

const httpUrl = value => /^https?:\/\//i.test(value);
const reelSchema = new mongoose.Schema({
  title: { type: String, required: true, trim: true, maxlength: 200 },
  author: { type: String, required: true, trim: true, maxlength: 80 },
  game: { type: String, default: 'COMMUNITY', maxlength: 80 },
  description: { type: String, default: '', maxlength: 2000 },
  videoUrl: { type: String, required: true, validate: httpUrl },
  posterUrl: { type: String, default: '' },
  endorsements: { type: Number, default: 0, min: 0 },
}, { timestamps: true, bufferCommands: false });

export const Reel = mongoose.model('Reel', reelSchema);
