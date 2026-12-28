import assert from 'node:assert/strict';
import { buildRaceMap, RACE_MAP_BUILDERS } from './mapBuildersRace.js';

const mapIds = Object.keys(RACE_MAP_BUILDERS);
assert.equal(mapIds.length, 5, 'Phải có đúng 5 bản đồ Race');

for (const mapId of mapIds) {
  const m1 = buildRaceMap(mapId, 'SEED_TEST_2027', 'normal');
  const m2 = buildRaceMap(mapId, 'SEED_TEST_2027', 'normal');

  assert.ok(m1, `Map ${mapId} phải dựng được`);
  assert.deepEqual(m1, m2, `Map ${mapId} phải giống nhau 100% với cùng seed`);

  const lengthMeters = Math.abs(m1.spawn.z - m1.finishZ);
  assert.ok(lengthMeters >= 140 && lengthMeters <= 170, `Map ${mapId} dài ${lengthMeters}m (phải trong khoảng 140-170m)`);
  assert.ok(m1.zonesCount >= 5, `Map ${mapId} phải có >= 5 khu vực`);

  const checkpoints = m1.platforms.filter((p) => p.kind === 'checkpoint');
  assert.ok(checkpoints.length >= 2 && checkpoints.length <= 3, `Map ${mapId} phải có 2-3 checkpoint (hiện có ${checkpoints.length})`);

  const hasShortcutOrBranch = m1.platforms.some((p) => p.id.includes('_sc') || p.id.includes('risk') || p.id.includes('fast') || p.id.includes('left'));
  assert.ok(hasShortcutOrBranch, `Map ${mapId} phải có đường nhánh/đường tắt`);

  console.log(`PASS ${mapId}: length=${lengthMeters}m, zones=${m1.zonesCount}, checkpoints=${checkpoints.length}, platforms=${m1.platforms.length}`);
}
