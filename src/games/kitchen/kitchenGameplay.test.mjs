import assert from 'node:assert/strict';
import {
  createKitchenWorld,
  switchActiveChef,
  performPickupOrPlace,
  performWorkAction,
  stepKitchenWorld,
} from './kitchenLogic.js';
import { getStationById, STATION_STATES } from './kitchenStations.js';

// Test 1: Di chuyển và va chạm không xuyên bàn bếp
{
  const world = createKitchenWorld();
  const chop1 = getStationById(world.stations, 'chop_1');
  const chef = world.chefs[0];
  chef.x = chop1.worldX;
  chef.z = chop1.worldZ - 1.8;

  for (let i = 0; i < 60; i++) {
    stepKitchenWorld(world, 1 / 60, 0, 1);
  }
  assert.ok(chef.z <= chop1.worldZ - 1.4, 'Đầu bếp không được đi xuyên qua bàn thớt');
  console.log('PASS Test 1: Movement and AABB station collision');
}

// Test 2 & 3: Lấy nguyên liệu -> Đặt lên thớt -> Thái xong
{
  const world = createKitchenWorld();
  const ingMeat = getStationById(world.stations, 'ing_thit_heo');
  const chef = world.chefs[0];
  chef.x = ingMeat.worldX;
  chef.z = ingMeat.worldZ + 1.8;
  chef.ry = Math.PI;

  assert.equal(performPickupOrPlace(world), true);
  assert.equal(chef.heldItem?.id, 'thit_heo');
  assert.equal(chef.heldItem?.chopped, false);

  // Thử bỏ thịt sống chưa thái vào nồi -> phải từ chối
  const pot1 = getStationById(world.stations, 'pot_1');
  chef.x = pot1.worldX;
  chef.z = pot1.worldZ - 1.8;
  chef.ry = 0;
  assert.equal(performPickupOrPlace(world), false, 'Không cho phép nấu thịt sống chưa thái');

  // Đặt lên thớt và thái 3 lần
  const chop1 = getStationById(world.stations, 'chop_1');
  chef.x = chop1.worldX;
  chef.z = chop1.worldZ - 1.8;
  assert.equal(performPickupOrPlace(world), true);
  performWorkAction(world, 0.35);
  performWorkAction(world, 0.35);
  performWorkAction(world, 0.35);
  assert.equal(chop1.state, STATION_STATES.READY);
  assert.equal(chop1.item?.chopped, true);
  console.log('PASS Test 2 & 3: Pickup, reject unchopped, and chopping progress');
}

// Test 4, 5 & 6: Nấu chín -> Đổi đầu bếp không mất trạng thái -> Cháy -> Bỏ thùng rác
{
  const world = createKitchenWorld();
  const chef1 = world.chefs[0];
  const pot1 = getStationById(world.stations, 'pot_1');

  // Cho đủ 2 nguyên liệu Thịt kho tàu (thit_heo đã thái + trung_vit)
  chef1.x = pot1.worldX;
  chef1.z = pot1.worldZ - 1.8;
  chef1.ry = 0;

  chef1.heldItem = { id: 'thit_heo', name: 'Thịt heo', chopped: true };
  assert.equal(performPickupOrPlace(world), true);

  // Thử kết hợp sai nguyên liệu (ví dụ rau_song vào nồi thịt kho)
  chef1.heldItem = { id: 'rau_song', name: 'Rau sống', chopped: true };
  assert.equal(performPickupOrPlace(world), false, 'Không cho phép kết hợp sai công thức');

  // Cho trứng vịt vào -> bắt đầu nấu
  chef1.heldItem = { id: 'trung_vit', name: 'Trứng vịt', chopped: true };
  assert.equal(performPickupOrPlace(world), true);
  assert.equal(pot1.state, STATION_STATES.COOKING);

  // Đổi sang Đầu bếp 2 -> Chef 1 giữ vị trí, nồi vẫn nấu bình thường
  chef1.heldItem = { id: 'la_dong', name: 'Lá dong', chopped: true };
  switchActiveChef(world);
  assert.equal(world.activeChefIndex, 1);
  assert.equal(world.chefs[0].heldItem?.id, 'la_dong', 'Chef 1 không mất đồ khi đổi người');

  // Mô phỏng 7.5 giây -> món chín (cookTimeSec = 7.0)
  for (let i = 0; i < 450; i++) {
    stepKitchenWorld(world, 1 / 60, 0, 0);
  }
  assert.equal(pot1.state, STATION_STATES.COOKED, 'Món phải chuyển sang trạng thái COOKED');

  // Mô phỏng thêm 6 giây -> món cháy (burnTimeSec = 12.5)
  for (let i = 0; i < 360; i++) {
    stepKitchenWorld(world, 1 / 60, 0, 0);
  }
  assert.equal(pot1.state, STATION_STATES.BURNT, 'Món để quá lâu phải chuyển sang BURNT');

  // Lấy món cháy vứt vào thùng rác
  const chef2 = world.chefs[1];
  chef2.x = pot1.worldX;
  chef2.z = pot1.worldZ - 1.8;
  assert.equal(performPickupOrPlace(world), true);
  const trash = getStationById(world.stations, 'trash_1');
  chef2.x = trash.worldX + 1.8;
  chef2.z = trash.worldZ;
  assert.equal(performPickupOrPlace(world), true);
  assert.equal(chef2.heldItem, null, 'Thùng rác phải xóa món bị cháy');
  console.log('PASS Test 4, 5 & 6: Auto-cook, chef switch preservation, burn & trash discard');
}
