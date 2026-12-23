import * as THREE from 'three';

/**
 * StudioLighting
 * Balanced sculptural three-point + Ring Light rig:
 * - Warm side key + cool rim contrast for natural facial depth
 * - Controlled Ring Light & tight shadow frustum for crisp hand contact shadows
 */
export class StudioLighting {
  constructor(scene, renderer) {
    this.scene = scene;
    this.renderer = renderer;
    this.ringPower = 0;

    this._buildEnvironmentMap();
    this._setupLights();
  }

  _buildEnvironmentMap() {
    const pmrem = new THREE.PMREMGenerator(this.renderer);
    const envScene = new THREE.Scene();
    envScene.background = new THREE.Color(0x1b1614);

    const addPanel = (colorHex, intensity, pos, rot, w, h) => {
      const geo = new THREE.PlaneGeometry(w, h);
      const mat = new THREE.MeshBasicMaterial({
        color: new THREE.Color(colorHex).multiplyScalar(intensity),
        side: THREE.DoubleSide
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(...pos);
      mesh.rotation.set(...rot);
      envScene.add(mesh);
    };

    addPanel(0xffe7cf, 1.55, [-4.8, 2.5, 0.8], [0, Math.PI / 2, 0], 4.2, 3.0);
    addPanel(0xffebd6, 0.95, [0, 4.6, 0.2], [Math.PI / 2, 0, 0], 5.0, 5.0);
    addPanel(0xc8dcf7, 0.85, [4.8, 2.2, -0.5], [0, -Math.PI / 2, 0], 4.0, 3.0);
    addPanel(0x7c604a, 0.65, [0, -2.5, 0], [-Math.PI / 2, 0, 0], 7.0, 7.0);

    const envRT = pmrem.fromScene(envScene, 0.05);
    this.scene.environment = envRT.texture;
    pmrem.dispose();
  }

  _setupLights() {
    this.hemiLight = new THREE.HemisphereLight(0xf6e6d6, 0x3b2c25, 0.46);
    this.scene.add(this.hemiLight);

    this.windowLight = new THREE.DirectionalLight(0xffe0c2, 1.55);
    this.windowLight.position.set(-2.9, 2.8, 1.8);
    this.windowLight.castShadow = true;
    this.windowLight.shadow.mapSize.set(2048, 2048);
    this.windowLight.shadow.camera.near = 0.4;
    this.windowLight.shadow.camera.far = 9.0;
    this.windowLight.shadow.camera.left = -2.4;
    this.windowLight.shadow.camera.right = 2.4;
    this.windowLight.shadow.camera.top = 2.4;
    this.windowLight.shadow.camera.bottom = -2.4;
    this.windowLight.shadow.bias = -0.00015;
    this.windowLight.shadow.normalBias = 0.006;
    this.scene.add(this.windowLight);

    this.coveLight = new THREE.PointLight(0xffebd6, 0.56, 10, 1.7);
    this.coveLight.position.set(0.2, 2.85, -0.8);
    this.scene.add(this.coveLight);

    this.ringSpot = new THREE.SpotLight(0xffe9d4, 0, 4.5, Math.PI * 0.28, 0.72, 1.55);
    this.ringSpot.position.set(0, 1.56, 0.36);
    this.ringSpot.castShadow = true;
    this.ringSpot.shadow.mapSize.set(1024, 1024);
    this.ringSpot.shadow.bias = -0.00015;
    this.ringSpot.shadow.normalBias = 0.005;
    this.scene.add(this.ringSpot);
    this.scene.add(this.ringSpot.target);

    this.rimLight = new THREE.DirectionalLight(0xb8d5ff, 0.85);
    this.rimLight.position.set(2.2, 2.0, -1.6);
    this.scene.add(this.rimLight);

    this.sssFillLight = new THREE.PointLight(0xff9eb0, 0.10, 2.6, 1.9);
    this.sssFillLight.position.set(0.22, 1.08, 0.35);
    this.scene.add(this.sssFillLight);

    this._baseRimBoost = 1.35;
    this._baseSssBoost = 0.28;
  }

  setCharacterLighting(profile) {
    if (!profile || !profile.skinCfg) return;
    const sssHex = profile.skinCfg.sssTint ?? 0xff9eb0;
    this.sssFillLight.color.setHex(sssHex);
    this._baseRimBoost = profile.id === 'dark_youth' ? 2.15 : 1.35;
    this._baseSssBoost = profile.id === 'child' || profile.id === 'woman' ? 0.34 : 0.24;
    this.setRingLightPower(this.ringPower);
  }

  setRingLightPower(power) {
    this.ringPower = Math.max(0, Math.min(1, power));
    this.ringSpot.intensity = this.ringPower * 1.55;
    this.rimLight.intensity = 0.85 + this.ringPower * this._baseRimBoost;
    this.sssFillLight.intensity = 0.08 + this.ringPower * this._baseSssBoost;
    this.coveLight.intensity = 0.56 - this.ringPower * 0.12;
  }

  updateRingLightTarget(headWorldPos, ringWorldPos) {
    if (ringWorldPos) {
      this.ringSpot.position.copy(ringWorldPos);
    }
    if (headWorldPos) {
      this.ringSpot.target.position.copy(headWorldPos);
      this.ringSpot.target.updateMatrixWorld();
      this.sssFillLight.position.set(
        headWorldPos.x + 0.24,
        headWorldPos.y + 0.06,
        headWorldPos.z + 0.32
      );
    }
  }
}

/**
 * ClinicScene
 * Upgraded Boutique Skincare Clinic Interior:
 * - Procedural microcement plaster walls + warm oak plank floor + woven cream rug
 * - Vertical 3D oak wood slat accent wall flanking frosted clinic door
 * - 2 Illuminated minimalist skincare aesthetic lightboxes (no empty frames!)
 * - Curved ergonomic electric leather reclining beauty chair with tufted backrest & plush headrest
 * - 2-tier rolling chrome skincare cart (serum dropper bottles, swabs, alcohol pads, rolled towels)
 * - Lush multi-stem potted plant & backlit sheer curtains
 */
export class ClinicScene {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.scene.add(this.group);

    this.doorPivot = null;
    this.backrestPivot = null;
    this.footrestPivot = null;
    this.ringBoomPivot = null;
    this.ringHeadPivot = null;
    this.ringLedMat = null;
    this.ringMesh = null;

    this._buildTextures();
    this._buildRoomArchitecture();
    this._buildWoodSlatsAndPosters();
    this._buildEntranceDoor();
    this._buildRecliningChair();
    this._buildOverheadRingLight();
    this._buildRollingSkincareCart();
    this._buildWindowAndCurtains();
    this._buildLushPlant();
  }

  _buildTextures() {
    // 1. Warm pale-oak plank floor
    const fc = document.createElement('canvas');
    fc.width = 512;
    fc.height = 512;
    const fctx = fc.getContext('2d');
    fctx.fillStyle = '#c8aa87';
    fctx.fillRect(0, 0, 512, 512);
    const plankH = 64;
    for (let y = 0; y < 512; y += plankH) {
      const shade = ((y / plankH) % 3) * 6 - 6;
      fctx.fillStyle = `rgb(${202 + shade}, ${172 + shade}, ${136 + shade})`;
      fctx.fillRect(0, y, 512, plankH - 2);
      fctx.strokeStyle = 'rgba(135, 102, 72, 0.16)';
      for (let g = 0; g < 9; g++) {
        const gy = y + 6 + g * 6;
        fctx.beginPath();
        fctx.moveTo(0, gy);
        fctx.bezierCurveTo(170, gy + (g % 2 ? 2 : -2), 340, gy + (g % 2 ? -2 : 2), 512, gy);
        fctx.stroke();
      }
      fctx.fillStyle = 'rgba(92, 68, 46, 0.35)';
      fctx.fillRect(0, y + plankH - 2, 512, 2);
      fctx.fillRect(((y / plankH) % 2) * 256, y, 2, plankH);
    }
    this.woodTex = new THREE.CanvasTexture(fc);
    this.woodTex.colorSpace = THREE.SRGBColorSpace;
    this.woodTex.wrapS = this.woodTex.wrapT = THREE.RepeatWrapping;
    this.woodTex.repeat.set(4, 4);

    // 2. Microcement plaster texture
    const mc = document.createElement('canvas');
    mc.width = 256;
    mc.height = 256;
    const mctx = mc.getContext('2d');
    mctx.fillStyle = '#e8dfd5';
    mctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 1800; i++) {
      const v = 220 + Math.floor(Math.random() * 20);
      mctx.fillStyle = `rgba(${v},${v - 7},${v - 14},0.28)`;
      mctx.beginPath();
      mctx.arc(Math.random() * 256, Math.random() * 256, 2 + Math.random() * 9, 0, Math.PI * 2);
      mctx.fill();
    }
    this.plasterTex = new THREE.CanvasTexture(mc);
    this.plasterTex.colorSpace = THREE.SRGBColorSpace;
    this.plasterTex.wrapS = this.plasterTex.wrapT = THREE.RepeatWrapping;
    this.plasterTex.repeat.set(3, 2);
  }

