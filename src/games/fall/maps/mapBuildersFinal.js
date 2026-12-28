import { createSeededRng } from '../core/seededRandom.js';

const DIFF_MULT = {
  easy: { speed: 0.8, wind: 0.8 },
  normal: { speed: 1.0, wind: 1.0 },
  hard: { speed: 1.25, wind: 1.2 },
};

// 4. CHINH PHỤC NÚI MAI (mai_mountain_final)
// Leo dốc xoắn ốc lên đỉnh núi Mai Vàng: bệ nhảy, gió mạnh, vật cản lăn & Vương miện ở đỉnh
function buildMaiMountainFinal(rng, mult) {
  const windSign = rng.chance(0.5) ? 1 : -1;
  return {
    id: 'mai_mountain_final',
    type: 'final',
    title: 'CHUNG KẾT: CHINH PHỤC NÚI MAI',
    subtitle: 'Leo dốc xoắn ốc, né vật cản lăn & gió mạnh chạm Vương Miện Mai Vàng!',
    duration: 120,
    skyColor: 0x713f12,
    fogDensity: 0.0065,
    zonesCount: 5,
    spawn: { x: 0, y: 2.2, z: 6 },
    finishZ: -74,
    fallLimitY: -10,
    platforms: [
      // Chân núi
      { id: 'mmf_start', x: 0, y: 0, z: 2, w: 12, h: 1.4, d: 14, color: 0xb91c1c, kind: 'solid' },
      // Tầng 1: Dốc leo có vật cản lăn
      { id: 'mmf_ramp1', x: 0, y: 1.6, z: -13, w: 10, h: 1.2, d: 20, color: 0xd97706, kind: 'ramp', slopeX: 0.14 },
      { id: 'mmf_cp1', x: 0, y: 3.2, z: -26, w: 12, h: 1.4, d: 9, color: 0x15803d, kind: 'checkpoint', cpIndex: 1 },

      // Tầng 2: Đường xoắn rẽ phải + cầu gió mạnh
      { id: 'mmf_spiral_r', x: 6.5, y: 3.6, z: -36, w: 7, h: 1.1, d: 18, color: 0xf59e0b, kind: 'solid' },
      { id: 'mmf_bounce1', x: 6.5, y: 4.3, z: -43, w: 3.8, h: 0.4, d: 3.8, color: 0xfacc15, kind: 'bounce', power: 15.8 },

      // Tầng 3: Cao nguyên Mai Vàng + Sàn biến mất
      { id: 'mmf_cp2', x: 0, y: 6.5, z: -51, w: 13, h: 1.4, d: 10, color: 0x15803d, kind: 'checkpoint', cpIndex: 2 },
      { id: 'mmf_dis1', x: -2.8, y: 6.6, z: -61, w: 4.4, h: 1.0, d: 10, color: 0xfde047, kind: 'disappearing', vanishDelay: 1.1, respawnDelay: 3.0 },
      { id: 'mmf_dis2', x: 2.8, y: 6.6, z: -61, w: 4.4, h: 1.0, d: 10, color: 0xfde047, kind: 'solid' },

      // Đỉnh núi Mai Vàng
      { id: 'mmf_summit', x: 0, y: 6.8, z: -73, w: 14, h: 1.5, d: 16, shape: 'cylinder', radius: 7.5, color: 0xdc2626, kind: 'solid' },
    ],
    gates: [],
    hammers: [
      { id: 'mmf_h1', x: 0, y: 8.2, z: -51, length: 11.5, radius: 0.6, speed: 2.1 * mult.speed * windSign },
    ],
    pushers: [
      { id: 'mmf_p1', x: -3.5, y: 8.3, z: -70, w: 3.0, h: 2.2, d: 2.0, axis: 'x', range: 4.0, speed: 2.3 * mult.speed, phase: 0 },
    ],
    hazards: [],
    windZones: [
      { id: 'mmf_w1', x: 6.5, y: 5.5, z: -36, w: 8, h: 4, d: 16, forceX: 7.8 * windSign * mult.wind, forceZ: 0 },
    ],
    rollingHazards: [
      { id: 'mmf_r1', x: -2.6, y: 3.8, yStart: 3.8, yEnd: 1.2, zStart: -22, zEnd: -4, speed: 11 * mult.speed, radius: 1.0, color: 0xfacc15, phase: 0 },
      { id: 'mmf_r2', x: 2.6, y: 3.8, yStart: 3.8, yEnd: 1.2, zStart: -22, zEnd: -4, speed: 11 * mult.speed, radius: 1.0, color: 0xfacc15, phase: 1.3 },
    ],
    crown: { x: 0, y: 9.0, z: -75, radius: 1.6 },
  };
}

