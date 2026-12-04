import { app } from './app.js';
import mongoose from 'mongoose';
import { connectDatabase } from './db.js';
import { Message } from './models/Message.js';
import { startMessageRelay } from './services/messageRelay.js';
const port = Number(process.env.PORT || 3001);
let relay;
try {
  const connected = await connectDatabase();
  console.log(connected ? 'MongoDB connected.' : 'MONGODB_URI is not set; Reels API returns 503. Sample APIs remain available.');
  if (connected) {
    await Message.init();
    relay = startMessageRelay();
  }
  const server = app.listen(port, '127.0.0.1', () => console.log(`Guildspace API: http://localhost:${port}`));
  let stopping = false;
  async function shutdown() {
    if (stopping) return;
    stopping = true;
    const httpClosed = new Promise(resolve => server.close(resolve));
    await relay?.close();
    await httpClosed;
    await mongoose.disconnect();
    process.exit(0);
  }
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, shutdown);
} catch {
  console.error('Cannot connect to MongoDB. Check MONGODB_URI and database availability.');
  await relay?.close();
  await mongoose.disconnect();
  process.exitCode = 1;
}
