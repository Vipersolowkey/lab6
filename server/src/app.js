import express from 'express';
import cors from 'cors';
import { clips, rooms } from '../../shared/sampleData.js';
import { createReelsRouter } from './routes/reels.js';
import { createChatRouter } from './routes/chat.js';
import { createMediaRouter } from './routes/media.js';
export function createApp({ reels, chat, media } = {}) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
  app.use(express.json({ limit: '16kb' }));
  app.get('/api/health', (_req, res) => res.json({ status: 'ok', mode: 'sample' }));
  app.get('/api/clips', (_req, res) => res.json({ data: clips, mode: 'sample' }));
  app.get('/api/rooms', (_req, res) => res.json({ data: rooms.map(({ messages, ...room }) => ({ ...room, messageCount: messages.length })), mode: 'sample' }));
  app.get('/api/rooms/:id/messages', (req, res) => {
    const room = rooms.find(room => room.id === req.params.id);
    if (!room) return res.status(404).json({ error: 'Room not found' });
    res.json({ data: room.messages, mode: 'sample' });
  });
  app.use('/api/v2/media', createMediaRouter(media));
  app.use('/api/v2/reels', createReelsRouter(reels));
  app.use('/api/v2/chat', createChatRouter(chat));
  app.use((_req, res) => res.status(404).json({ error: 'Endpoint not found' }));
  // Express 5 forwards rejected async route promises to this handler.
  // Do not return driver messages, connection strings, or stack traces.
  app.use((error, _req, res, _next) => {
    const status = error.status >= 400 && error.status < 500 ? error.status : 500;
    res.status(status).json({ error: status === 500 ? 'Internal server error' : (error.publicMessage || 'Invalid request') });
  });
  return app;
}
export const app = createApp();
