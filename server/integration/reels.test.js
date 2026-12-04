import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { app } from '../src/app.js';
import { connectDatabase } from '../src/db.js';
import { Reel } from '../src/models/Reel.js';
import { seedReels } from '../src/seedReels.js';

test('real isolated MongoDB: safe seed, HTTP errors and 25 simultaneous atomic increments', { timeout: 240000 }, async () => {
  // Never connects to MONGODB_URI or touches an existing local database.
  const mongo = await MongoMemoryServer.create({ instance: { dbName: 'guildspace_integration' } });
  let server;
  try {
    await connectDatabase(mongo.getUri());
    const first = await seedReels();
    assert.equal(first.upsertedCount, 3);
    const listBefore = await Reel.find().sort({ _id: 1 }).lean();
    const id = listBefore[0]._id.toString();
    server = app.listen(0, '127.0.0.1');
    await once(server, 'listening');
    const base = `http://127.0.0.1:${server.address().port}/api/v2/reels`;
    const list = await fetch(base);
    assert.equal(list.status, 200);
    assert.equal((await list.json()).data.length, 3);
    assert.equal((await fetch(`${base}/invalid/endorse`, { method: 'PATCH' })).status, 400);
    assert.equal((await fetch(`${base}/${new mongoose.Types.ObjectId()}/endorse`, { method: 'PATCH' })).status, 404);
    const total = 25;
    const responses = await Promise.all(Array.from({ length: total }, () => fetch(`${base}/${id}/endorse`, { method: 'PATCH' })));
    assert.ok(responses.every(response => response.status === 200));
    const counts = await Promise.all(responses.map(async response => (await response.json()).data.endorsements));
    assert.deepEqual(counts.toSorted((a,b) => a-b), Array.from({ length: total }, (_, i) => i+1));
    const saved = await Reel.findById(id).lean();
    assert.equal(saved.endorsements, listBefore[0].endorsements + total);
    // Existing user edits, counters and timestamps survive a repeated seed.
    await Reel.findByIdAndUpdate(id, { $set: { title: 'User edited title' } });
    const beforeReseed = await Reel.findById(id).lean();
    const second = await seedReels();
    assert.equal(second.upsertedCount, 0);
    assert.deepEqual(await Reel.findById(id).lean(), beforeReseed);
    assert.equal(await Reel.countDocuments(), 3);
    console.log(`REAL MONGODB: ${total} concurrent PATCH -> before=${listBefore[0].endorsements}, after=${saved.endorsements}; repeat seed preserved edits/count/timestamps.`);
  } finally {
    if (server) await new Promise(resolve => server.close(resolve));
    await mongoose.disconnect();
    await mongo.stop();
  }
});
