import { createSeededRng } from '../core/seededRandom.js';

const DIFF_MULT = {
  easy: { speed: 0.8, wind: 0.78 },
  normal: { speed: 1.0, wind: 1.0 },
  hard: { speed: 1.25, wind: 1.22 },
};

// 1. ĐƯỜNG ĐUA TRÊN MÂY (156m - 5 khu vực: Khởi đầu -> Cầu mây di chuyển -> Quạt gió tầng mây -> Bệ nhảy đường tắt trên cao -> Dốc mây & Đích)
function buildCloudRace(rng, mult) {
  const windDir = rng.chance(0.5) ? 1 : -1;
  const finishZ = -150;
  return {
    id: 'cloud_race',
    type: 'race',
    title: 'VÒNG 1: ĐƯỜNG ĐUA TRÊN MÂY',
    subtitle: '5 khu vực: Cầu mây di chuyển, quạt gió tầng cao & đường tắt trên mây!',
    duration: 135,
    skyColor: 0x1e3a8a,
    fogDensity: 0.0065,
    decorTheme: 'cloud',
    zonesCount: 5,
    spawn: { x: 0, y: 2.2, z: 6 },
    finishZ,
    fallLimitY: -12,
    platforms: [
      // Khu 1: Sân xuất phát & Cửa mây
      { id: 'cr_start', x: 0, y: 0, z: 0, w: 14, h: 1.4, d: 18, color: 0xf8fafc, kind: 'solid' },
      { id: 'cr_z1', x: 0, y: 0.2, z: -16, w: 13, h: 1.2, d: 14, color: 0xe0f2fe, kind: 'solid' },

      // Khu 2: Cầu mây di chuyển (2 nhánh: Chính rộng an toàn & Tắt hẹp thẳng)
      { id: 'cr_m1', x: -3.5, y: 0.4, z: -30, w: 5.5, h: 1.0, d: 12, color: 0xbae6fd, kind: 'moving', axis: 'x', range: 2.8, speed: 1.4 * mult.speed },
      { id: 'cr_m2', x: 3.5, y: 0.4, z: -43, w: 5.5, h: 1.0, d: 12, color: 0xbae6fd, kind: 'moving', axis: 'x', range: 2.8, speed: 1.6 * mult.speed },
      // Đường tắt trên cao (bệ nhảy từ cr_z1 -> đường mây cao)
      { id: 'cr_bounce_sc', x: 0, y: 0.9, z: -21, w: 3.4, h: 0.4, d: 3.4, color: 0xfacc15, kind: 'bounce', power: 15.5 },
      { id: 'cr_sky_sc', x: 0, y: 4.5, z: -38, w: 3.6, h: 0.8, d: 22, color: 0xfde047, kind: 'solid' },

      // Checkpoint 1
      { id: 'cr_cp1', x: 0, y: 0.5, z: -55, w: 14, h: 1.4, d: 10, color: 0x15803d, kind: 'checkpoint', cpIndex: 1 },

      // Khu 3: Hành lang Quạt gió thổi ngang (2 cầu song song)
      { id: 'cr_wind_main', x: -3.8, y: 0.6, z: -74, w: 6.2, h: 1.1, d: 26, color: 0xe0f2fe, kind: 'solid' },
      { id: 'cr_wind_risk', x: 4.2, y: 1.1, z: -74, w: 3.8, h: 1.0, d: 26, color: 0xfef08a, kind: 'conveyor', pushZ: -4.2 * mult.speed },

      // Checkpoint 2
      { id: 'cr_cp2', x: 0, y: 1.0, z: -93, w: 14, h: 1.4, d: 10, color: 0x15803d, kind: 'checkpoint', cpIndex: 2 },

      // Khu 4: Bệ nhảy tầng mây & Sàn biến mất
      { id: 'cr_pre_b', x: 0, y: 1.0, z: -104, w: 10, h: 1.2, d: 10, color: 0xbae6fd, kind: 'solid' },
      { id: 'cr_b1', x: 0, y: 1.7, z: -107, w: 4.4, h: 0.4, d: 4.4, color: 0xfacc15, kind: 'bounce', power: 16.5 },
      { id: 'cr_high_1', x: -3.2, y: 4.2, z: -118, w: 4.5, h: 0.9, d: 11, color: 0xfef9c3, kind: 'disappearing', vanishDelay: 1.15, respawnDelay: 3.2 },
      { id: 'cr_high_2', x: 3.2, y: 4.2, z: -118, w: 4.5, h: 0.9, d: 11, color: 0xfef9c3, kind: 'solid' },

      // Khu 5: Cầu dốc cuối & Đích
      { id: 'cr_ramp_end', x: 0, y: 3.6, z: -133, w: 11, h: 1.1, d: 18, color: 0xe0f2fe, kind: 'tilted', tiltZ: 0.1 * windDir },
      { id: 'cr_finish', x: 0, y: 3.6, z: -148, w: 15, h: 1.4, d: 14, color: 0xdc2626, kind: 'solid' },
    ],
    gates: [
      { id: 'cr_g1', x: -4, y: 2.4, z: -16, w: 3.6, h: 3.6, d: 0.8, speed: 1.9 * mult.speed, phase: 0 },
      { id: 'cr_g2', x: 0, y: 2.4, z: -16, w: 3.6, h: 3.6, d: 0.8, speed: 1.9 * mult.speed, phase: 2.1 },
      { id: 'cr_g3', x: 4, y: 2.4, z: -16, w: 3.6, h: 3.6, d: 0.8, speed: 1.9 * mult.speed, phase: 4.2 },
    ],
    hammers: [
      { id: 'cr_h1', x: 0, y: 5.0, z: -133, length: 9.5, radius: 0.65, speed: 2.1 * mult.speed * windDir },
    ],
    pushers: [],
    hazards: [],
    windZones: [
      { id: 'cr_w1', x: 0, y: 2.0, z: -74, w: 14, h: 4, d: 24, forceX: 9.2 * windDir * mult.wind, forceZ: 0 },
    ],
    rollingHazards: [],
    crown: null,
  };
}

