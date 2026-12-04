export const chatRooms = [
  { _id: 'general', name: 'Sảnh chung', description: 'Chuyện game mỗi ngày' },
  { _id: 'valorant', name: 'Valorant', description: 'Tìm đồng đội và chia sẻ chiến thuật' },
  { _id: 'minecraft', name: 'Minecraft', description: 'Cùng xây thế giới của bạn' },
];
export const CHAT_EVENT = 'message:new';
export const MAX_MESSAGE_LENGTH = 2000;
export const isChatRoom = roomId => chatRooms.some(room => room._id === roomId);
export const roomChannel = roomId => `private-room-${roomId}`;
export const channelRoom = channel => chatRooms.find(room => roomChannel(room._id) === channel)?._id;

export function serializeMessage(doc) {
  return {
    _id: String(doc._id), roomId: doc.roomId, senderUid: doc.senderUid,
    senderName: doc.senderName, role: doc.role, text: doc.text,
    createdAt: new Date(doc.createdAt).toISOString(), updatedAt: new Date(doc.updatedAt).toISOString(),
  };
}
