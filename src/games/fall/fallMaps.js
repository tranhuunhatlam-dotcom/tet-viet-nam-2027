import { buildRaceMap } from './maps/mapBuildersRace.js';
import { buildSurvivalMap } from './maps/mapBuildersSurvival.js';
import { buildFinalMap } from './maps/mapBuildersFinal.js';

// Định nghĩa bản đồ 3D cho Tết Fall Challenge (bao gồm fallback 3 map cũ an toàn)

export const DIFFICULTY_PRESETS = {
  easy: { label: 'Dễ', speedMult: 0.78, hazardRate: 0.85 },
  normal: { label: 'Trung bình', speedMult: 1.0, hazardRate: 1.0 },
  hard: { label: 'Khó', speedMult: 1.28, hazardRate: 1.2 },
};

export function buildMapDefinition(roundNum, difficulty = 'normal', options = {}) {
  const { mapId = null, seed = 'TET27_DEFAULT' } = options;
  if (roundNum === 1 && mapId) {
    const raceDef = buildRaceMap(mapId, seed, difficulty);
    if (raceDef) return raceDef;
  }
  if (roundNum === 2 && mapId) {
    const survDef = buildSurvivalMap(mapId, seed, difficulty);
    if (survDef) return survDef;
  }
  if (roundNum === 3 && mapId) {
    const finalDef = buildFinalMap(mapId, seed, difficulty);
    if (finalDef) return finalDef;
  }

  const diff = DIFFICULTY_PRESETS[difficulty] || DIFFICULTY_PRESETS.normal;

  if (roundNum === 1) {
    return {
      id: 'race',
      title: 'VÒNG 1: ĐƯỜNG ĐUA HỘI XUÂN',
      subtitle: 'Vượt cửa, băng chuyền, búa xoay & cầu di chuyển về đích!',
      duration: 95,
      spawn: { x: 0, y: 2.2, z: 6 },
      finishZ: -90,
      fallLimitY: -10,
      platforms: [
        // Start platform
        { id: 'start', x: 0, y: 0, z: 2, w: 14, h: 1.2, d: 14, color: 0xb91c1c, kind: 'solid' },
        // Gate zone
        { id: 'p_gate', x: 0, y: 0, z: -11, w: 14, h: 1.2, d: 12, color: 0x991b1b, kind: 'solid' },
        // Conveyor belt pushing backward
        {
          id: 'conveyor_1',
          x: 0,
          y: 0.1,
          z: -24,
          w: 10,
          h: 1.0,
          d: 14,
          color: 0xd97706,
          kind: 'conveyor',
          pushZ: 4.6 * diff.speedMult,
        },
        // Checkpoint 1 platform
        { id: 'cp_1', x: 0, y: 0.2, z: -34, w: 14, h: 1.2, d: 6, color: 0x15803d, kind: 'checkpoint', cpIndex: 1 },
        // Tilted ramp + rotating hammer zone
        { id: 'tilted_1', x: 0, y: 0.4, z: -45, w: 12, h: 1.0, d: 16, color: 0x7f1d1d, kind: 'tilted', tiltZ: 0.14 },
        // Moving bridge
        {
          id: 'bridge_1',
          x: 0,
          y: 0.5,
          z: -59,
          w: 5.5,
          h: 1.0,
          d: 10,
          color: 0xf59e0b,
          kind: 'moving',
          axis: 'x',
          range: 4.2,
          speed: 1.6 * diff.speedMult,
        },
        // Bounce pad platform
        { id: 'pre_bounce', x: 0, y: 0.5, z: -69, w: 10, h: 1.2, d: 8, color: 0x991b1b, kind: 'solid' },
        { id: 'bounce_1', x: 0, y: 1.2, z: -70, w: 4.2, h: 0.4, d: 4.2, color: 0xfacc15, kind: 'bounce', power: 16.5 },
        // Elevated pusher zone + finish
        { id: 'cp_2', x: 0, y: 3.5, z: -77, w: 14, h: 1.2, d: 8, color: 0x15803d, kind: 'checkpoint', cpIndex: 2 },
        { id: 'p_finish', x: 0, y: 3.5, z: -87, w: 14, h: 1.2, d: 14, color: 0xb91c1c, kind: 'solid' },
      ],
      gates: [
        { id: 'g1', x: -4.2, y: 2.2, z: -12, w: 3.6, h: 3.6, d: 0.8, speed: 1.8 * diff.speedMult, phase: 0 },
        { id: 'g2', x: 0, y: 2.2, z: -12, w: 3.6, h: 3.6, d: 0.8, speed: 1.8 * diff.speedMult, phase: 2.1 },
        { id: 'g3', x: 4.2, y: 2.2, z: -12, w: 3.6, h: 3.6, d: 0.8, speed: 1.8 * diff.speedMult, phase: 4.2 },
      ],
      hammers: [
        { id: 'h1', x: 0, y: 1.5, z: -45, length: 9.5, radius: 0.65, speed: 2.2 * diff.speedMult },
      ],
      pushers: [
        { id: 'push1', x: -4, y: 5.0, z: -82, w: 3.2, h: 2.4, d: 2.2, range: 4.8, speed: 2.4 * diff.speedMult, phase: 0 },
        { id: 'push2', x: 4, y: 5.0, z: -86, w: 3.2, h: 2.4, d: 2.2, range: 4.8, speed: 2.4 * diff.speedMult, phase: Math.PI },
      ],
      hazards: [
        { id: 'haz1', x: 0, y: 0.65, z: -16.5, w: 14, h: 0.3, d: 1.2 },
      ],
      crown: null,
    };
  }

  if (roundNum === 2) {
    // SURVIVAL: 5x5 grid of disappearing tiles + central sweeping hammers + hazard ring
    const tiles = [];
    const gridSize = 5;
    const tileStep = 3.8;
    const offset = ((gridSize - 1) * tileStep) / 2;
    for (let gx = 0; gx < gridSize; gx++) {
      for (let gz = 0; gz < gridSize; gz++) {
        const isCenter = gx === 2 && gz === 2;
        tiles.push({
          id: `tile_${gx}_${gz}`,
          x: gx * tileStep - offset,
          y: 0,
          z: gz * tileStep - offset,
          w: 3.4,
          h: 0.9,
          d: 3.4,
          color: isCenter ? 0xf59e0b : (gx + gz) % 2 === 0 ? 0xdc2626 : 0xb91c1c,
          kind: isCenter ? 'solid' : 'disappearing',
          vanishDelay: 0.9 / diff.hazardRate,
          respawnDelay: 4.5,
        });
      }
    }

    return {
      id: 'survival',
      title: 'VÒNG 2: ĐẤU TRƯỜNG SINH TỒN',
      subtitle: 'Tránh búa xoay & sàn biến mất! Rơi xuống là bị loại!',
      duration: 42,
      spawn: { x: 0, y: 2.5, z: 0 },
      finishZ: null,
      fallLimitY: -9,
      platforms: tiles,
      gates: [],
      hammers: [
        { id: 'sh1', x: 0, y: 1.2, z: 0, length: 16.5, radius: 0.7, speed: 1.65 * diff.speedMult, accel: 0.045 },
        { id: 'sh2', x: 0, y: 2.4, z: 0, length: 12.0, radius: 0.55, speed: -2.1 * diff.speedMult, accel: -0.04 },
      ],
      pushers: [],
      hazards: [
        { id: 's_haz1', x: -7.6, y: 0.55, z: -7.6, w: 3.2, h: 0.25, d: 3.2 },
        { id: 's_haz2', x: 7.6, y: 0.55, z: 7.6, w: 3.2, h: 0.25, d: 3.2 },
      ],
      crown: null,
    };
  }

  // MAP 3: FINAL (Leo dốc bập bênh tranh Vương Miện Mai Vàng)
  return {
    id: 'final',
    title: 'VÒNG 3: CHUNG KẾT VƯƠNG MIỆN MAI VÀNG',
    subtitle: 'Vượt dốc bập bênh, bệ nhảy & chạm Vương Miện để vô địch!',
    duration: 90,
    spawn: { x: 0, y: 2.2, z: 6 },
    finishZ: -60,
    fallLimitY: -10,
    platforms: [
      { id: 'f_start', x: 0, y: 0, z: 2, w: 12, h: 1.2, d: 12, color: 0xb91c1c, kind: 'solid' },
      // Ramp up
      { id: 'f_ramp', x: 0, y: 1.8, z: -11, w: 9, h: 1.0, d: 16, color: 0x991b1b, kind: 'ramp', slopeX: 0.22 },
      // Checkpoint
      { id: 'f_cp1', x: 0, y: 3.6, z: -22, w: 11, h: 1.2, d: 7, color: 0x15803d, kind: 'checkpoint', cpIndex: 1 },
      // Seesaw (Bập bênh)
      { id: 'f_seesaw', x: 0, y: 3.9, z: -32, w: 6.5, h: 0.8, d: 12, color: 0xf59e0b, kind: 'seesaw' },
      // Bounce pad to crown platform
      { id: 'f_pre', x: 0, y: 3.8, z: -42, w: 10, h: 1.2, d: 8, color: 0x991b1b, kind: 'solid' },
      { id: 'f_bounce', x: 0, y: 4.5, z: -43, w: 4.2, h: 0.4, d: 4.2, color: 0xfacc15, kind: 'bounce', power: 16 },
      // Crown Summit
      { id: 'f_summit', x: 0, y: 6.8, z: -55, w: 13, h: 1.2, d: 18, color: 0xb91c1c, kind: 'solid' },
    ],
    gates: [],
    hammers: [
      { id: 'fh1', x: 0, y: 3.1, z: -11, length: 8.2, radius: 0.6, speed: 2.3 * diff.speedMult },
    ],
    pushers: [
      { id: 'fp1', x: -3.5, y: 8.2, z: -52, w: 3.0, h: 2.4, d: 2.0, range: 4.5, speed: 2.6 * diff.speedMult, phase: 0 },
      { id: 'fp2', x: 3.5, y: 8.2, z: -56, w: 3.0, h: 2.4, d: 2.0, range: 4.5, speed: 2.6 * diff.speedMult, phase: Math.PI },
    ],
    hazards: [],
    crown: { x: 0, y: 8.9, z: -61, radius: 1.5 },
  };
}
