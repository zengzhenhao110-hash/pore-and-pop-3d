import * as THREE from 'three';

/**
 * FirstPersonHands
 * Ergonomic, slim First-Person Hands wearing Matte Black Nitrile Gloves:
 * - Zero bulky forearm/wrist cylinders; only slender anterior palm & delicate 2-segment index fingertips (~55-60% smaller)
 * - Strictly enters from bottom-left & bottom-right corners at a soft 38-42 deg angle (center 70% view stays wide open)
 * - Idle auto-retreat to lower margins so blemishes are 100% unobstructed before clicking
 * - Anti-occlusion transparency: hand body/supporting fingers fade smoothly to 0.38 opacity while pressing
 */
export class FirstPersonHands {
  constructor(scene, camera) {
    this.scene = scene;
    this.camera = camera;
    this.active = false;
    this.toolMode = 'finger'; // 'finger' | 'extractor' | 'swab'

    this.root = new THREE.Group();
    this.root.visible = false;
    this.scene.add(this.root);

    this.contactShadowGroup = new THREE.Group();
    this.contactShadowGroup.visible = false;
    this.scene.add(this.contactShadowGroup);

    this._switchTimer = 0;
    this._recoil = 0;
    this._breathTime = 0;
    this._wipePhase = 0;
    this._swabStain = 0;
    this._bodyOpacity = 0.78;

    this._curLeftPos = new THREE.Vector3();
    this._curRightPos = new THREE.Vector3();
    this._finger1World = new THREE.Vector3();
    this._finger2World = new THREE.Vector3();

    this._buildMaterials();
    this._buildHands();
    this._buildContactShadows();
  }

  _buildMaterials() {
    const c = document.createElement('canvas');
    c.width = 128;
    c.height = 128;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#181a1f';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1600; i++) {
      const v = 20 + Math.floor(Math.random() * 14);
      ctx.fillStyle = `rgb(${v},${v + 2},${v + 5})`;
      ctx.fillRect(Math.random() * 128, Math.random() * 128, 1.5, 1.5);
    }
    const gloveTex = new THREE.CanvasTexture(c);
    gloveTex.colorSpace = THREE.SRGBColorSpace;
    gloveTex.wrapS = gloveTex.wrapT = THREE.RepeatWrapping;
    gloveTex.repeat.set(3, 3);

    // Crisp fingertip material (remains clear on skin)
    this.nitrileTipMat = new THREE.MeshPhysicalMaterial({
      map: gloveTex,
      color: 0x1e2026,
      metalness: 0.06,
      roughness: 0.38,
      clearcoat: 0.22,
      clearcoatRoughness: 0.30,
      sheen: 0.30,
      sheenColor: 0x4b5263,
      transparent: true,
      opacity: 0.94
    });

    // Anterior palm & supporting fingers fade cleanly to 0.38 while pressing (anti-occlusion)
    this.nitrileBodyMat = new THREE.MeshPhysicalMaterial({
      map: gloveTex,
      color: 0x1b1d23,
      metalness: 0.05,
      roughness: 0.42,
      clearcoat: 0.14,
      clearcoatRoughness: 0.36,
      sheen: 0.24,
      sheenColor: 0x424856,
      transparent: true,
      opacity: 0.78,
      depthWrite: true
    });

    this.steelMat = new THREE.MeshStandardMaterial({
      color: 0xeef3f8,
      metalness: 0.96,
      roughness: 0.10
    });

    this.swabStickMat = new THREE.MeshStandardMaterial({
      color: 0xe6d7c3,
      roughness: 0.72
    });

