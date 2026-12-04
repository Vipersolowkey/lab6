import { verifyFirebaseToken } from '../services/firebase.js';

export function firebaseAuth(verifyToken = verifyFirebaseToken) {
  return async (req, res, next) => {
    const match = /^Bearer ([^\s]+)$/i.exec(req.get('Authorization') || '');
    if (!match) return res.status(401).json({ error: 'Firebase ID token required' });
    try {
      const decoded = await verifyToken(match[1]);
      if (!decoded?.uid || typeof decoded.uid !== 'string' || decoded.uid.length > 128) throw new Error('Invalid identity');
      req.chatUser = {
        uid: decoded.uid,
        name: typeof decoded.name === 'string' && decoded.name.trim() ? decoded.name.trim().slice(0, 80) : 'Game thủ',
        role: ['admin', 'moderator'].includes(decoded.chatRole) ? decoded.chatRole : 'member',
      };
      next();
    } catch (error) {
      if (error.code === 'chat/auth-unavailable') return res.status(503).json({ error: 'Firebase Admin not configured' });
      // Operational configuration/network failure is not proof of a bad token.
      const invalid = !error.code || ['auth/id-token-expired', 'auth/id-token-revoked', 'auth/argument-error', 'auth/invalid-id-token', 'auth/user-disabled', 'auth/user-not-found'].includes(error.code);
      res.status(invalid ? 401 : 503).json({ error: invalid ? 'Invalid or expired Firebase ID token' : 'Firebase verification unavailable' });
    }
  };
}
