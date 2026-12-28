import * as THREE from 'three';
import { buildMapDefinition } from './fallMaps';
import { createTetCharacter } from './fallCharacter';
import { audioEngine } from '../../utils/audio';

const FIXED_DT = 1 / 60;
const PLAYER_RADIUS = 0.52;
const GRAVITY = -32;
const MOVE_SPEED = 10.5;
const JUMP_VELOCITY = 12.8;
const DIVE_SPEED = 16.5;

const OPPONENT_COLORS = [0x2563eb, 0x16a34a, 0xea580c, 0x9333ea, 0x0891b2, 0xdb2777];

export const QUALITY_PRESETS = {
  low: { label: 'Thấp', pixelRatio: 1.0, shadows: false, maxParticles: 10, decorCount: 14 },
  medium: { label: 'Trung bình', pixelRatio: 1.35, shadows: true, shadowSize: 512, maxParticles: 20, decorCount: 24 },
  high: { label: 'Cao', pixelRatio: 1.75, shadows: true, shadowSize: 1024, maxParticles: 30, decorCount: 36 },
};

export function detectRecommendedQuality() {
  if (typeof window === 'undefined') return 'medium';
  const isMobile = window.innerWidth < 768;
  const cores = navigator?.hardwareConcurrency || 4;
  if (isMobile || cores <= 2) return 'low';
  if (cores <= 4) return 'medium';
  return 'high';
}

export class TetFallEngine {
  constructor(container, options = {}) {
    this.container = container;
    this.roundNum = options.roundNum || 1;
    this.difficulty = options.difficulty || 'normal';
    this.mapId = options.mapId || null;
    this.seed = options.seed || 'TET27_DEFAULT';
    this.qualityKey = options.quality || detectRecommendedQuality();
    this.qualityCfg = QUALITY_PRESETS[this.qualityKey] || QUALITY_PRESETS.medium;
    this.isSurvival = this.roundNum === 2;
    this.isEliminated = Boolean(options.initialEliminated);
    this.onStateUpdate = options.onStateUpdate || (() => {});
    this.onFinishRound = options.onFinishRound || (() => {});
    this.onEliminated = options.onEliminated || (() => {});
    this.onSyncTransmit = options.onSyncTransmit || (() => {});

    this.mapDef = buildMapDefinition(this.roundNum, this.difficulty, {
      mapId: this.mapId,
      seed: this.seed,
    });
    // Sync initial simTime with shared roundStartedAt if available
    this.simTime = options.roundStartedAt
      ? Math.max(0, (Date.now() - options.roundStartedAt) / 1000)
      : 0;
    this.accumulator = 0;
    this.lastFrameTime = performance.now();
    this.rafId = null;
    this.disposed = false;
    this.paused = false;
    this.started = false;
    this.finished = false;

    // Input state (PC + Mobile)
    this.input = { x: 0, z: 0, jump: false, dive: false };
    this.keysDown = new Set();
    this.camYaw = 0;
    this.camPitch = 0.42;
    this.isDraggingCam = false;
    this.lastPointer = { x: 0, y: 0 };

    // Player physics state (restore position/checkpoint if reconnecting via F5)
    const sp = this.mapDef.spawn;
    const initPos = options.initialPos || {};
    const startX = typeof initPos.x === 'number' ? initPos.x : sp.x;
    const startY = typeof initPos.y === 'number' ? initPos.y : sp.y;
    const startZ = typeof initPos.z === 'number' ? initPos.z : sp.z;
    this.player = {
      pos: new THREE.Vector3(startX, startY, startZ),
      vel: new THREE.Vector3(0, 0, 0),
      ry: typeof initPos.ry === 'number' ? initPos.ry : Math.PI,
      grounded: false,
      anim: this.isEliminated ? 'eliminate' : 'idle',
      stunTimer: 0,
      diveTimer: 0,
      checkpoint: new THREE.Vector3(startX, startY, startZ),
      cpIndex: initPos.cpIndex || 0,
      progress: initPos.progress || 0,
    };

    // Network throttle tracking (max 10Hz = 100ms)
    this.lastSentTime = 0;
    this.lastSentPos = new THREE.Vector3();
    this.lastSentAnim = '';

    // Pre-allocated vectors to avoid GC churn inside loop
    this._tmpMove = new THREE.Vector3();
    this._tmpCamTarget = new THREE.Vector3();
    this._tmpCamPos = new THREE.Vector3();

    this.opponents = new Map();
    this.platformMeshes = [];
    this.gateMeshes = [];
    this.hammerMeshes = [];
    this.pusherMeshes = [];
    this.hazardMeshes = [];
    this.windMeshes = [];
    this.rollingMeshes = [];
    this.crownMesh = null;
    this.particles = [];

    this._initScene();
    this._buildMapGeometry();
    this._bindEvents();
    this._loop();
  }

