import { getApps, initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};
let result;
export function getChatAuth() {
  if (result) return result;
  if (!Object.values(config).every(value => value?.trim())) return { auth: null, error: 'Chưa cấu hình đầy đủ Firebase client.' };
  try {
    const app = getApps().find(app => app.name === 'guildspace-chat') || initializeApp(config, 'guildspace-chat');
    result = { auth: getAuth(app), error: '' };
  } catch { result = { auth: null, error: 'Cấu hình Firebase client không hợp lệ.' }; }
  return result;
}
