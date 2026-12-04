// Fictional fixtures. Media is an external public sample, not actual gameplay.
const featuredClips = [
  { id: 'clip-1', title: 'Một khoảnh khắc, cả đội bùng nổ.', game: 'VALORANT', author: 'MinhGG', tag: 'Team highlights', duration: '0:30', color: 'violet', description: 'Chỗ dành cho pha clutch tiếp theo của bạn.' },
  { id: 'clip-2', title: 'Hành trình leo rank cùng đồng đội', game: 'LEAGUE OF LEGENDS', author: 'LinhPlays', tag: 'Ranked moments', duration: '0:45', color: 'blue', description: 'Clip minh họa cho thư viện Evidence.' },
  { id: 'clip-3', title: 'Một thế giới mới đang chờ', game: 'MINECRAFT', author: 'BlockBuilder', tag: 'Creative corner', duration: '0:24', color: 'green', description: 'Dữ liệu mẫu, chưa có video gameplay.' },
];
const moreClips = [
  { id: 'clip-4', title: 'Giữ site đến giây cuối cùng', game: 'VALORANT', author: 'KhoaAim', description: 'Phối hợp smoke và giữ góc cùng đồng đội.', color: 'violet' },
  { id: 'clip-5', title: 'Combo mở giao tranh', game: 'LEAGUE OF LEGENDS', author: 'AnMid', description: 'Chọn đúng thời điểm để tạo lợi thế giao tranh tổng.', color: 'blue' },
  { id: 'clip-6', title: 'Ngôi nhà trên đỉnh núi', game: 'MINECRAFT', author: 'CloudCraft', description: 'Ý tưởng xây nhà gỗ với ban công nhìn xuống thung lũng.', color: 'green' },
  { id: 'clip-7', title: 'Eco round đầy bất ngờ', game: 'VALORANT', author: 'BaoFlash', description: 'Một vòng đấu tiết kiệm với chiến thuật đánh chậm.', color: 'violet' },
  { id: 'clip-8', title: 'Pha tranh chấp rồng quyết định', game: 'LEAGUE OF LEGENDS', author: 'LongJungle', description: 'Kiểm soát tầm nhìn trước mục tiêu quan trọng.', color: 'blue' },
  { id: 'clip-9', title: 'Đường ray xuyên khu rừng', game: 'MINECRAFT', author: 'RailMaker', description: 'Kết nối hai căn cứ bằng tuyến đường sắt nhỏ.', color: 'green' },
  { id: 'clip-10', title: 'Retake cùng bộ đôi ăn ý', game: 'VALORANT', author: 'VyPeek', description: 'Trao đổi thông tin và tiến vào site từ hai hướng.', color: 'violet' },
  { id: 'clip-11', title: 'Lật ngược thế trận cuối game', game: 'LEAGUE OF LEGENDS', author: 'DucTop', description: 'Giữ bình tĩnh và tận dụng cơ hội phản công.', color: 'blue' },
  { id: 'clip-12', title: 'Khu vườn tự động đầu tiên', game: 'MINECRAFT', author: 'RedstoneVN', description: 'Thiết kế nông trại đơn giản cho thế giới sinh tồn.', color: 'green' },
  { id: 'clip-13', title: 'Luyện crosshair placement', game: 'VALORANT', author: 'NamCross', description: 'Một buổi luyện tập đặt tâm ở các góc thường gặp.', color: 'violet' },
  { id: 'clip-14', title: 'Bảo vệ xạ thủ trong combat', game: 'LEAGUE OF LEGENDS', author: 'MaiSupport', description: 'Di chuyển theo đội và dành kỹ năng cho đúng mục tiêu.', color: 'blue' },
  { id: 'clip-15', title: 'Khám phá hang động cùng bạn bè', game: 'MINECRAFT', author: 'CaveExplorer', description: 'Chuẩn bị đuốc, thức ăn và chia nhau khám phá.', color: 'green' },
];
// IDs are explicit fixture identifiers, independent of array position or render.
// Keep id as a compatibility alias for the existing Reels interface.
export const clips = [...featuredClips, ...moreClips].map(clip => ({
  tag: 'Community moments', duration: '0:30', ...clip,
  _id: clip.id,
  thumbnailUrl: `/images/${clip.color}-arena.svg`,
}));
export const sampleVideoUrl = 'https://interactive-examples.mdn.mozilla.net/media/cc0-videos/flower.mp4';
export const rooms = [
  { id: 'general', name: 'Sảnh chung', description: 'Chuyện game mỗi ngày', messages: [{ id: 'm1', author: 'MinhGG', text: 'Tối nay có ai vào chơi cùng không?', time: '20:30' }, { id: 'm2', author: 'LinhPlays', text: 'Có mình! Hẹn cả đội ở sảnh nhé.', time: '20:32' }] },
  { id: 'valorant', name: 'Valorant', description: 'Tìm đồng đội, chia sẻ chiến thuật', messages: [{ id: 'm3', author: 'KhoaAim', text: 'Mọi người thường luyện aim như thế nào?', time: '19:15' }] },
  { id: 'minecraft', name: 'Minecraft', description: 'Cùng xây thế giới của bạn', messages: [] },
];
