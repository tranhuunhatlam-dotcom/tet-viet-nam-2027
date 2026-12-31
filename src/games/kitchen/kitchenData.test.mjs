import assert from 'node:assert/strict';
import {
  getAllRecipes,
  getRecipeById,
  getRecipeStep,
  validateRecipe,
} from './kitchenRecipes.js';
import {
  GRID_COLS,
  GRID_ROWS,
  STATION_TYPES,
  createKitchenGrid,
  getStationById,
  getNearbyStation,
  validateStationAction,
} from './kitchenStations.js';
import {
  CHEF_STATES,
  createChefState,
  updateChefState,
  createKitchenChefMesh,
} from './kitchenCharacter.js';

// 1. Kiểm tra 6 công thức món ăn Tết
const recipes = getAllRecipes();
assert.equal(recipes.length, 6, 'Phải có đúng 6 công thức món ăn Tết');

const idSet = new Set(recipes.map((r) => r.id));
assert.equal(idSet.size, 6, 'ID các món ăn không được trùng');

const expectedIds = ['banh_chung', 'banh_tet', 'nem_ran', 'thit_kho_tau', 'dua_mon', 'goi_cuon'];
for (const eid of expectedIds) {
  const rec = getRecipeById(eid);
  assert.ok(rec, `Phải tìm thấy công thức ${eid}`);
  const check = validateRecipe(rec);
  assert.equal(check.valid, true, `Công thức ${eid} không hợp lệ: ${check.reason}`);
  assert.equal(getRecipeStep(eid, 0)?.action, rec.steps[0].action);
  assert.equal(getRecipeStep(eid, 99), null);
}
console.log('PASS Test 1: 6 recipes valid, unique IDs, ordered steps & valid cook/burn times');

// 2. Kiểm tra lưới trạm bếp 11x8 không trùng tọa độ & hành động hợp lệ
const grid = createKitchenGrid();
assert.ok(grid.length >= 20, 'Lưới bếp phải có đầy đủ các trạm');

const posSet = new Set();
for (const st of grid) {
  assert.ok(st.gridX >= 0 && st.gridX < GRID_COLS, `${st.stationId} vượt quá GRID_COLS`);
  assert.ok(st.gridZ >= 0 && st.gridZ < GRID_ROWS, `${st.stationId} vượt quá GRID_ROWS`);
  const key = `${st.gridX},${st.gridZ}`;
  assert.equal(posSet.has(key), false, `Trùng tọa độ trạm bếp tại (${key})`);
  posSet.add(key);
}

const neededTypes = [
  STATION_TYPES.INGREDIENT,
  STATION_TYPES.CHOPPING_BOARD,
  STATION_TYPES.COOKING_POT,
  STATION_TYPES.FRYING_PAN,
  STATION_TYPES.SERVING_PLATE,
  STATION_TYPES.DELIVERY_COUNTER,
  STATION_TYPES.TRASH_BIN,
];
for (const t of neededTypes) {
  assert.ok(grid.some((s) => s.stationType === t), `Thiếu loại trạm ${t}`);
}

const pot1 = getStationById(grid, 'pot_1');
assert.ok(pot1, 'Phải tìm thấy trạm pot_1');
const nearby = getNearbyStation(grid, pot1.worldX, pot1.worldZ - 1.2, 0, 2.6);
assert.equal(nearby?.stationId, 'pot_1', 'getNearbyStation phải tìm đúng trạm gần nhất');

const ingStation = getStationById(grid, 'ing_gao_nep');
assert.equal(validateStationAction(ingStation, 'pickup_or_place', null).mode, 'take_ingredient');
assert.equal(validateStationAction(ingStation, 'pickup_or_place', { id: 'la_dong' }).ok, false);
console.log(`PASS Test 2: 11x8 kitchen grid (${grid.length} stations, 0 overlaps, valid station actions)`);

// 3. Kiểm tra trạng thái đầu bếp & vật phẩm cầm trên tay
const chef = createChefState({ id: 'chef_test', x: 0, z: 0 });
assert.equal(chef.animState, CHEF_STATES.IDLE);

updateChefState(chef, 1, 0, 0.1);
assert.equal(chef.animState, CHEF_STATES.WALK);
assert.ok(chef.x > 0, 'Đầu bếp phải di chuyển theo trục X');

chef.heldItem = { id: 'thit_heo', name: 'Thịt heo', color: 0xef4444 };
updateChefState(chef, 0, 0, 0.1);
assert.equal(chef.animState, CHEF_STATES.CARRY, 'Đứng yên khi cầm đồ phải ở trạng thái CARRY');

updateChefState(chef, 0, 0, 0.1, { isChopping: true });
assert.equal(chef.animState, CHEF_STATES.CHOP);

const meshObj = createKitchenChefMesh({ isActive: true });
meshObj.animate(CHEF_STATES.CARRY, 1.0, chef.heldItem);
meshObj.dispose();
console.log('PASS Test 3: Chef state machine (idle/walk/carry/chop) & 3D held item mesh');