// 2. VÒNG XOÁY THẦN TÀI (160m - 5 khu vực: Sân vàng -> Băng chuyền đổi chiều -> Xoáy búa Thần Tài -> Đường tắt rủi ro -> Cầu xoáy đích)
function buildThanTaiVortex(rng, mult) {
  const dir = rng.chance(0.5) ? 1 : -1;
  const finishZ = -154;
  return {
    id: 'thantai_vortex',
    type: 'race',
    title: 'VÒNG 1: VÒNG XOÁY THẦN TÀI',
    subtitle: '5 khu vực: Băng chuyền đổi chiều, búa xoay đồng xu & đường tắt Thần Tài!',
    duration: 140,
    skyColor: 0x4a040c,
    fogDensity: 0.0075,
    decorTheme: 'gold',
    zonesCount: 5,
    spawn: { x: 0, y: 2.2, z: 6 },
    finishZ,
    fallLimitY: -12,
    platforms: [
      { id: 'tt_start', x: 0, y: 0, z: 0, w: 14, h: 1.4, d: 18, color: 0xb91c1c, kind: 'solid' },
      // Khu 2: Băng chuyền đổi chiều liên hoàn
      { id: 'tt_conv1', x: 0, y: 0.1, z: -20, w: 11, h: 1.1, d: 20, color: 0xd97706, kind: 'conveyor', pushZ: 5.0 * mult.speed, reversePeriod: 5.5 },
      { id: 'tt_cp1', x: 0, y: 0.2, z: -36, w: 14, h: 1.4, d: 10, color: 0x15803d, kind: 'checkpoint', cpIndex: 1 },

      // Khu 3: Đấu trường Búa Xoay Thần Tài (2 nhánh: Chính vòng ngoài & Tắt xuyên tâm)
      { id: 'tt_vortex_left', x: -5.2, y: 0.3, z: -56, w: 4.5, h: 1.1, d: 28, color: 0x991b1b, kind: 'solid' },
      { id: 'tt_vortex_right', x: 5.2, y: 0.3, z: -56, w: 4.5, h: 1.1, d: 28, color: 0x991b1b, kind: 'solid' },
      { id: 'tt_vortex_mid', x: 0, y: 0.6, z: -56, w: 3.4, h: 1.0, d: 28, color: 0xfacc15, kind: 'conveyor', pushZ: -5.5 * mult.speed },

      { id: 'tt_cp2', x: 0, y: 0.4, z: -76, w: 14, h: 1.4, d: 10, color: 0x15803d, kind: 'checkpoint', cpIndex: 2 },

      // Khu 4: Cột đẩy đồng xu & Cầu di chuyển
      { id: 'tt_push_zone', x: 0, y: 0.4, z: -94, w: 12, h: 1.2, d: 24, color: 0x7f1d1d, kind: 'solid' },
      { id: 'tt_mov1', x: 0, y: 0.6, z: -114, w: 6.2, h: 1.1, d: 14, color: 0xf59e0b, kind: 'moving', axis: 'x', range: 4.2, speed: 1.8 * mult.speed },

      // Khu 5: Dốc Thần Tài & Đích
      { id: 'tt_end_ramp', x: 0, y: 1.6, z: -133, w: 12, h: 1.2, d: 22, color: 0xb45309, kind: 'ramp', slopeX: 0.12 },
      { id: 'tt_finish', x: 0, y: 3.0, z: -150, w: 15, h: 1.4, d: 14, color: 0xdc2626, kind: 'solid' },
    ],
    gates: [],
    hammers: [
      { id: 'tt_h1', x: 0, y: 1.7, z: -50, length: 13.5, radius: 0.65, speed: 2.1 * mult.speed * dir },
      { id: 'tt_h2', x: 0, y: 1.7, z: -63, length: 13.5, radius: 0.65, speed: -2.2 * mult.speed * dir },
    ],
    pushers: [
      { id: 'tt_p1', x: -3.5, y: 2.0, z: -90, w: 3.4, h: 2.4, d: 2.2, range: 4.5, speed: 2.4 * mult.speed, phase: 0 },
      { id: 'tt_p2', x: 3.5, y: 2.0, z: -98, w: 3.4, h: 2.4, d: 2.2, range: 4.5, speed: 2.4 * mult.speed, phase: Math.PI },
    ],
    hazards: [
      { id: 'tt_hz1', x: 0, y: 1.0, z: -20, w: 11, h: 0.25, d: 1.2 },
    ],
    windZones: [],
    rollingHazards: [
      { id: 'tt_r1', x: -3, y: 4.1, yStart: 4.1, yEnd: 2.0, zStart: -142, zEnd: -123, speed: 11 * mult.speed, radius: 1.05, color: 0xfacc15, phase: 0 },
      { id: 'tt_r2', x: 3, y: 4.1, yStart: 4.1, yEnd: 2.0, zStart: -142, zEnd: -123, speed: 11 * mult.speed, radius: 1.05, color: 0xfacc15, phase: 1.2 },
    ],
    crown: null,
  };
}

