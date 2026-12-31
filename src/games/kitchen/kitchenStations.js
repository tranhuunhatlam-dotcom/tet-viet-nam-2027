// Hệ thống Trạm Bếp trên lưới Grid 11x8 cho Tết Kitchen Battle

export const GRID_COLS = 11;
export const GRID_ROWS = 8;
export const CELL_SIZE = 2.0;

export const STATION_TYPES = {
  INGREDIENT: 'ingredient',
  CHOPPING_BOARD: 'chopping_board',
  COOKING_POT: 'cooking_pot',
  FRYING_PAN: 'frying_pan',
  SERVING_PLATE: 'serving_plate',
  DELIVERY_COUNTER: 'delivery_counter',
  TRASH_BIN: 'trash_bin',
  COUNTER: 'counter',
};

export const STATION_STATES = {
  IDLE: 'idle',
  PREPARING: 'preparing',
  READY: 'ready',
  COOKING: 'cooking',
  COOKED: 'cooked',
  BURNT: 'burnt',
};

function makeStation(stationId, stationType, gridX, gridZ, extra = {}) {
  return {
    stationId,
    stationType,
    gridX,
    gridZ,
    worldX: (gridX - (GRID_COLS - 1) / 2) * CELL_SIZE,
    worldZ: (gridZ - (GRID_ROWS - 1) / 2) * CELL_SIZE,
    state: STATION_STATES.IDLE,
    item: null,
    contents: [],
    progress: 0,
    interactable: true,
    ...extra,
  };
}

export function createKitchenGrid() {
  const stations = [
    // Hàng trên (Z = 0): Thùng nguyên liệu chính
    makeStation('ing_la_dong', STATION_TYPES.INGREDIENT, 1, 0, { providesIngredient: 'la_dong', label: 'Lá dong' }),
    makeStation('ing_la_chuoi', STATION_TYPES.INGREDIENT, 2, 0, { providesIngredient: 'la_chuoi', label: 'Lá chuối' }),
    makeStation('ing_gao_nep', STATION_TYPES.INGREDIENT, 3, 0, { providesIngredient: 'gao_nep', label: 'Gạo nếp' }),
    makeStation('ing_dau_xanh', STATION_TYPES.INGREDIENT, 4, 0, { providesIngredient: 'dau_xanh', label: 'Đậu xanh' }),
    makeStation('ing_thit_heo', STATION_TYPES.INGREDIENT, 5, 0, { providesIngredient: 'thit_heo', label: 'Thịt heo' }),
    makeStation('ing_trung_vit', STATION_TYPES.INGREDIENT, 6, 0, { providesIngredient: 'trung_vit', label: 'Trứng vịt' }),
    makeStation('ing_banh_trang', STATION_TYPES.INGREDIENT, 7, 0, { providesIngredient: 'banh_trang', label: 'Bánh tráng' }),
    makeStation('ing_mien_moc_nhi', STATION_TYPES.INGREDIENT, 8, 0, { providesIngredient: 'mien_moc_nhi', label: 'Miến mộc nhĩ' }),
    makeStation('ing_tom_tuoi', STATION_TYPES.INGREDIENT, 9, 0, { providesIngredient: 'tom_tuoi', label: 'Tôm tươi' }),

    // Cạnh trái (X = 0): Nguyên liệu rau củ + Thùng rác
    makeStation('ing_rau_song', STATION_TYPES.INGREDIENT, 0, 2, { providesIngredient: 'rau_song', label: 'Rau sống' }),
    makeStation('ing_cu_kieu', STATION_TYPES.INGREDIENT, 0, 3, { providesIngredient: 'cu_kieu', label: 'Củ kiệu' }),
    makeStation('ing_ca_rot', STATION_TYPES.INGREDIENT, 0, 4, { providesIngredient: 'ca_rot', label: 'Cà rốt' }),
    makeStation('trash_1', STATION_TYPES.TRASH_BIN, 0, 6, { label: 'Thùng rác' }),

    // Bàn giữa (Z = 3): Khu sơ chế Thớt & Bàn trung chuyển
    makeStation('chop_1', STATION_TYPES.CHOPPING_BOARD, 3, 3, { label: 'Thớt 1' }),
    makeStation('chop_2', STATION_TYPES.CHOPPING_BOARD, 4, 3, { label: 'Thớt 2' }),
    makeStation('counter_mid', STATION_TYPES.COUNTER, 5, 3, { label: 'Bàn đặt đồ' }),
    makeStation('chop_3', STATION_TYPES.CHOPPING_BOARD, 6, 3, { label: 'Thớt 3' }),

    // Hàng dưới (Z = 7): Bếp nấu (Nồi & Chảo)
    makeStation('pot_1', STATION_TYPES.COOKING_POT, 2, 7, { label: 'Nồi luộc 1' }),
    makeStation('pot_2', STATION_TYPES.COOKING_POT, 4, 7, { label: 'Nồi luộc 2' }),
    makeStation('pan_1', STATION_TYPES.FRYING_PAN, 6, 7, { label: 'Chảo chiên 1' }),
    makeStation('pan_2', STATION_TYPES.FRYING_PAN, 8, 7, { label: 'Chảo chiên 2' }),

    // Cạnh phải (X = 10): Đĩa sạch & Quầy giao món
    makeStation('plate_1', STATION_TYPES.SERVING_PLATE, 10, 2, { label: 'Đĩa sạch 1' }),
    makeStation('plate_2', STATION_TYPES.SERVING_PLATE, 10, 3, { label: 'Đĩa sạch 2' }),
    makeStation('delivery_1', STATION_TYPES.DELIVERY_COUNTER, 10, 5, { label: 'Quầy giao món' }),
  ];

  return stations;
}

