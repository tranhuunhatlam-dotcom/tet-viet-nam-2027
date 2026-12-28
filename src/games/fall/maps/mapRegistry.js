// Map Registry: Đăng ký metadata cho toàn bộ 10 bản đồ Tết Fall Challenge 3D
// Kiểm tra tính hợp lệ của mapId, loại map (race | survival | final) và mapOrder

export const MAP_TYPES = {
  RACE: 'race',
  SURVIVAL: 'survival',
  FINAL: 'final',
};

export const MAP_REGISTRY = [
  // 5 Race Maps
  {
    id: 'cloud_race',
    type: MAP_TYPES.RACE,
    name: 'Đường Đua Trên Mây',
    subtitle: 'Cầu mây di chuyển, quạt gió & bệ nhảy tầm cao',
    difficulty: 'normal',
    themeColor: 0x38bdf8,
  },
  {
    id: 'thantai_vortex',
    type: MAP_TYPES.RACE,
    name: 'Vòng Xoáy Thần Tài',
    subtitle: 'Búa xoay đồng xu, băng chuyền đổi chiều & đường tắt hẹp',
    difficulty: 'normal',
    themeColor: 0xf59e0b,
  },
  {
    id: 'banhchung_war',
    type: MAP_TYPES.RACE,
    name: 'Đại Chiến Bánh Chưng',
    subtitle: 'Vật cản lăn, sàn nghiêng trơn & cửa đóng mở theo nhịp',
    difficulty: 'hard',
    themeColor: 0x16a34a,
  },
  {
    id: 'pho_tet_chaos',
    type: MAP_TYPES.RACE,
    name: 'Phố Tết Hỗn Loạn',
    subtitle: 'Phố đèn lồng, cột đẩy chu kỳ & cửa 3 làn',
    difficulty: 'normal',
    themeColor: 0xdc2626,
  },
  {
    id: 'spring_river',
    type: MAP_TYPES.RACE,
    name: 'Sông Hội Ngày Xuân',
    subtitle: 'Bè gỗ trôi qua sông, bệ nhảy nối bờ & gió ngược',
    difficulty: 'easy',
    themeColor: 0x0891b2,
  },

  // 3 Survival Maps
  {
    id: 'survival_arena',
    type: MAP_TYPES.SURVIVAL,
    name: 'Đấu Trường Sinh Tồn',
    subtitle: 'Sàn biến mất theo chuỗi & búa quét tăng tốc',
    difficulty: 'normal',
    themeColor: 0xb91c1c,
  },
  {
    id: 'moving_maze',
    type: MAP_TYPES.SURVIVAL,
    name: 'Mê Cung Chuyển Động',
    subtitle: 'Tường đẩy di chuyển liên tục & vùng sàn nguy hiểm',
    difficulty: 'hard',
    themeColor: 0x9333ea,
  },
  {
    id: 'rainbow_survival',
    type: MAP_TYPES.SURVIVAL,
    name: 'Cầu Vồng Thử Thách',
    subtitle: 'Đấu trường vòng tròn nhiều màu thu hẹp dần & 2 búa xoay chu kỳ',
    difficulty: 'normal',
    themeColor: 0xea580c,
  },

  // 2 Final Maps
  {
    id: 'mai_mountain_final',
    type: MAP_TYPES.FINAL,
    name: 'Chinh Phục Núi Mai',
    subtitle: 'Leo dốc xoắn ốc, gió mạnh & vật cản lăn tranh Vương Miện Mai Vàng',
    difficulty: 'hard',
    themeColor: 0xfacc15,
  },
  {
    id: 'crown_peak_final',
    type: MAP_TYPES.FINAL,
    name: 'Đỉnh Cao Vương Miện',
    subtitle: 'Sàn bập bênh đôi, băng chuyền đổi chiều & cột đẩy bảo vệ vương miện',
    difficulty: 'hard',
    themeColor: 0xe11d48,
  },
];

const MAP_BY_ID = new Map(MAP_REGISTRY.map((m) => [m.id, m]));

export function getMapMeta(mapId) {
  return MAP_BY_ID.get(mapId) || null;
}

export function getMapsByType(type) {
  return MAP_REGISTRY.filter((m) => m.type === type);
}

export function isValidMapOrder(mapOrder) {
  if (!Array.isArray(mapOrder) || mapOrder.length !== 3) return false;
  const unique = new Set(mapOrder);
  if (unique.size !== 3) return false;

  const m1 = getMapMeta(mapOrder[0]);
  const m2 = getMapMeta(mapOrder[1]);
  const m3 = getMapMeta(mapOrder[2]);

  return Boolean(
    m1 &&
      m2 &&
      m3 &&
      m1.type === MAP_TYPES.RACE &&
      m2.type === MAP_TYPES.SURVIVAL &&
      m3.type === MAP_TYPES.FINAL
  );
}
