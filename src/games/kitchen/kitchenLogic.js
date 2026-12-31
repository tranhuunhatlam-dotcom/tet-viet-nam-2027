import { INGREDIENTS, RECIPES, getRecipeById } from './kitchenRecipes.js';
import { createOrderManager, MATCH_DURATION_SEC } from './kitchenOrders.js';
import {
  GRID_COLS,
  GRID_ROWS,
  CELL_SIZE,
  STATION_TYPES,
  STATION_STATES,
  createKitchenGrid,
  getNearbyStation,
} from './kitchenStations.js';
import { createChefState, updateChefState } from './kitchenCharacter.js';

const CHOP_REQUIRED = new Set(['thit_heo', 'mien_moc_nhi', 'cu_kieu', 'ca_rot', 'rau_song']);

export function createKitchenWorld({
  seed = 'KITCHEN_DEFAULT',
  durationSec = MATCH_DURATION_SEC,
  mode = 'single',
} = {}) {
  const stations = createKitchenGrid();
  const chefs =
    mode === 'multi'
      ? [createChefState({ id: 'chef_local', x: 0, z: 1.5 })]
      : [
          createChefState({ id: 'chef_1', x: -2.0, z: 1.0 }),
          createChefState({ id: 'chef_2', x: 2.0, z: 1.0 }),
        ];

  return {
    mode,
    stations,
    chefs,
    orderManager: createOrderManager({ seed }),
    activeChefIndex: 0,
    score: 0,
    deliveredCount: 0,
    timeLeft: durationSec,
    matchEnded: false,
    lastFeedback: 'Chào mừng đến Bếp Tết 2027! Xem đơn hàng và bắt đầu nấu ngay!',
    lastEvent: null,
    simTime: 0,
  };
}

export function serializeStation(st) {
  return {
    state: st.state || STATION_STATES.IDLE,
    item: st.item ? { ...st.item } : null,
    contents: Array.isArray(st.contents) ? [...st.contents] : [],
    progress: st.progress || 0,
    cookElapsed: st.cookElapsed || 0,
    recipeId: st.recipeId || null,
    isSubDish: st.isSubDish || null,
  };
}

export function serializeStationsMap(stations) {
  const map = {};
  for (const st of stations) {
    if (st.stationType === STATION_TYPES.INGREDIENT || st.stationType === STATION_TYPES.TRASH_BIN || st.stationType === STATION_TYPES.DELIVERY_COUNTER) {
      continue;
    }
    map[st.stationId] = serializeStation(st);
  }
  return map;
}

export function applyStationsMap(stations, map) {
  if (!map || typeof map !== 'object') return;
  for (const st of stations) {
    const remote = map[st.stationId];
    if (!remote) continue;
    st.state = remote.state || STATION_STATES.IDLE;
    st.item = remote.item ? { ...remote.item } : null;
    st.contents = Array.isArray(remote.contents) ? [...remote.contents] : [];
    st.progress = typeof remote.progress === 'number' ? remote.progress : 0;
    st.cookElapsed = typeof remote.cookElapsed === 'number' ? remote.cookElapsed : 0;
    st.recipeId = remote.recipeId || null;
    st.isSubDish = remote.isSubDish || null;
  }
}

export function switchActiveChef(world) {
  world.activeChefIndex = (world.activeChefIndex + 1) % world.chefs.length;
  const active = world.chefs[world.activeChefIndex];
  world.lastFeedback = `Đang điều khiển Đầu bếp ${world.activeChefIndex + 1}`;
  return active;
}

