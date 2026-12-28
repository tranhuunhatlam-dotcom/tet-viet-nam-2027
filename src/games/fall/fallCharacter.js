import * as THREE from 'three';

// Nhân vật 3D hoạt hình phong cách Tết Việt Nam (Procedural Three.js)
// Gồm: đầu tròn, mắt, miệng, mũ Tết, thân áo dài, tay trái/phải, chân trái/phải
// Hỗ trợ animation: idle, run, jump, fall, dive, knockback, stumble, victory, eliminate

export function createTetCharacter({ bodyColor = 0xe11d48, accentColor = 0xfacc15, isLocal = false } = {}) {
  const root = new THREE.Group();
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  const matBody = new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.45, metalness: 0.1 });
  const matAccent = new THREE.MeshStandardMaterial({ color: accentColor, roughness: 0.35, metalness: 0.3 });
  const matSkin = new THREE.MeshStandardMaterial({ color: 0xffedd5, roughness: 0.6 });
  const matDark = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  // Torso (Áo dài Tết)
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.48, 0.95, 14), matBody);
  torso.position.y = 1.05;
  torso.castShadow = isLocal;
  bodyPivot.add(torso);

  // Gold belt
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.47, 0.14, 14), matAccent);
  belt.position.y = 0.85;
  bodyPivot.add(belt);

  // Head
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 16), matSkin);
  head.position.y = 1.82;
  head.castShadow = isLocal;
  bodyPivot.add(head);

  // Eyes
  const eyeGeo = new THREE.SphereGeometry(0.055, 8, 8);
  const leftEye = new THREE.Mesh(eyeGeo, matDark);
  leftEye.position.set(-0.13, 1.86, 0.33);
  const rightEye = new THREE.Mesh(eyeGeo, matDark);
  rightEye.position.set(0.13, 1.86, 0.33);
  bodyPivot.add(leftEye, rightEye);

  // Smile
  const mouth = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.035, 0.04), matBody);
  mouth.position.set(0, 1.72, 0.35);
  bodyPivot.add(mouth);

  // Tết Hat (Khăn đóng / Mũ Trạng Nguyên)
  const hatBase = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 0.2, 14), matBody);
  hatBase.position.y = 2.12;
  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.07, 14), matAccent);
  hatBand.position.y = 2.06;
  const hatTop = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), matAccent);
  hatTop.position.y = 2.26;
  bodyPivot.add(hatBase, hatBand, hatTop);

  // Arms with shoulder pivots
  const armGeo = new THREE.CapsuleGeometry(0.11, 0.42, 4, 8);
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.54, 1.38, 0);
  const leftArm = new THREE.Mesh(armGeo, matBody);
  leftArm.position.y = -0.25;
  leftArmPivot.add(leftArm);

  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.54, 1.38, 0);
  const rightArm = new THREE.Mesh(armGeo, matBody);
  rightArm.position.y = -0.25;
  rightArmPivot.add(rightArm);
  bodyPivot.add(leftArmPivot, rightArmPivot);

  // Legs with hip pivots
  const legGeo = new THREE.CapsuleGeometry(0.13, 0.38, 4, 8);
  const leftLegPivot = new THREE.Group();
  leftLegPivot.position.set(-0.2, 0.58, 0);
  const leftLeg = new THREE.Mesh(legGeo, matDark);
  leftLeg.position.y = -0.28;
  leftLegPivot.add(leftLeg);

  const rightLegPivot = new THREE.Group();
  rightLegPivot.position.set(0.2, 0.58, 0);
  const rightLeg = new THREE.Mesh(legGeo, matDark);
  rightLeg.position.y = -0.28;
  rightLegPivot.add(rightLeg);
  bodyPivot.add(leftLegPivot, rightLegPivot);

  // Local player ring indicator
  if (isLocal) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 24),
      new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.y = 0.03;
    root.add(ring);
  }

  function animate(animState, t) {
    // Reset default transforms
    bodyPivot.rotation.set(0, 0, 0);
    bodyPivot.position.set(0, 0, 0);
    bodyPivot.scale.set(1, 1, 1);

    if (animState === 'run') {
      const s = Math.sin(t * 14);
      leftLegPivot.rotation.x = s * 0.85;
      rightLegPivot.rotation.x = -s * 0.85;
      leftArmPivot.rotation.x = -s * 0.75;
      rightArmPivot.rotation.x = s * 0.75;
      bodyPivot.position.y = Math.abs(Math.cos(t * 14)) * 0.09;
    } else if (animState === 'jump' || animState === 'fall') {
      leftLegPivot.rotation.x = -0.45;
      rightLegPivot.rotation.x = 0.45;
      leftArmPivot.rotation.z = 0.9;
      rightArmPivot.rotation.z = -0.9;
      leftArmPivot.rotation.x = 0;
      rightArmPivot.rotation.x = 0;
    } else if (animState === 'dive') {
      bodyPivot.rotation.x = Math.PI * 0.42;
      bodyPivot.position.y = 0.65;
      leftArmPivot.rotation.x = -2.2;
      rightArmPivot.rotation.x = -2.2;
      leftLegPivot.rotation.x = 0.35;
      rightLegPivot.rotation.x = 0.35;
    } else if (animState === 'knockback' || animState === 'stumble') {
      bodyPivot.rotation.x = -0.45;
      bodyPivot.rotation.z = Math.sin(t * 25) * 0.3;
      leftArmPivot.rotation.z = 1.1;
      rightArmPivot.rotation.z = -1.1;
    } else if (animState === 'victory') {
      bodyPivot.position.y = Math.abs(Math.sin(t * 7)) * 0.45;
      leftArmPivot.rotation.z = 2.4;
      rightArmPivot.rotation.z = -2.4;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
    } else if (animState === 'eliminate') {
      bodyPivot.rotation.z = Math.PI * 0.5;
      bodyPivot.position.y = 0.45;
      bodyPivot.scale.set(0.85, 0.85, 0.85);
    } else {
      // Idle gentle breathing
      const breathe = Math.sin(t * 3) * 0.04;
      bodyPivot.position.y = breathe;
      leftLegPivot.rotation.x = 0;
      rightLegPivot.rotation.x = 0;
      leftArmPivot.rotation.set(0, 0, 0.12);
      rightArmPivot.rotation.set(0, 0, -0.12);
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
