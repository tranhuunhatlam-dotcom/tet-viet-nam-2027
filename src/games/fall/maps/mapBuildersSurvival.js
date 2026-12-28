import { createSeededRng } from '../core/seededRandom.js';

const DIFF_MULT = {
  easy: { speed: 0.82, hazard: 0.85 },
  normal: { speed: 1.0, hazard: 1.0 },
  hard: { speed: 1.24, hazard: 1.2 },
};

// 1. ĐẤU TRƯỜNG SINH TỒN (survival_arena)
// Đấu trường 2 tầng: tầng trên nhiều ô biến mất + búa xoay; tầng dưới sàn thu hẹp dần theo thời gian
function buildSurvivalArena(rng, mult) {
  const dir = rng.chance(0.5) ? 1 : -1;
  const platforms = [];

  // Tầng trên (y = 3.2): 3x3 ô biến mất + bệ nhảy về tâm
  for (let gx = -1; gx <= 1; gx++) {
    for (let gz = -1; gz <= 1; gz++) {
      const isCenter = gx === 0 && gz === 0;
      platforms.push({
        id: `sa_top_${gx}_${gz}`,
        x: gx * 4.2,
        y: 3.2,
        z: gz * 4.2,
        w: 3.6,
        h: 0.8,
        d: 3.6,
        color: isCenter ? 0xfacc15 : 0xdc2626,
        kind: isCenter ? 'solid' : 'disappearing',
        vanishDelay: 1.15 / mult.hazard,
        respawnDelay: 4.5,
      });
    }
  }

  // Tầng dưới (y = 0): Lưới 5x5 có vòng ngoài thu hẹp (rơi mất hẳn sau 18s và 30s)
  for (let gx = -2; gx <= 2; gx++) {
    for (let gz = -2; gz <= 2; gz++) {
      const ring = Math.max(Math.abs(gx), Math.abs(gz));
      const shrinkTime = ring === 2 ? 16 : ring === 1 ? 30 : null;
      platforms.push({
        id: `sa_bot_${gx}_${gz}`,
        x: gx * 4.0,
        y: 0,
        z: gz * 4.0,
        w: 3.7,
        h: 1.0,
        d: 3.7,
        color: ring === 0 ? 0xf59e0b : ring === 1 ? 0xb91c1c : 0x7f1d1d,
        kind: shrinkTime ? 'shrinking' : 'solid',
        shrinkAfter: shrinkTime,
      });
    }
  }

  return {
    id: 'survival_arena',
    type: 'survival',
    title: 'VÒNG 2: ĐẤU TRƯỜNG SINH TỒN',
    subtitle: '2 tầng sàn biến mất, búa xoay tăng tốc & sàn thu hẹp dần!',
    duration: 48,
    skyColor: 0x450a0a,
    fogDensity: 0.008,
    zonesCount: 2,
    spawn: { x: 0, y: 4.8, z: 0 },
    finishZ: null,
    fallLimitY: -9,
    platforms,
    gates: [],
    hammers: [
      { id: 'sa_h1', x: 0, y: 4.4, z: 0, length: 13.5, radius: 0.6, speed: 1.45 * mult.speed * dir, accel: 0.05 },
      { id: 'sa_h2', x: 0, y: 1.3, z: 0, length: 17.5, radius: 0.7, speed: -1.6 * mult.speed * dir, accel: -0.055 },
    ],
    pushers: [],
    hazards: [
      { id: 'sa_hz1', x: -4.0, y: 0.6, z: -4.0, w: 3.2, h: 0.25, d: 3.2 },
      { id: 'sa_hz2', x: 4.0, y: 0.6, z: 4.0, w: 3.2, h: 0.25, d: 3.2 },
    ],
    windZones: [],
    rollingHazards: [],
    crown: null,
  };
}

