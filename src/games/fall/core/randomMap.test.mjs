import assert from 'node:assert/strict';
import { createSeededRng } from './seededRandom.js';
import { pickRandomMatchMaps, resolveMatchMap } from './randomMapManager.js';
import { MAP_TYPES, getMapMeta, isValidMapOrder } from '../maps/mapRegistry.js';
import { MapLoadingManager, LOADING_STATES } from './mapLoadingManager.js';

// Test 1: Cùng seed + mapId + config cho kết quả giống nhau tuyệt đối
{
  const rngA = createSeededRng('TET27_TEST_SEED', 'cloud_race', 'normal');
  const rngB = createSeededRng('TET27_TEST_SEED', 'cloud_race', 'normal');
  const seqA = Array.from({ length: 12 }, () => rngA());
  const seqB = Array.from({ length: 12 }, () => rngB());
  assert.deepEqual(seqA, seqB, 'Cùng seed phải tạo ra chuỗi số giống hệt nhau');
  console.log('PASS Test 1: Deterministic seededRandom with identical seed');
}

// Test 2: Seed khác tạo kết quả khác nhau
{
  const rng1 = createSeededRng('SEED_ALPHA', 'cloud_race', 'normal');
  const rng2 = createSeededRng('SEED_BETA', 'cloud_race', 'normal');
  const seq1 = Array.from({ length: 6 }, () => rng1());
  const seq2 = Array.from({ length: 6 }, () => rng2());
  assert.notDeepEqual(seq1, seq2, 'Seed khác phải tạo chuỗi số khác nhau');
  console.log('PASS Test 2: Different seeds produce different sequences');
}

// Test 3 & 4: Không trùng map trong một trận & đủ đúng 1 Race, 1 Survival, 1 Final
{
  for (let i = 0; i < 30; i++) {
    const order = pickRandomMatchMaps(`MATCH_SEED_${i}`);
    assert.equal(order.length, 3, 'Mỗi trận phải có đúng 3 map');
    assert.equal(new Set(order).size, 3, 'Không được trùng map trong cùng một trận');
    assert.equal(isValidMapOrder(order), true, 'mapOrder phải hợp lệ theo Map Registry');

    assert.equal(getMapMeta(order[0])?.type, MAP_TYPES.RACE, 'Vòng 1 phải là Race');
    assert.equal(getMapMeta(order[1])?.type, MAP_TYPES.SURVIVAL, 'Vòng 2 phải là Survival');
    assert.equal(getMapMeta(order[2])?.type, MAP_TYPES.FINAL, 'Vòng 3 phải là Final');
  }
  console.log('PASS Test 3 & 4: 30/30 random matches valid, unique, 1 Race + 1 Survival + 1 Final');
}

// Test 5: Reconnect / vào sau nhận đúng map hiện tại từ gameState của phòng
{
  const hostSeed = 'HOST_ROOM_999';
  const hostOrder = pickRandomMatchMaps(hostSeed);
  const syncedGameState = {
    seed: hostSeed,
    mapOrder: hostOrder,
    round: 2,
    roundStartedAt: 1735400000000,
  };

  const reconnected = resolveMatchMap(syncedGameState, syncedGameState.round);
  assert.equal(reconnected.seed, hostSeed);
  assert.deepEqual(reconnected.mapOrder, hostOrder);
  assert.equal(reconnected.mapId, hostOrder[1], 'Reconnect ở vòng 2 phải nhận đúng map vòng 2');
  assert.equal(reconnected.roundStartedAt, 1735400000000);
  console.log('PASS Test 5: Reconnect resolves exact current round map & shared timestamp');
}

// Test 6: MapLoadingManager chỉ dispose map cũ sau khi map mới thành công & fallback khi lỗi
{
  let disposedCount = 0;
  const loader = new MapLoadingManager();
  assert.equal(loader.status, LOADING_STATES.IDLE);

  const res1 = loader.transitionTo(() => ({
    id: 'map1',
    dispose: () => {
      disposedCount += 1;
    },
  }));
  assert.equal(res1.ok, true);
  assert.equal(loader.status, LOADING_STATES.READY);
  assert.equal(disposedCount, 0);

  // Thử chuyển sang map bị lỗi nhưng có fallback -> map cũ được dispose sau khi fallback thành công
  const res2 = loader.transitionTo(
    () => {
      throw new Error('Simulated build failure');
    },
    () => ({ id: 'legacy_fallback', dispose: () => {} })
  );
  assert.equal(res2.ok, true);
  assert.equal(res2.usedFallback, true);
  assert.equal(loader.status, LOADING_STATES.READY);
  assert.equal(disposedCount, 1);

  // Thử chuyển sang map lỗi không có fallback -> giữ trạng thái ERROR
  const res3 = loader.transitionTo(() => {
    throw new Error('Hard error');
  });
  assert.equal(res3.ok, false);
  assert.equal(loader.status, LOADING_STATES.ERROR);
  console.log('PASS Test 6: MapLoadingManager state transitions, safe dispose & fallback');
}