function clampAndCollideChef(chef, stations) {
  const halfW = (GRID_COLS * CELL_SIZE) / 2 - 0.8;
  const halfD = (GRID_ROWS * CELL_SIZE) / 2 - 0.8;
  chef.x = Math.max(-halfW, Math.min(halfW, chef.x));
  chef.z = Math.max(-halfD, Math.min(halfD, chef.z));

  const chefR = 0.55;
  const stHalf = CELL_SIZE * 0.48;

  for (const st of stations) {
    const dx = chef.x - st.worldX;
    const dz = chef.z - st.worldZ;
    const overlapX = stHalf + chefR - Math.abs(dx);
    const overlapZ = stHalf + chefR - Math.abs(dz);
    if (overlapX > 0 && overlapZ > 0) {
      if (overlapX < overlapZ) {
        chef.x += dx >= 0 ? overlapX : -overlapX;
      } else {
        chef.z += dz >= 0 ? overlapZ : -overlapZ;
      }
    }
  }
}

function findMatchingCookRecipe(stationType, contentIds) {
  for (const rec of RECIPES) {
    if (stationType === STATION_TYPES.COOKING_POT) {
      if (rec.id === 'goi_cuon' && contentIds.length === 1 && contentIds[0] === 'tom_tuoi') {
        return { recipe: rec, readyToCook: true, isSubDish: 'tom_luoc' };
      }
      if (!rec.stations.includes('cooking_pot') || rec.id === 'goi_cuon') continue;
      if (
        contentIds.length === rec.ingredients.length &&
        rec.ingredients.every((ing) => contentIds.includes(ing))
      ) {
        return { recipe: rec, readyToCook: true };
      }
    } else if (stationType === STATION_TYPES.FRYING_PAN) {
      if (!rec.stations.includes('frying_pan')) continue;
      if (
        contentIds.length === rec.ingredients.length &&
        rec.ingredients.every((ing) => contentIds.includes(ing))
      ) {
        return { recipe: rec, readyToCook: true };
      }
    }
  }
  return null;
}

function canAcceptIngredientInCooker(stationType, currentIds, newIngId) {
  if (currentIds.includes(newIngId)) return false;
  const candidate = [...currentIds, newIngId];

  if (stationType === STATION_TYPES.COOKING_POT) {
    if (candidate.length === 1 && candidate[0] === 'tom_tuoi') return true;
    return RECIPES.some(
      (r) =>
        r.stations.includes('cooking_pot') &&
        r.id !== 'goi_cuon' &&
        candidate.every((id) => r.ingredients.includes(id))
    );
  }
  if (stationType === STATION_TYPES.FRYING_PAN) {
    return RECIPES.some(
      (r) =>
        r.stations.includes('frying_pan') &&
        candidate.every((id) => r.ingredients.includes(id))
    );
  }
  return false;
}