export function getStationById(grid, stationId) {
  if (!Array.isArray(grid)) return null;
  return grid.find((s) => s.stationId === stationId) || null;
}

export function getNearbyStation(grid, worldX, worldZ, facingAngle = 0, maxDist = 2.6) {
  if (!Array.isArray(grid)) return null;
  const lookX = worldX + Math.sin(facingAngle) * 1.1;
  const lookZ = worldZ + Math.cos(facingAngle) * 1.1;

  let best = null;
  let bestScore = Infinity;

  for (const st of grid) {
    if (!st.interactable) continue;
    const distPlayer = Math.hypot(st.worldX - worldX, st.worldZ - worldZ);
    if (distPlayer > maxDist) continue;
    const distLook = Math.hypot(st.worldX - lookX, st.worldZ - lookZ);
    if (distLook < bestScore) {
      bestScore = distLook;
      best = st;
    }
  }
  return best;
}

export function validateStationAction(station, actionType, heldItem = null) {
  if (!station || !station.interactable) {
    return { ok: false, reason: 'Trạm không thể tương tác.' };
  }

  if (actionType === 'pickup_or_place') {
    if (station.stationType === STATION_TYPES.INGREDIENT) {
      if (heldItem) return { ok: false, reason: 'Tay đang cầm đồ, hãy đặt xuống trước.' };
      return { ok: true, mode: 'take_ingredient' };
    }
    if (station.stationType === STATION_TYPES.TRASH_BIN) {
      if (!heldItem) return { ok: false, reason: 'Không có gì để bỏ.' };
      return { ok: true, mode: 'discard' };
    }
    if (station.stationType === STATION_TYPES.DELIVERY_COUNTER) {
      if (!heldItem || !heldItem.plated) {
        return { ok: false, reason: 'Cần xếp món hoàn chỉnh ra đĩa trước khi giao!' };
      }
      return { ok: true, mode: 'deliver' };
    }
    if (heldItem && !station.item) {
      return { ok: true, mode: 'place' };
    }
    if (!heldItem && station.item) {
      return { ok: true, mode: 'pickup' };
    }
    if (heldItem && station.item) {
      return { ok: true, mode: 'combine_or_plate' };
    }
    return { ok: false, reason: 'Không có thao tác hợp lệ.' };
  }

  if (actionType === 'work') {
    if (station.stationType === STATION_TYPES.CHOPPING_BOARD && station.item) {
      return { ok: true, mode: 'chop' };
    }
    if (
      (station.stationType === STATION_TYPES.COOKING_POT ||
        station.stationType === STATION_TYPES.FRYING_PAN) &&
      station.contents.length > 0
    ) {
      return { ok: true, mode: 'cook' };
    }
    return { ok: false, reason: 'Trạm chưa có nguyên liệu để sơ chế/nấu.' };
  }

  return { ok: false, reason: 'Loại thao tác không hợp lệ.' };
}
