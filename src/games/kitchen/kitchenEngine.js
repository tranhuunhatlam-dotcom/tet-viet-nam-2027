import * as THREE from 'three';
import {
  GRID_COLS,
  GRID_ROWS,
  CELL_SIZE,
  STATION_TYPES,
  STATION_STATES,
  getNearbyStation,
} from './kitchenStations.js';
import { createKitchenChefMesh } from './kitchenCharacter.js';
import {
  createKitchenWorld,
  switchActiveChef,
  performPickupOrPlace,
  performWorkAction,
  stepKitchenWorld,
  applyStationsMap,
} from './kitchenLogic.js';
import { MATCH_DURATION_SEC } from './kitchenOrders.js';
import { audioEngine } from '../../utils/audio.js';

const FIXED_DT = 1 / 60;
const CHEF_PALETTES = [
  { bodyColor: 0xe11d48, accentColor: 0xfacc15 },
  { bodyColor: 0x2563eb, accentColor: 0xfacc15 },
  { bodyColor: 0x16a34a, accentColor: 0xfde047 },
  { bodyColor: 0x9333ea, accentColor: 0xfde047 },
];

const QUALITY_PRESETS = {
  low: { maxDpr: 1.0, shadows: false, decorLevel: 1 },
  medium: { maxDpr: 1.5, shadows: true, decorLevel: 2 },
  high: { maxDpr: 2.0, shadows: true, decorLevel: 3 },
};

const STATION_COLORS = {
  [STATION_TYPES.INGREDIENT]: 0xd97706,
  [STATION_TYPES.CHOPPING_BOARD]: 0x92400e,
  [STATION_TYPES.COOKING_POT]: 0x991b1b,
  [STATION_TYPES.FRYING_PAN]: 0x7f1d1d,
  [STATION_TYPES.SERVING_PLATE]: 0xf8fafc,
  [STATION_TYPES.DELIVERY_COUNTER]: 0x15803d,
  [STATION_TYPES.TRASH_BIN]: 0x334155,
  [STATION_TYPES.COUNTER]: 0xb45309,
};

export class TetKitchenEngine {
  constructor(container, options = {}) {
    this.container = container;
    this.onHudUpdate = options.onHudUpdate || (() => {});
    this.onStationMutated = options.onStationMutated || null;
    this.onMultiplayerDeliver = options.onMultiplayerDeliver || null;
    this.onLocalChefSync = options.onLocalChefSync || null;

    this.mode = options.mode === 'multi' ? 'multi' : 'single';
    this.quality = QUALITY_PRESETS[options.quality] ? options.quality : 'medium';
    this.chefColorIndex = options.chefColorIndex || 0;
    this.roundStartedAt = options.roundStartedAt || null;
    this.durationSec = options.durationSec || MATCH_DURATION_SEC;

    this.world = createKitchenWorld({
      seed: options.seed || 'KITCHEN_DEFAULT',
      durationSec: this.durationSec,
      mode: this.mode,
    });
    this.keysDown = new Set();
    this.joystick = { x: 0, z: 0 };
    this.paused = false;
    this.disposed = false;
    this.accumulator = 0;
    this.lastFrameTime = performance.now();
    this.lastHudTime = 0;
    this.lastMpSyncTime = 0;
    this.rafId = null;

    this.stationVisuals = new Map();
    this.chefMeshes = [];
    this.remoteChefMeshes = new Map();
    this.remoteTargets = new Map();
    this.extraDecorGroup = null;

    this._initScene();
    this._buildKitchenEnvironment();
    this._buildStations();
    this._buildChefs();
    this._bindEvents();
    this._loop();
  }

  _initScene() {
    const w = this.container.clientWidth || 800;
    const h = this.container.clientHeight || 520;
    const preset = QUALITY_PRESETS[this.quality] || QUALITY_PRESETS.medium;

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x3b040a);