export function performPickupOrPlace(world) {
  const chef = world.chefs[world.activeChefIndex];
  const st = getNearbyStation(world.stations, chef.x, chef.z, chef.ry, 2.7);
  if (!st) {
    world.lastFeedback = 'Hãy đứng gần bàn hoặc trạm bếp hơn!';
    return false;
  }

  chef.interactTimer = 0.2;

  // 1. Lấy nguyên liệu từ quầy nguyên liệu
  if (st.stationType === STATION_TYPES.INGREDIENT) {
    if (chef.heldItem) {
      world.lastFeedback = 'Tay đang cầm đồ, hãy đặt xuống trước!';
      return false;
    }
    const ing = INGREDIENTS[st.providesIngredient];
    chef.heldItem = {
      id: ing.id,
      name: ing.name,
      icon: ing.icon,
      color: ing.color,
      chopped: !CHOP_REQUIRED.has(ing.id),
      cooked: false,
      plated: false,
    };
    world.lastFeedback = `Đã lấy ${ing.icon} ${ing.name}`;
    return true;
  }

  // 2. Thùng rác
  if (st.stationType === STATION_TYPES.TRASH_BIN) {
    if (!chef.heldItem) {
      world.lastFeedback = 'Không có gì để vứt!';
      return false;
    }
    const discarded = chef.heldItem.name;
    chef.heldItem = null;
    world.lastFeedback = `🗑️ Đã bỏ ${discarded} vào thùng rác`;
    return true;
  }

  // 3. Quầy giao món
  if (st.stationType === STATION_TYPES.DELIVERY_COUNTER) {
    if (!chef.heldItem || !chef.heldItem.plated) {
      world.lastFeedback = 'Cần đặt món hoàn chỉnh lên Đĩa trước khi giao!';
      return false;
    }
    const delivery = world.orderManager.deliverDish(chef.heldItem.recipeId);
    if (!delivery.ok) {
      world.lastFeedback = `❌ ${delivery.reason} (Mất Combo!)`;
      world.lastEvent = { type: 'deliver_fail', text: delivery.reason, ts: Date.now() };
      return false;
    }
    world.score += delivery.pointsEarned;
    world.deliveredCount += 1;
    world.lastFeedback = `🎉 Giao ${chef.heldItem.name} thành công! (+${delivery.pointsEarned}đ${delivery.combo >= 2 ? ` • Combo x${delivery.combo}` : ''})`;
    world.lastEvent = {
      type: 'deliver_ok',
      dishName: chef.heldItem.name,
      recipeId: chef.heldItem.recipeId,
      orderId: delivery.order?.orderId || null,
      points: delivery.pointsEarned,
      combo: delivery.combo,
      ts: Date.now(),
    };
    chef.heldItem = null;
    return true;
  }

  // 4. Nồi hoặc Chảo nấu
  if (st.stationType === STATION_TYPES.COOKING_POT || st.stationType === STATION_TYPES.FRYING_PAN) {
    if (chef.heldItem) {
      if (st.state === STATION_STATES.COOKED || st.state === STATION_STATES.BURNT) {
        world.lastFeedback = 'Hãy lấy món trong nồi ra trước!';
        return false;
      }
      if (CHOP_REQUIRED.has(chef.heldItem.id) && !chef.heldItem.chopped) {
        world.lastFeedback = `Cần thái ${chef.heldItem.name} trên thớt trước khi nấu!`;
        return false;
      }
      if (!canAcceptIngredientInCooker(st.stationType, st.contents, chef.heldItem.id)) {
        world.lastFeedback = `❌ ${chef.heldItem.name} không phù hợp công thức ở bếp này!`;
        return false;
      }

      st.contents.push(chef.heldItem.id);
      chef.heldItem = null;

      const match = findMatchingCookRecipe(st.stationType, st.contents);
      if (match && match.readyToCook) {
        st.state = STATION_STATES.COOKING;
        st.progress = 0;
        st.cookElapsed = 0;
        st.recipeId = match.recipe.id;
        st.isSubDish = match.isSubDish || null;
        st.item = {
          id: match.isSubDish || match.recipe.id,
          name: match.isSubDish ? 'Tôm luộc' : match.recipe.name,
          icon: match.isSubDish ? '🦐' : match.recipe.icon,
          color: 0xf97316,
          cooked: false,
          plated: false,
          recipeId: match.recipe.id,
        };
        world.lastFeedback = `🔥 Đang nấu ${st.item.name}...`;
      } else {
        world.lastFeedback = `Đã cho nguyên liệu vào bếp (${st.contents.length} món)`;
      }
      return true;
    } else if (st.item && (st.state === STATION_STATES.COOKED || st.state === STATION_STATES.BURNT)) {
      chef.heldItem = st.item;
      st.item = null;
      st.contents = [];
      st.state = STATION_STATES.IDLE;
      st.progress = 0;
      st.cookElapsed = 0;
      st.recipeId = null;
      world.lastFeedback = `Đã lấy ${chef.heldItem.name} ra khỏi bếp`;
      return true;
    }
    return false;
  }

  // 5. Đĩa sạch (Plating)
  if (st.stationType === STATION_TYPES.SERVING_PLATE) {
    if (chef.heldItem && !st.item) {
      if (chef.heldItem.burnt) {
        world.lastFeedback = 'Món bị cháy khét rồi, hãy bỏ vào thùng rác!';
        return false;
      }
      if (chef.heldItem.cooked) {
        st.item = { ...chef.heldItem, plated: true };
        chef.heldItem = null;
        world.lastFeedback = `🍽️ Đã xếp ${st.item.name} ra đĩa! Mang tới Quầy giao món.`;
        return true;
      }
      // Hỗ trợ Dưa món (cu_kieu + ca_rot đã thái) xếp trực tiếp lên đĩa
      if (chef.heldItem.chopped && (chef.heldItem.id === 'cu_kieu' || chef.heldItem.id === 'ca_rot')) {
        st.contents = [...(st.contents || []), chef.heldItem.id];
        chef.heldItem = null;
        if (st.contents.includes('cu_kieu') && st.contents.includes('ca_rot')) {
          st.item = {
            id: 'dua_mon',
            recipeId: 'dua_mon',
            name: 'Dưa Món',
            icon: '🥗',
            color: 0x4ade80,
            cooked: true,
            plated: true,
          };
          st.contents = [];
          world.lastFeedback = '🥗 Đã hoàn thành Dưa Món trên đĩa!';
        } else {
          world.lastFeedback = 'Đã đặt 1 phần Dưa Món lên đĩa, thêm phần còn lại!';
        }
        return true;
      }
      world.lastFeedback = 'Món chưa nấu chín, chưa thể xếp ra đĩa!';
      return false;
    } else if (!chef.heldItem && st.item) {
      chef.heldItem = st.item;
      st.item = null;
      world.lastFeedback = `Đã cầm đĩa ${chef.heldItem.name}`;
      return true;
    }
    return false;
  }

  // 6. Thớt & Bàn trung chuyển (CHOPPING_BOARD / COUNTER)
  if (chef.heldItem && !st.item) {
    // Hỗ trợ cuốn Gỏi cuốn trên thớt nếu có bánh tráng + tôm luộc + rau sống
    if (st.stationType === STATION_TYPES.CHOPPING_BOARD && chef.heldItem.id === 'goi_cuon_part') {
      st.item = chef.heldItem;
      chef.heldItem = null;
      return true;
    }
    st.item = chef.heldItem;
    chef.heldItem = null;
    st.state = st.item.chopped ? STATION_STATES.READY : STATION_STATES.IDLE;
    st.progress = st.item.chopped ? 1 : 0;
    world.lastFeedback = `Đã đặt ${st.item.name} lên ${st.label}`;
    return true;
  } else if (!chef.heldItem && st.item) {
    chef.heldItem = st.item;
    st.item = null;
    st.state = STATION_STATES.IDLE;
    st.progress = 0;
    world.lastFeedback = `Đã cầm ${chef.heldItem.name}`;
    return true;
  } else if (chef.heldItem && st.item && st.stationType === STATION_TYPES.CHOPPING_BOARD) {
    // Cho phép ghép Gỏi cuốn (bánh tráng + tôm luộc + rau sống đã thái) trên thớt
    const validGoiCuon = new Set(['banh_trang', 'tom_luoc', 'rau_song']);
    const curIds = st.contents && st.contents.length > 0 ? st.contents : [st.item.id];
    if (
      validGoiCuon.has(chef.heldItem.id) &&
      curIds.every((id) => validGoiCuon.has(id)) &&
      !curIds.includes(chef.heldItem.id)
    ) {
      const nextIds = [...curIds, chef.heldItem.id];
      chef.heldItem = null;
      st.contents = nextIds;
      if (nextIds.length === 3) {
        st.item = {
          id: 'goi_cuon',
          recipeId: 'goi_cuon',
          name: 'Gỏi Cuốn',
          icon: '🌯',
          color: 0x4ade80,
          cooked: true,
          plated: false,
        };
        st.contents = [];
        st.state = STATION_STATES.READY;
        world.lastFeedback = '🌯 Đã cuốn xong Gỏi Cuốn! Đặt ra đĩa để giao.';
      } else {
        world.lastFeedback = `Đang ghép Gỏi Cuốn (${nextIds.length}/3 nguyên liệu)`;
      }
      return true;
    }
  }

  return false;
}