// 3. ĐẠI CHIẾN BÁNH CHƯNG (158m - 5 khu vực: Sân lá dong -> Vật cản dưa hấu lăn -> Sàn nghiêng dầu -> Bàn bánh chưng nhảy -> Đích)
function buildBanhChungWar(rng, mult) {
  const tiltDir = rng.chance(0.5) ? 1 : -1;
  const finishZ = -152;
  return {
    id: 'banhchung_war',
    type: 'race',
    title: 'VÒNG 1: ĐẠI CHIẾN BÁNH CHƯNG',
    subtitle: '5 khu vực: Né dưa hấu lăn, sàn nghiêng trơn & cửa lá dong!',
    duration: 140,
    skyColor: 0x14532d,
    fogDensity: 0.007,
    decorTheme: 'banhchung',
    zonesCount: 5,
    spawn: { x: 0, y: 2.2, z: 6 },
    finishZ,
    fallLimitY: -12,
    platforms: [
      { id: 'bc_start', x: 0, y: 0, z: 0, w: 14, h: 1.4, d: 18, color: 0x166534, kind: 'solid' },
      // Khu 2: Dốc Dưa hấu lăn
      { id: 'bc_roll_slope', x: 0, y: 1.6, z: -23, w: 12, h: 1.2, d: 28, color: 0x15803d, kind: 'ramp', slopeX: 0.11 },
      { id: 'bc_cp1', x: 0, y: 3.2, z: -42, w: 14, h: 1.4, d: 10, color: 0xfacc15, kind: 'checkpoint', cpIndex: 1 },

      // Khu 3: Sàn nghiêng trơn + Búa bánh tét
      { id: 'bc_tilt1', x: 0, y: 3.2, z: -61, w: 11, h: 1.1, d: 26, color: 0x16a34a, kind: 'tilted', tiltZ: 0.15 * tiltDir },

      // Khu 4: Nhánh Đường chính (Cầu biến mất) vs Đường tắt (Bệ nhảy cao)
      { id: 'bc_cp2', x: 0, y: 3.2, z: -80, w: 14, h: 1.4, d: 10, color: 0xfacc15, kind: 'checkpoint', cpIndex: 2 },
      { id: 'bc_dis1', x: -3.4, y: 3.2, z: -94, w: 4.8, h: 1.0, d: 14, color: 0x4ade80, kind: 'disappearing', vanishDelay: 1.1, respawnDelay: 3.0 },
      { id: 'bc_dis2', x: 3.4, y: 3.2, z: -94, w: 4.8, h: 1.0, d: 14, color: 0x4ade80, kind: 'solid' },
      { id: 'bc_dis3', x: 0, y: 3.2, z: -110, w: 6.0, h: 1.0, d: 16, color: 0x22c55e, kind: 'disappearing', vanishDelay: 1.1, respawnDelay: 3.0 },
      // Bệ nhảy đường tắt
      { id: 'bc_b_sc', x: 4.2, y: 4.0, z: -82, w: 3.6, h: 0.4, d: 3.6, color: 0xf97316, kind: 'bounce', power: 16.0 },
      { id: 'bc_sc_bridge', x: 4.2, y: 7.2, z: -102, w: 3.4, h: 0.8, d: 28, color: 0xfacc15, kind: 'solid' },

      // Khu 5: Cửa bánh chưng & Đích
      { id: 'bc_gate_zone', x: 0, y: 3.2, z: -130, w: 13, h: 1.2, d: 22, color: 0x166534, kind: 'solid' },
      { id: 'bc_finish', x: 0, y: 3.2, z: -148, w: 15, h: 1.4, d: 14, color: 0xdc2626, kind: 'solid' },
    ],
    gates: [
      { id: 'bc_g1', x: -4.2, y: 5.5, z: -132, w: 3.6, h: 3.6, d: 0.9, speed: 2.1 * mult.speed, phase: 0 },
      { id: 'bc_g2', x: 0, y: 5.5, z: -132, w: 3.6, h: 3.6, d: 0.9, speed: 2.1 * mult.speed, phase: 1.8 },
      { id: 'bc_g3', x: 4.2, y: 5.5, z: -132, w: 3.6, h: 3.6, d: 0.9, speed: 2.1 * mult.speed, phase: 3.6 },
    ],
    hammers: [
      { id: 'bc_h1', x: 0, y: 4.5, z: -61, length: 10.5, radius: 0.7, speed: 2.2 * mult.speed * tiltDir },
    ],
    pushers: [],
    hazards: [],
    windZones: [],
    rollingHazards: [
      { id: 'bc_r1', x: -3.2, y: 4.5, yStart: 4.5, yEnd: 1.8, zStart: -37, zEnd: -10, speed: 12.5 * mult.speed, radius: 1.1, color: 0x22c55e, phase: 0 },
      { id: 'bc_r2', x: 0, y: 4.5, yStart: 4.5, yEnd: 1.8, zStart: -37, zEnd: -10, speed: 13.5 * mult.speed, radius: 1.1, color: 0xef4444, phase: 1.1 },
      { id: 'bc_r3', x: 3.2, y: 4.5, yStart: 4.5, yEnd: 1.8, zStart: -37, zEnd: -10, speed: 12.5 * mult.speed, radius: 1.1, color: 0x22c55e, phase: 2.2 },
    ],
    crown: null,
  };
}