    this.camera = new THREE.PerspectiveCamera(46, w / h, 0.5, 120);
    // Isometric-style ~55 deg top-down camera covering entire 11x8 kitchen
    this.camera.position.set(0, 21.5, 15.5);
    this.camera.lookAt(0, 0, 0.5);

    this.renderer = new THREE.WebGLRenderer({ antialias: this.quality !== 'low', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxDpr));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = preset.shadows;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    const hemi = new THREE.HemisphereLight(0xffe270, 0x4a040c, 1.0);
    this.scene.add(hemi);

    this.dirLight = new THREE.DirectionalLight(0xfff8eb, 1.2);
    this.dirLight.position.set(8, 22, 10);
    this.dirLight.castShadow = preset.shadows;
    this.dirLight.shadow.mapSize.set(1024, 1024);
    const d = 16;
    this.dirLight.shadow.camera.left = -d;
    this.dirLight.shadow.camera.right = d;
    this.dirLight.shadow.camera.top = d;
    this.dirLight.shadow.camera.bottom = -d;
    this.scene.add(this.dirLight);
  }

  setQuality(level) {
    if (!QUALITY_PRESETS[level] || this.disposed) return;
    this.quality = level;
    const preset = QUALITY_PRESETS[level];
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, preset.maxDpr));
    this.renderer.shadowMap.enabled = preset.shadows;
    if (this.dirLight) this.dirLight.castShadow = preset.shadows;
    if (this.extraDecorGroup) {
      this.extraDecorGroup.visible = preset.decorLevel >= 2;
    }
  }

  _buildKitchenEnvironment() {
    const floorW = GRID_COLS * CELL_SIZE + 1.5;
    const floorD = GRID_ROWS * CELL_SIZE + 1.5;

    // Tiled Tết Kitchen Floor
    const floor = new THREE.Mesh(
      new THREE.BoxGeometry(floorW, 0.4, floorD),
      new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.75 })
    );
    floor.position.y = -0.2;
    floor.receiveShadow = true;
    this.scene.add(floor);

    const gridHelper = new THREE.GridHelper(floorW, GRID_COLS, 0xd97706, 0xfde68a);
    gridHelper.position.y = 0.01;
    this.scene.add(gridHelper);

    // Back Decorative Red Wall + Lanterns + Mai/Đào Blossoms
    const wall = new THREE.Mesh(
      new THREE.BoxGeometry(floorW, 4.5, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.6 })
    );
    wall.position.set(0, 2.25, -floorD / 2 - 0.25);
    this.scene.add(wall);

    const lanternGeo = new THREE.SphereGeometry(0.55, 10, 10);
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    for (let lx = -9; lx <= 9; lx += 4.5) {
      const lantern = new THREE.Mesh(lanternGeo, lanternMat);
      lantern.position.set(lx, 4.3, -floorD / 2 + 0.5);
      this.scene.add(lantern);
    }

    // Câu đối đỏ & Chậu Hoa Mai / Hoa Đào (Tết festive decor)
    this.extraDecorGroup = new THREE.Group();
    const coupletGeo = new THREE.BoxGeometry(0.95, 2.8, 0.12);
    const coupletMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.45 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.3 });
    for (const cx of [-8.2, 8.2]) {
      const banner = new THREE.Mesh(coupletGeo, coupletMat);
      banner.position.set(cx, 2.4, -floorD / 2 + 0.08);
      this.extraDecorGroup.add(banner);
    }

    const potGeo = new THREE.CylinderGeometry(0.5, 0.38, 0.65, 10);
    const trunkGeo = new THREE.CylinderGeometry(0.08, 0.12, 1.3, 8);
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.8 });
    const maiMat = new THREE.MeshBasicMaterial({ color: 0xfde047 });
    const daoMat = new THREE.MeshBasicMaterial({ color: 0xf9a8d4 });
    const blossomGeo = new THREE.SphereGeometry(0.24, 8, 8);

    const trees = [
      { x: -floorW / 2 + 0.7, z: -floorD / 2 + 0.8, mat: maiMat },
      { x: floorW / 2 - 0.7, z: -floorD / 2 + 0.8, mat: daoMat },
    ];
    for (const t of trees) {
      const pot = new THREE.Mesh(potGeo, trimMat);
      pot.position.set(t.x, 0.32, t.z);
      this.extraDecorGroup.add(pot);
      const trunk = new THREE.Mesh(trunkGeo, trunkMat);
      trunk.position.set(t.x, 1.25, t.z);
      this.extraDecorGroup.add(trunk);
      for (const [ox, oy, oz] of [
        [0, 2.0, 0],
        [-0.35, 1.75, 0.25],
        [0.35, 1.8, -0.2],
      ]) {
        const b = new THREE.Mesh(blossomGeo, t.mat);
        b.position.set(t.x + ox, oy, t.z + oz);
        this.extraDecorGroup.add(b);
      }
    }
    this.extraDecorGroup.visible = (QUALITY_PRESETS[this.quality]?.decorLevel || 2) >= 2;
    this.scene.add(this.extraDecorGroup);
  }

  _buildStations() {
    const baseGeo = new THREE.BoxGeometry(CELL_SIZE * 0.9, 1.15, CELL_SIZE * 0.9);
    const itemGeo = new THREE.BoxGeometry(0.65, 0.45, 0.65);
    const statusGeo = new THREE.SphereGeometry(0.24, 10, 10);

    for (const st of this.world.stations) {
      const group = new THREE.Group();
      group.position.set(st.worldX, 0, st.worldZ);

      const mat = new THREE.MeshStandardMaterial({
        color: STATION_COLORS[st.stationType] || 0xb45309,
        roughness: 0.5,
      });
      const counter = new THREE.Mesh(baseGeo, mat);
      counter.position.y = 0.58;
      counter.castShadow = true;
      counter.receiveShadow = true;
      group.add(counter);

      // Gold rim highlight
      const rim = new THREE.Mesh(
        new THREE.BoxGeometry(CELL_SIZE * 0.94, 0.08, CELL_SIZE * 0.94),
        new THREE.MeshStandardMaterial({ color: 0xf5c542, roughness: 0.35 })
      );
      rim.position.y = 1.16;
      group.add(rim);

      // Pot / Pan / Board top indicator
      if (st.stationType === STATION_TYPES.COOKING_POT || st.stationType === STATION_TYPES.FRYING_PAN) {
        const cookware = new THREE.Mesh(
          new THREE.CylinderGeometry(0.55, 0.5, 0.38, 12),
          new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.6, roughness: 0.3 })
        );
        cookware.position.y = 1.38;
        group.add(cookware);
      } else if (st.stationType === STATION_TYPES.CHOPPING_BOARD) {
        const board = new THREE.Mesh(
          new THREE.BoxGeometry(1.1, 0.08, 0.85),
          new THREE.MeshStandardMaterial({ color: 0xfde68a, roughness: 0.6 })
        );
        board.position.y = 1.22;
        group.add(board);
      }

      // Item mesh on top of station
      const itemMesh = new THREE.Mesh(
        itemGeo,
        new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.4 })
      );
      itemMesh.position.y = 1.5;
      itemMesh.visible = false;
      group.add(itemMesh);

      // Floating status indicator (prep/cook/ready/burnt)
      const statusOrb = new THREE.Mesh(
        statusGeo,
        new THREE.MeshBasicMaterial({ color: 0x22c55e })
      );
      statusOrb.position.y = 2.25;
      statusOrb.visible = false;
      group.add(statusOrb);

      this.scene.add(group);
      this.stationVisuals.set(st.stationId, { group, itemMesh, statusOrb, rim });
    }
  }

  _buildChefs() {
    this.world.chefs.forEach((chef, idx) => {
      const palette = CHEF_PALETTES[(this.chefColorIndex + idx) % CHEF_PALETTES.length];
      const mesh = createKitchenChefMesh({ ...palette, isActive: idx === 0 });
      mesh.root.position.set(chef.x, 0, chef.z);
      this.scene.add(mesh.root);
      this.chefMeshes.push(mesh);
    });
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' ', 'Tab'].includes(e.key)) {
        e.preventDefault();
      }
      this.keysDown.add(e.code);
      if (e.code === 'Space' || e.code === 'KeyE') {
        this.triggerPickupOrPlace();
      } else if (e.code === 'KeyF') {
        this.triggerWork();
      } else if (e.code === 'Tab') {
        this.triggerSwitchChef();
      }
    };

    this._onKeyUp = (e) => {
      this.keysDown.delete(e.code);
    };

    this._onBlur = () => {
      this.keysDown.clear();
    };

    this._onVisibility = () => {
      this.paused = document.hidden;
      if (this.paused) this.keysDown.clear();
      this.lastFrameTime = performance.now();
    };

    this._onResize = () => {
      if (!this.container || this.disposed) return;
      const w = this.container.clientWidth || 800;
      const h = this.container.clientHeight || 520;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('resize', this._onResize);
  }

  setPaused(val) {
    this.paused = val;
    if (val) this.keysDown.clear();
  }

  setJoystickInput(x, z) {
    this.joystick.x = x;
    this.joystick.z = z;
  }

  triggerPickupOrPlace() {
    if (this.paused || this.world.matchEnded) return;
    const activeChef = this.world.chefs[this.world.activeChefIndex];
    const nearby = getNearbyStation(this.world.stations, activeChef.x, activeChef.z, activeChef.ry, 2.7);

    // In Multiplayer mode, handle Delivery Counter atomically via Firebase transaction
    if (
      this.mode === 'multi' &&
      this.onMultiplayerDeliver &&
      nearby?.stationType === STATION_TYPES.DELIVERY_COUNTER
    ) {
      if (!activeChef.heldItem || !activeChef.heldItem.plated) {
        this.world.lastFeedback = 'Cần đặt món hoàn chỉnh lên Đĩa trước khi giao!';
        audioEngine.playLose();
        return;
      }
      const dishToDeliver = { ...activeChef.heldItem };
      activeChef.heldItem = null;
      this.onMultiplayerDeliver(dishToDeliver);
      return;
    }

    const prevCount = this.world.deliveredCount;
    const ok = performPickupOrPlace(this.world);
    if (ok) {
      if (this.world.deliveredCount > prevCount) audioEngine.playWin();
      else audioEngine.playClick();
      if (this.mode === 'multi' && nearby && this.onStationMutated) {
        this.onStationMutated(nearby);
      }
    } else {
      audioEngine.playLose();
    }
  }

  triggerWork() {
    if (this.paused || this.world.matchEnded) return;
    const activeChef = this.world.chefs[this.world.activeChefIndex];
    const nearby = getNearbyStation(this.world.stations, activeChef.x, activeChef.z, activeChef.ry, 2.7);
    const ok = performWorkAction(this.world, 0.35);
    if (ok) {
      audioEngine.playCoin();
      if (this.mode === 'multi' && nearby && this.onStationMutated) {
        this.onStationMutated(nearby);
      }
    }
  }

  triggerSwitchChef() {
    if (this.paused || this.world.matchEnded || this.mode === 'multi') return;
    switchActiveChef(this.world);
    audioEngine.playClick();
  }

  setMultiplayerClock(roundStartedAt, durationSec = MATCH_DURATION_SEC) {
    this.roundStartedAt = roundStartedAt;
    this.durationSec = durationSec;
  }

  applyRemoteStations(stationsMap) {
    applyStationsMap(this.world.stations, stationsMap);
  }

  applyRemoteOrders(ordersState) {
    if (!ordersState) return;
    this.world.orderManager.applyState(ordersState);
    if (typeof ordersState.score === 'number') {
      this.world.score = ordersState.score;
    }
    if (typeof ordersState.completedOrders === 'number') {
      this.world.deliveredCount = ordersState.completedOrders;
    }
  }

  updateRemotePlayers(remotePlayersList) {
    const activeUids = new Set();
    for (const rp of remotePlayersList) {
      activeUids.add(rp.uid);
      this.remoteTargets.set(rp.uid, rp);
      if (!this.remoteChefMeshes.has(rp.uid)) {
        const palette = CHEF_PALETTES[(rp.colorIndex || 1) % CHEF_PALETTES.length];
        const mesh = createKitchenChefMesh({ ...palette, isActive: false });
        mesh.root.position.set(rp.x || 0, 0, rp.z || 1.5);
        this.scene.add(mesh.root);
        this.remoteChefMeshes.set(rp.uid, mesh);
      }
    }

    for (const [uid, mesh] of this.remoteChefMeshes.entries()) {
      if (!activeUids.has(uid)) {
        this.scene.remove(mesh.root);
        mesh.dispose();
        this.remoteChefMeshes.delete(uid);
        this.remoteTargets.delete(uid);
      }
    }
  }

  resetMatch(newSeed = `KITCHEN_${Date.now()}`) {
    this.world = createKitchenWorld({
      seed: newSeed,
      durationSec: this.durationSec,
      mode: this.mode,
    });
    this.paused = false;
    this.keysDown.clear();
  }

  _syncVisuals() {
    // Sync Chef 3D Meshes
    this.world.chefs.forEach((chef, idx) => {
      const cm = this.chefMeshes[idx];
      if (!cm) return;
      cm.root.position.set(chef.x, 0, chef.z);
      cm.root.rotation.y = chef.ry;
      cm.animate(chef.animState, this.world.simTime, chef.heldItem);
    });

    // Sync Remote Multiplayer Chefs with smooth interpolation
    for (const [uid, mesh] of this.remoteChefMeshes.entries()) {
      const target = this.remoteTargets.get(uid);
      if (!target) continue;
      mesh.root.position.x += ((target.x || 0) - mesh.root.position.x) * 0.25;
      mesh.root.position.z += ((target.z || 0) - mesh.root.position.z) * 0.25;
      mesh.root.rotation.y = target.ry || 0;
      mesh.animate(target.animState || 'idle', this.world.simTime, target.heldItem || null);
    }

    // Highlight nearby station & show station items/progress orbs
    const activeChef = this.world.chefs[this.world.activeChefIndex];
    const nearby = getNearbyStation(this.world.stations, activeChef.x, activeChef.z, activeChef.ry, 2.7);

    for (const st of this.world.stations) {
      const vis = this.stationVisuals.get(st.stationId);
      if (!vis) continue;

      const isNear = nearby?.stationId === st.stationId;
      vis.rim.material.color.setHex(isNear ? 0x4ade80 : 0xf5c542);

      if (st.item) {
        vis.itemMesh.visible = true;
        vis.itemMesh.material.color.setHex(st.item.color || 0xffffff);
      } else if (st.contents && st.contents.length > 0) {
        vis.itemMesh.visible = true;
        vis.itemMesh.material.color.setHex(0xfde047);
      } else {
        vis.itemMesh.visible = false;
      }

      if (st.state === STATION_STATES.PREPARING || st.state === STATION_STATES.COOKING) {
        vis.statusOrb.visible = true;
        vis.statusOrb.material.color.setHex(0xf97316);
      } else if (st.state === STATION_STATES.READY || st.state === STATION_STATES.COOKED) {
        vis.statusOrb.visible = true;
        vis.statusOrb.material.color.setHex(0x22c55e);
      } else if (st.state === STATION_STATES.BURNT) {
        vis.statusOrb.visible = true;
        vis.statusOrb.material.color.setHex(0xef4444);
      } else {
        vis.statusOrb.visible = false;
      }
    }
  }

  _loop = () => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this._loop);

    const now = performance.now();
    if (this.paused) {
      this.lastFrameTime = now;
      return;
    }

    const frameDt = Math.min(0.1, (now - this.lastFrameTime) / 1000);
    this.lastFrameTime = now;
    this.accumulator += frameDt;

    let ix = this.joystick.x;
    let iz = this.joystick.z;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) ix -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) ix += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) iz -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) iz += 1;

    while (this.accumulator >= FIXED_DT) {
      stepKitchenWorld(this.world, FIXED_DT, ix, iz);
      if (this.mode === 'multi' && this.roundStartedAt) {
        const elapsed = Math.max(0, (Date.now() - this.roundStartedAt) / 1000);
        this.world.timeLeft = Math.max(0, this.durationSec - elapsed);
        if (this.world.timeLeft <= 0) {
          this.world.matchEnded = true;
        }
      }
      this.accumulator -= FIXED_DT;
    }

    this._syncVisuals();
    this.renderer.render(this.scene, this.camera);

    // Sync local chef state to RTDB at ~12Hz in Multiplayer
    if (this.mode === 'multi' && this.onLocalChefSync && now - this.lastMpSyncTime >= 85) {
      this.lastMpSyncTime = now;
      const activeChef = this.world.chefs[this.world.activeChefIndex];
      const progress = Math.min(100, Math.round((this.world.deliveredCount / 6) * 100));
      this.onLocalChefSync({
        x: activeChef.x,
        z: activeChef.z,
        ry: activeChef.ry,
        animState: activeChef.animState,
        heldItem: activeChef.heldItem,
        score: this.world.score,
        progress,
      });
    }

    // Snapshot HUD at ~10Hz
    if (now - this.lastHudTime >= 100) {
      this.lastHudTime = now;
      const activeChef = this.world.chefs[this.world.activeChefIndex];
      const nearby = getNearbyStation(this.world.stations, activeChef.x, activeChef.z, activeChef.ry, 2.7);
      const hasBurntStation = this.world.stations.some((s) => s.state === STATION_STATES.BURNT);
      this.onHudUpdate({
        activeChefIndex: this.world.activeChefIndex,
        heldItem: activeChef.heldItem,
        nearbyStation: nearby
          ? {
              stationId: nearby.stationId,
              label: nearby.label,
              state: nearby.state,
              progress: nearby.progress || 0,
              itemName: nearby.item?.name || null,
            }
          : null,
        score: this.world.score,
        deliveredCount: this.world.deliveredCount,
        timeLeft: Math.ceil(this.world.timeLeft),
        matchEnded: this.world.matchEnded,
        orders: this.world.orderManager.orders.map((o) => ({ ...o })),
        combo: this.world.orderManager.combo,
        maxCombo: this.world.orderManager.maxCombo,
        completedOrders: this.world.orderManager.completedOrders,
        failedOrders: this.world.orderManager.failedOrders,
        hasBurntStation,
        feedback: this.world.lastFeedback,
        lastEvent: this.world.lastEvent,
      });
    }
  };

  dispose() {
    this.disposed = true;
    if (this.rafId) cancelAnimationFrame(this.rafId);

    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    window.removeEventListener('blur', this._onBlur);
    document.removeEventListener('visibilitychange', this._onVisibility);
    window.removeEventListener('resize', this._onResize);

    if (this.renderer?.domElement?.parentNode) {
      this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
    }

    for (const cm of this.chefMeshes) cm.dispose();
    this.chefMeshes = [];
    for (const cm of this.remoteChefMeshes.values()) cm.dispose();
    this.remoteChefMeshes.clear();
    this.remoteTargets.clear();

    this.scene.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
    this.renderer.dispose();
  }
}