export function performWorkAction(world, workAmount = 0.34) {
  const chef = world.chefs[world.activeChefIndex];
  const st = getNearbyStation(world.stations, chef.x, chef.z, chef.ry, 2.7);
  if (!st || st.stationType !== STATION_TYPES.CHOPPING_BOARD || !st.item) {
    return false;
  }
  if (st.item.chopped) {
    world.lastFeedback = `${st.item.name} đã được thái xong!`;
    return false;
  }

  chef.interactTimer = 0.25;
  st.state = STATION_STATES.PREPARING;
  st.progress = Math.min(1, (st.progress || 0) + workAmount);

  if (st.progress >= 1) {
    st.item.chopped = true;
    st.state = STATION_STATES.READY;
    world.lastFeedback = `✅ Đã sơ chế xong ${st.item.name}!`;
  } else {
    world.lastFeedback = `🔪 Đang thái ${st.item.name} (${Math.round(st.progress * 100)}%)`;
  }
  return true;
}

export function stepKitchenWorld(world, dt, inputX = 0, inputZ = 0) {
  if (world.matchEnded) return;
  world.simTime += dt;
  world.timeLeft = Math.max(0, world.timeLeft - dt);
  world.orderManager.stepOrders(dt);

  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.matchEnded = true;
    world.lastFeedback = '⏰ Hết giờ! Trận đấu kết thúc!';
    return;
  }

  const activeChef = world.chefs[world.activeChefIndex];

  updateChefState(activeChef, inputX, inputZ, dt);
  clampAndCollideChef(activeChef, world.stations);

  // Idle chef stays at their position
  for (let i = 0; i < world.chefs.length; i++) {
    if (i !== world.activeChefIndex) {
      updateChefState(world.chefs[i], 0, 0, dt);
    }
  }

  // Automatic cooking & burning progression for all Pots and Pans
  for (const st of world.stations) {
    if (
      (st.stationType === STATION_TYPES.COOKING_POT || st.stationType === STATION_TYPES.FRYING_PAN) &&
      (st.state === STATION_STATES.COOKING || st.state === STATION_STATES.COOKED)
    ) {
      const rec = getRecipeById(st.recipeId);
      const cookTarget = st.isSubDish ? 4.0 : rec?.cookTimeSec || 7.0;
      const burnTarget = st.isSubDish ? 9.5 : rec?.burnTimeSec || 13.0;

      st.cookElapsed = (st.cookElapsed || 0) + dt;
      st.progress = Math.min(1, st.cookElapsed / cookTarget);

      if (st.cookElapsed >= burnTarget) {
        st.state = STATION_STATES.BURNT;
        if (st.item) {
          st.item.burnt = true;
          st.item.cooked = false;
          st.item.name = 'Món bị cháy';
          st.item.icon = '💨';
          st.item.color = 0x1e293b;
        }
        world.lastFeedback = `🔥 Cảnh báo: ${st.label} bị CHÁY KHÉT! Hãy vứt vào thùng rác!`;
        world.lastEvent = {
          type: 'burnt',
          stationId: st.stationId,
          label: st.label,
          ts: Date.now(),
        };
      } else if (st.cookElapsed >= cookTarget && st.state !== STATION_STATES.COOKED) {
        st.state = STATION_STATES.COOKED;
        if (st.item) {
          st.item.cooked = true;
          st.item.color = 0x22c55e;
        }
        world.lastFeedback = `✅ ${st.item?.name || 'Món ăn'} đã CHÍN! Lấy ra đặt lên đĩa ngay!`;
      }
    }
  }
}