// 4. PHỐ TẾT HỖN LOẠN (164m - 5 khu vực: Cổng phố -> 3 Làn cửa đèn lồng -> Cột đẩy chợ hoa -> Băng chuyền + Quạt gió -> Đường đích)
function buildPhoTetChaos(rng, mult) {
  const windSign = rng.chance(0.5) ? 1 : -1;
  const finishZ = -158;
  return {
    id: 'pho_tet_chaos',
    type: 'race',
    title: 'VÒNG 1: PHỐ TẾT HỖN LOẠN',
    subtitle: '5 khu vực: Phố đèn lồng, cửa đóng mở 3 làn, cột đẩy chợ hoa & gió xuân!',
    duration: 145,
    skyColor: 0x450a0a,
    fogDensity: 0.007,
    decorTheme: 'lantern',
    zonesCount: 5,
    spawn: { x: 0, y: 2.2, z: 6 },
    finishZ,
    fallLimitY: -12,
    platforms: [
      { id: 'pt_start', x: 0, y: 0, z: 0, w: 14, h: 1.4, d: 18, color: 0xb91c1c, kind: 'solid' },
      // Khu 2: Phố cửa đèn lồng 2 hàng
      { id: 'pt_gates', x: 0, y: 0.1, z: -23, w: 14, h: 1.2, d: 28, color: 0x991b1b, kind: 'solid' },
      { id: 'pt_cp1', x: 0, y: 0.2, z: -42, w: 14, h: 1.4, d: 10, color: 0x15803d, kind: 'checkpoint', cpIndex: 1 },

      // Khu 3: Chợ hoa Cột đẩy liên hoàn
      { id: 'pt_push_lane', x: 0, y: 0.3, z: -61, w: 12, h: 1.2, d: 28, color: 0x7f1d1d, kind: 'solid' },

      // Khu 4: Nhánh an toàn (Cầu di chuyển) vs Đường rủi ro (Băng chuyền + Gió)
      { id: 'pt_cp2', x: 0, y: 0.4, z: -80, w: 14, h: 1.4, d: 10, color: 0x15803d, kind: 'checkpoint', cpIndex: 2 },
      { id: 'pt_safe_m1', x: -5.0, y: 0.5, z: -96, w: 4.5, h: 1.0, d: 14, color: 0xf59e0b, kind: 'moving', axis: 'x', range: 2.2, speed: 1.5 * mult.speed },
      { id: 'pt_safe_m2', x: -5.0, y: 0.5, z: -112, w: 4.5, h: 1.0, d: 14, color: 0xf59e0b, kind: 'moving', axis: 'x', range: 2.2, speed: -1.5 * mult.speed },
      { id: 'pt_fast_conv', x: 4.2, y: 0.6, z: -104, w: 4.2, h: 1.0, d: 34, color: 0xfacc15, kind: 'conveyor', pushZ: -6.5 * mult.speed },

      // Khu 5: Sân pháo hoa & Đích
      { id: 'pt_pre_end', x: 0, y: 0.6, z: -132, w: 13, h: 1.2, d: 24, color: 0x991b1b, kind: 'solid' },
      { id: 'pt_finish', x: 0, y: 0.6, z: -152, w: 15, h: 1.4, d: 16, color: 0xdc2626, kind: 'solid' },
    ],
    gates: [
      { id: 'pt_g1', x: -4.2, y: 2.4, z: -17, w: 3.8, h: 3.6, d: 0.8, speed: 2.0 * mult.speed, phase: 0 },
      { id: 'pt_g2', x: 0, y: 2.4, z: -17, w: 3.8, h: 3.6, d: 0.8, speed: 2.0 * mult.speed, phase: 2.0 },
      { id: 'pt_g3', x: 4.2, y: 2.4, z: -17, w: 3.8, h: 3.6, d: 0.8, speed: 2.0 * mult.speed, phase: 4.0 },
      { id: 'pt_g4', x: -4.2, y: 2.4, z: -30, w: 3.8, h: 3.6, d: 0.8, speed: 2.2 * mult.speed, phase: 3.1 },
      { id: 'pt_g5', x: 0, y: 2.4, z: -30, w: 3.8, h: 3.6, d: 0.8, speed: 2.2 * mult.speed, phase: 1.0 },
      { id: 'pt_g6', x: 4.2, y: 2.4, z: -30, w: 3.8, h: 3.6, d: 0.8, speed: 2.2 * mult.speed, phase: 5.0 },
    ],
    hammers: [
      { id: 'pt_h1', x: 0, y: 2.0, z: -132, length: 11.5, radius: 0.65, speed: 2.4 * mult.speed * windSign },
    ],
    pushers: [
      { id: 'pt_p1', x: -4, y: 2.0, z: -53, w: 3.4, h: 2.4, d: 2.0, range: 4.5, speed: 2.5 * mult.speed, phase: 0 },
      { id: 'pt_p2', x: 4, y: 2.0, z: -61, w: 3.4, h: 2.4, d: 2.0, range: 4.5, speed: 2.5 * mult.speed, phase: Math.PI },
      { id: 'pt_p3', x: -4, y: 2.0, z: -69, w: 3.4, h: 2.4, d: 2.0, range: 4.5, speed: 2.5 * mult.speed, phase: 1.2 },
    ],
    hazards: [
      { id: 'pt_hz1', x: 0, y: 1.25, z: -125, w: 13, h: 0.25, d: 1.2 },
    ],
    windZones: [
      { id: 'pt_w1', x: 4.2, y: 2.2, z: -104, w: 6, h: 4, d: 30, forceX: 7.5 * windSign * mult.wind, forceZ: 0 },
    ],
    rollingHazards: [],
    crown: null,
  };
}

