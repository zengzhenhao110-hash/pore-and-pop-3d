import * as THREE from 'three';

const BLEMISH_SPECS = {
  whitehead: { label: '红肿白头', extrusion: 'liquid', radius: 0.0068, height: 0.0028, threshold: 0.92, capColor: 0xfff3d8, ringColor: [0.92, 0.32, 0.30], splashColor: 0xfff3d4 },
  pustule: { label: '饱满脓包', extrusion: 'liquid', radius: 0.0078, height: 0.0034, threshold: 1.00, capColor: 0xffebb8, ringColor: [0.95, 0.26, 0.24], splashColor: 0xffe9ad },
  blackhead: { label: '黑头粉刺', extrusion: 'worm', radius: 0.0052, height: 0.0018, threshold: 0.88, capColor: 0x261d18, ringColor: [0.85, 0.45, 0.42], wormColor: 0xf2dfbd, wormTip: 0x231a15 },
  closed_comedone: { label: '小闭口', extrusion: 'worm', radius: 0.0054, height: 0.0022, threshold: 0.84, capColor: 0xf8efe4, ringColor: [0.92, 0.56, 0.58], wormColor: 0xfff5e8, wormTip: 0xf5e5d0 },
  milium: { label: '奶白粉刺', extrusion: 'worm', radius: 0.0046, height: 0.0020, threshold: 0.68, capColor: 0xfffaf0, ringColor: [0.96, 0.72, 0.74], wormColor: 0xfff8ec, wormTip: 0xfffdf8 },
  nodule: { label: '深层硬结节', extrusion: 'worm', radius: 0.0082, height: 0.0030, threshold: 1.28, capColor: 0xc97b68, ringColor: [0.86, 0.28, 0.25], wormColor: 0xf4e3be, wormTip: 0xe2c796 }
};

/**
 * FacialBlemishSystem
 * Snaps blemishes directly onto CharacterRig's sculpted headMesh via local raycast,
 * deforms headMesh vertices + vertexColors (erythema & ischemia blanching) in real time,
 * and spawns 3D liquid splash, curling blackhead worm, and cotton-swab heal sparkles.
 */
export class FacialBlemishSystem {
  constructor(characterRig) {
    this.rig = characterRig;
    this.profile = characterRig.profile;
    this.blemishes = [];
    this.activeFX = [];

    this.blemishGroup = new THREE.Group();
    this.fxGroup = new THREE.Group();
    this._attachGroups();

    this._pinchActive = false;
    this._pinchP1Local = new THREE.Vector3();
    this._pinchP2Local = new THREE.Vector3();
    this._pinchCenterLocal = new THREE.Vector3();
    this._pinchAmt = 0;
    this._meshDirty = true;

    this.respawnForProfile(this.profile);
  }

  _attachGroups() {
    if (this.rig && this.rig.head) {
      this.rig.head.add(this.blemishGroup);
      this.rig.head.add(this.fxGroup);
    }
  }

