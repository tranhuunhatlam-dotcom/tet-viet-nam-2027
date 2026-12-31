import assert from 'node:assert/strict';
import { getAllRecipes } from './kitchenRecipes.js';
import {
  MATCH_DURATION_SEC,
  MAX_ACTIVE_ORDERS,
  createOrderManager,
} from './kitchenOrders.js';
import {
  createKitchenWorld,
  stepKitchenWorld,
  serializeStationsMap,
  applyStationsMap,
} from './kitchenLogic.js';

const validRecipeIds = new Set(getAllRecipes().map((r) => r.id));

// 1. Sinh đơn hợp lệ & tối đa 3 đơn đang chờ
{
  const mgr = createOrderManager({ seed: 'TEST_SEED_1' });
  assert.equal(MAX_ACTIVE_ORDERS, 3, 'MAX_ACTIVE_ORDERS must be 3');
  assert.equal(mgr.orders.length, 3, 'Should initialize with 3 active orders');

  for (const order of mgr.orders) {
    assert.ok(order.orderId, 'Order must have unique orderId');
    assert.ok(validRecipeIds.has(order.recipeId), `Invalid recipeId: ${order.recipeId}`);
    assert.ok(order.durationSec > 0 && order.remainingSec === order.durationSec);
    assert.ok(order.basePoints > 0);
  }

  const extra = mgr.spawnOrder();
  assert.equal(extra, null, 'Should not exceed MAX_ACTIVE_ORDERS (3)');
  assert.equal(mgr.orders.length, 3);
}

// 2. Giao đúng món, từ chối món sai, tăng combo & chống cộng điểm 2 lần
{
  const mgr = createOrderManager({ seed: 'TEST_SEED_2' });
  const firstOrder = mgr.orders[0];
  const firstId = firstOrder.orderId;
  const firstRecipe = firstOrder.recipeId;

  // Giao đúng món
  const res1 = mgr.deliverDish(firstRecipe, firstId);
  assert.equal(res1.ok, true);
  assert.ok(res1.pointsEarned >= firstOrder.basePoints);
  assert.equal(mgr.completedOrders, 1);
  assert.equal(mgr.combo, 1);
  assert.equal(mgr.maxCombo, 1);
  assert.equal(mgr.orders.length, 3, 'Should refill back to 3 orders after delivery');

  // Chống cộng điểm hai lần cho cùng 1 orderId
  const dupRes = mgr.deliverDish(firstRecipe, firstId);
  assert.equal(dupRes.ok, false);
  assert.equal(dupRes.pointsEarned, 0);
  assert.equal(mgr.completedOrders, 1, 'Completed count must not increment on duplicate');

  // Giao tiếp đơn thứ 2 để kiểm tra combo tăng
  const secondOrder = mgr.orders[0];
  const res2 = mgr.deliverDish(secondOrder.recipeId, secondOrder.orderId);
  assert.equal(res2.ok, true);
  assert.equal(mgr.combo, 2);
  assert.equal(mgr.maxCombo, 2);

  // Giao sai món -> từ chối và reset combo về 0, giữ nguyên maxCombo
  const wrongRecipe = [...validRecipeIds].find(
    (id) => !mgr.orders.some((o) => o.recipeId === id)
  );
  if (wrongRecipe) {
    const wrongRes = mgr.deliverDish(wrongRecipe);
    assert.equal(wrongRes.ok, false);
    assert.equal(wrongRes.pointsEarned, 0);
    assert.equal(mgr.combo, 0, 'Combo must reset on wrong dish delivery');
    assert.equal(mgr.maxCombo, 2, 'maxCombo must be preserved');
  }
}

// 3. Đơn hết hạn -> tăng failedOrders, reset combo, sinh đơn mới
{
  const mgr = createOrderManager({ seed: 'TEST_SEED_3' });
  const target = mgr.orders[0];
  mgr.deliverDish(target.recipeId, target.orderId);
  assert.equal(mgr.combo, 1);

  const soonToExpire = mgr.orders.reduce((a, b) =>
    a.remainingSec < b.remainingSec ? a : b
  );
  const expiredId = soonToExpire.orderId;
  const stepTime = soonToExpire.remainingSec + 0.5;

  const expiredCount = mgr.stepOrders(stepTime);
  assert.ok(expiredCount >= 1, 'At least one order should expire');
  assert.ok(!mgr.orders.some((o) => o.orderId === expiredId), 'Expired order should be removed');
  assert.ok(mgr.failedOrders >= 1, 'failedOrders should increment');
  assert.equal(mgr.combo, 0, 'Combo must reset when an order expires');
  assert.equal(mgr.orders.length, 3, 'Should replenish orders after expiration');
}

// 4. Đồng hồ 180 giây, Pause/Resume & kết thúc trận
{
  assert.equal(MATCH_DURATION_SEC, 180, 'Match duration must be 180 seconds');
  const world = createKitchenWorld({ seed: 'TEST_WORLD', durationSec: MATCH_DURATION_SEC });
  assert.equal(world.timeLeft, 180);
  assert.equal(world.matchEnded, false);

  // Giả lập chạy 10 giây
  stepKitchenWorld(world, 10, 0, 0);
  assert.equal(world.timeLeft, 170);
  assert.equal(world.matchEnded, false);

  // Giả lập Pause (engine không gọi stepKitchenWorld khi paused/hidden -> dt = 0)
  const pausedTimeLeft = world.timeLeft;
  const pausedOrderRem = world.orderManager.orders[0].remainingSec;
  // Khi resume, tiếp tục step 5 giây
  stepKitchenWorld(world, 5, 0, 0);
  assert.equal(world.timeLeft, pausedTimeLeft - 5);
  assert.ok(world.orderManager.orders[0].remainingSec <= pausedOrderRem);

  // Chạy hết thời gian còn lại -> matchEnded = true, timeLeft = 0
  stepKitchenWorld(world, 200, 0, 0);
  assert.equal(world.timeLeft, 0);
  assert.equal(world.matchEnded, true);
}

// 5. Serialize / Apply Orders & Stations cho Multiplayer sync
{
  const hostWorld = createKitchenWorld({ seed: 'MP_SYNC_SEED', mode: 'multi' });
  assert.equal(hostWorld.chefs.length, 1, 'Multi mode has 1 local chef per client');
  hostWorld.orderManager.deliverDish(hostWorld.orderManager.orders[0].recipeId);
  const serializedOrders = hostWorld.orderManager.serializeState(120);

  const clientWorld = createKitchenWorld({ seed: 'MP_SYNC_SEED', mode: 'multi' });
  clientWorld.orderManager.applyState(serializedOrders);
  assert.equal(clientWorld.orderManager.completedOrders, 1);
  assert.equal(clientWorld.orderManager.combo, 1);
  assert.equal(clientWorld.orderManager.orders.length, 3);

  hostWorld.stations[0].state = 'cooking';
  hostWorld.stations[0].progress = 0.5;
  const serializedStations = serializeStationsMap(hostWorld.stations);
  applyStationsMap(clientWorld.stations, serializedStations);
  const potHost = hostWorld.stations.find((s) => s.stationType === 'cooking_pot');
  const potClient = clientWorld.stations.find((s) => s.stationId === potHost.stationId);
  assert.equal(potClient.state, potHost.state);
}

console.log('ALL kitchenOrders.test.mjs PASSED (5/5 groups)');
