const listeners = new Set();
export function subscribeSentMessage(listener) { listeners.add(listener); return () => listeners.delete(listener); }
export function notifySentMessage(message) { listeners.forEach(listener => listener(message)); }