  respawnForProfile(profile) {
    this.profile = profile;
    // Ensure groups are attached to current head (CharacterRig rebuilds head on setProfile)
    this._attachGroups();

    for (const b of this.blemishes) {
      this.blemishGroup.remove(b.group);
      b.capGeo.dispose();
      b.capMat.dispose();
      for (const r of b.residues) {
        r.geometry.dispose();
        r.material.dispose();
      }
    }
    this.blemishes = [];

    // Clear active FX
    for (const fx of this.activeFX) {
      if (fx.group) this.fxGroup.remove(fx.group);
    }
    this.activeFX = [];

    // Reset headMesh vertices to sculpted baseline
    const headMesh = this.rig.headMesh;
    if (!headMesh || !this.rig.baseHeadPos) return;
    headMesh.geometry.attributes.position.array.set(this.rig.baseHeadPos);
    headMesh.geometry.attributes.position.needsUpdate = true;
    headMesh.geometry.attributes.normal.array.set(this.rig.baseHeadNorm);
    headMesh.geometry.attributes.normal.needsUpdate = true;
    this.rig.headColorArr.fill(1.0);
    headMesh.geometry.attributes.color.needsUpdate = true;

    // Raycast against headMesh in local space so every blemish snaps 100% flush onto surface
    headMesh.updateMatrixWorld(true);
    const localRay = new THREE.Raycaster();
    const invHeadMat = new THREE.Matrix4().copy(headMesh.matrixWorld).invert();
    const tmpWorldOrigin = new THREE.Vector3();
    const tmpWorldDir = new THREE.Vector3();

    const accent = profile.blemishAccent || {};
    const plan = profile.blemishPlan || [];
    plan.forEach((item, idx) => {
      const baseSpec = BLEMISH_SPECS[item.type] || BLEMISH_SPECS.whitehead;
      const scaleMul = accent.scaleMul || 1.0;
      const spec = {
        ...baseSpec,
        radius: baseSpec.radius * scaleMul,
        height: baseSpec.height * scaleMul,
        capColor: (item.type !== 'blackhead' && accent.capColorOverride) ? accent.capColorOverride : baseSpec.capColor
      };

      // Cast ray from front (+Z = 0.25) straight toward (dx, dy, 0) in head local space
      const localOrigin = new THREE.Vector3(item.dx, item.dy, 0.25);
      const localTarget = new THREE.Vector3(item.dx * 0.25, item.dy * 0.25, -0.02);
      const localDir = localTarget.sub(localOrigin).normalize();

      tmpWorldOrigin.copy(localOrigin).applyMatrix4(headMesh.matrixWorld);
      tmpWorldDir.copy(localDir).transformDirection(headMesh.matrixWorld).normalize();
      localRay.set(tmpWorldOrigin, tmpWorldDir);

      const hits = localRay.intersectObject(headMesh, false);
      if (hits.length === 0) return;

      const hit = hits[0];
      const localPos = hit.point.clone().applyMatrix4(invHeadMat);
      const nMat = new THREE.Matrix3().getNormalMatrix(invHeadMat);
      const localNormal = hit.face.normal.clone().applyMatrix3(nMat).normalize();

      const grp = new THREE.Group();
      grp.position.copy(localPos);
      grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), localNormal);

      // Flush translucent apex cap nested inside the skin mound
      const capGeo = new THREE.SphereGeometry(spec.radius * 0.42, 16, 12);
      capGeo.scale(1, 1, 0.36);
      const capMat = new THREE.MeshPhysicalMaterial({
        color: spec.capColor,
        roughness: item.type === 'blackhead' ? 0.58 : (accent.gloss ? 1 - accent.gloss * 0.85 : 0.24),
        clearcoat: item.type === 'blackhead' ? 0.1 : (accent.gloss ?? 0.58),
        clearcoatRoughness: 0.18,
        transparent: true,
        opacity: item.type === 'blackhead' ? 0.92 : 0.84
      });
      const capMesh = new THREE.Mesh(capGeo, capMat);
      capMesh.position.z = spec.height * 0.72;
      grp.add(capMesh);

      this.blemishGroup.add(grp);
      this.blemishes.push({
        id: idx,
        zone: item.zone,
        type: item.type,
        spec,
        localPos,
        localNormal,
        pressure: 0,
        state: 'active', // 'active' | 'popped' | 'healed'
        healProgress: 0,
        residueClean: 0,
        group: grp,
        capMesh,
        capGeo,
        capMat,
        residues: []
      });
    });

    this._meshDirty = true;
    this.update(0.016);
  }

  getCounts() {
    const total = this.blemishes.length;
    const active = this.blemishes.filter(b => b.state === 'active').length;
    const needSwab = this.blemishes.filter(b => b.state === 'popped' && b.residueClean < 0.8).length;
    return { total, active, needSwab };
  }

  findNearestBlemishWorld(worldPoint, maxDist = 0.032) {
    if (!this.rig || !this.rig.headMesh) return null;
    this.rig.headMesh.updateMatrixWorld(true);
    const tmpW = new THREE.Vector3();
    let best = null;
    let bestDist = maxDist;
    for (const b of this.blemishes) {
      if (b.state !== 'active') continue;
      tmpW.copy(b.localPos).applyMatrix4(this.rig.headMesh.matrixWorld);
      const d = tmpW.distanceTo(worldPoint);
      if (d < bestDist) {
        bestDist = d;
        best = b;
      }
    }
    return best;
  }

  getBlemishWorldInfo(b) {
    this.rig.headMesh.updateMatrixWorld(true);
    const pos = b.localPos.clone().applyMatrix4(this.rig.headMesh.matrixWorld);
    const quat = new THREE.Quaternion();
    this.rig.headMesh.getWorldQuaternion(quat);
    const normal = b.localNormal.clone().applyQuaternion(quat).normalize();
    return { pos, normal };
  }

  applySqueeze(b, finger1World, finger2World, dt, toolEfficiency = 1.0) {
    if (!b || b.state !== 'active') return { popped: false, pressure: 0 };

    const invMat = new THREE.Matrix4().copy(this.rig.headMesh.matrixWorld).invert();
    this._pinchP1Local.copy(finger1World).applyMatrix4(invMat);
    this._pinchP2Local.copy(finger2World).applyMatrix4(invMat);
    this._pinchCenterLocal.copy(b.localPos);
    this._pinchActive = true;

    const rate = (this.profile.physics.chargeSpeed * toolEfficiency) / b.spec.threshold;
    b.pressure = Math.min(1.05, b.pressure + rate * dt);
    this._pinchAmt = 0.35 + b.pressure * 0.85;
    this._meshDirty = true;

    if (b.pressure >= 1.0) {
      this._triggerPop(b);
      return { popped: true, pressure: 1.0, blemish: b };
    }
    return { popped: false, pressure: b.pressure, blemish: b };
  }

  applyBareSkinPinch(finger1World, finger2World, centerWorld) {
    if (!this.rig || !this.rig.headMesh) return;
    const invMat = new THREE.Matrix4().copy(this.rig.headMesh.matrixWorld).invert();
    this._pinchP1Local.copy(finger1World).applyMatrix4(invMat);
    this._pinchP2Local.copy(finger2World).applyMatrix4(invMat);
    this._pinchCenterLocal.copy(centerWorld).applyMatrix4(invMat);
    this._pinchActive = true;
    this._pinchAmt = 0.32;
    this._meshDirty = true;
  }

  releaseSqueeze() {
    if (this._pinchActive) {
      this._pinchActive = false;
      this._pinchAmt = 0;
      this._meshDirty = true;
    }
  }

  applySwabWipe(worldPoint, dt) {
    if (!this.rig || !this.rig.headMesh) return { healedAny: false, wipedResidue: false };
    this.rig.headMesh.updateMatrixWorld(true);
    const tmpW = new THREE.Vector3();
    let healedAny = false;
    let wipedResidue = false;

    for (const b of this.blemishes) {
      if (b.state !== 'popped') continue;
      tmpW.copy(b.localPos).applyMatrix4(this.rig.headMesh.matrixWorld);
      if (tmpW.distanceTo(worldPoint) < 0.022) {
        wipedResidue = true;
        b.residueClean = Math.min(1, b.residueClean + dt * 2.4);
        b.healProgress = Math.min(1, b.healProgress + dt * 2.1);
        for (const r of b.residues) {
          r.scale.setScalar(Math.max(0.001, 1 - b.residueClean));
        }
        this._meshDirty = true;
        if (b.healProgress >= 0.98) {
          b.state = 'healed';
          b.group.visible = false;
          this._spawnHealSparkle(b.localPos, b.localNormal);
          healedAny = true;
        }
      }
    }
    return { healedAny, wipedResidue };
  }

  _triggerPop(b) {
    b.state = 'popped';
    b.pressure = 0;
    b.capMesh.visible = false;
    this._pinchActive = false;
    this._pinchAmt = 0;
    this._meshDirty = true;

    // Spawn 3 subtle glossy rim droplets for the cotton swab to wipe clean
    const resGeo = new THREE.SphereGeometry(b.spec.radius * 0.14, 8, 6);
    const resMat = new THREE.MeshPhysicalMaterial({
      color: b.spec.capColor,
      roughness: 0.18,
      clearcoat: 0.85,
      transparent: true,
      opacity: 0.88
    });
    for (let k = 0; k < 3; k++) {
      const rm = new THREE.Mesh(resGeo, resMat);
      const a = (k / 3) * Math.PI * 2 + Math.random();
      rm.position.set(
        Math.cos(a) * b.spec.radius * 0.42,
        Math.sin(a) * b.spec.radius * 0.42,
        0.0005
      );
      b.group.add(rm);
      b.residues.push(rm);
    }

    if (b.spec.extrusion === 'liquid') {
      this._spawnLiquidSplash(b.localPos, b.localNormal, b.spec);
    } else {
      this._spawnWormExtrusion(b.localPos, b.localNormal, b.spec);
    }
  }

  _spawnLiquidSplash(localPos, localNormal, spec) {
    const grp = new THREE.Group();
    grp.position.copy(localPos);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), localNormal);
    this.fxGroup.add(grp);

    const dropGeo = new THREE.SphereGeometry(0.0014, 8, 6);
    const dropMat = new THREE.MeshPhysicalMaterial({
      color: spec.splashColor || 0xfff4d6,
      roughness: 0.12,
      clearcoat: 0.9
    });

    const particles = [];
    for (let i = 0; i < 18; i++) {
      const m = new THREE.Mesh(dropGeo, dropMat);
      const ang = Math.random() * Math.PI * 2;
      const spd = 0.025 + Math.random() * 0.075;
      const scale = 0.5 + Math.random() * 1.1;
      m.scale.setScalar(scale);
      grp.add(m);
      particles.push({
        mesh: m,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        vz: 0.08 + Math.random() * 0.13,
        baseScale: scale
      });
    }

    this.activeFX.push({ kind: 'liquid', age: 0, maxAge: 0.95, group: grp, particles, geo: dropGeo, mat: dropMat });
  }

  _spawnWormExtrusion(localPos, localNormal, spec) {
    const grp = new THREE.Group();
    grp.position.copy(localPos);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), localNormal);
    this.fxGroup.add(grp);

    const segCount = 18;
    const segGeo = new THREE.SphereGeometry(spec.radius * 0.22, 8, 6);
    const tipColor = new THREE.Color(spec.wormTip || 0x221914);
    const bodyColor = new THREE.Color(spec.wormColor || 0xf5e6c8);
    const segments = [];

    for (let i = 0; i < segCount; i++) {
      const t = i / (segCount - 1);
      const col = tipColor.clone().lerp(bodyColor, Math.min(1, t * 2.3));
      const mat = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.36, clearcoat: 0.3 });
      const m = new THREE.Mesh(segGeo, mat);
      m.visible = false;
      grp.add(m);
      segments.push({ mesh: m, mat, scale: 1 - t * 0.25 });
    }

    const rate = this.profile.audio.extrusionRate || 1.0;
    this.activeFX.push({
      kind: 'worm',
      age: 0,
      extrudeDur: 0.6 / rate,
      maxAge: 1.45 / rate + 0.7,
      group: grp,
      segments,
      geo: segGeo,
      coilDir: Math.random() > 0.5 ? 1 : -1,
      coilPhase: Math.random() * Math.PI * 2
    });
  }

  _spawnHealSparkle(localPos, localNormal) {
    const grp = new THREE.Group();
    grp.position.copy(localPos);
    grp.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), localNormal);
    this.fxGroup.add(grp);

    const ringGeo = new THREE.RingGeometry(0.0025, 0.0038, 24);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xf7d7a6, transparent: true, opacity: 0.9, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.z = 0.0012;
    grp.add(ring);

    this.activeFX.push({ kind: 'sparkle', age: 0, maxAge: 0.6, group: grp, ring, geo: ringGeo, mat: ringMat });
  }

  update(dt) {
    // Decay pressure on unpressed blemishes
    for (const b of this.blemishes) {
      if (!this._pinchActive && b.state === 'active' && b.pressure > 0) {
        b.pressure = Math.max(0, b.pressure - dt * 1.4);
        this._meshDirty = true;
      }
      if (b.state === 'popped' && b.healProgress < 1) {
        b.healProgress = Math.min(1, b.healProgress + dt * 0.06);
        this._meshDirty = true;
      }
    }

    if (this._meshDirty && this.rig && this.rig.headMesh) {
      this._deformHeadMesh();
      this._meshDirty = false;
    }

    // Update active 3D extrusion particles
    for (let i = this.activeFX.length - 1; i >= 0; i--) {
      const fx = this.activeFX[i];
      fx.age += dt;
      const p = fx.age / fx.maxAge;

      if (fx.kind === 'liquid') {
        for (const pt of fx.particles) {
          pt.vz -= 0.36 * dt;
          pt.mesh.position.x += pt.vx * dt;
          pt.mesh.position.y += pt.vy * dt;
          pt.mesh.position.z += pt.vz * dt;
          const s = pt.baseScale * Math.max(0, 1 - p * 0.85);
          pt.mesh.scale.set(s, s, s * (1 + Math.abs(pt.vz) * 4.5));
        }
        if (p >= 1) {
          this.fxGroup.remove(fx.group);
          fx.geo.dispose();
          fx.mat.dispose();
          this.activeFX.splice(i, 1);
        }
      } else if (fx.kind === 'worm') {
        const prog = Math.min(1, fx.age / fx.extrudeDur);
        const visN = Math.ceil(prog * fx.segments.length);
        const fallT = Math.max(0, fx.age - fx.extrudeDur);
        const fall = fallT > 0.12 ? 0.5 * 0.28 * Math.pow(fallT - 0.12, 2) : 0;

        for (let j = 0; j < fx.segments.length; j++) {
          const seg = fx.segments[j];
          if (j >= visN) {
            seg.mesh.visible = false;
            continue;
          }
          seg.mesh.visible = true;
          const u = prog - j / fx.segments.length;
          const ang = fx.coilPhase + u * Math.PI * 3.4 * fx.coilDir;
          const rad = 0.0008 + u * 0.0045;
          seg.mesh.position.set(
            Math.cos(ang) * rad,
            Math.sin(ang) * rad - fall,
            Math.min(0.014, u * 0.018) - fall * 0.4
          );
          const fade = p > 0.72 ? Math.max(0, 1 - (p - 0.72) / 0.28) : 1;
          seg.mesh.scale.setScalar(seg.scale * fade);
        }
        if (p >= 1) {
          this.fxGroup.remove(fx.group);
          fx.segments.forEach(s => s.mat.dispose());
          fx.geo.dispose();
          this.activeFX.splice(i, 1);
        }
      } else if (fx.kind === 'sparkle') {
        fx.ring.scale.setScalar(1 + p * 4.2);
        fx.mat.opacity = (1 - p) * 0.9;
        if (p >= 1) {
          this.fxGroup.remove(fx.group);
          fx.geo.dispose();
          fx.mat.dispose();
          this.activeFX.splice(i, 1);
        }
      }
    }
  }

  _deformHeadMesh() {
    const headMesh = this.rig.headMesh;
    const posAttr = headMesh.geometry.attributes.position;
    const posArr = posAttr.array;
    const basePos = this.rig.baseHeadPos;
    const baseNorm = this.rig.baseHeadNorm;
    const colArr = this.rig.headColorArr;
    const vCount = posAttr.count;

    const phys = this.profile.physics;
    const elasticity = Math.max(0.4, phys.elasticity);

    for (let i = 0; i < vCount; i++) {
      const i3 = i * 3;
      const vx = basePos[i3];
      const vy = basePos[i3 + 1];
      const vz = basePos[i3 + 2];

      let disp = 0;
      let rC = 1.0, gC = 1.0, bC = 1.0;

      if (vz > 0.02) {
        for (let bi = 0; bi < this.blemishes.length; bi++) {
          const b = this.blemishes[bi];
          const dx = vx - b.localPos.x;
          const dy = vy - b.localPos.y;
          const dz = vz - b.localPos.z;
          const d2 = dx * dx + dy * dy + dz * dz;
          const rad = b.spec.radius;
          if (d2 > rad * rad * 7.5) continue;

          const d = Math.sqrt(d2);
          if (b.state === 'active') {
            const mound = Math.exp(-d2 / (2 * rad * rad * 0.36));
            disp += mound * b.spec.height * (1 + b.pressure * 0.85);

            const redMask = Math.max(0, 1 - d / (rad * 2.1)) * (0.34 + b.pressure * 0.42);
            const rc = b.spec.ringColor;
            rC = rC * (1 - redMask) + rc[0] * redMask;
            gC = gC * (1 - redMask) + rc[1] * redMask;
            bC = bC * (1 - redMask) + rc[2] * redMask;

            // Capillary ischemia blanching (0.58 .. 0.95)
            if (b.pressure > 0.58) {
              const ischT = Math.min(1, (b.pressure - 0.58) / 0.37);
              const band = Math.exp(-Math.pow(d - rad * 0.95, 2) / (2 * rad * rad * 0.35));
              const wMask = ischT * band * phys.blanchStrength;
              rC = rC * (1 - wMask) + 1.15 * wMask;
              gC = gC * (1 - wMask) + 1.13 * wMask;
              bC = bC * (1 - wMask) + 1.11 * wMask;
            }
          } else if (b.state === 'popped') {
            const crater = Math.exp(-d2 / (2 * rad * rad * 0.16));
            disp -= crater * b.spec.height * 0.72 * (1 - b.healProgress);
            const redFade = Math.max(0, 1 - d / (rad * 1.9)) * 0.30 * (1 - b.healProgress);
            rC = rC * (1 - redFade) + b.spec.ringColor[0] * redFade;
            gC = gC * (1 - redFade) + b.spec.ringColor[1] * redFade;
            bC = bC * (1 - redFade) + b.spec.ringColor[2] * redFade;
          }
        }

        // Dual-finger pinch indentation & central mound
        if (this._pinchActive && this._pinchAmt > 0.01) {
          const d1sq = (vx - this._pinchP1Local.x) ** 2 + (vy - this._pinchP1Local.y) ** 2 + (vz - this._pinchP1Local.z) ** 2;
          const d2sq = (vx - this._pinchP2Local.x) ** 2 + (vy - this._pinchP2Local.y) ** 2 + (vz - this._pinchP2Local.z) ** 2;
          const dcsq = (vx - this._pinchCenterLocal.x) ** 2 + (vy - this._pinchCenterLocal.y) ** 2 + (vz - this._pinchCenterLocal.z) ** 2;
          const sig = 0.0085;
          const inv2Sig2 = 1 / (2 * sig * sig);
          if (d1sq < 0.0009 || d2sq < 0.0009) {
            const amp = (this._pinchAmt * 0.0032) / elasticity;
            disp -= amp * (Math.exp(-d1sq * inv2Sig2) + Math.exp(-d2sq * inv2Sig2));
            disp += 0.58 * amp * Math.exp(-dcsq / (2 * 0.0055 * 0.0055));
          }
        }
      }

      posArr[i3] = vx + baseNorm[i3] * disp;
      posArr[i3 + 1] = vy + baseNorm[i3 + 1] * disp;
      posArr[i3 + 2] = vz + baseNorm[i3 + 2] * disp;

      colArr[i3] = Math.min(1.18, rC);
      colArr[i3 + 1] = Math.min(1.18, gC);
      colArr[i3 + 2] = Math.min(1.18, bC);
    }

    posAttr.needsUpdate = true;
    headMesh.geometry.attributes.color.needsUpdate = true;
    headMesh.geometry.computeVertexNormals();

    // Update blemish cap visual swelling
    for (const b of this.blemishes) {
      if (b.state === 'active') {
        const swell = 1 + b.pressure * 0.52;
        b.capMesh.scale.set(swell, swell, swell * (1 + b.pressure * 0.45));
        b.capMesh.position.z = b.spec.height * (0.72 + b.pressure * 0.78);
        if (b.type !== 'blackhead') {
          const c = new THREE.Color(b.spec.capColor);
          c.lerp(new THREE.Color(0xffffff), b.pressure * 0.65);
          b.capMat.color.copy(c);
        }
      }
    }
  }
}
