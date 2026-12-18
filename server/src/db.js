import mongoose from 'mongoose';

export async function connectDatabase(uri = process.env.MONGODB_URI) {
  if (!uri) return false;
  // Mongoose 8 currently pins driver 6.x; fail closed on advisory-affected options.
  if (!uri.startsWith('mongodb://') || /[?&]timeoutMS=/i.test(uri)) {
    throw new Error('Use a standard mongodb:// host-list URI without timeoutMS (see docs/LAB6_MEDIA.md).');
  }
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000, connectTimeoutMS: 5000 });
  return true;
}