  _makePosterTexture(variant = 0) {
    const c = document.createElement('canvas');
    c.width = 256;
    c.height = 340;
    const ctx = c.getContext('2d');

    const grad = ctx.createLinearGradient(0, 0, 0, 340);
    if (variant === 0) {
      grad.addColorStop(0, '#f7efe6');
      grad.addColorStop(1, '#e6d3c1');
    } else {
      grad.addColorStop(0, '#f2ede6');
      grad.addColorStop(1, '#d8dfd4');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 340);

    // Minimalist organic arch / botanical motif
    ctx.fillStyle = variant === 0 ? 'rgba(204, 152, 118, 0.42)' : 'rgba(130, 156, 134, 0.38)';
    ctx.beginPath();
    ctx.arc(128, 155, 62, Math.PI, 0);
    ctx.lineTo(190, 250);
    ctx.lineTo(66, 250);
    ctx.closePath();
    ctx.fill();

    // Minimalist drop / botanical curve
    ctx.strokeStyle = variant === 0 ? '#8c6248' : '#586d5b';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(128, 250);
    ctx.quadraticCurveTo(106, 180, 128, 115);
    ctx.quadraticCurveTo(150, 180, 128, 250);
    ctx.stroke();

    ctx.fillStyle = '#5c4b3f';
    ctx.font = 'bold 16px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(variant === 0 ? 'PURE GLOW' : 'BOTANICAL SPA', 128, 292);
    ctx.font = '10px sans-serif';
    ctx.fillStyle = 'rgba(92,75,63,0.7)';
    ctx.fillText('SKIN THERAPY STUDIO', 128, 310);

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    return tex;
  }

