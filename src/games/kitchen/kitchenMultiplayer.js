import { ref, update, runTransaction } from 'firebase/database';
import { rtdb } from '../../firebase/config';
import { serializeStation } from './kitchenLogic';
import { MAX_ACTIVE_ORDERS, createOrderFromSeq } from './kitchenOrders';

export async function syncKitchenStation(roomCode, station, uid) {
  if (!rtdb || !roomCode || !station) return;
  const stRef = ref(rtdb, `rooms/${roomCode}/gameState/stations/${station.stationId}`);
  const payload = {
    ...serializeStation(station),
    updatedBy: uid || 'unknown',
    updatedAt: Date.now(),
  };
  await update(stRef, payload);
}

export async function deliverDishTransaction(roomCode, recipeId, seed, uid) {
  if (!rtdb || !roomCode || !recipeId) {
    return { ok: false, reason: 'Thiếu kết nối phòng chơi!' };
  }

  const ordersStateRef = ref(rtdb, `rooms/${roomCode}/gameState/ordersState`);
  let outcome = { ok: false, reason: 'Không có đơn hàng nào đang chờ món này!', pointsEarned: 0 };

  await runTransaction(ordersStateRef, (current) => {
    if (!current) return current;

    const orders = Array.isArray(current.orders)
      ? current.orders.map((o) => ({ ...o }))
      : current.orders
      ? Object.values(current.orders).map((o) => ({ ...o }))
      : [];

    const completedIds = Array.isArray(current.completedOrderIds)
      ? [...current.completedOrderIds]
      : current.completedOrderIds
      ? Object.values(current.completedOrderIds)
      : [];
    const completedSet = new Set(completedIds);

    const idx = orders.findIndex((o) => o.recipeId === recipeId && !completedSet.has(o.orderId));
    if (idx === -1) {
      outcome = {
        ok: false,
        reason: 'Không có đơn hàng nào đang chờ món này!',
        pointsEarned: 0,
      };
      return {
        ...current,
        combo: 0,
      };
    }

    const order = orders[idx];
    completedIds.push(order.orderId);
    orders.splice(idx, 1);

    const nextCombo = (current.combo || 0) + 1;
    const nextMaxCombo = Math.max(current.maxCombo || 0, nextCombo);
    const nextCompleted = (current.completedOrders || 0) + 1;

    const rem = typeof order.remainingSec === 'number' ? order.remainingSec : order.durationSec * 0.5;
    const speedRatio = Math.max(0, rem / Math.max(1, order.durationSec || 45));
    const speedBonus = Math.round(speedRatio * 35);
    const comboMult = Math.min(2.0, 1 + (nextCombo - 1) * 0.2);
    const pointsEarned = Math.round(((order.basePoints || 100) + speedBonus) * comboMult);
    const nextScore = (current.score || 0) + pointsEarned;

    let nextSeq = current.nextSeq || orders.length + nextCompleted + (current.failedOrders || 0) + 1;
    while (orders.length < MAX_ACTIVE_ORDERS) {
      orders.push(createOrderFromSeq(seed || 'KITCHEN_DEFAULT', nextSeq++));
    }

    outcome = {
      ok: true,
      order,
      pointsEarned,
      combo: nextCombo,
      score: nextScore,
      deliveredBy: uid,
    };

    return {
      ...current,
      orders,
      completedOrderIds: completedIds,
      completedOrders: nextCompleted,
      combo: nextCombo,
      maxCombo: nextMaxCombo,
      score: nextScore,
      nextSeq,
      lastUpdatedBy: uid || 'unknown',
      lastUpdatedAt: Date.now(),
    };
  });

  return outcome;
}

export async function expireOrdersTransaction(roomCode, expiredOrderIds, seed) {
  if (!rtdb || !roomCode || !expiredOrderIds || expiredOrderIds.length === 0) return;
  const expiredSet = new Set(expiredOrderIds);
  const ordersStateRef = ref(rtdb, `rooms/${roomCode}/gameState/ordersState`);

  await runTransaction(ordersStateRef, (current) => {
    if (!current) return current;
    const orders = Array.isArray(current.orders)
      ? current.orders.map((o) => ({ ...o }))
      : current.orders
      ? Object.values(current.orders).map((o) => ({ ...o }))
      : [];

    const kept = orders.filter((o) => !expiredSet.has(o.orderId));
    const removedCount = orders.length - kept.length;
    if (removedCount === 0) return current;

    let nextSeq = current.nextSeq || 4;
    while (kept.length < MAX_ACTIVE_ORDERS) {
      kept.push(createOrderFromSeq(seed || 'KITCHEN_DEFAULT', nextSeq++));
    }

    return {
      ...current,
      orders: kept,
      failedOrders: (current.failedOrders || 0) + removedCount,
      combo: 0,
      nextSeq,
      lastUpdatedAt: Date.now(),
    };
  });
}

export async function syncLocalChefState(roomCode, uid, { x, z, ry, animState, heldItem, score, progress }) {
  if (!rtdb || !roomCode || !uid) return;
  const playerRef = ref(rtdb, `rooms/${roomCode}/players/${uid}`);
  await update(playerRef, {
    x: Number((x || 0).toFixed(2)),
    z: Number((z || 0).toFixed(2)),
    ry: Number((ry || 0).toFixed(2)),
    animState: animState || 'idle',
    heldItem: heldItem
      ? {
          id: heldItem.id,
          name: heldItem.name,
          icon: heldItem.icon,
          color: heldItem.color || 0xffffff,
          chopped: Boolean(heldItem.chopped),
          cooked: Boolean(heldItem.cooked),
          burnt: Boolean(heldItem.burnt),
          plated: Boolean(heldItem.plated),
          recipeId: heldItem.recipeId || null,
        }
      : null,
    score: Math.max(0, Math.min(1500, Math.round(score || 0))),
    progress: Math.max(0, Math.min(100, Math.round(progress || 0))),
    online: true,
  });
}
