import { isChatRoom } from '../../../../shared/chatProtocol.js';

export function isChatMessage(message) {
  return message && typeof message._id === 'string' && /^[a-f\d]{24}$/i.test(message._id) &&
    isChatRoom(message.roomId) && typeof message.senderUid === 'string' &&
    typeof message.senderName === 'string' && typeof message.text === 'string' &&
    ['member', 'moderator', 'admin'].includes(message.role) && Number.isFinite(Date.parse(message.createdAt));
}
export function mergeMessages(current, incoming, roomId) {
  const byId = new Map();
  for (const message of [...current, ...incoming]) {
    if (isChatMessage(message) && message.roomId === roomId) byId.set(message._id, message);
  }
  return [...byId.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a._id.localeCompare(b._id)).slice(-100);
}
