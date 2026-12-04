import { Router } from 'express';
import mongoose from 'mongoose';
import { Message } from '../models/Message.js';
import { firebaseAuth } from '../middleware/firebaseAuth.js';
import { getPusherServer } from '../services/pusher.js';
import { chatRooms, channelRoom, isChatRoom, MAX_MESSAGE_LENGTH, serializeMessage } from '../../../shared/chatProtocol.js';
import { relayStatus } from '../services/messageRelay.js';

export function createChatRouter({ model = Message, verifyToken, isConnected = () => mongoose.connection.readyState === 1, getPublisher = getPusherServer, getStatus = () => relayStatus } = {}) {
  const router = Router();
  router.use(firebaseAuth(verifyToken));
  // Policy: every authenticated Firebase account can access all three community rooms.
  // The same allowlist is enforced for history, writes, and subscription authorization.
  router.get('/rooms', (_req, res) => res.json({ data: chatRooms, access: 'authenticated-community' }));
  router.get('/status', (_req, res) => res.json({ data: getStatus() }));
  router.post('/pusher/auth', (req, res) => {
    const { socket_id: socketId, channel_name: channelName } = req.body || {};
    if (typeof socketId !== 'string' || !/^\d+\.\d+$/.test(socketId) || socketId.length > 80 || typeof channelName !== 'string') return res.status(400).json({ error: 'Invalid subscription request' });
    if (!channelRoom(channelName)) return res.status(403).json({ error: 'Channel not allowed' });
    const publisher = getPublisher();
    if (!publisher) return res.status(503).json({ error: 'Pusher not configured' });
    res.json(publisher.authorizeChannel(socketId, channelName));
  });
  router.use('/rooms/:roomId/messages', (req, res, next) => {
    if (!isChatRoom(req.params.roomId)) return res.status(404).json({ error: 'Room not found' });
    if (!isConnected()) return res.status(503).json({ error: 'MongoDB unavailable' });
    next();
  });
  router.get('/rooms/:roomId/messages', async (req, res) => {
    const latest = await model.find({ roomId: req.params.roomId }).sort({ createdAt: -1, _id: -1 }).limit(100).lean();
    res.json({ data: latest.reverse().map(serializeMessage), limit: 100 });
  });
  router.post('/rooms/:roomId/messages', async (req, res) => {
    const body = req.body;
    if (!body || Array.isArray(body) || Object.keys(body).some(key => key !== 'text') || typeof body.text !== 'string' || !body.text.trim() || body.text.trim().length > MAX_MESSAGE_LENGTH) {
      return res.status(400).json({ error: `Only text is accepted; use 1–${MAX_MESSAGE_LENGTH} characters.` });
    }
    const message = await model.create({
      roomId: req.params.roomId, senderUid: req.chatUser.uid,
      senderName: req.chatUser.name, role: req.chatUser.role, text: body.text.trim(),
    });
    // Publication is exclusively driven by MongoDB inserts, not a second trigger here.
    res.status(201).json({ data: serializeMessage(message) });
  });
  return router;
}