// 5. SÔNG HỘI NGÀY XUÂN (152m - 5 khu vực: Bến thuyền -> Bè gỗ trôi -> Bệ nhảy qua đảo -> Cầu gió ngược -> Bến đích)
function buildSpringRiver(rng, mult) {
  const windDir = rng.chance(0.5) ? 1 : -1;
  const finishZ = -146;
  return {
    id: 'spring_river',
    type: 'race',
    title: 'VÒNG 1: SÔNG HỘI NGÀY XUÂN',
    subtitle: '5 khu vực: Nhảy qua bè gỗ trôi, bệ bật đảo hoa & gió sông xuân!',
    duration: 130,
    skyColor: 0x0c4a6e,
    fogDensity: 0.0065,
    decorTheme: 'river',
    zonesCount: 5,
    spawn: { x: 0, y: 2.2, z: 6 },
    finishZ,
    fallLimitY: -10,
    platforms: [
      { id: 'sr_start', x: 0, y: 0, z: 0, w: 14, h: 1.4, d: 16, color: 0x92400e, kind: 'solid' },
      // Khu 2: Bè gỗ trôi qua sông
      { id: 'sr_raft1', x: -3, y: 0.1, z: -14, w: 6.2, h: 0.9, d: 10, color: 0xb45309, kind: 'moving', axis: 'x', range: 3.5, speed: 1.2 * mult.speed },
      { id: 'sr_raft2', x: 3, y: 0.1, z: -26, w: 6.2, h: 0.9, d: 10, color: 0xb45309, kind: 'moving', axis: 'x', range: 3.5, speed: -1.3 * mult.speed },
      { id: 'sr_raft3', x: 0, y: 0.1, z: -38, w: 6.5, h: 0.9, d: 10, color: 0xb45309, kind: 'moving', axis: 'x', range: 3.2, speed: 1.4 * mult.speed },

      { id: 'sr_cp1', x: 0, y: 0.2, z: -50, w: 14, h: 1.4, d: 10, color: 0x15803d, kind: 'checkpoint', cpIndex: 1 },

      // Khu 3: Đảo hoa + Bệ nhảy qua vịnh (Đường tắt nhảy thẳng vs Đường vòng an toàn)
      { id: 'sr_b_pad', x: 0, y: 1.0, z: -54, w: 4.2, h: 0.4, d: 4.2, color: 0xfacc15, kind: 'bounce', power: 16.5 },
      { id: 'sr_island_sc', x: 0, y: 3.6, z: -69, w: 7.0, h: 1.2, d: 14, color: 0xf59e0b, kind: 'solid' },
      { id: 'sr_side_safe', x: -6.2, y: 0.3, z: -69, w: 4.2, h: 1.0, d: 28, color: 0x92400e, kind: 'solid' },

      { id: 'sr_cp2', x: 0, y: 1.4, z: -86, w: 14, h: 1.4, d: 10, color: 0x15803d, kind: 'checkpoint', cpIndex: 2 },

      // Khu 4: Cầu gió ngược + Sàn biến mất
      { id: 'sr_wind_bridge', x: 0, y: 1.4, z: -104, w: 9.5, h: 1.1, d: 24, color: 0xd97706, kind: 'solid' },
      { id: 'sr_tile_1', x: -2.8, y: 1.4, z: -123, w: 4.5, h: 1.0, d: 12, color: 0xfde047, kind: 'disappearing', vanishDelay: 1.2, respawnDelay: 3.0 },
      { id: 'sr_tile_2', x: 2.8, y: 1.4, z: -123, w: 4.5, h: 1.0, d: 12, color: 0xfde047, kind: 'solid' },

      // Khu 5: Bến Đích
      { id: 'sr_finish', x: 0, y: 1.5, z: -141, w: 15, h: 1.4, d: 16, color: 0xdc2626, kind: 'solid' },
    ],
    gates: [],
    hammers: [
      { id: 'sr_h1', x: 0, y: 2.8, z: -104, length: 9.0, radius: 0.6, speed: 1.9 * mult.speed * windDir },
    ],
    pushers: [],
    hazards: [],
    windZones: [
      { id: 'sr_w1', x: 0, y: 2.8, z: -104, w: 10, h: 4, d: 22, forceX: 6.5 * windDir * mult.wind, forceZ: 3.8 * mult.wind },
    ],
    rollingHazards: [],
    crown: null,
  };
}

export const RACE_MAP_BUILDERS = {
  cloud_race: buildCloudRace,
  thantai_vortex: buildThanTaiVortex,
  banhchung_war: buildBanhChungWar,
  pho_tet_chaos: buildPhoTetChaos,
  spring_river: buildSpringRiver,
};

export function buildRaceMap(mapId, seed, difficulty = 'normal') {
  const builder = RACE_MAP_BUILDERS[mapId];
  if (!builder) return null;
  const rng = createSeededRng(seed, mapId, difficulty);
  const mult = DIFF_MULT[difficulty] || DIFF_MULT.normal;
  return builder(rng, mult);
}