    this.swabCottonMat = new THREE.MeshPhysicalMaterial({
      color: 0xfffaf6,
      roughness: 0.88,
      sheen: 0.8,
      sheenColor: 0xffffff
    });
  }

  _buildSingleHand(side) {
    // side: -1 = Left, +1 = Right; fingertip rests at local (0, 0, 0)
    const hand = new THREE.Group();

    // Compact tapered anterior palm only (no forearm/wrist blocks)
    const palm = new THREE.Mesh(new THREE.CapsuleGeometry(0.011, 0.014, 6, 12), this.nitrileBodyMat);
    palm.rotation.x = Math.PI * 0.5;
    palm.scale.set(1.25, 0.58, 1.0);
    palm.position.set(side * 0.006, -0.007, 0.032);
    palm.castShadow = true;
    hand.add(palm);

    // Slim tucked thumb
    const thumb = new THREE.Mesh(new THREE.CapsuleGeometry(0.0034, 0.013, 6, 10), this.nitrileBodyMat);
    thumb.position.set(-side * 0.007, -0.007, 0.022);
    thumb.rotation.set(0.85, 0, side * 0.52);
    thumb.castShadow = true;
    hand.add(thumb);

    // Slim curled supporting fingers (middle & ring)
    for (let f = 1; f <= 2; f++) {
      const curl = new THREE.Mesh(new THREE.CapsuleGeometry(0.0029, 0.012, 6, 10), this.nitrileBodyMat);
      curl.position.set(side * (0.004 + f * 0.005), -0.010, 0.018 + f * 0.003);
      curl.rotation.x = 1.2;
      curl.castShadow = true;
      hand.add(curl);
    }

    // Slender articulated 2-segment index finger ending in sculpted tip at (0, 0, 0)
    const seg1Pivot = new THREE.Group();
    seg1Pivot.position.set(0, -0.004, 0.022);
    hand.add(seg1Pivot);

    const proximal = new THREE.Mesh(new THREE.CylinderGeometry(0.0034, 0.0040, 0.012, 12), this.nitrileBodyMat);
    proximal.rotation.x = Math.PI / 2;
    proximal.position.set(0, 0.001, -0.006);
    proximal.castShadow = true;
    seg1Pivot.add(proximal);

    const seg2Pivot = new THREE.Group();
    seg2Pivot.position.set(0, 0.001, -0.012);
    seg1Pivot.add(seg2Pivot);

    const distal = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0033, 0.010, 12), this.nitrileTipMat);
    distal.rotation.x = Math.PI / 2;
    distal.position.set(0, 0, -0.005);
    distal.castShadow = true;
    seg2Pivot.add(distal);

    const tipCap = new THREE.Mesh(new THREE.SphereGeometry(0.0026, 12, 10), this.nitrileTipMat);
    tipCap.scale.set(1.0, 0.85, 1.15);
    tipCap.position.set(0, 0, -0.010);
    tipCap.castShadow = true;
    seg2Pivot.add(tipCap);

    return { group: hand, seg1Pivot, seg2Pivot };
  }

  _buildHands() {
    this.leftHand = this._buildSingleHand(-1);
    this.rightHand = this._buildSingleHand(1);
    this.root.add(this.leftHand.group, this.rightHand.group);

    // Tool 2: Ultra-slim Stainless Steel Comedone Extractor extending from Right Hand
    this.extractorGroup = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0009, 0.078, 10), this.steelMat);
    shaft.rotation.x = Math.PI * 0.46;
    shaft.position.set(0.001, 0.002, -0.006);
    shaft.castShadow = true;

    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.0026, 0.00045, 8, 20), this.steelMat);
    loop.position.set(0, -0.002, -0.044);
    loop.rotation.x = 0.25;
    loop.castShadow = true;

    this.extractorGroup.add(shaft, loop);
    this.extractorGroup.visible = false;
    this.rightHand.group.add(this.extractorGroup);

    // Tool 3: Slim Sterile Cotton Swab extending from Right Hand
    this.swabGroup = new THREE.Group();
    const stick = new THREE.Mesh(new THREE.CylinderGeometry(0.0006, 0.0006, 0.074, 10), this.swabStickMat);
    stick.rotation.x = Math.PI * 0.46;
    stick.position.set(0.001, 0.002, -0.004);
    stick.castShadow = true;

    const cotton = new THREE.Mesh(new THREE.CapsuleGeometry(0.0021, 0.0042, 8, 12), this.swabCottonMat);
    cotton.rotation.x = Math.PI * 0.46;
    cotton.position.set(0, -0.002, -0.041);
    cotton.castShadow = true;

    this.swabGroup.add(stick, cotton);
    this.swabGroup.visible = false;
    this.rightHand.group.add(this.swabGroup);
  }

  _buildContactShadows() {
    const c = document.createElement('canvas');
    c.width = 64;
    c.height = 64;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
    g.addColorStop(0, 'rgba(18, 10, 8, 0.50)');
    g.addColorStop(0.6, 'rgba(18, 10, 8, 0.16)');
    g.addColorStop(1, 'rgba(18, 10, 8, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 64, 64);
    const tex = new THREE.CanvasTexture(c);

    const makeDecal = () => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(0.015, 0.015),
        new THREE.MeshBasicMaterial({ map: tex, transparent: true, opacity: 0, depthWrite: false })
      );
      m.renderOrder = 5;
      this.contactShadowGroup.add(m);
      return m;
    };

    this.shadowLeft = makeDecal();
    this.shadowRight = makeDecal();
  }

  setActive(active) {
    this.active = active;
    this.root.visible = active;
    this.contactShadowGroup.visible = active;
    if (active) {
      this._switchTimer = 0.25;
      this._curLeftPos.set(0, 0, 0);
      this._curRightPos.set(0, 0, 0);
    }
  }

  setToolMode(mode) {
    if (this.toolMode === mode) return;
    this.toolMode = mode;
    this._switchTimer = 0.28;
    this.extractorGroup.visible = mode === 'extractor';
    this.swabGroup.visible = mode === 'swab';
  }

  triggerPopRecoil() {
    this._recoil = 1.0;
  }

  addSwabStain(amt) {
    this._swabStain = Math.min(1, this._swabStain + amt);
    this.swabCottonMat.color.setRGB(1.0, 1.0 - this._swabStain * 0.14, 1.0 - this._swabStain * 0.24);
  }

  resetSwabStain() {
    this._swabStain = 0;
    this.swabCottonMat.color.setHex(0xfffaf6);
  }

  getFingerWorldPositions() {
    return { p1: this._finger1World, p2: this._finger2World };
  }

  update(dt, { hasHit, hitPoint, hitNormal, targetBlemishPos, isPressed, pressure }) {
    if (!this.active) return;

    this._breathTime += dt * 1.8;
    if (this._switchTimer > 0) this._switchTimer = Math.max(0, this._switchTimer - dt);
    if (this._recoil > 0) this._recoil = Math.max(0, this._recoil - dt * 6.5);

    const retractDrop = Math.sin((this._switchTimer / 0.28) * Math.PI) * 0.045;
    const recoilLift = this._recoil * 0.010;
    const idleBreath = Math.sin(this._breathTime) * 0.0018;

    const camRight = new THREE.Vector3(1, 0, 0).applyQuaternion(this.camera.quaternion);
    const camUp = new THREE.Vector3(0, 1, 0).applyQuaternion(this.camera.quaternion);
    const camFwd = new THREE.Vector3(0, 0, -1).applyQuaternion(this.camera.quaternion);

    // Idle resting anchors strictly at lower-left & lower-right viewport edges (center 70% clear)
    let swayX = 0, swayY = 0;
    if (hasHit && hitPoint) {
      const rel = hitPoint.clone().sub(this.camera.position);
      swayX = THREE.MathUtils.clamp(rel.dot(camRight) * 0.22, -0.014, 0.014);
      swayY = THREE.MathUtils.clamp(rel.dot(camUp) * 0.16, -0.010, 0.010);
    }

    const restLeft = this.camera.position.clone()
      .addScaledVector(camFwd, 0.255)
      .addScaledVector(camRight, -0.056 + swayX)
      .addScaledVector(camUp, -0.048 + swayY + idleBreath - retractDrop);
    const restRight = this.camera.position.clone()
      .addScaledVector(camFwd, 0.255)
      .addScaledVector(camRight, 0.056 + swayX)
      .addScaledVector(camUp, -0.048 + swayY - idleBreath - retractDrop);

    let desiredLeft = restLeft;
    let desiredRight = restRight;
    let surfNormal = camFwd.clone().negate();

    // Only approach facial surface when actively pressing; retreat smoothly to bottom corners when idle
    const engaging = isPressed && hasHit && hitPoint && hitNormal;

    if (engaging) {
      surfNormal = hitNormal.clone().normalize();
      const center = targetBlemishPos ? targetBlemishPos.clone() : hitPoint.clone();
      const clearance = 0.0024 + recoilLift + retractDrop;

      if (this.toolMode === 'finger') {
        const spread = THREE.MathUtils.lerp(0.0095, 0.0042, pressure);
        desiredLeft = center.clone().addScaledVector(camRight, -spread).addScaledVector(surfNormal, clearance);
        desiredRight = center.clone().addScaledVector(camRight, spread).addScaledVector(surfNormal, clearance);
      } else if (this.toolMode === 'extractor') {
        // Long slim extractor shaft reaches center while gloved right hand stays toward bottom-right
        desiredRight = center.clone()
          .addScaledVector(surfNormal, clearance + 0.002)
          .addScaledVector(camRight, 0.014)
          .addScaledVector(camUp, -0.016)
          .addScaledVector(camFwd, -0.032);
        desiredLeft = restLeft;
      } else {
        // Slim cotton swab reaches residue while right hand stays toward bottom-right
        this._wipePhase += dt * 11.5;
        const wipeShift = Math.sin(this._wipePhase) * 0.0065;
        desiredRight = hitPoint.clone()
          .addScaledVector(camRight, wipeShift + 0.012)
          .addScaledVector(camUp, -0.015)
          .addScaledVector(surfNormal, clearance + 0.002)
          .addScaledVector(camFwd, -0.028);
        desiredLeft = restLeft;
      }

      this.shadowLeft.position.copy(desiredLeft).addScaledVector(surfNormal, -clearance + 0.0006);
      this.shadowLeft.lookAt(this.shadowLeft.position.clone().add(surfNormal));
      this.shadowLeft.material.opacity = this.toolMode === 'finger' ? 0.72 : 0;

      const tipTarget = this.toolMode === 'finger' ? desiredRight : center.clone().addScaledVector(surfNormal, 0.0006);
      this.shadowRight.position.copy(tipTarget);
      if (this.toolMode === 'finger') {
        this.shadowRight.position.addScaledVector(surfNormal, -clearance + 0.0006);
      }
      this.shadowRight.lookAt(this.shadowRight.position.clone().add(surfNormal));
      this.shadowRight.material.opacity = 0.75;
    } else {
      this.shadowLeft.material.opacity = 0;
      this.shadowRight.material.opacity = 0;
    }

    // Anti-occlusion transparency: fade non-fingertip hand body to 0.38 when pressing
    const targetOpacity = engaging ? 0.38 : 0.76;
    this._bodyOpacity += (targetOpacity - this._bodyOpacity) * Math.min(1, dt * 12.0);
    this.nitrileBodyMat.opacity = this._bodyOpacity;

    const lerpRate = Math.min(1, dt * 16.0);
    if (this._curLeftPos.lengthSq() === 0) {
      this._curLeftPos.copy(desiredLeft);
      this._curRightPos.copy(desiredRight);
    } else {
      this._curLeftPos.lerp(desiredLeft, lerpRate);
      this._curRightPos.lerp(desiredRight, lerpRate);
    }

    this.leftHand.group.position.copy(this._curLeftPos);
    this.rightHand.group.position.copy(this._curRightPos);

    // Positive rotateX(+0.52) angles hand bodies DOWNWARD toward bottom-left / bottom-right corners (~40 deg)
    this.leftHand.group.quaternion.copy(this.camera.quaternion);
    this.leftHand.group.rotateX(0.52);
    this.leftHand.group.rotateY(-0.42);
    this.leftHand.group.rotateZ(-0.32);

    this.rightHand.group.quaternion.copy(this.camera.quaternion);
    this.rightHand.group.rotateX(0.52);
    this.rightHand.group.rotateY(0.42);
    this.rightHand.group.rotateZ(0.32);

    const flex = engaging ? (0.16 + pressure * 0.35) : 0.05;
    this.leftHand.seg1Pivot.rotation.x = flex * 0.5;
    this.leftHand.seg2Pivot.rotation.x = flex * 0.85;
    this.rightHand.seg1Pivot.rotation.x = flex * 0.5;
    this.rightHand.seg2Pivot.rotation.x = flex * 0.85;

    this._finger1World.copy(this._curLeftPos);
    this._finger2World.copy(this._curRightPos);
  }
}