  _initScene() {
    const width = this.container.clientWidth || 800;
    const height = this.container.clientHeight || 500;

    this.scene = new THREE.Scene();
    const skyCol = this.mapDef.skyColor || 0x3a050b;
    const fogDen = this.mapDef.fogDensity || 0.008;
    this.scene.background = new THREE.Color(skyCol);
    this.scene.fog = new THREE.FogExp2(skyCol, fogDen);

    this.camera = new THREE.PerspectiveCamera(58, width / height, 0.1, 280);
    this.renderer = new THREE.WebGLRenderer({ antialias: this.qualityKey !== 'low', powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, this.qualityCfg.pixelRatio));
    this.renderer.setSize(width, height);
    this.renderer.shadowMap.enabled = this.qualityCfg.shadows;
    if (this.qualityCfg.shadows) {
      this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    }
    this.container.appendChild(this.renderer.domElement);

    // Lighting
    const hemi = new THREE.HemisphereLight(0xffe270, 0x4a040c, 0.9);
    this.scene.add(hemi);

    const dirLight = new THREE.DirectionalLight(0xfff8eb, 1.25);
    dirLight.position.set(18, 35, 16);
    if (this.qualityCfg.shadows) {
      dirLight.castShadow = true;
      dirLight.shadow.mapSize.set(this.qualityCfg.shadowSize, this.qualityCfg.shadowSize);
      dirLight.shadow.camera.near = 2;
      dirLight.shadow.camera.far = 160;
      const d = 55;
      dirLight.shadow.camera.left = -d;
      dirLight.shadow.camera.right = d;
      dirLight.shadow.camera.top = d;
      dirLight.shadow.camera.bottom = -d;
    }
    this.scene.add(dirLight);

    // Local Player 3D Character
    this.localChar = createTetCharacter({ bodyColor: 0xe11d48, accentColor: 0xfacc15, isLocal: true });
    this.localChar.root.position.copy(this.player.pos);
    this.scene.add(this.localChar.root);

    // InstancedMesh for repeated decorative lanterns & blossoms (low draw calls)
    const decorCount = this.qualityCfg.decorCount;
    const lanternGeo = new THREE.SphereGeometry(0.85, 8, 8);
    const lanternMat = new THREE.MeshBasicMaterial({ color: 0xfacc15 });
    const instLanterns = new THREE.InstancedMesh(lanternGeo, lanternMat, decorCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < decorCount; i++) {
      const side = i % 2 === 0 ? -15.5 : 15.5;
      const zPos = 4 - i * (155 / decorCount);
      dummy.position.set(side, 5.5 + (i % 3) * 1.3, zPos);
      dummy.updateMatrix();
      instLanterns.setMatrixAt(i, dummy.matrix);
    }
    instLanterns.instanceMatrix.needsUpdate = true;
    this.scene.add(instLanterns);

    // LOD decorative blossom pillars along the track
    const pillarGeoHigh = new THREE.CylinderGeometry(0.35, 0.45, 7, 10);
    const pillarGeoLow = new THREE.BoxGeometry(0.6, 7, 0.6);
    const pillarMat = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.6 });
    for (let z = -10; z >= -140; z -= 32) {
      for (const side of [-14, 14]) {
        const lod = new THREE.LOD();
        const highMesh = new THREE.Mesh(pillarGeoHigh, pillarMat);
        const lowMesh = new THREE.Mesh(pillarGeoLow, pillarMat);
        lod.addLevel(highMesh, 0);
        lod.addLevel(lowMesh, 45);
        lod.position.set(side, 3.5, z);
        this.scene.add(lod);
      }
    }
  }

  _buildMapGeometry() {
    // Platforms
    for (const p of this.mapDef.platforms) {
      const isCylinder = p.shape === 'cylinder';
      const geo = isCylinder
        ? new THREE.CylinderGeometry(p.radius || p.w / 2, p.radius || p.w / 2, p.h, 28)
        : new THREE.BoxGeometry(p.w, p.h, p.d);
      const mat = new THREE.MeshStandardMaterial({
        color: p.color,
        roughness: 0.55,
        metalness: 0.1,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(p.x, p.y, p.z);
      if (p.kind === 'tilted') mesh.rotation.z = p.tiltZ || 0.14;
      if (p.kind === 'ramp') mesh.rotation.x = p.slopeX || 0.22;
      mesh.receiveShadow = true;
      mesh.castShadow = false;
      this.scene.add(mesh);

      // Gold trim border for platforms
      const edge = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo),
        new THREE.LineBasicMaterial({ color: 0xfde047, transparent: true, opacity: 0.45 })
      );
      mesh.add(edge);

      this.platformMeshes.push({
        def: p,
        mesh,
        baseX: p.x,
        baseY: p.y,
        baseZ: p.z,
        prevX: p.x,
        vanishTimer: -1,
        respawnTimer: -1,
        active: true,
        seesawAngle: 0,
      });
    }

    // Finish line arch for Race
    if (this.mapDef.finishZ !== null) {
      const archMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.5, roughness: 0.3 });
      const leftPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 6, 10), archMat);
      leftPillar.position.set(-6, 6.5, this.mapDef.finishZ);
      const rightPillar = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 6, 10), archMat);
      rightPillar.position.set(6, 6.5, this.mapDef.finishZ);
      const banner = new THREE.Mesh(new THREE.BoxGeometry(12.8, 1.4, 0.5), new THREE.MeshStandardMaterial({ color: 0xdc2626 }));
      banner.position.set(0, 9.2, this.mapDef.finishZ);
      this.scene.add(leftPillar, rightPillar, banner);
    }

    // Gates
    for (const g of this.mapDef.gates) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(g.w, g.h, g.d),
        new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.4 })
      );
      mesh.position.set(g.x, g.y, g.z);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.gateMeshes.push({ def: g, mesh });
    }

    // Rotating Hammers
    for (const h of this.mapDef.hammers) {
      const group = new THREE.Group();
      group.position.set(h.x, h.y, h.z);
      const bar = new THREE.Mesh(
        new THREE.CylinderGeometry(h.radius, h.radius, h.length, 10),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.45, roughness: 0.3 })
      );
      bar.rotation.z = Math.PI / 2;
      bar.castShadow = true;
      const hub = new THREE.Mesh(
        new THREE.CylinderGeometry(0.9, 1.0, 2.2, 12),
        new THREE.MeshStandardMaterial({ color: 0x991b1b })
      );
      group.add(bar, hub);
      this.scene.add(group);
      this.hammerMeshes.push({ def: h, group, angle: 0 });
    }

    // Pushers
    for (const ps of this.mapDef.pushers) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(ps.w, ps.h, ps.d),
        new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.35 })
      );
      mesh.position.set(ps.x, ps.y, ps.z);
      mesh.castShadow = true;
      this.scene.add(mesh);
      this.pusherMeshes.push({ def: ps, mesh, prevX: ps.x });
    }

    // Hazard zones
    for (const hz of this.mapDef.hazards || []) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(hz.w, hz.h, hz.d),
        new THREE.MeshBasicMaterial({ color: 0xef4444 })
      );
      mesh.position.set(hz.x, hz.y, hz.z);
      this.scene.add(mesh);
      this.hazardMeshes.push({ def: hz, mesh });
    }

    // Wind zones
    for (const wz of this.mapDef.windZones || []) {
      const mesh = new THREE.Mesh(
        new THREE.BoxGeometry(wz.w, wz.h, wz.d),
        new THREE.MeshBasicMaterial({ color: 0x7dd3fc, transparent: true, opacity: 0.14, wireframe: true })
      );
      mesh.position.set(wz.x, wz.y, wz.z);
      this.scene.add(mesh);
      this.windMeshes.push({ def: wz, mesh });
    }

    // Rolling hazards
    for (const rh of this.mapDef.rollingHazards || []) {
      const mesh = new THREE.Mesh(
        new THREE.SphereGeometry(rh.radius || 1.0, 12, 12),
        new THREE.MeshStandardMaterial({ color: rh.color || 0x22c55e, roughness: 0.4 })
      );
      mesh.position.set(rh.x, rh.y, rh.zStart);
      mesh.castShadow = this.qualityCfg.shadows;
      this.scene.add(mesh);
      this.rollingMeshes.push({ def: rh, mesh });
    }

    // Golden Mai Crown (Map 3 Final)
    if (this.mapDef.crown) {
      const c = this.mapDef.crown;
      const crownGroup = new THREE.Group();
      crownGroup.position.set(c.x, c.y, c.z);
      const base = new THREE.Mesh(
        new THREE.CylinderGeometry(1.1, 0.85, 1.1, 8),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.75, roughness: 0.2, emissive: 0xca8a04, emissiveIntensity: 0.45 })
      );
      const gem = new THREE.Mesh(
        new THREE.OctahedronGeometry(0.55),
        new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.5 })
      );
      gem.position.y = 1.05;
      crownGroup.add(base, gem);
      this.scene.add(crownGroup);
      this.crownMesh = crownGroup;
    }
  }

  _bindEvents() {
    this._onKeyDown = (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
      this.keysDown.add(e.code);
      if (e.code === 'Space') this.input.jump = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
        this.input.dive = true;
      }
    };

    this._onKeyUp = (e) => {
      this.keysDown.delete(e.code);
    };

    this._onBlur = () => {
      // Prevent stuck keys when tab loses focus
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
      const h = this.container.clientHeight || 500;
      this.camera.aspect = w / h;
      this.camera.updateProjectionMatrix();
      this.renderer.setSize(w, h);
    };

    this._onMouseDown = (e) => {
      this.isDraggingCam = true;
      this.lastPointer = { x: e.clientX, y: e.clientY };
    };
    this._onMouseMove = (e) => {
      if (!this.isDraggingCam) return;
      const dx = e.clientX - this.lastPointer.x;
      const dy = e.clientY - this.lastPointer.y;
      this.camYaw -= dx * 0.006;
      this.camPitch = Math.max(0.18, Math.min(0.95, this.camPitch + dy * 0.004));
      this.lastPointer = { x: e.clientX, y: e.clientY };
    };
    this._onMouseUp = () => {
      this.isDraggingCam = false;
    };

    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
    window.addEventListener('blur', this._onBlur);
    document.addEventListener('visibilitychange', this._onVisibility);
    window.addEventListener('resize', this._onResize);

    const dom = this.renderer.domElement;
    dom.addEventListener('mousedown', this._onMouseDown);
    window.addEventListener('mousemove', this._onMouseMove);
    window.addEventListener('mouseup', this._onMouseUp);
  }

  setStarted(val) {
    this.started = val;
    if (!val) {
      this.keysDown.clear();
      this.input.x = 0;
      this.input.z = 0;
      this.input.jump = false;
      this.input.dive = false;
    }
  }

  setJoystickInput(x, z) {
    this.input.x = x;
    this.input.z = z;
  }

  triggerJump() {
    this.input.jump = true;
  }

  triggerDive() {
    this.input.dive = true;
  }

  syncOpponents(playersList, localUid) {
    const activeIds = new Set();
    let idx = 0;
    for (const p of playersList) {
      if (p.uid === localUid) continue;
      activeIds.add(p.uid);
      let opp = this.opponents.get(p.uid);
      if (!opp) {
        const color = OPPONENT_COLORS[idx % OPPONENT_COLORS.length];
        const char = createTetCharacter({ bodyColor: color, accentColor: 0xfacc15, isLocal: false });
        this.scene.add(char.root);
        opp = {
          char,
          targetPos: new THREE.Vector3(p.x || 0, p.y || 2, p.z || 6),
          targetRy: p.ry || Math.PI,
          anim: p.anim || 'idle',
          eliminated: Boolean(p.eliminated),
        };
        char.root.position.copy(opp.targetPos);
        this.opponents.set(p.uid, opp);
      } else {
        opp.targetPos.set(p.x ?? opp.targetPos.x, p.y ?? opp.targetPos.y, p.z ?? opp.targetPos.z);
        opp.targetRy = p.ry ?? opp.targetRy;
        opp.anim = p.eliminated ? 'eliminate' : p.anim || 'idle';
        opp.eliminated = Boolean(p.eliminated);
      }
      idx++;
    }

    // Remove left opponents
    for (const [uid, opp] of this.opponents.entries()) {
      if (!activeIds.has(uid)) {
        this.scene.remove(opp.char.root);
        opp.char.dispose();
        this.opponents.delete(uid);
      }
    }
  }

  _spawnDust(x, y, z, color = 0xfef3c7) {
    if (this.particles.length >= this.qualityCfg.maxParticles) return;
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 6, 6),
      new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.75 })
    );
    mesh.position.set(x, y + 0.2, z);
    this.scene.add(mesh);
    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 3,
      vy: 1.5 + Math.random() * 2,
      vz: (Math.random() - 0.5) * 3,
      life: 0.45,
    });
  }

  _stepPhysics(dt) {
    this.simTime += dt;

    // Update dynamic obstacles (shared deterministic functions of simTime)
    for (const pm of this.platformMeshes) {
      pm.prevX = pm.mesh.position.x;
      if (pm.def.kind === 'moving') {
        const offset = Math.sin(this.simTime * pm.def.speed) * pm.def.range;
        pm.mesh.position.x = pm.baseX + offset;
      } else if (pm.def.kind === 'disappearing') {
        if (pm.vanishTimer > 0) {
          pm.vanishTimer -= dt;
          pm.mesh.material.opacity = Math.max(0.25, pm.vanishTimer);
          pm.mesh.material.transparent = true;
          if (pm.vanishTimer <= 0) {
            pm.active = false;
            pm.mesh.visible = false;
            pm.respawnTimer = pm.def.respawnDelay;
          }
        } else if (!pm.active && pm.respawnTimer > 0) {
          pm.respawnTimer -= dt;
          if (pm.respawnTimer <= 0) {
            pm.active = true;
            pm.mesh.visible = true;
            pm.mesh.material.opacity = 1;
            pm.mesh.material.transparent = false;
          }
        }
      } else if (pm.def.kind === 'shrinking' && pm.def.shrinkAfter) {
        const remain = pm.def.shrinkAfter - this.simTime;
        if (remain <= 0) {
          pm.active = false;
          pm.mesh.visible = false;
        } else if (remain <= 3.5) {
          // Visual warning pulse before disappearing
          const pulse = 0.45 + 0.55 * Math.abs(Math.sin(this.simTime * 12));
          pm.mesh.material.transparent = true;
          pm.mesh.material.opacity = pulse;
          pm.mesh.material.emissive?.setHex(0xef4444);
          pm.mesh.material.emissiveIntensity = 0.45;
        }
      } else if (pm.def.kind === 'seesaw') {
        pm.seesawAngle *= 0.96;
        pm.mesh.rotation.z = pm.seesawAngle;
      }
    }

    for (const gm of this.gateMeshes) {
      const openAmt = (Math.sin(this.simTime * gm.def.speed + gm.def.phase) + 1) * 0.5;
      gm.mesh.position.y = gm.def.y + openAmt * 3.4;
    }

    for (const hm of this.hammerMeshes) {
      const curSpeed = hm.def.speed + (hm.def.accel || 0) * this.simTime;
      hm.angle += curSpeed * dt;
      hm.group.rotation.y = hm.angle;
    }

    for (const ps of this.pusherMeshes) {
      ps.prevX = ps.mesh.position.x;
      const offset = Math.sin(this.simTime * ps.def.speed + ps.def.phase) * ps.def.range;
      if (ps.def.axis === 'z') {
        ps.mesh.position.z = ps.def.z + offset;
      } else {
        ps.mesh.position.x = ps.def.x + offset;
      }
    }

    for (const rm of this.rollingMeshes) {
      const span = Math.abs(rm.def.zEnd - rm.def.zStart);
      const travel = ((this.simTime + (rm.def.phase || 0)) * rm.def.speed) % span;
      const ratio = span > 0 ? travel / span : 0;
      const dir = rm.def.zEnd >= rm.def.zStart ? 1 : -1;
      rm.mesh.position.z = rm.def.zStart + dir * travel;
      if (typeof rm.def.yStart === 'number' && typeof rm.def.yEnd === 'number') {
        rm.mesh.position.y = rm.def.yStart + (rm.def.yEnd - rm.def.yStart) * ratio;
      }
      rm.mesh.rotation.x += dir * rm.def.speed * dt * 0.8;
    }

    if (this.crownMesh) {
      this.crownMesh.rotation.y += dt * 1.8;
      this.crownMesh.position.y = this.mapDef.crown.y + Math.sin(this.simTime * 3) * 0.25;
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const pt = this.particles[i];
      pt.life -= dt;
      pt.mesh.position.x += pt.vx * dt;
      pt.mesh.position.y += pt.vy * dt;
      pt.mesh.position.z += pt.vz * dt;
      pt.mesh.material.opacity = Math.max(0, pt.life * 1.5);
      if (pt.life <= 0) {
        this.scene.remove(pt.mesh);
        pt.mesh.geometry.dispose();
        pt.mesh.material.dispose();
        this.particles.splice(i, 1);
      }
    }

    if (!this.started || this.finished || this.isEliminated) return;

    const p = this.player;
    if (p.stunTimer > 0) p.stunTimer -= dt;
    if (p.diveTimer > 0) p.diveTimer -= dt;

    // Combine keyboard + virtual joystick
    let ix = this.input.x;
    let iz = this.input.z;
    if (this.keysDown.has('KeyA') || this.keysDown.has('ArrowLeft')) ix -= 1;
    if (this.keysDown.has('KeyD') || this.keysDown.has('ArrowRight')) ix += 1;
    if (this.keysDown.has('KeyW') || this.keysDown.has('ArrowUp')) iz -= 1;
    if (this.keysDown.has('KeyS') || this.keysDown.has('ArrowDown')) iz += 1;

    const mag = Math.hypot(ix, iz);
    if (mag > 1) {
      ix /= mag;
      iz /= mag;
    }

    // Rotate input by camera yaw
    const cosY = Math.cos(this.camYaw);
    const sinY = Math.sin(this.camYaw);
    const worldX = ix * cosY + iz * sinY;
    const worldZ = -ix * sinY + iz * cosY;

    if (p.stunTimer <= 0 && p.diveTimer <= 0) {
      const targetVx = worldX * MOVE_SPEED;
      const targetVz = worldZ * MOVE_SPEED;
      p.vel.x += (targetVx - p.vel.x) * (p.grounded ? 0.28 : 0.14);
      p.vel.z += (targetVz - p.vel.z) * (p.grounded ? 0.28 : 0.14);

      if (mag > 0.15) {
        p.ry = Math.atan2(worldX, worldZ);
      }
    } else {
      p.vel.x *= 0.96;
      p.vel.z *= 0.96;
    }

    // Jump
    if (this.input.jump) {
      this.input.jump = false;
      if (p.grounded && p.stunTimer <= 0) {
        p.vel.y = JUMP_VELOCITY;
        p.grounded = false;
        audioEngine.playJump();
        this._spawnDust(p.pos.x, p.pos.y, p.pos.z);
      }
    }

    // Dive
    if (this.input.dive) {
      this.input.dive = false;
      if (p.diveTimer <= 0 && p.stunTimer <= 0) {
        p.diveTimer = 0.42;
        p.vel.x = Math.sin(p.ry) * DIVE_SPEED;
        p.vel.z = Math.cos(p.ry) * DIVE_SPEED;
        if (p.grounded) p.vel.y = 4.5;
        audioEngine.playSlide();
        this._spawnDust(p.pos.x, p.pos.y, p.pos.z, 0xfacc15);
      }
    }

    // Apply gravity
    p.vel.y += GRAVITY * dt;
    p.pos.x += p.vel.x * dt;
    p.pos.y += p.vel.y * dt;
    p.pos.z += p.vel.z * dt;

    // Platform collisions (AABB + height adjustment for ramp/tilted/seesaw)
    p.grounded = false;
    for (const pm of this.platformMeshes) {
      if (!pm.active) continue;
      const d = pm.def;
      const px = pm.mesh.position.x;
      const py = pm.mesh.position.y;
      const pz = pm.mesh.position.z;

      const halfW = d.w / 2 + PLAYER_RADIUS * 0.65;
      const halfD = d.d / 2 + PLAYER_RADIUS * 0.65;
      const onSurface =
        d.shape === 'cylinder'
          ? Math.hypot(p.pos.x - px, p.pos.z - pz) <= (d.radius || d.w / 2) + PLAYER_RADIUS * 0.5
          : Math.abs(p.pos.x - px) <= halfW && Math.abs(p.pos.z - pz) <= halfD;

      if (onSurface) {
        let surfaceY = py + d.h / 2;
        if (d.kind === 'ramp') {
          const dz = p.pos.z - pz;
          surfaceY += -dz * Math.tan(d.slopeX || 0.22);
        } else if (d.kind === 'tilted') {
          const dx = p.pos.x - px;
          surfaceY += dx * Math.tan(d.tiltZ || 0.14);
        } else if (d.kind === 'seesaw') {
          const dx = p.pos.x - px;
          pm.seesawAngle = Math.max(-0.28, Math.min(0.28, pm.seesawAngle - dx * 0.08 * dt));
          surfaceY += dx * Math.tan(-pm.seesawAngle);
        }

        if (p.pos.y <= surfaceY + 0.35 && p.pos.y >= surfaceY - 1.3 && p.vel.y <= 0.5) {
          p.pos.y = surfaceY;
          p.vel.y = 0;
          p.grounded = true;

          // Special platform effects
          if (d.kind === 'moving') {
            p.pos.x += pm.mesh.position.x - pm.prevX;
          } else if (d.kind === 'conveyor') {
            let push = d.pushZ || 4;
            if (d.reversePeriod && Math.floor(this.simTime / d.reversePeriod) % 2 === 1) {
              push = -push;
            }
            p.pos.z += push * dt;
          } else if (d.kind === 'tilted') {
            p.vel.x -= Math.sin(d.tiltZ || 0.14) * 14 * dt;
          } else if (d.kind === 'bounce') {
            p.vel.y = d.power || 16;
            p.grounded = false;
            audioEngine.playJump();
            this._spawnDust(p.pos.x, p.pos.y, p.pos.z, 0xfacc15);
          } else if (d.kind === 'disappearing' && pm.vanishTimer < 0) {
            pm.vanishTimer = d.vanishDelay;
          } else if (d.kind === 'checkpoint' && d.cpIndex > p.cpIndex) {
            p.cpIndex = d.cpIndex;
            p.checkpoint.set(px, surfaceY + 1.2, pz);
            audioEngine.playCoin();
          }
        }
      }
    }

    // Gate collisions
    for (const gm of this.gateMeshes) {
      const gx = gm.mesh.position.x;
      const gy = gm.mesh.position.y;
      const gz = gm.mesh.position.z;
      if (
        Math.abs(p.pos.x - gx) < gm.def.w / 2 + PLAYER_RADIUS &&
        Math.abs(p.pos.z - gz) < gm.def.d / 2 + PLAYER_RADIUS &&
        p.pos.y < gy + gm.def.h / 2 &&
        p.pos.y + 1.8 > gy - gm.def.h / 2
      ) {
        p.pos.z = gz + (p.pos.z >= gz ? 1 : -1) * (gm.def.d / 2 + PLAYER_RADIUS + 0.05);
        p.vel.z = 0;
      }
    }

    // Rotating Hammer collisions (capsule distance check)
    for (const hm of this.hammerMeshes) {
      const hy = hm.def.y;
      if (Math.abs(p.pos.y + 0.8 - hy) < hm.def.radius + 0.75) {
        const dx = p.pos.x - hm.def.x;
        const dz = p.pos.z - hm.def.z;
        const cosA = Math.cos(-hm.angle);
        const sinA = Math.sin(-hm.angle);
        const localX = dx * cosA - dz * sinA;
        const localZ = dx * sinA + dz * cosA;

        if (Math.abs(localX) < hm.def.length / 2 + PLAYER_RADIUS && Math.abs(localZ) < hm.def.radius + PLAYER_RADIUS) {
          const knockDirX = Math.sin(hm.angle + (localZ >= 0 ? 0 : Math.PI));
          const knockDirZ = Math.cos(hm.angle + (localZ >= 0 ? 0 : Math.PI));
          p.vel.x = knockDirX * 16;
          p.vel.z = knockDirZ * 16;
          p.vel.y = 7.5;
          p.stunTimer = 0.55;
          audioEngine.playLose();
          this._spawnDust(p.pos.x, p.pos.y + 0.5, p.pos.z, 0xef4444);
        }
      }
    }

    // Pusher collisions
    for (const ps of this.pusherMeshes) {
      const px = ps.mesh.position.x;
      const py = ps.mesh.position.y;
      const pz = ps.mesh.position.z;
      if (
        Math.abs(p.pos.x - px) < ps.def.w / 2 + PLAYER_RADIUS &&
        Math.abs(p.pos.z - pz) < ps.def.d / 2 + PLAYER_RADIUS &&
        p.pos.y < py + ps.def.h / 2 &&
        p.pos.y + 1.8 > py - ps.def.h / 2
      ) {
        if (ps.def.axis === 'z') {
          const dirZ = p.pos.z >= pz ? 1 : -1;
          p.vel.z = dirZ * 13;
        } else {
          const dir = p.pos.x >= px ? 1 : -1;
          p.vel.x = dir * 13;
        }
        p.vel.y = 4.5;
        p.stunTimer = 0.35;
        audioEngine.playLose();
      }
    }

    // Hazard zones
    for (const hz of this.hazardMeshes) {
      if (
        Math.abs(p.pos.x - hz.def.x) < hz.def.w / 2 &&
        Math.abs(p.pos.z - hz.def.z) < hz.def.d / 2 &&
        Math.abs(p.pos.y - hz.def.y) < 0.7
      ) {
        p.vel.y = 10;
        p.stunTimer = 0.45;
        audioEngine.playLose();
      }
    }

    // Wind zones
    for (const wz of this.windMeshes) {
      const wd = wz.def;
      if (
        Math.abs(p.pos.x - wd.x) < wd.w / 2 &&
        Math.abs(p.pos.y + 0.8 - wd.y) < wd.h / 2 &&
        Math.abs(p.pos.z - wd.z) < wd.d / 2
      ) {
        p.vel.x += (wd.forceX || 0) * dt;
        p.vel.z += (wd.forceZ || 0) * dt;
      }
    }

    // Rolling hazards collision
    for (const rm of this.rollingMeshes) {
      const rPos = rm.mesh.position;
      const dist = Math.hypot(p.pos.x - rPos.x, p.pos.y + 0.8 - rPos.y, p.pos.z - rPos.z);
      if (dist < (rm.def.radius || 1.0) + PLAYER_RADIUS) {
        const dx = p.pos.x - rPos.x;
        const dz = p.pos.z - rPos.z;
        const len = Math.hypot(dx, dz) || 1;
        p.vel.x = (dx / len) * 14;
        p.vel.z = (dz / len) * 14;
        p.vel.y = 7.0;
        p.stunTimer = 0.5;
        audioEngine.playLose();
        this._spawnDust(p.pos.x, p.pos.y + 0.5, p.pos.z, 0xef4444);
      }
    }

    // Fall out of bounds
    if (p.pos.y < this.mapDef.fallLimitY) {
      if (this.isSurvival) {
        this.isEliminated = true;
        p.anim = 'eliminate';
        audioEngine.playLose();
        this.onEliminated(p.progress);
        return;
      } else {
        // Respawn at last checkpoint
        p.pos.copy(p.checkpoint);
        p.vel.set(0, 0, 0);
        p.stunTimer = 0.25;
        audioEngine.playLose();
      }
    }

    // Progress & Finish check
    if (this.mapDef.finishZ !== null) {
      const totalDist = Math.abs(this.mapDef.spawn.z - this.mapDef.finishZ);
      const covered = Math.max(0, this.mapDef.spawn.z - p.pos.z);
      p.progress = Math.min(100, Math.round((covered / totalDist) * 100));

      if (this.roundNum === 1 && p.pos.z <= this.mapDef.finishZ) {
        this.finished = true;
        p.anim = 'victory';
        this.onFinishRound(p.progress);
      }
    } else {
      p.progress = 100;
    }

    // Crown check (Map 3)
    if (this.mapDef.crown) {
      const c = this.mapDef.crown;
      const dist = Math.hypot(p.pos.x - c.x, p.pos.y + 1 - c.y, p.pos.z - c.z);
      if (dist <= c.radius + PLAYER_RADIUS + 0.4) {
        this.finished = true;
        p.anim = 'victory';
        this.onFinishRound(100);
      }
    }

    // Determine animation state
    if (this.finished) p.anim = 'victory';
    else if (p.stunTimer > 0) p.anim = 'knockback';
    else if (p.diveTimer > 0) p.anim = 'dive';
    else if (!p.grounded) p.anim = p.vel.y > 0 ? 'jump' : 'fall';
    else if (Math.hypot(p.vel.x, p.vel.z) > 1.2) p.anim = 'run';
    else p.anim = 'idle';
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

    while (this.accumulator >= FIXED_DT) {
      this._stepPhysics(FIXED_DT);
      this.accumulator -= FIXED_DT;
    }

    // Update Local Character visual
    this.localChar.root.position.copy(this.player.pos);
    this.localChar.root.rotation.y = this.player.ry;
    this.localChar.animate(this.player.anim, this.simTime);

    // Interpolate Opponents smoothly at 60fps
    for (const opp of this.opponents.values()) {
      opp.char.root.position.lerp(opp.targetPos, 0.22);
      opp.char.root.rotation.y += (opp.targetRy - opp.char.root.rotation.y) * 0.22;
      opp.char.animate(opp.anim, this.simTime);
    }

    // Smooth third-person follow camera
    const camDist = 10.5;
    const targetX = this.player.pos.x + Math.sin(this.camYaw) * Math.cos(this.camPitch) * camDist;
    const targetY = this.player.pos.y + 3.2 + Math.sin(this.camPitch) * camDist * 0.65;
    const targetZ = this.player.pos.z + Math.cos(this.camYaw) * Math.cos(this.camPitch) * camDist;

    this._tmpCamPos.set(targetX, targetY, targetZ);
    this.camera.position.lerp(this._tmpCamPos, 0.16);
    this._tmpCamTarget.set(this.player.pos.x, this.player.pos.y + 1.5, this.player.pos.z);
    this.camera.lookAt(this._tmpCamTarget);

    this.renderer.render(this.scene, this.camera);

    // Notify React HUD at ~10Hz
    if (now - this.lastSentTime >= 100) {
      this.lastSentTime = now;
      this.onStateUpdate({
        progress: this.player.progress,
        cpIndex: this.player.cpIndex,
        anim: this.player.anim,
      });

      const movedDist = this.player.pos.distanceTo(this.lastSentPos);
      if (movedDist > 0.08 || this.player.anim !== this.lastSentAnim) {
        this.lastSentPos.copy(this.player.pos);
        this.lastSentAnim = this.player.anim;
        this.onSyncTransmit({
          x: Number(this.player.pos.x.toFixed(2)),
          y: Number(this.player.pos.y.toFixed(2)),
          z: Number(this.player.pos.z.toFixed(2)),
          ry: Number(this.player.ry.toFixed(2)),
          anim: this.player.anim,
          progress: this.player.progress,
          cpIndex: this.player.cpIndex,
        });
      }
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
    window.removeEventListener('mousemove', this._onMouseMove);
    window.removeEventListener('mouseup', this._onMouseUp);

    if (this.renderer?.domElement) {
      this.renderer.domElement.removeEventListener('mousedown', this._onMouseDown);
      if (this.renderer.domElement.parentNode) {
        this.renderer.domElement.parentNode.removeChild(this.renderer.domElement);
      }
    }

    this.localChar.dispose();
    for (const opp of this.opponents.values()) opp.char.dispose();
    this.opponents.clear();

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