// 5. ĐỈNH CAO VƯƠNG MIỆN (crown_peak_final)
// Sàn bập bênh đôi, băng chuyền đổi chiều, búa xoay & cột đẩy bảo vệ Vương miện
function buildCrownPeakFinal(rng, mult) {
  const dir = rng.chance(0.5) ? 1 : -1;
  return {
    id: 'crown_peak_final',
    type: 'final',
    title: 'CHUNG KẾT: ĐỈNH CAO VƯƠNG MIỆN',
    subtitle: 'Bập bênh đôi, băng chuyền đổi chiều & búa xoay trước Vương Miện!',
    duration: 120,
    skyColor: 0x4a040c,
    fogDensity: 0.007,
    zonesCount: 5,
    spawn: { x: 0, y: 2.2, z: 6 },
    finishZ: -78,
    fallLimitY: -10,
    platforms: [
      { id: 'cpf_start', x: 0, y: 0, z: 2, w: 12, h: 1.4, d: 14, color: 0xb91c1c, kind: 'solid' },
      // Băng chuyền đổi chiều
      { id: 'cpf_conv', x: 0, y: 0.1, z: -13, w: 10, h: 1.1, d: 18, color: 0xd97706, kind: 'conveyor', pushZ: 5.0 * mult.speed, reversePeriod: 5.0 },
      { id: 'cpf_cp1', x: 0, y: 0.2, z: -26, w: 12, h: 1.4, d: 9, color: 0x15803d, kind: 'checkpoint', cpIndex: 1 },

      // Sàn bập bênh đôi
      { id: 'cpf_ss1', x: -3.6, y: 0.5, z: -38, w: 5.5, h: 0.8, d: 13, color: 0xf59e0b, kind: 'seesaw' },
      { id: 'cpf_ss2', x: 3.6, y: 0.5, z: -38, w: 5.5, h: 0.8, d: 13, color: 0xf59e0b, kind: 'seesaw' },

      // Bệ nhảy lên đài Chung kết
      { id: 'cpf_cp2', x: 0, y: 0.5, z: -50, w: 12, h: 1.4, d: 9, color: 0x15803d, kind: 'checkpoint', cpIndex: 2 },
      { id: 'cpf_bounce', x: 0, y: 1.3, z: -53, w: 4.2, h: 0.4, d: 4.2, color: 0xfacc15, kind: 'bounce', power: 16.5 },

      // Đài Vương Miện
      { id: 'cpf_summit', x: 0, y: 4.0, z: -68, w: 14, h: 1.4, d: 24, color: 0x991b1b, kind: 'solid' },
    ],
    gates: [
      { id: 'cpf_g1', x: -3.5, y: 6.2, z: -62, w: 3.4, h: 3.4, d: 0.8, speed: 2.1 * mult.speed, phase: 0 },
      { id: 'cpf_g2', x: 3.5, y: 6.2, z: -62, w: 3.4, h: 3.4, d: 0.8, speed: 2.1 * mult.speed, phase: 2.5 },
    ],
    hammers: [
      { id: 'cpf_h1', x: 0, y: 5.5, z: -68, length: 12.0, radius: 0.65, speed: 2.3 * mult.speed * dir },
    ],
    pushers: [
      { id: 'cpf_p1', x: -3.5, y: 5.6, z: -74, w: 3.2, h: 2.4, d: 2.0, axis: 'x', range: 4.2, speed: 2.5 * mult.speed, phase: 0 },
      { id: 'cpf_p2', x: 3.5, y: 5.6, z: -77, w: 3.2, h: 2.4, d: 2.0, axis: 'x', range: 4.2, speed: 2.5 * mult.speed, phase: Math.PI },
    ],
    hazards: [],
    windZones: [],
    rollingHazards: [],
    crown: { x: 0, y: 6.2, z: -79, radius: 1.6 },
  };
}

export const FINAL_MAP_BUILDERS = {
  mai_mountain_final: buildMaiMountainFinal,
  crown_peak_final: buildCrownPeakFinal,
};

export function buildFinalMap(mapId, seed, difficulty = 'normal') {
  const builder = FINAL_MAP_BUILDERS[mapId];
  if (!builder) return null;
  const rng = createSeededRng(seed, mapId, difficulty);
  const mult = DIFF_MULT[difficulty] || DIFF_MULT.normal;
  return builder(rng, mult);
}
