import * as THREE from 'three';

// Hệ thống dữ liệu & hoạt ảnh Đầu Bếp 3D cho Tết Kitchen Battle

export const CHEF_STATES = {
  IDLE: 'idle',
  WALK: 'walk',
  CHOP: 'chop',
  COOK: 'cook',
  CARRY: 'carry',
  INTERACT: 'interact',
};

export function createChefState({ id, x = 0, z = 0, speed = 7.2 } = {}) {
  return {
    id: id || 'chef_1',
    x,
    z,
    ry: 0,
    speed,
    animState: CHEF_STATES.IDLE,
    heldItem: null, // { id, name, icon, color, chopped, cooked, plated }
    interactTimer: 0,
  };
}

export function updateChefState(chef, inputX, inputZ, dt, actionFlags = {}) {
  const mag = Math.hypot(inputX, inputZ);
  let nx = inputX;
  let nz = inputZ;
  if (mag > 1) {
    nx /= mag;
    nz /= mag;
  }

  if (chef.interactTimer > 0) {
    chef.interactTimer = Math.max(0, chef.interactTimer - dt);
  }

  if (mag > 0.1) {
    chef.x += nx * chef.speed * dt;
    chef.z += nz * chef.speed * dt;
    chef.ry = Math.atan2(nx, nz);
    chef.animState = chef.heldItem ? CHEF_STATES.CARRY : CHEF_STATES.WALK;
  } else if (actionFlags.isChopping) {
    chef.animState = CHEF_STATES.CHOP;
  } else if (actionFlags.isCooking) {
    chef.animState = CHEF_STATES.COOK;
  } else if (chef.interactTimer > 0) {
    chef.animState = CHEF_STATES.INTERACT;
  } else {
    chef.animState = chef.heldItem ? CHEF_STATES.CARRY : CHEF_STATES.IDLE;
  }

  return chef;
}

export function createKitchenChefMesh({ bodyColor = 0xe11d48, accentColor = 0xfacc15, isActive = false } = {}) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const matBody = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45 });
  const matApron = new THREE.MeshStandardMaterial({ color: 0xfff8eb, roughness: 0.6 });
  const matAccent = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35 });
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.6 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  // Torso + Apron
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.9, 12), matBody);
  torso.position.y = 0.95;
  const apron = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.72, 0.15), matApron);
  apron.position.set(0, 0.88, 0.36);
  bodyPivot.add(torso, apron);

  // Head + Eyes
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 14, 14), matSkin);
  head.position.y = 1.72;
  const eyeGeo = new THREE.SphereGeometry(0.05, 8, 8);
  const leftEye = new THREE.Mesh(eyeGeo, matDark);
  leftEye.position.set(-0.12, 1.75, 0.31);
  const rightEye = new THREE.Mesh(eyeGeo, matDark);
  rightEye.position.set(0.12, 1.75, 0.31);
  bodyPivot.add(head, leftEye, rightEye);

  // Chef Hat with Gold Tết Trim
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.36, 0.14, 14), matAccent);
  hatBand.position.y = 2.02;
  const hatPuff = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.34, 0.32, 14), matApron);
  hatPuff.position.y = 2.22;
  bodyPivot.add(hatBand, hatPuff);

  // Arms
  const armGeo = new THREE.CapsuleGeometry(0.1, 0.38, 4, 8);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.5, 1.28, 0);
  const leftArm = new THREE.Mesh(armGeo, matBody);
  leftArm.position.y = -0.22;
  leftArmPivot.add(leftArm);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.5, 1.28, 0);
  const rightArm = new THREE.Mesh(armGeo, matBody);
  rightArm.position.y = -0.22;
  rightArmPivot.add(rightArm);
  bodyPivot.add(leftArmPivot, rightArmPivot);

  // Legs
  const legGeo = new THREE.CapsuleGeometry(0.12, 0.34, 4, 8);
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.18, 0.52, 0);
  const leftLeg = new THREE.Mesh(legGeo, matDark);
  leftLeg.position.y = -0.24;
  leftLegPivot.add(leftLeg);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.18, 0.52, 0);
  const rightLeg = new THREE.Mesh(legGeo, matDark);
  rightLeg.position.y = -0.24;
  rightLegPivot.add(rightLeg);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // Held Item Indicator in front of chef
  const heldMesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.42, 0.32, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
  );
  heldMesh.position.set(0, 1.05, 0.68);
  heldMesh.visible = false;
  bodyPivot.add(heldMesh);

  if (isActive) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 20),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);
  }

  function animate(animState, t, heldItem = null) {
    bodyPivot.position.set(0, 0, 0);
    bodyPivot.rotation.set(0, 0, 0);

    heldMesh.visible = Boolean(heldItem);
    if (heldItem && heldItem.color) {
      heldMesh.material.color.setHex(heldItem.color);
    }

    if (animState === CHEF_STATES.WALK || animState === CHEF_STATES.CARRY) {
      const s = Math.sin(t * 14);
      leftLegPivot.rotation.x = s * 0.75;
      rightLegPivot.rotation.x = -s * 0.75;
      if (animState === CHEF_STATES.CARRY) {
        leftArmPivot.rotation.x = -1.1;
        rightArmPivot.rotation.x = -1.1;
      } else {
        leftArmPivot.rotation.x = -s * 0.65;
        rightArmPivot.rotation.x = s * 0.65;
      }
      bodyPivot.position.y = Math.abs(Math.cos(t * 14)) * 0.06;
    } else if (animState === CHEF_STATES.CHOP) {
      leftArmPivot.rotation.x = -0.8;
      rightArmPivot.rotation.x = -1.2 + Math.sin(t * 24) * 0.6;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    } else if (animState === CHEF_STATES.COOK || animState === CHEF_STATES.INTERACT) {
      leftArmPivot.rotation.x = -0.9;
      rightArmPivot.rotation.x = -0.9 + Math.sin(t * 10) * 0.25;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    } else {
      bodyPivot.position.y = Math.sin(t * 3) * 0.03;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
      leftArmPivot.rotation.x = 0;
      rightArmPivot.rotation.x = 0;
    }
  }

  function dispose() {
    root.traverse((obj) => {
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
        else obj.material.dispose();
      }
    });
  }

  return { root, animate, dispose };
}
