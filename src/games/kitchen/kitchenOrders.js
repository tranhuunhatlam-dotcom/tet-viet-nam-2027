import { getAllRecipes } from './kitchenRecipes.js';
import { createSeededRng } from '../fall/core/seededRandom.js';

export const MATCH_DURATION_SEC = 180;
export const MAX_ACTIVE_ORDERS = 3;

export function createOrderFromSeq(seed, seq, simTime = 0) {
  const rng = createSeededRng(seed, 'kitchen_orders_seq', String(seq));
  const recipes = getAllRecipes();
  const rec = rng.pick(recipes);
  const durationSec = Math.max(35, Math.round(28 + (rec.prepTimeSec + rec.cookTimeSec) * 2.2));
  return {
    orderId: `ord_${seq}`,
    recipeId: rec.id,
    name: rec.name,
    icon: rec.icon,
    basePoints: rec.basePoints,
    durationSec,
    remainingSec: durationSec,
    createdAtSim: simTime,
  };
}

export function createOrderManager({ seed = 'KITCHEN_DEFAULT', maxActive = MAX_ACTIVE_ORDERS } = {}) {
  let nextSeq = 1;

  const manager = {
    seed,
    orders: [],
    completedOrderIds: new Set(),
    completedOrders: 0,
    failedOrders: 0,
    combo: 0,
    maxCombo: 0,
    simTime: 0,

    spawnOrder() {
      if (manager.orders.length >= maxActive) return null;
      const order = createOrderFromSeq(seed, nextSeq++, manager.simTime);
      manager.orders.push(order);
      return order;
    },

    ensureOrders() {
      while (manager.orders.length < maxActive) {
        manager.spawnOrder();
      }
    },

    stepOrders(dt) {
      manager.simTime += dt;
      let expiredCount = 0;
      const kept = [];

      for (const ord of manager.orders) {
        ord.remainingSec -= dt;
        if (ord.remainingSec <= 0) {
          expiredCount += 1;
          manager.failedOrders += 1;
          manager.combo = 0;
        } else {
          kept.push(ord);
        }
      }

      manager.orders = kept;
      manager.ensureOrders();
      return expiredCount;
    },

    deliverDish(recipeId, explicitOrderId = null) {
      if (explicitOrderId && manager.completedOrderIds.has(explicitOrderId)) {
        return {
          ok: false,
          reason: 'Đơn hàng này đã được tính điểm trước đó!',
          pointsEarned: 0,
        };
      }

      const idx = explicitOrderId
        ? manager.orders.findIndex((o) => o.orderId === explicitOrderId && o.recipeId === recipeId)
        : manager.orders.findIndex((o) => o.recipeId === recipeId);

      if (idx === -1) {
        manager.combo = 0;
        return {
          ok: false,
          reason: 'Không có đơn hàng nào đang chờ món này!',
          pointsEarned: 0,
        };
      }

      const order = manager.orders[idx];

      manager.completedOrderIds.add(order.orderId);
      manager.orders.splice(idx, 1);
      manager.completedOrders += 1;
      manager.combo += 1;
      if (manager.combo > manager.maxCombo) {
        manager.maxCombo = manager.combo;
      }

      const speedRatio = Math.max(0, order.remainingSec / order.durationSec);
      const speedBonus = Math.round(speedRatio * 35);
      const comboMult = Math.min(2.0, 1 + (manager.combo - 1) * 0.2);
      const pointsEarned = Math.round((order.basePoints + speedBonus) * comboMult);

      manager.ensureOrders();

      return {
        ok: true,
        order,
        pointsEarned,
        speedBonus,
        combo: manager.combo,
      };
    },

    serializeState(score = 0) {
      return {
        nextSeq,
        score,
        combo: manager.combo,
        maxCombo: manager.maxCombo,
        completedOrders: manager.completedOrders,
        failedOrders: manager.failedOrders,
        completedOrderIds: Array.from(manager.completedOrderIds),
        orders: manager.orders.map((o) => ({ ...o })),
      };
    },

    applyState(remoteState) {
      if (!remoteState) return;
      if (typeof remoteState.nextSeq === 'number') nextSeq = remoteState.nextSeq;
      if (typeof remoteState.combo === 'number') manager.combo = remoteState.combo;
      if (typeof remoteState.maxCombo === 'number') manager.maxCombo = remoteState.maxCombo;
      if (typeof remoteState.completedOrders === 'number') manager.completedOrders = remoteState.completedOrders;
      if (typeof remoteState.failedOrders === 'number') manager.failedOrders = remoteState.failedOrders;
      if (Array.isArray(remoteState.completedOrderIds)) {
        manager.completedOrderIds = new Set(remoteState.completedOrderIds);
      } else if (remoteState.completedOrderIds && typeof remoteState.completedOrderIds === 'object') {
        manager.completedOrderIds = new Set(Object.values(remoteState.completedOrderIds));
      }
      const prevById = new Map(manager.orders.map((o) => [o.orderId, o]));
      const rawOrders = Array.isArray(remoteState.orders)
        ? remoteState.orders
        : remoteState.orders && typeof remoteState.orders === 'object'
          ? Object.values(remoteState.orders)
          : null;
      if (rawOrders) {
        manager.orders = rawOrders.map((o) => {
          const prev = prevById.get(o.orderId);
          return prev
            ? { ...o, remainingSec: Math.min(prev.remainingSec, o.remainingSec ?? prev.remainingSec) }
            : { ...o };
        });
      }
    },
  };

  manager.ensureOrders();
  return manager;
}
