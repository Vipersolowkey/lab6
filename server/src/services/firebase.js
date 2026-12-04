import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';

export async function verifyFirebaseToken(token) {
  const { FIREBASE_PROJECT_ID: projectId, FIREBASE_CLIENT_EMAIL: clientEmail, FIREBASE_PRIVATE_KEY: privateKey } = process.env;
  if (!projectId || !clientEmail || !privateKey) {
    const error = new Error('Firebase Admin not configured');
    error.code = 'chat/auth-unavailable';
    throw error;
  }
  let app = getApps().find(app => app.name === 'guildspace-chat');
  if (!app) {
    try { app = initializeApp({ credential: cert({ projectId, clientEmail, privateKey: privateKey.replace(/\\n/g, '\n') }) }, 'guildspace-chat'); }
    catch {
      const error = new Error('Firebase Admin configuration invalid');
      error.code = 'chat/auth-unavailable';
      throw error;
    }
  }
  return getAuth(app).verifyIdToken(token, true);
}