  _buildRoomArchitecture() {
    const floorMat = new THREE.MeshStandardMaterial({ map: this.woodTex, roughness: 0.56, metalness: 0.02 });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.receiveShadow = true;
    this.group.add(floor);

    const wallMat = new THREE.MeshStandardMaterial({ map: this.plasterTex, roughness: 0.88, metalness: 0.0 });
    const trimMat = new THREE.MeshStandardMaterial({ color: 0xcab9a7, roughness: 0.65 });

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 7.2), wallMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.y = 3.1;
    this.group.add(ceiling);

    const leftWall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.1), wallMat);
    leftWall.rotation.y = Math.PI / 2;
    leftWall.position.set(-3.2, 1.55, -0.3);
    leftWall.receiveShadow = true;

    const rightWall = new THREE.Mesh(new THREE.PlaneGeometry(7.2, 3.1), wallMat);
    rightWall.rotation.y = -Math.PI / 2;
    rightWall.position.set(3.2, 1.55, -0.3);
    rightWall.receiveShadow = true;
    this.group.add(leftWall, rightWall);

    const backLeft = new THREE.Mesh(new THREE.BoxGeometry(2.675, 3.1, 0.14), wallMat);
    backLeft.position.set(-1.8625, 1.55, -3.35);
    backLeft.receiveShadow = true;
    const backRight = new THREE.Mesh(new THREE.BoxGeometry(2.675, 3.1, 0.14), wallMat);
    backRight.position.set(1.8625, 1.55, -3.35);
    backRight.receiveShadow = true;
    const backTop = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.85, 0.14), wallMat);
    backTop.position.set(0, 2.675, -3.35);
    backTop.receiveShadow = true;
    this.group.add(backLeft, backRight, backTop);

    const hallBack = new THREE.Mesh(
      new THREE.PlaneGeometry(3.2, 3.0),
      new THREE.MeshStandardMaterial({ color: 0xc2b2a3, roughness: 0.9 })
    );
    hallBack.position.set(0, 1.5, -4.35);
    this.group.add(hallBack);

    const baseL = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 7.0), trimMat);
    baseL.position.set(-3.185, 0.055, -0.3);
    const baseR = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.11, 7.0), trimMat);
    baseR.position.set(3.185, 0.055, -0.3);
    this.group.add(baseL, baseR);

    // Soft woven cream area rug under beauty chair
    const rug = new THREE.Mesh(
      new THREE.CylinderGeometry(1.65, 1.65, 0.016, 48),
      new THREE.MeshStandardMaterial({ color: 0xddd3c7, roughness: 0.96 })
    );
    rug.position.set(0, 0.008, 0.18);
    rug.receiveShadow = true;
    this.group.add(rug);
  }

  _buildWoodSlatsAndPosters() {
    // Vertical warm oak wood slats flanking the clinic door
    const slatMat = new THREE.MeshStandardMaterial({ color: 0xb7906b, roughness: 0.58 });
    for (let x = -2.95; x <= -0.70; x += 0.12) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.045, 3.05, 0.04), slatMat);
      slat.position.set(x, 1.525, -3.26);
      slat.castShadow = true;
      slat.receiveShadow = true;
      this.group.add(slat);
    }
    for (let x = 0.70; x <= 2.95; x += 0.12) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(0.045, 3.05, 0.04), slatMat);
      slat.position.set(x, 1.525, -3.26);
      slat.castShadow = true;
      slat.receiveShadow = true;
      this.group.add(slat);
    }

    // 2 Illuminated Minimalist Skincare Posters / Lightboxes
    const goldFrameMat = new THREE.MeshStandardMaterial({ color: 0xd1b384, metalness: 0.72, roughness: 0.28 });
    const makeLightbox = (x, y, z, rotY, variant) => {
      const grp = new THREE.Group();
      grp.position.set(x, y, z);
      grp.rotation.y = rotY;
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.90, 0.035), goldFrameMat);
      const tex = this._makePosterTexture(variant);
      const art = new THREE.Mesh(
        new THREE.PlaneGeometry(0.60, 0.82),
        new THREE.MeshStandardMaterial({
          map: tex,
          emissiveMap: tex,
          emissive: 0xffeede,
          emissiveIntensity: 0.32,
          roughness: 0.5
        })
      );
      art.position.z = 0.019;
      grp.add(frame, art);
      this.group.add(grp);
    };

    makeLightbox(1.58, 1.66, -3.23, 0, 0);
    makeLightbox(2.38, 1.66, -3.23, 0, 1);
  }

  _buildEntranceDoor() {
    const frameMat = new THREE.MeshStandardMaterial({ color: 0x9b7c60, roughness: 0.55 });
    const jambL = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.28, 0.18), frameMat);
    jambL.position.set(-0.55, 1.14, -3.35);
    const jambR = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.28, 0.18), frameMat);
    jambR.position.set(0.55, 1.14, -3.35);
    const header = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.06, 0.18), frameMat);
    header.position.set(0, 2.28, -3.35);
    this.group.add(jambL, jambR, header);

    this.doorPivot = new THREE.Group();
    this.doorPivot.position.set(-0.525, 0, -3.31);
    this.group.add(this.doorPivot);

    const doorWoodMat = new THREE.MeshStandardMaterial({ color: 0xb69574, roughness: 0.48 });
    const doorBody = new THREE.Mesh(new THREE.BoxGeometry(1.04, 2.24, 0.05), doorWoodMat);
    doorBody.position.set(0.52, 1.12, 0);
    doorBody.castShadow = true;
    doorBody.receiveShadow = true;
    this.doorPivot.add(doorBody);

    const glass = new THREE.Mesh(
      new THREE.PlaneGeometry(0.46, 0.92),
      new THREE.MeshPhysicalMaterial({ color: 0xf7f1e8, roughness: 0.28, transmission: 0.35, transparent: true, opacity: 0.72 })
    );
    glass.position.set(0.58, 1.48, 0.027);
    this.doorPivot.add(glass);

    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd8b882, metalness: 0.85, roughness: 0.25 });
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.026, 0.07), brassMat);
    handle.position.set(0.92, 1.02, 0.045);
    this.doorPivot.add(handle);
  }

  _buildRecliningChair() {
    this.chairGroup = new THREE.Group();
    this.chairGroup.position.set(0, 0, 0.15);
    this.group.add(this.chairGroup);

    const champagneMetal = new THREE.MeshStandardMaterial({ color: 0xd4c3ae, metalness: 0.84, roughness: 0.22 });
    const leatherMat = new THREE.MeshPhysicalMaterial({
      color: 0xf3ebe2,
      roughness: 0.40,
      clearcoat: 0.18,
      clearcoatRoughness: 0.42,
      sheen: 0.22
    });
    const bolsterMat = new THREE.MeshPhysicalMaterial({ color: 0xe6dacd, roughness: 0.48, sheen: 0.25 });

    // Sculpted circular base & chrome hydraulic lift
    const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.42, 0.045, 36), champagneMetal);
    basePlate.position.y = 0.022;
    basePlate.receiveShadow = true;
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.105, 0.40, 24), champagneMetal);
    column.position.y = 0.22;
    column.castShadow = true;
    this.chairGroup.add(basePlate, column);

    // Rounded ergonomic seat cushion + side bolsters
    const seat = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.54, 10, 20), leatherMat);
    seat.rotation.z = Math.PI / 2;
    seat.scale.set(1.0, 1.0, 3.6);
    seat.position.set(0, 0.44, 0.0);
    seat.castShadow = true;
    seat.receiveShadow = true;
    this.chairGroup.add(seat);

    // Curved champagne-gold armrest rails + upholstered bolsters
    [-0.37, 0.37].forEach(ax => {
      const rail = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.016, 10, 24, Math.PI * 0.85), champagneMetal);
      rail.rotation.y = Math.PI / 2;
      rail.position.set(ax, 0.52, 0.02);
      const armPad = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.40, 8, 14), bolsterMat);
      armPad.rotation.x = Math.PI / 2;
      armPad.position.set(ax, 0.65, 0.02);
      armPad.castShadow = true;
      this.chairGroup.add(rail, armPad);
    });

    // Articulated curved backrest with horizontal tufted leather pleats
    this.backrestPivot = new THREE.Group();
    this.backrestPivot.position.set(0, 0.48, -0.24);
    this.chairGroup.add(this.backrestPivot);

    for (let p = 0; p < 4; p++) {
      const pleat = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.50, 8, 16), leatherMat);
      pleat.rotation.z = Math.PI / 2;
      pleat.position.set(0, 0.10 + p * 0.165, -0.04);
      pleat.castShadow = true;
      pleat.receiveShadow = true;
      this.backrestPivot.add(pleat);
    }

    // Contoured plush spa headrest pillow with soft central dip
    [-0.08, 0.08].forEach(px => {
      const lobe = new THREE.Mesh(new THREE.SphereGeometry(0.082, 16, 12), bolsterMat);
      lobe.scale.set(1.25, 0.95, 0.75);
      lobe.position.set(px, 0.69, 0.035);
      lobe.castShadow = true;
      this.backrestPivot.add(lobe);
    });

    // Curved articulated footrest
    this.footrestPivot = new THREE.Group();
    this.footrestPivot.position.set(0, 0.44, 0.27);
    this.chairGroup.add(this.footrestPivot);

    const footrest = new THREE.Mesh(new THREE.CapsuleGeometry(0.058, 0.48, 8, 16), leatherMat);
    footrest.rotation.z = Math.PI / 2;
    footrest.scale.set(1.0, 1.0, 2.8);
    footrest.position.set(0, -0.22, 0.02);
    footrest.castShadow = true;
    this.footrestPivot.add(footrest);

    this.setRecline(0);
  }

  _buildOverheadRingLight() {
    const standMat = new THREE.MeshStandardMaterial({ color: 0x353236, metalness: 0.68, roughness: 0.34 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe3e7ed, metalness: 0.9, roughness: 0.18 });

    const standGroup = new THREE.Group();
    standGroup.position.set(-0.84, 0, -0.18);
    this.group.add(standGroup);

    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.26, 0.03, 24), standMat);
    base.position.y = 0.015;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 1.88, 16), standMat);
    pole.position.y = 0.94;
    pole.castShadow = true;
    standGroup.add(base, pole);

    this.ringBoomPivot = new THREE.Group();
    this.ringBoomPivot.position.set(0, 1.84, 0);
    standGroup.add(this.ringBoomPivot);

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 1.02, 12), chromeMat);
    arm.rotation.z = -Math.PI / 2;
    arm.position.set(0.46, 0.04, 0.26);
    arm.rotation.y = -0.45;
    arm.castShadow = true;
    this.ringBoomPivot.add(arm);

    this.ringHeadPivot = new THREE.Group();
    this.ringHeadPivot.position.set(0.84, 0.02, 0.50);
    this.ringBoomPivot.add(this.ringHeadPivot);

    const housing = new THREE.Mesh(new THREE.TorusGeometry(0.23, 0.026, 14, 48), standMat);
    housing.rotation.x = Math.PI * 0.62;
    housing.castShadow = true;

    this.ringLedMat = new THREE.MeshStandardMaterial({
      color: 0xe8e4df,
      emissive: 0xffe9d2,
      emissiveIntensity: 0.0,
      roughness: 0.25
    });
    this.ringMesh = new THREE.Mesh(new THREE.TorusGeometry(0.225, 0.019, 12, 48), this.ringLedMat);
    this.ringMesh.rotation.x = Math.PI * 0.62;
    this.ringMesh.position.y = -0.012;

    this.ringHeadPivot.add(housing, this.ringMesh);
    this.setRingLightState(0, 0);
  }

  _buildRollingSkincareCart() {
    const cart = new THREE.Group();
    cart.position.set(0.88, 0, 0.42);
    cart.rotation.y = -0.40;
    this.group.add(cart);

    const chrome = new THREE.MeshStandardMaterial({ color: 0xe1e6ec, metalness: 0.90, roughness: 0.18 });
    const glassShelf = new THREE.MeshPhysicalMaterial({ color: 0xf4f7f8, roughness: 0.18, transmission: 0.35, transparent: true, opacity: 0.85 });
    const wheelMat = new THREE.MeshStandardMaterial({ color: 0x222428, roughness: 0.6 });

    // 4 vertical frame legs + 4 caster wheels
    [[-0.19, -0.13], [0.19, -0.13], [-0.19, 0.13], [0.19, 0.13]].forEach(([lx, lz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.010, 0.72, 10), chrome);
      post.position.set(lx, 0.38, lz);
      post.castShadow = true;
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.016, 12), wheelMat);
      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(lx, 0.022, lz);
      cart.add(post, wheel);
    });

    // Lower & upper shelves
    [0.32, 0.72].forEach(sy => {
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.018, 0.30), glassShelf);
      tray.position.y = sy;
      tray.castShadow = true;
      tray.receiveShadow = true;
      cart.add(tray);
    });

    // Rolled plush white spa towels on lower shelf
    const towelMat = new THREE.MeshStandardMaterial({ color: 0xf7f1ea, roughness: 0.92 });
    [-0.08, 0.02, 0.12].forEach(tx => {
      const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.20, 14), towelMat);
      roll.rotation.x = Math.PI / 2;
      roll.position.set(tx, 0.365, 0);
      roll.castShadow = true;
      cart.add(roll);
    });

    // Upper shelf: Amber & Rose serum dropper bottles + cotton swab jar + alcohol prep box + kidney tray
    const amberMat = new THREE.MeshPhysicalMaterial({ color: 0x8f4e22, roughness: 0.14, transparent: true, opacity: 0.92 });
    const roseMat = new THREE.MeshPhysicalMaterial({ color: 0xdfb1b5, roughness: 0.18, transparent: true, opacity: 0.88 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x222326, roughness: 0.4 });

    [
      [-0.13, -0.07, 0.024, 0.085, amberMat],
      [-0.07, -0.08, 0.020, 0.072, roseMat],
      [-0.13, 0.04, 0.022, 0.065, amberMat]
    ].forEach(([bx, bz, br, bh, mat]) => {
      const b = new THREE.Mesh(new THREE.CylinderGeometry(br, br, bh, 14), mat);
      b.position.set(bx, 0.73 + bh * 0.5, bz);
      b.castShadow = true;
      const dropper = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.009, 0.028, 10), capMat);
      dropper.position.set(bx, 0.73 + bh + 0.014, bz);
      cart.add(b, dropper);
    });

    // Acrylic cotton swab jar
    const jar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.036, 0.036, 0.082, 16),
      new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.12, transparent: true, opacity: 0.46 })
    );
    jar.position.set(0.02, 0.77, -0.06);
    cart.add(jar);

    // Alcohol prep pad box
    const padBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.09, 0.045, 0.075),
      new THREE.MeshStandardMaterial({ color: 0xe6eef2, roughness: 0.55 })
    );
    padBox.position.set(0.12, 0.752, -0.05);
    padBox.castShadow = true;
    cart.add(padBox);

    // Stainless tray + extractor
    const dish = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.012, 0.09), chrome);
    dish.position.set(0.06, 0.736, 0.06);
    const needle = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.12, 8), chrome);
    needle.rotation.z = Math.PI / 2;
    needle.rotation.y = 0.25;
    needle.position.set(0.06, 0.746, 0.06);
    cart.add(dish, needle);
  }

  _buildWindowAndCurtains() {
    const winFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 1.95, 2.3),
      new THREE.MeshStandardMaterial({ color: 0xc8b6a2, roughness: 0.55 })
    );
    winFrame.position.set(-3.17, 1.72, -0.5);
    this.group.add(winFrame);

    const winPane = new THREE.Mesh(
      new THREE.PlaneGeometry(2.14, 1.80),
      new THREE.MeshBasicMaterial({ color: 0xfff5e4 })
    );
    winPane.rotation.y = Math.PI / 2;
    winPane.position.set(-3.13, 1.72, -0.5);
    this.group.add(winPane);

    const curtainMat = new THREE.MeshPhysicalMaterial({
      color: 0xf7f0e6,
      roughness: 0.85,
      transparent: true,
      opacity: 0.78,
      side: THREE.DoubleSide
    });
    for (let i = 0; i < 6; i++) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.45, 10, 1, true, 0, Math.PI), curtainMat);
      fold.position.set(-3.04, 1.55, -1.52 + i * 0.12);
      fold.rotation.y = Math.PI / 2;
      this.group.add(fold);
    }
    for (let i = 0; i < 5; i++) {
      const fold = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.07, 2.45, 10, 1, true, 0, Math.PI), curtainMat);
      fold.position.set(-3.04, 1.55, 0.28 + i * 0.12);
      fold.rotation.y = Math.PI / 2;
      this.group.add(fold);
    }
  }

  _buildLushPlant() {
    // Ribbed ceramic planter + multi-stem indoor fiddle-leaf/olive plant
    const pot = new THREE.Mesh(
      new THREE.CylinderGeometry(0.20, 0.14, 0.42, 24),
      new THREE.MeshStandardMaterial({ color: 0xd9cfc3, roughness: 0.70 })
    );
    pot.position.set(-1.68, 0.21, -2.38);
    pot.castShadow = true;
    pot.receiveShadow = true;
    this.group.add(pot);

    const stemMat = new THREE.MeshStandardMaterial({ color: 0x5c4b3b, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x557a54, roughness: 0.52, side: THREE.DoubleSide });

    [[-0.04, 0.65, 0.03], [0.05, 0.58, -0.02], [0.0, 0.78, 0.0]].forEach(([ox, h, oz], idx) => {
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.015, h, 8), stemMat);
      stem.position.set(-1.68 + ox, 0.38 + h * 0.5, -2.38 + oz);
      stem.rotation.set(oz * 2, 0, -ox * 2);
      this.group.add(stem);

      for (let l = 0; l < 6; l++) {
        const a = (l / 6) * Math.PI * 2 + idx;
        const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 8), leafMat);
        leaf.scale.set(0.62, 1.55, 0.18);
        leaf.position.set(-1.68 + ox + Math.cos(a) * 0.13, 0.62 + l * 0.09, -2.38 + oz + Math.sin(a) * 0.13);
        leaf.rotation.set(0.45, a, 0.28);
        leaf.castShadow = true;
        this.group.add(leaf);
      }
    });
  }

  setDoorOpen(t) {
    const k = Math.max(0, Math.min(1, t));
    this.doorPivot.rotation.y = k * 1.32;
  }

  setRecline(t) {
    const k = Math.max(0, Math.min(1, t));
    this.backrestPivot.rotation.x = -0.18 - k * 0.74;
    this.footrestPivot.rotation.x = -k * 1.02;
  }

  setRingLightState(deployT, powerT) {
    const d = Math.max(0, Math.min(1, deployT));
    const p = Math.max(0, Math.min(1, powerT));
    this.ringBoomPivot.position.y = 1.98 - d * 0.34;
    this.ringHeadPivot.rotation.x = (1 - d) * -0.45;
    this.ringHeadPivot.rotation.z = (1 - d) * 0.28;
    if (this.ringLedMat) {
      this.ringLedMat.emissiveIntensity = p * 3.6;
    }
  }

  getRingWorldPosition(outVec) {
    this.ringMesh.getWorldPosition(outVec);
    return outVec;
  }
}
