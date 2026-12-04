import { pathToFileURL } from 'node:url';
import mongoose from 'mongoose';
import { sampleReels } from '../../shared/reelSamples.js';
import { Reel } from './models/Reel.js';
import { connectDatabase } from './db.js';

export async function seedReels() {
  // Validate all fixtures first. Existing documents are NEVER overwritten.
  for (const sample of sampleReels) await new Reel(sample).validate();
  const now = new Date();
  return Reel.bulkWrite(sampleReels.map(sample => ({ updateOne: {
    filter: { _id: sample._id }, update: { $setOnInsert: { ...sample, createdAt: now, updatedAt: now } }, upsert: true,
    timestamps: false,
  } })), { timestamps: false });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    if (!process.env.MONGODB_URI) throw new Error('Missing database configuration');
    await connectDatabase();
    const result = await seedReels();
    console.log(`Seed complete: inserted ${result.upsertedCount}; existing reels preserved.`);
  } catch {
    console.error('Seed failed. Check MONGODB_URI and database access; no delete operation was requested.');
    process.exitCode = 1;
  } finally { await mongoose.disconnect(); }
}
