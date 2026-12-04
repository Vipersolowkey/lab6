import mongoose from 'mongoose';
import { chatRooms, MAX_MESSAGE_LENGTH } from '../../../shared/chatProtocol.js';

const messageSchema = new mongoose.Schema({
  roomId: { type: String, required: true, enum: chatRooms.map(room => room._id) },
  senderUid: { type: String, required: true, maxlength: 128 },
  senderName: { type: String, required: true, trim: true, maxlength: 80 },
  role: { type: String, enum: ['member', 'moderator', 'admin'], default: 'member', required: true },
  text: { type: String, required: true, trim: true, maxlength: MAX_MESSAGE_LENGTH },
}, { timestamps: true, bufferCommands: false });
messageSchema.index({ roomId: 1, createdAt: -1, _id: -1 });
export const Message = mongoose.model('Message', messageSchema);
