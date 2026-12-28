import assert from 'node:assert/strict';
import { buildSurvivalMap, SURVIVAL_MAP_BUILDERS } from './mapBuildersSurvival.js';
import { buildFinalMap, FINAL_MAP_BUILDERS } from './mapBuildersFinal.js';

const survivalIds = Object.keys(SURVIVAL_MAP_BUILDERS);
assert.equal(survivalIds.length, 3, 'Phải có đúng 3 bản đồ Survival');

for (const id of survivalIds) {
  const m1 = buildSurvivalMap(id, 'SEED_SURV_2027', 'normal');
  const m2 = buildSurvivalMap(id, 'SEED_SURV_2027', 'normal');
  assert.ok(m1, `Survival map ${id} phải dựng được`);
  assert.equal(m1.id, id);
  assert.equal(m1.type, 'survival');
  assert.deepEqual(m1, m2, `Survival map ${id} phải giống nhau với cùng seed`);
  assert.ok(m1.platforms.length >= 3, `Survival map ${id} phải có >= 3 platform`);
  assert.ok(m1.fallLimitY < 0, `Survival map ${id} phải có điều kiện rơi loại (fallLimitY < 0)`);
  assert.ok(m1.hammers.length >= 1, `Survival map ${id} phải có búa xoay`);
  console.log(`PASS Survival ${id}: platforms=${m1.platforms.length}, hammers=${m1.hammers.length}, pushers=${m1.pushers.length}`);
}

const finalIds = Object.keys(FINAL_MAP_BUILDERS);
assert.equal(finalIds.length, 2, 'Phải có đúng 2 bản đồ Final');

for (const id of finalIds) {
  const m1 = buildFinalMap(id, 'SEED_FINAL_2027', 'hard');
  const m2 = buildFinalMap(id, 'SEED_FINAL_2027', 'hard');
  assert.ok(m1, `Final map ${id} phải dựng được`);
  assert.equal(m1.id, id);
  assert.equal(m1.type, 'final');
  assert.deepEqual(m1, m2, `Final map ${id} phải giống nhau với cùng seed`);
  assert.ok(m1.crown && typeof m1.crown.x === 'number', `Final map ${id} phải có Vương miện đích`);
  const checkpoints = m1.platforms.filter((p) => p.kind === 'checkpoint');
  assert.ok(checkpoints.length >= 2, `Final map ${id} phải có >= 2 checkpoint`);
  console.log(`PASS Final ${id}: platforms=${m1.platforms.length}, checkpoints=${checkpoints.length}, crown=(${m1.crown.x}, ${m1.crown.y}, ${m1.crown.z})`);
}