// 2. MÊ CUNG CHUYỂN ĐỘNG (moving_maze)
// Đấu trường có tường/cột đẩy di chuyển theo cả X và Z, vùng nguy hiểm và lối đi đổi chu kỳ
function buildMovingMaze(rng, mult) {
  const phaseShift = rng.range(0, Math.PI);
  return {
    id: 'moving_maze',
    type: 'survival',
    title: 'VÒNG 2: MÊ CUNG CHUYỂN ĐỘNG',
    subtitle: 'Né tường đẩy di chuyển đa hướng & vùng sàn nguy hiểm!',
    duration: 45,
    skyColor: 0x3b0764,
    fogDensity: 0.008,
    zonesCount: 3,
    spawn: { x: 0, y: 2.2, z: 0 },
    finishZ: null,
    fallLimitY: -9,
    platforms: [
      { id: 'mm_center', x: 0, y: 0, z: 0, w: 18, h: 1.2, d: 18, color: 0x6b21a8, kind: 'solid' },
      { id: 'mm_ring_n', x: 0, y: 0, z: -12, w: 12, h: 1.1, d: 5, color: 0x9333ea, kind: 'moving', axis: 'x', range: 4.5, speed: 1.2 * mult.speed },
      { id: 'mm_ring_s', x: 0, y: 0, z: 12, w: 12, h: 1.1, d: 5, color: 0x9333ea, kind: 'moving', axis: 'x', range: 4.5, speed: -1.2 * mult.speed },
      { id: 'mm_bounce', x: 0, y: 0.75, z: 0, w: 3.4, h: 0.35, d: 3.4, color: 0xfacc15, kind: 'bounce', power: 13.5 },
    ],
    gates: [],
    hammers: [
      { id: 'mm_h1', x: 0, y: 1.6, z: 0, length: 16.0, radius: 0.55, speed: 1.35 * mult.speed, accel: 0.035 },
    ],
    pushers: [
      { id: 'mm_p1', x: -5, y: 1.8, z: -5, w: 4.5, h: 2.6, d: 1.8, axis: 'x', range: 5.5, speed: 1.8 * mult.speed, phase: phaseShift },
      { id: 'mm_p2', x: 5, y: 1.8, z: 5, w: 4.5, h: 2.6, d: 1.8, axis: 'x', range: 5.5, speed: 1.8 * mult.speed, phase: phaseShift + Math.PI },
      { id: 'mm_pz1', x: -5.5, y: 1.8, z: 0, w: 1.8, h: 2.6, d: 5.0, axis: 'z', range: 5.5, speed: 1.7 * mult.speed, phase: 0 },
      { id: 'mm_pz2', x: 5.5, y: 1.8, z: 0, w: 1.8, h: 2.6, d: 5.0, axis: 'z', range: 5.5, speed: 1.7 * mult.speed, phase: Math.PI },
    ],
    hazards: [
      { id: 'mm_hz1', x: -6.5, y: 0.7, z: -6.5, w: 4.2, h: 0.25, d: 4.2 },
      { id: 'mm_hz2', x: 6.5, y: 0.7, z: 6.5, w: 4.2, h: 0.25, d: 4.2 },
    ],
    windZones: [
      { id: 'mm_w1', x: 0, y: 2.0, z: 0, w: 14, h: 4, d: 14, forceX: 4.2 * mult.hazard, forceZ: 0 },
    ],
    rollingHazards: [],
    crown: null,
  };
}

// 3. CẦU VỒNG THỬ THÁCH (rainbow_survival)
// Đấu trường vòng tròn nhiều màu thu hẹp từng giai đoạn + 2 búa xoay chu kỳ
function buildRainbowSurvival(rng, mult) {
  const dir = rng.chance(0.5) ? 1 : -1;
  return {
    id: 'rainbow_survival',
    type: 'survival',
    title: 'VÒNG 2: CẦU VỒNG THỬ THÁCH',
    subtitle: 'Đấu trường vòng tròn thu hẹp theo giai đoạn & 2 búa quét Tết!',
    duration: 46,
    skyColor: 0x7c2d12,
    fogDensity: 0.007,
    zonesCount: 4,
    spawn: { x: 0, y: 2.4, z: 0 },
    finishZ: null,
    fallLimitY: -9,
    platforms: [
      // Outer ring (thu hẹp sau 14s)
      { id: 'rs_outer', x: 0, y: -0.2, z: 0, w: 23, h: 0.9, d: 23, shape: 'cylinder', radius: 11.5, color: 0xe11d48, kind: 'shrinking', shrinkAfter: 14 },
      // Middle ring (thu hẹp sau 28s)
      { id: 'rs_mid', x: 0, y: 0.0, z: 0, w: 16, h: 1.0, d: 16, shape: 'cylinder', radius: 8.0, color: 0xf97316, kind: 'shrinking', shrinkAfter: 28 },
      // Inner safe circle
      { id: 'rs_inner', x: 0, y: 0.2, z: 0, w: 9.5, h: 1.1, d: 9.5, shape: 'cylinder', radius: 4.8, color: 0xfacc15, kind: 'solid' },
    ],
    gates: [],
    hammers: [
      { id: 'rs_h1', x: 0, y: 1.4, z: 0, length: 21.0, radius: 0.65, speed: 1.55 * mult.speed * dir, accel: 0.04 },
      { id: 'rs_h2', x: 0, y: 2.6, z: 0, length: 14.0, radius: 0.55, speed: -2.0 * mult.speed * dir, accel: -0.04 },
    ],
    pushers: [],
    hazards: [
      { id: 'rs_hz1', x: -5.8, y: 0.6, z: 0, w: 2.2, h: 0.25, d: 2.2 },
      { id: 'rs_hz2', x: 5.8, y: 0.6, z: 0, w: 2.2, h: 0.25, d: 2.2 },
    ],
    windZones: [],
    rollingHazards: [],
    crown: null,
  };
}

export const SURVIVAL_MAP_BUILDERS = {
  survival_arena: buildSurvivalArena,
  moving_maze: buildMovingMaze,
  rainbow_survival: buildRainbowSurvival,
};

export function buildSurvivalMap(mapId, seed, difficulty = 'normal') {
  const builder = SURVIVAL_MAP_BUILDERS[mapId];
  if (!builder) return null;
  const rng = createSeededRng(seed, mapId, difficulty);
  const mult = DIFF_MULT[difficulty] || DIFF_MULT.normal;
  return builder(rng, mult);
}
