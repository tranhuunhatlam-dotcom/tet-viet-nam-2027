// Hệ thống Cấp độ (XP tăng dần) và Huy hiệu thành tích cho Tết Việt Nam 2027

export function xpRequiredForLevel(level) {
  // Level 1 -> 2 cần 100 XP, mỗi cấp sau tăng thêm 50 XP
  return 100 + Math.max(0, level - 1) * 50;
}

export function getLevelInfo(totalXp = 0) {
  let level = 1;
  let remaining = Math.max(0, Math.floor(totalXp));
  let needed = xpRequiredForLevel(level);

  while (remaining >= needed && level < 99) {
    remaining -= needed;
    level += 1;
    needed = xpRequiredForLevel(level);
  }

  return {
    level,
    currentLevelXp: remaining,
    nextLevelXpRequired: needed,
    progressPct: Math.min(100, Math.round((remaining / needed) * 100)),
  };
}

export const BADGE_DEFINITIONS = [
  { id: 'Người chơi mới', icon: '🌱', desc: 'Gia nhập Hội Xuân Tết 2027' },
  { id: 'Chiến thắng đầu tiên', icon: '🏆', desc: 'Giành chiến thắng đầu tiên' },
  { id: 'Cao thủ đường đua', icon: '🏎️', desc: 'Đạt từ 300 điểm ở Đường Đua Ngày Tết' },
  { id: 'Vua gói bánh chưng', icon: '🟩', desc: 'Đạt từ 300 điểm ở Đại Chiến Gói Bánh Chưng' },
  { id: 'Bậc thầy nối từ', icon: '🔤', desc: 'Đạt từ 300 điểm ở Nối Từ Siêu Tốc' },
  { id: 'Vua Đầu Bếp Tết', icon: '🍳', desc: 'Đạt từ 300 điểm ở Tết Kitchen Battle 3D' },
  { id: 'Chiến thắng 10 trận', icon: '🔥', desc: 'Thắng ít nhất 10 trận đấu' },
  { id: 'Chiến thắng 50 trận', icon: '👑', desc: 'Thắng ít nhất 50 trận đấu' },
  { id: 'Người chơi chăm chỉ', icon: '⚡', desc: 'Hoàn thành ít nhất 15 trận đấu' },
  { id: 'Top 10 bảng xếp hạng', icon: '🥇', desc: 'Lọt vào Top 10 Bảng Vàng toàn hệ thống' },
];

export function computeEarnedBadges(profile, rankIndex = null) {
  const badges = new Set(profile.badges || ['Người chơi mới']);
  badges.add('Người chơi mới');

  const wins = profile.gamesWon ?? profile.wins ?? 0;
  const played = profile.gamesPlayed || 0;
  const gameScores = profile.gameScores || {};

  if (wins >= 1) badges.add('Chiến thắng đầu tiên');
  if ((gameScores.race || 0) >= 300) badges.add('Cao thủ đường đua');
  if ((gameScores.banhchung || 0) >= 300) badges.add('Vua gói bánh chưng');
  if ((gameScores.wordchain || 0) >= 300) badges.add('Bậc thầy nối từ');
  if ((gameScores.kitchen || 0) >= 300) badges.add('Vua Đầu Bếp Tết');
  if (wins >= 10) badges.add('Chiến thắng 10 trận');
  if (wins >= 50) badges.add('Chiến thắng 50 trận');
  if (played >= 15) badges.add('Người chơi chăm chỉ');
  if (rankIndex !== null && rankIndex >= 0 && rankIndex < 10) {
    badges.add('Top 10 bảng xếp hạng');
  }

  return Array.from(badges);
}

export const GAME_MAX_REWARDS = {
  race: { maxScore: 500, maxCoins: 300 },
  banhchung: { maxScore: 500, maxCoins: 300 },
  wordchain: { maxScore: 600, maxCoins: 350 },
  kitchen: { maxScore: 600, maxCoins: 350 },
};
