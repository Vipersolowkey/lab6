import { Router } from 'express';
import mongoose from 'mongoose';
import { Reel } from '../models/Reel.js';

export function createReelsRouter({ model = Reel, isConnected = () => mongoose.connection.readyState === 1 } = {}) {
  const router = Router();
  const requireDatabase = (_req, res, next) => {
    if (!isConnected()) return res.status(503).json({ error: 'MongoDB unavailable. Configure MONGODB_URI and start MongoDB.' });
    next();
  };
  router.get('/', requireDatabase, async (_req, res) => {
    const data = await model.find().sort({ createdAt: -1, _id: 1 }).lean();
    res.json({ data, mode: 'database' });
  });
  router.patch('/:id/endorse', (req, res, next) => {
    if (!mongoose.isObjectIdOrHexString(req.params.id)) return res.status(400).json({ error: 'Invalid reel ID' });
    next();
  }, requireDatabase, async (req, res) => {
    // Atomic server-side increment; never read-modify-save or trust a client count.
    const reel = await model.findByIdAndUpdate(req.params.id,
      { $inc: { endorsements: 1 } }, { new: true, runValidators: true });
    if (!reel) return res.status(404).json({ error: 'Reel not found' });
    res.json({ data: reel });
  });
  return router;
}
