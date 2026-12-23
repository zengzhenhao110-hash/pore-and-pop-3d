import * as THREE from 'three';
import {
  getOrganicSkinTextures,
  getBrushedMetalTexture,
  getStripedTeeTexture,
  getKnitFabricTexture
} from './skinTextures.js';
import { FACIAL_ZONES } from './presets.js';

/**
 * CharacterRig (builder.js)
 * Stylized Abstract / Contemporary Art Toy 3D Character Factory:
 * - 5 distinct sculptural head silhouettes (trapezoid pop, gallery ovoid, cubist rock, avant-garde bust, mochi clay)
 * - Contrasting-material facial features (brushed metal, frosted acrylic, glazed ceramic, flat-shaded stone, glossy vinyl)
 * - 5 kinetic / floating abstract hairstyles & accessories
 * - 96x72 deformable skin headMesh + dynamic eye keep-out zones + surface-snapped zone rings
 * - Exaggerated squeeze contraction & pop-burst micro-animations
 */
export class CharacterRig {
  constructor(scene, profile) {
    this.scene = scene;
    this.profile = profile;

    this.root = new THREE.Group();
    this.scene.add(this.root);

    this.zoneMeshes = new Map();
    this.zoneAnchors = new Map();
    this._inspectMode = false;
    this._hoveredZone = null;

    this.headMesh = null;
    this.baseHeadPos = null;
    this.baseHeadNorm = null;
    this.headColorArr = null;

    this.eyeZones = [];
    this.abstractEyes = [];
    this.eyebrows = [];
    this.floatingParts = [];
    this.cheekAccents = [];
    this.noseGroup = null;
    this.mouthGroup = null;
    this.headBaseY = 0.155;
    this.headBaseZ = 0.015;
    this.headBaseScale = 1.0;

    this._buildRig(profile);
  }

  _buildRig(profile) {
    while (this.root.children.length > 0) {
      this.root.remove(this.root.children[0]);
    }
    this.zoneMeshes.clear();
    this.zoneAnchors.clear();
    this.eyeZones = [];
    this.abstractEyes = [];
    this.eyebrows = [];
    this.floatingParts = [];
    this.cheekAccents = [];
    this.noseGroup = null;
    this.mouthGroup = null;

    this.profile = profile;
    const body = profile.body;
    this.root.scale.setScalar(body.heightScale);

    const tex = getOrganicSkinTextures(profile);
    const cfg = profile.skinCfg;

    this.skinMat = new THREE.MeshPhysicalMaterial({
      map: tex.map,
      normalMap: tex.normalMap,
      normalScale: new THREE.Vector2(cfg.normalScale, cfg.normalScale),
      roughnessMap: tex.roughnessMap,
      roughness: 1.0,
      metalness: 0.0,
      vertexColors: true,
      flatShading: Boolean(cfg.flatShading),
      sheen: cfg.sheen,
      sheenColor: new THREE.Color(cfg.sheenColor),
      sheenRoughness: 0.58,
      clearcoat: cfg.clearcoat * 0.72,
      clearcoatRoughness: Math.max(0.18, cfg.clearcoatRoughness),
      envMapIntensity: 0.85
    });

    const pantsMat = new THREE.MeshStandardMaterial({ color: profile.pantsColor, roughness: 0.84 });
    const shoeMat = new THREE.MeshStandardMaterial({ color: profile.shoeColor, roughness: 0.68 });

    // Pelvis
    this.pelvis = new THREE.Group();
    this.pelvis.position.set(0, 0.92, 0);
    this.root.add(this.pelvis);

    const hipMesh = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.138 * body.waistWidth, 0.11 * body.waistWidth, 8, 16),
      pantsMat
    );
    hipMesh.rotation.z = Math.PI / 2;
    hipMesh.castShadow = true;
    this.pelvis.add(hipMesh);

    // Spine & Outfit
    this.spine = new THREE.Group();
    this.spine.position.set(0, 0.06, 0);
    this.pelvis.add(this.spine);

    const { sleeveMat, cuffColor } = this._buildOutfit(profile, body);

    // Neck
    this.neckPivot = new THREE.Group();
    this.neckPivot.position.set(0, 0.47, 0.01);
    this.spine.add(this.neckPivot);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.048 * body.neckRadius, 0.056 * body.neckRadius, 0.12 * body.neckHeight, 18),
      this.skinMat
    );
    neck.position.y = 0.05 * body.neckHeight;
    neck.castShadow = true;
    this.neckPivot.add(neck);

    if (profile.face.adamsApple) {
      const adam = new THREE.Mesh(new THREE.OctahedronGeometry(0.011, 0), this.skinMat);
      adam.position.set(0, 0.052 * body.neckHeight, 0.046 * body.neckRadius);
      this.neckPivot.add(adam);
    }

    if (profile.id === 'woman') {
      const goldCollarMat = new THREE.MeshStandardMaterial({
        color: 0xf0d28c,
        metalness: 0.94,
        roughness: 0.22,
        roughnessMap: getBrushedMetalTexture()
      });
      const collarRing = new THREE.Mesh(
        new THREE.TorusGeometry(0.046 * body.neckRadius + 0.008, 0.0038, 10, 28),
        goldCollarMat
      );
      collarRing.rotation.x = Math.PI * 0.5;
      collarRing.position.set(0, 0.012, 0.002);
      this.neckPivot.add(collarRing);
    }

    // Head Group
    this.headBaseY = 0.155 * body.neckHeight;
    this.headBaseZ = 0.015;
    this.headBaseScale = body.headScale;

    this.head = new THREE.Group();
    this.head.position.set(0, this.headBaseY, this.headBaseZ);
    this.head.scale.setScalar(this.headBaseScale);
    this.neckPivot.add(this.head);

    this._buildSculptedHead(profile);
    this._buildAbstractFaceFeatures(profile);
    this._buildEyesAndBrows(profile);
    this._buildHairstyle(profile);
    this._buildAccessories(profile, body);
    this._buildFacialZoneMarkers();

    // Arms & Legs
    this.leftArm = this._buildArm(-1, body, sleeveMat, cuffColor);
    this.rightArm = this._buildArm(1, body, sleeveMat, cuffColor);
    this.spine.add(this.leftArm.shoulder, this.rightArm.shoulder);

    this.leftLeg = this._buildLeg(-1, body, pantsMat, shoeMat);
    this.rightLeg = this._buildLeg(1, body, pantsMat, shoeMat);
    this.pelvis.add(this.leftLeg.hip, this.rightLeg.hip);
  }

  _buildOutfit(profile, body) {
    const sw = body.shoulderWidth;
    const ww = body.waistWidth;
    const cd = body.chestDepth;

    if (profile.outfitStyle === 'hoodie_colorblock') {
      const navyMat = new THREE.MeshPhysicalMaterial({ color: profile.outfitPrimary, roughness: 0.88, sheen: 0.2 });
      const greyMat = new THREE.MeshPhysicalMaterial({ color: profile.outfitSecondary, roughness: 0.86, sheen: 0.2 });

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.16 * sw, 0.14 * ww, 0.44, 22), navyMat);
      torso.position.y = 0.24;
      torso.scale.set(1.08, 1, 0.72 * cd);
      torso.castShadow = true;
      this.spine.add(torso);

      const band = new THREE.Mesh(new THREE.CylinderGeometry(0.162 * sw, 0.158 * sw, 0.14, 22), greyMat);
      band.position.y = 0.34;
      band.scale.set(1.08, 1, 0.73 * cd);
      this.spine.add(band);

      const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.16 * ww, 0.11, 0.04), greyMat);
      pocket.position.set(0, 0.12, 0.105 * cd);
      this.spine.add(pocket);

      const hood = new THREE.Mesh(new THREE.TorusGeometry(0.095 * sw, 0.036, 10, 24), navyMat);
      hood.rotation.x = Math.PI * 0.42;
      hood.position.set(0, 0.45, -0.04);
      this.spine.add(hood);

      const cordMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.7 });
      [-0.025, 0.025].forEach(cx => {
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.004, 0.13, 6), cordMat);
        cord.position.set(cx, 0.36, 0.12 * cd);
        this.spine.add(cord);
      });

      return { sleeveMat: navyMat, cuffColor: profile.outfitSecondary };
    }

    if (profile.outfitStyle === 'knit_offshoulder') {
      const knitMat = new THREE.MeshPhysicalMaterial({
        map: getKnitFabricTexture('#f4ebe2'),
        color: 0xfaf4ee,
        roughness: 0.85,
        sheen: 0.45,
        sheenColor: 0xffffff
      });

      const upperSkin = new THREE.Mesh(new THREE.CylinderGeometry(0.125 * sw, 0.14 * sw, 0.12, 20), this.skinMat);
      upperSkin.position.y = 0.41;
      upperSkin.scale.set(1.08, 1, 0.68 * cd);
      this.spine.add(upperSkin);

      const sweater = new THREE.Mesh(new THREE.CylinderGeometry(0.156 * sw, 0.126 * ww, 0.36, 22), knitMat);
      sweater.position.y = 0.21;
      sweater.scale.set(1.06, 1, 0.70 * cd);
      sweater.castShadow = true;
      this.spine.add(sweater);

      const foldCollar = new THREE.Mesh(new THREE.TorusGeometry(0.145 * sw, 0.026, 12, 32), knitMat);
      foldCollar.rotation.x = Math.PI * 0.5;
      foldCollar.scale.set(1.06, 0.72 * cd, 1);
      foldCollar.position.y = 0.38;
      this.spine.add(foldCollar);

      return { sleeveMat: knitMat, cuffColor: 0xf4ebe2 };
    }

    if (profile.outfitStyle === 'cargo_jacket') {
      const oliveMat = new THREE.MeshStandardMaterial({ color: profile.outfitPrimary, roughness: 0.86 });
      const henleyMat = new THREE.MeshStandardMaterial({ color: profile.outfitSecondary, roughness: 0.90 });

      const inner = new THREE.Mesh(new THREE.CylinderGeometry(0.165 * sw, 0.15 * ww, 0.45, 20), henleyMat);
      inner.position.y = 0.24;
      inner.scale.set(1.06, 1, 0.74 * cd);
      this.spine.add(inner);

      [-1, 1].forEach(side => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(0.145 * sw, 0.44, 0.19 * cd), oliveMat);
        panel.position.set(side * 0.105 * sw, 0.23, 0.005);
        panel.castShadow = true;
        this.spine.add(panel);

        const pocket = new THREE.Mesh(new THREE.BoxGeometry(0.068 * sw, 0.075, 0.022), oliveMat);
        pocket.position.set(side * 0.105 * sw, 0.30, 0.105 * cd);
        this.spine.add(pocket);
      });

      const backJacket = new THREE.Mesh(new THREE.BoxGeometry(0.26 * sw, 0.44, 0.08), oliveMat);
      backJacket.position.set(0, 0.23, -0.075 * cd);
      backJacket.castShadow = true;
      this.spine.add(backJacket);

      const collar = new THREE.Mesh(new THREE.TorusGeometry(0.092 * sw, 0.024, 8, 20, Math.PI * 1.4), oliveMat);
      collar.rotation.x = Math.PI * 0.5;
      collar.rotation.z = -Math.PI * 0.2;
      collar.position.set(0, 0.45, -0.01);
      this.spine.add(collar);

      return { sleeveMat: oliveMat, cuffColor: profile.outfitPrimary };
    }

    if (profile.outfitStyle === 'sport_track') {
      const whiteMat = new THREE.MeshPhysicalMaterial({ color: profile.outfitPrimary, roughness: 0.62, sheen: 0.25 });
      const orangeMat = new THREE.MeshStandardMaterial({ color: profile.outfitSecondary, roughness: 0.58 });
      const blackMat = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.65 });

      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.172 * sw, 0.145 * ww, 0.45, 22), whiteMat);
      torso.position.y = 0.24;
      torso.scale.set(1.08, 1, 0.72 * cd);
      torso.castShadow = true;
      this.spine.add(torso);

      const chestStripe = new THREE.Mesh(new THREE.BoxGeometry(0.34 * sw, 0.045, 0.23 * cd), orangeMat);
      chestStripe.position.set(0, 0.36, 0);
      const blackTrim = new THREE.Mesh(new THREE.BoxGeometry(0.345 * sw, 0.018, 0.232 * cd), blackMat);
      blackTrim.position.set(0, 0.33, 0);
      this.spine.add(chestStripe, blackTrim);

      const zipCollar = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.075, 0.055, 16), blackMat);
      zipCollar.position.set(0, 0.46, 0.01);
      this.spine.add(zipCollar);

      return { sleeveMat: whiteMat, cuffColor: 0x16181c };
    }

    // yellow_overalls (Child)
    const teeMat = new THREE.MeshStandardMaterial({
      map: getStripedTeeTexture('#7fd1b9'),
      roughness: 0.85
    });
    const overallMat = new THREE.MeshPhysicalMaterial({
      color: profile.outfitPrimary,
      roughness: 0.78,
      sheen: 0.2
    });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a84e, metalness: 0.85, roughness: 0.25 });

    const tee = new THREE.Mesh(new THREE.CylinderGeometry(0.155 * sw, 0.155 * ww, 0.42, 20), teeMat);
    tee.position.y = 0.23;
    tee.scale.set(1.05, 1, 0.74 * cd);
    tee.castShadow = true;
    this.spine.add(tee);

    const bib = new THREE.Mesh(new THREE.BoxGeometry(0.20 * ww, 0.24, 0.20 * cd), overallMat);
    bib.position.set(0, 0.16, 0.015);
    bib.castShadow = true;
    this.spine.add(bib);

    [-0.065 * sw, 0.065 * sw].forEach(sx => {
      const strap = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.20, 0.21 * cd), overallMat);
      strap.position.set(sx, 0.34, 0.0);
      const btn = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.01, 10), brassMat);
      btn.rotation.x = Math.PI / 2;
      btn.position.set(sx, 0.26, 0.112 * cd);
      this.spine.add(strap, btn);
    });

    return { sleeveMat: teeMat, cuffColor: 0xffffff };
  }

  _buildSculptedHead(profile) {
    const geo = new THREE.SphereGeometry(0.112, 96, 72);
    const pos = geo.attributes.position;

    for (let i = 0; i < pos.count; i++) {
      let x = pos.getX(i);
      let y = pos.getY(i);
      let z = pos.getZ(i);

      const nx = x / 0.112;
      const ny = y / 0.112;
      const nz = z / 0.112;

      if (profile.id === 'teen') {
        // Inverted angular trapezoid + forward-leaning pop-art shear
        y *= 1.22;
        const trap = 0.86 + ny * 0.26;
        x *= trap;
        if (ny < 0) {
          x *= 1.0 - Math.abs(ny) * 0.28;
          z *= 1.0 - Math.abs(ny) * 0.16;
        }
        // Crisp lateral bevelled cheek planes
        const absX = Math.abs(x);
        if (absX > 0.068 && z > -0.02) {
          z -= (absX - 0.068) * 0.38;
        }
        // Slight flat forehead plane + subtle asymmetric eye socket dips
        if (z > 0.05 && y > 0.045) {
          z = Math.min(z, 0.104 + (y - 0.045) * 0.10);
        }
        if (z > 0) {
          const dipL = Math.exp(-(((x + 0.038) ** 2) / 0.0005 + ((y - 0.022) ** 2) / 0.0004));
          const dipR = Math.exp(-(((x - 0.036) ** 2) / 0.0003 + ((y - 0.020) ** 2) / 0.0003));
          z -= dipL * 0.014 + dipR * 0.010;
        }
        // Forward-leaning pop silhouette
        z += y * 0.15;
      } else if (profile.id === 'woman') {
        // Elongated gallery ovoid sculpture
        y *= 1.32;
        x *= 0.88;
        z *= 0.96;
        if (ny < 0) {
          const t = Math.abs(ny);
          x *= 1.0 - t * 0.36;
          z *= 1.0 - t * 0.20;
        }
        // High sculpted cheekbone ridges + softly faceted cheek-to-jaw planes
        if (z > 0) {
          const ckL = Math.exp(-(((x + 0.056) ** 2) / 0.0005 + ((y - 0.004) ** 2) / 0.0004));
          const ckR = Math.exp(-(((x - 0.056) ** 2) / 0.0005 + ((y - 0.004) ** 2) / 0.0004));
          z += (ckL + ckR) * 0.015;
          if (Math.abs(x) > 0.058 && y < 0.01) {
            x = Math.sign(x) * (0.058 + (Math.abs(x) - 0.058) * 0.78);
          }
        }
      } else if (profile.id === 'man') {
        // Brutalist cubist rock monolith (superellipsoid box + crisp planar facets)
        const p = 4.2;
        const normP = Math.pow(Math.pow(Math.abs(nx), p) + Math.pow(Math.abs(ny), p) + Math.pow(Math.abs(nz), p), 1 / p) || 1;
        x = (nx / normP) * 0.114;
        y = (ny / normP) * 0.128;
        z = (nz / normP) * 0.106;

        // Broad square granite jaw
        if (y < 0) {
          x *= 1.05;
        }
        // Flat forehead slab & overhanging brow ledge
        if (z > 0.04 && y > 0.045) {
          z = Math.min(z, 0.102);
        }
        if (z > 0 && y > 0.028 && y < 0.048 && Math.abs(x) < 0.088) {
          z += 0.012;
        }
        // Deep rectangular eye-socket recess
        if (z > 0 && y >= -0.002 && y <= 0.032 && Math.abs(x) > 0.014 && Math.abs(x) < 0.068) {
          z -= 0.016;
        }
        // Angled cubist cheek facets
        if (Math.abs(x) > 0.072 && z > 0) {
          z -= (Math.abs(x) - 0.072) * 0.45;
        }
      } else if (profile.id === 'dark_youth') {
        // Tall slender avant-garde fashion sculpture with razor-sharp cheekbones
        y *= 1.28;
        x *= 0.90;
        z *= 0.98;
        if (ny < 0) {
          const t = Math.abs(ny);
          x *= 1.0 - t * 0.28;
          z *= 1.0 - t * 0.14;
        }
        if (z > 0) {
          // Razor-sharp geometric cheekbone ridges
          const ridgeL = Math.exp(-(((x + 0.064) ** 2) / 0.00028 + ((y - 0.004) ** 2) / 0.00025));
          const ridgeR = Math.exp(-(((x - 0.064) ** 2) / 0.00028 + ((y - 0.004) ** 2) / 0.00025));
          z += (ridgeL + ridgeR) * 0.022;
          x += (ridgeR - ridgeL) * 0.008;
          // Sculpted hollow lower cheeks
          const holL = Math.exp(-(((x + 0.048) ** 2) / 0.00035 + ((y + 0.034) ** 2) / 0.00045));
          const holR = Math.exp(-(((x - 0.048) ** 2) / 0.00035 + ((y + 0.034) ** 2) / 0.00045));
          z -= (holL + holR) * 0.010;
          // Avant-garde subtle plane asymmetry
          z += nx * 0.006;
        }
      } else {
        // Child: Squishy mochi / bottom-heavy teardrop silhouette
        y *= 1.04;
        const bottomSquish = y < 0.02 ? 1.0 + Math.sin(Math.min(1, Math.abs(y - 0.02) / 0.11) * Math.PI * 0.68) * 0.20 : 1.0 - (y - 0.02) * 1.1;
        x *= Math.max(0.84, bottomSquish);
        z *= y < 0.02 ? 1.08 : 0.96;
        if (y < -0.075) {
          y = -0.075 + (y + 0.075) * 0.45;
        }
      }

      pos.setXYZ(i, x, y, z);
    }

    geo.computeVertexNormals();

    const vCount = pos.count;
    this.headColorArr = new Float32Array(vCount * 3);
    this.headColorArr.fill(1.0);
    geo.setAttribute('color', new THREE.BufferAttribute(this.headColorArr, 3));

    this.baseHeadPos = new Float32Array(pos.array);
    this.baseHeadNorm = new Float32Array(geo.attributes.normal.array);

    this.headMesh = new THREE.Mesh(geo, this.skinMat);
    this.headMesh.castShadow = true;
    this.headMesh.receiveShadow = true;
    this.head.add(this.headMesh);
  }

  _buildAbstractFaceFeatures(profile) {
    const brushedTex = getBrushedMetalTexture();

    if (profile.id === 'teen') {
      // Frosted cyan-acrylic hexagonal ear plates with steel studs
      const earAcrylic = new THREE.MeshPhysicalMaterial({
        color: 0x00e5ff,
        roughness: 0.26,
        transmission: 0.22,
        transparent: true,
        opacity: 0.90,
        clearcoat: 0.85
      });
      const steelMat = new THREE.MeshStandardMaterial({
        color: 0xdbe3ec,
        metalness: 0.92,
        roughness: 0.24,
        roughnessMap: brushedTex
      });
      [-1, 1].forEach(side => {
        const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.012, 6), earAcrylic);
        ear.rotation.z = Math.PI / 2;
        ear.position.set(side * 0.114, 0.005, -0.006);
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.006, 10, 8), steelMat);
        stud.position.set(side * 0.121, 0.005, -0.006);
        this.head.add(ear, stud);
      });

      // Sharp floating zigzag polyline nose
      this.noseGroup = new THREE.Group();
      this.noseGroup.position.set(0, 0.004, 0.112);
      const seg1 = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.026, 0.012), steelMat);
      seg1.position.set(-0.003, 0.010, 0.004);
      seg1.rotation.z = -0.32;
      const seg2 = new THREE.Mesh(new THREE.BoxGeometry(0.007, 0.020, 0.016), steelMat);
      seg2.position.set(0.002, -0.008, 0.009);
      seg2.rotation.z = 0.42;
      const noseTip = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.016, 4), new THREE.MeshStandardMaterial({ color: 0xff5a52, roughness: 0.35 }));
      noseTip.rotation.x = Math.PI / 2;
      noseTip.position.set(0.004, -0.017, 0.016);
      this.noseGroup.add(seg1, seg2, noseTip);
      this.noseGroup.userData.basePos = this.noseGroup.position.clone();
      this.head.add(this.noseGroup);

      // Stubborn asymmetric tilted coral bar mouth
      this.mouthGroup = new THREE.Group();
      this.mouthGroup.position.set(0.004, -0.048, 0.098);
      this.mouthGroup.rotation.z = 0.11;
      const barMat = new THREE.MeshPhysicalMaterial({ color: 0xff5a52, roughness: 0.32, clearcoat: 0.4 });
      const bar = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.030, 6, 12), barMat);
      bar.rotation.z = Math.PI / 2;
      const smirk = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.014, 4), barMat);
      smirk.rotation.z = -0.8;
      smirk.position.set(0.018, 0.005, 0.002);
      this.mouthGroup.add(bar, smirk);
      this.mouthGroup.userData.basePos = this.mouthGroup.position.clone();
      this.mouthGroup.userData.baseRotZ = 0.11;
      this.head.add(this.mouthGroup);
    } else if (profile.id === 'woman') {
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf2d184,
        metalness: 0.94,
        roughness: 0.22,
        roughnessMap: brushedTex
      });
      // Minimalist brushed-gold ear cuffs
      [-1, 1].forEach(side => {
        const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.0042, 10, 24, Math.PI * 1.35), goldMat);
        cuff.rotation.y = side * Math.PI * 0.5;
        cuff.rotation.z = side * 0.35;
        cuff.position.set(side * 0.098, -0.006, -0.008);
        this.head.add(cuff);
      });

      // Teardrop sculptural nose ridge
      this.noseGroup = new THREE.Group();
      this.noseGroup.position.set(0, 0.002, 0.106);
      const dropMat = new THREE.MeshPhysicalMaterial({ color: 0xf8e3d9, roughness: 0.24, clearcoat: 0.65 });
      const drop = new THREE.Mesh(new THREE.ConeGeometry(0.011, 0.036, 20), dropMat);
      drop.rotation.x = 0.28;
      drop.scale.set(0.75, 1.0, 0.95);
      const goldBridge = new THREE.Mesh(new THREE.CylinderGeometry(0.0018, 0.0018, 0.034, 8), goldMat);
      goldBridge.position.set(0, 0.004, 0.008);
      goldBridge.rotation.x = -0.22;
      this.noseGroup.add(drop, goldBridge);
      this.noseGroup.userData.basePos = this.noseGroup.position.clone();
      this.head.add(this.noseGroup);

      // High-gloss glazed crimson ceramic bow lips
      this.mouthGroup = new THREE.Group();
      this.mouthGroup.position.set(0, -0.052, 0.094);
      const glazeLipMat = new THREE.MeshPhysicalMaterial({
        color: profile.lipColor,
        roughness: 0.05,
        clearcoat: 1.0,
        clearcoatRoughness: 0.04
      });
      const upperL = new THREE.Mesh(new THREE.SphereGeometry(0.0075, 14, 12), glazeLipMat);
      upperL.scale.set(1.5, 0.72, 0.8);
      upperL.position.set(-0.008, 0.003, 0.002);
      const upperR = upperL.clone();
      upperR.position.x = 0.008;
      const lower = new THREE.Mesh(new THREE.CapsuleGeometry(0.0055, 0.018, 8, 14), glazeLipMat);
      lower.rotation.z = Math.PI / 2;
      lower.position.set(0, -0.0035, 0.0015);
      this.mouthGroup.add(upperL, upperR, lower);
      this.mouthGroup.userData.basePos = this.mouthGroup.position.clone();
      this.mouthGroup.userData.baseRotZ = 0;
      this.head.add(this.mouthGroup);
    } else if (profile.id === 'man') {
      const basaltMat = new THREE.MeshStandardMaterial({
        color: 0x333034,
        roughness: 0.88,
        flatShading: true
      });
      const terracottaMat = new THREE.MeshStandardMaterial({
        color: 0x9c6248,
        roughness: 0.86,
        flatShading: true
      });

      // Brutalist trapezoid block ears
      [-1, 1].forEach(side => {
        const ear = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.046, 0.028), terracottaMat);
        ear.position.set(side * 0.118, 0.002, -0.006);
        ear.rotation.z = -side * 0.12;
        this.head.add(ear);
      });

      // Wide trapezoidal prism nose
      this.noseGroup = new THREE.Group();
      this.noseGroup.position.set(0, 0.002, 0.106);
      const prism = new THREE.Mesh(new THREE.CylinderGeometry(0.010, 0.022, 0.040, 4), terracottaMat);
      prism.rotation.y = Math.PI / 4;
      prism.rotation.x = 0.22;
      prism.scale.set(1.15, 1.0, 0.85);
      this.noseGroup.add(prism);
      this.noseGroup.userData.basePos = this.noseGroup.position.clone();
      this.head.add(this.noseGroup);

      // Minimalist horizontal mouth slot + stepped dark-charcoal geometric block beard (below y=-0.068)
      this.mouthGroup = new THREE.Group();
      this.mouthGroup.position.set(0, -0.044, 0.102);
      const slot = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.006, 0.010), new THREE.MeshStandardMaterial({ color: 0x1b191b, roughness: 0.9 }));
      this.mouthGroup.add(slot);
      this.mouthGroup.userData.basePos = this.mouthGroup.position.clone();
      this.mouthGroup.userData.baseRotZ = 0;
      this.head.add(this.mouthGroup);

      // Monolithic stepped block beard spanning lower chin without covering upper chin blemishes (y=-0.056)
      const beardMain = new THREE.Mesh(new THREE.BoxGeometry(0.152, 0.044, 0.115), basaltMat);
      beardMain.position.set(0, -0.096, 0.036);
      const beardFront = new THREE.Mesh(new THREE.BoxGeometry(0.110, 0.038, 0.052), basaltMat);
      beardFront.position.set(0, -0.094, 0.088);
      this.head.add(beardMain, beardFront);
    } else if (profile.id === 'dark_youth') {
      const chromeMat = new THREE.MeshStandardMaterial({
        color: 0xeaf0f6,
        metalness: 0.98,
        roughness: 0.06
      });
      const velvetPlumMat = new THREE.MeshPhysicalMaterial({
        color: profile.lipColor,
        roughness: 0.42,
        sheen: 0.72,
        sheenColor: 0xaa665e,
        clearcoat: 0.35
      });

      // Silver-rimmed diamond ear fins with hanging chrome bars
      [-1, 1].forEach(side => {
        const fin = new THREE.Mesh(new THREE.OctahedronGeometry(0.020, 0), chromeMat);
        fin.scale.set(0.32, 1.35, 0.75);
        fin.position.set(side * 0.104, -0.004, -0.006);
        const dropBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0025, 0.0025, 0.034, 8), chromeMat);
        dropBar.position.set(side * 0.108, -0.036, -0.006);
        this.head.add(fin, dropBar);
      });

      // Tall architectural high nose blade with chrome dorsal accent
      this.noseGroup = new THREE.Group();
      this.noseGroup.position.set(0, 0.004, 0.108);
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.044, 0.022), this.skinMat);
      blade.rotation.x = -0.18;
      const spineChrome = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.042, 0.005), chromeMat);
      spineChrome.position.set(0, 0.001, 0.012);
      spineChrome.rotation.x = -0.18;
      this.noseGroup.add(blade, spineChrome);
      this.noseGroup.userData.basePos = this.noseGroup.position.clone();
      this.head.add(this.noseGroup);

      // Full boldly sculpted geometric pillow lips
      this.mouthGroup = new THREE.Group();
      this.mouthGroup.position.set(0, -0.052, 0.098);
      const upLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0072, 0.026, 8, 14), velvetPlumMat);
      upLip.rotation.z = Math.PI / 2;
      upLip.position.set(0, 0.005, 0.002);
      const loLip = new THREE.Mesh(new THREE.CapsuleGeometry(0.0086, 0.024, 8, 14), velvetPlumMat);
      loLip.rotation.z = Math.PI / 2;
      loLip.position.set(0, -0.005, 0.002);
      this.mouthGroup.add(upLip, loLip);
      this.mouthGroup.userData.basePos = this.mouthGroup.position.clone();
      this.mouthGroup.userData.baseRotZ = 0;
      this.head.add(this.mouthGroup);
    } else {
      // Child: Cute chubby clay round disc ears
      [-1, 1].forEach(side => {
        const ear = new THREE.Mesh(new THREE.SphereGeometry(0.024, 16, 12), this.skinMat);
        ear.scale.set(0.45, 1.0, 0.85);
        ear.position.set(side * 0.118, -0.012, -0.008);
        this.head.add(ear);
      });

      // Tiny peach-terracotta dot nose
      this.noseGroup = new THREE.Group();
      this.noseGroup.position.set(0, -0.004, 0.118);
      const dotNose = new THREE.Mesh(
        new THREE.SphereGeometry(0.0085, 14, 12),
        new THREE.MeshPhysicalMaterial({ color: 0xf4a59a, roughness: 0.35, clearcoat: 0.4 })
      );
      dotNose.scale.set(1.15, 0.85, 0.85);
      this.noseGroup.add(dotNose);
      this.noseGroup.userData.basePos = this.noseGroup.position.clone();
      this.head.add(this.noseGroup);

      // Tiny "o"-ring mouth
      this.mouthGroup = new THREE.Group();
      this.mouthGroup.position.set(0, -0.036, 0.112);
      const oMat = new THREE.MeshPhysicalMaterial({ color: profile.lipColor, roughness: 0.28, clearcoat: 0.55 });
      const oRing = new THREE.Mesh(new THREE.TorusGeometry(0.0075, 0.0036, 12, 24), oMat);
      const oCenter = new THREE.Mesh(new THREE.CircleGeometry(0.006, 16), new THREE.MeshBasicMaterial({ color: 0x3b171b }));
      oCenter.position.z = -0.001;
      this.mouthGroup.add(oRing, oCenter);
      this.mouthGroup.userData.basePos = this.mouthGroup.position.clone();
      this.mouthGroup.userData.baseRotZ = 0;
      this.head.add(this.mouthGroup);

      // Exaggerated protruding hemisphere blush bumps on outer cheeks
      const blushMat = new THREE.MeshPhysicalMaterial({
        color: 0xff8f9c,
        roughness: 0.45,
        sheen: 0.55,
        sheenColor: 0xffd2d8
      });
      [-1, 1].forEach(side => {
        const blush = new THREE.Mesh(new THREE.SphereGeometry(0.024, 18, 14), blushMat);
        blush.scale.set(1.1, 0.82, 0.72);
        blush.position.set(side * 0.088, -0.022, 0.068);
        this.head.add(blush);
        this.cheekAccents.push({ mesh: blush, side, basePos: blush.position.clone(), baseScale: blush.scale.clone() });
      });
    }
  }

  _buildEyesAndBrows(profile) {
    const brushedTex = getBrushedMetalTexture();

    if (profile.id === 'teen') {
      // Asymmetric Pop Discs: Left large neon-cyan glowing disc, Right small electric-coral disc
      const bezelLMat = new THREE.MeshStandardMaterial({ color: 0xd9e1ea, metalness: 0.90, roughness: 0.25, roughnessMap: brushedTex });
      const discLMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00d0ff, emissiveIntensity: 0.65, roughness: 0.22 });
      const bezelRMat = new THREE.MeshStandardMaterial({ color: 0x16181e, roughness: 0.35, metalness: 0.4 });
      const discRMat = new THREE.MeshStandardMaterial({ color: 0xff5268, emissive: 0xff3b58, emissiveIntensity: 0.60, roughness: 0.22 });
      const pupilMat = new THREE.MeshBasicMaterial({ color: 0x0d1016 });

      const specs = [
        { side: -1, x: -0.038, y: 0.022, z: 0.094, r: 0.0195, bezel: bezelLMat, disc: discLMat, safeR: 0.028 },
        { side: 1, x: 0.036, y: 0.020, z: 0.094, r: 0.0135, bezel: bezelRMat, disc: discRMat, safeR: 0.022 }
      ];

      specs.forEach(s => {
        const grp = new THREE.Group();
        grp.position.set(s.x, s.y, s.z);
        const bezel = new THREE.Mesh(new THREE.TorusGeometry(s.r, 0.0028, 10, 28), s.bezel);
        const disc = new THREE.Mesh(new THREE.CylinderGeometry(s.r * 0.92, s.r * 0.92, 0.005, 24), s.disc);
        disc.rotation.x = Math.PI / 2;
        const pupil = new THREE.Mesh(new THREE.SphereGeometry(s.r * 0.36, 12, 10), pupilMat);
        pupil.scale.z = 0.4;
        pupil.position.set(s.side * -0.002, 0.001, 0.003);
        grp.add(bezel, disc, pupil);
        this.head.add(grp);

        this.eyeZones.push({ x: s.x, y: s.y, r: s.safeR });
        this.abstractEyes.push({
          group: grp,
          glowMat: s.disc,
          baseGlow: s.disc.emissiveIntensity,
          side: s.side,
          basePos: grp.position.clone(),
          baseScale: grp.scale.clone()
        });
      });

      // Sharp triangular wedge brows
      const browMat = new THREE.MeshStandardMaterial({ color: 0x1a1c24, roughness: 0.45 });
      [-1, 1].forEach(side => {
        const brow = new THREE.Mesh(new THREE.ConeGeometry(0.0065, 0.036, 3), browMat);
        const rz = Math.PI / 2 - side * 0.16;
        brow.rotation.z = rz;
        brow.position.set(side * 0.037, 0.048, 0.102);
        this.head.add(brow);
        this.eyebrows.push({ mesh: brow, side, basePos: brow.position.clone(), baseRotZ: rz, baseScale: brow.scale.clone() });
      });
    } else if (profile.id === 'woman') {
      // Ultra-thin brushed-gold metallic lash arcs
      const goldMat = new THREE.MeshStandardMaterial({
        color: 0xf4d58d,
        metalness: 0.96,
        roughness: 0.18,
        roughnessMap: brushedTex
      });
      [-1, 1].forEach(side => {
        const grp = new THREE.Group();
        grp.position.set(side * 0.032, 0.020, 0.092);

        const arc = new THREE.Mesh(new THREE.TorusGeometry(0.014, 0.0018, 8, 24, Math.PI * 0.92), goldMat);
        arc.rotation.z = Math.PI * 0.04;
        grp.add(arc);

        [-0.35, 0, 0.35].forEach((ang, idx) => {
          const lash = new THREE.Mesh(new THREE.CylinderGeometry(0.0007, 0.0012, 0.0085, 6), goldMat);
          lash.position.set(Math.sin(ang) * 0.015, Math.cos(ang) * 0.015 + 0.002, 0.001);
          lash.rotation.z = -ang - side * 0.12;
          if (idx === 2 && side === 1) lash.position.x += 0.001;
          grp.add(lash);
        });

        this.head.add(grp);
        this.eyeZones.push({ x: side * 0.032, y: 0.020, r: 0.023 });
        this.abstractEyes.push({
          group: grp,
          glowMat: null,
          baseGlow: 0,
          side,
          basePos: grp.position.clone(),
          baseScale: grp.scale.clone()
        });

        // Razor-thin floating gold wire brow arcs
        const brow = new THREE.Mesh(new THREE.TorusGeometry(0.022, 0.0015, 6, 20, Math.PI * 0.55), goldMat);
        const rz = Math.PI * 0.22 - side * 0.08;
        brow.rotation.z = rz;
        brow.position.set(side * 0.032, 0.034, 0.098);
        this.head.add(brow);
        this.eyebrows.push({ mesh: brow, side, basePos: brow.position.clone(), baseRotZ: rz, baseScale: brow.scale.clone() });
      });
    } else if (profile.id === 'man') {
      // Deeply recessed rectangular eye socket frames + glowing amber-bronze narrow slits
      const frameMat = new THREE.MeshStandardMaterial({ color: 0x262426, roughness: 0.85, flatShading: true });
      const slitMat = new THREE.MeshStandardMaterial({ color: 0xe69c4c, emissive: 0xd97d2a, emissiveIntensity: 0.42, roughness: 0.3 });
      const browMat = new THREE.MeshStandardMaterial({ color: 0x221f20, roughness: 0.88, flatShading: true });

      [-1, 1].forEach(side => {
        const grp = new THREE.Group();
        grp.position.set(side * 0.038, 0.016, 0.088);

        const socket = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.018, 0.014), frameMat);
        const slit = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.0045, 0.006), slitMat);
        slit.position.z = 0.006;
        grp.add(socket, slit);
        this.head.add(grp);

        this.eyeZones.push({ x: side * 0.038, y: 0.016, r: 0.025 });
        this.abstractEyes.push({
          group: grp,
          glowMat: slitMat,
          baseGlow: 0.42,
          side,
          basePos: grp.position.clone(),
          baseScale: grp.scale.clone()
        });

        // Heavy brutalist stone-slab brow blocks
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.038, 0.012, 0.018), browMat);
        const rz = -side * 0.10;
        brow.rotation.z = rz;
        brow.position.set(side * 0.038, 0.036, 0.102);
        this.head.add(brow);
        this.eyebrows.push({ mesh: brow, side, basePos: brow.position.clone(), baseRotZ: rz, baseScale: brow.scale.clone() });
      });
    } else if (profile.id === 'dark_youth') {
      // Mirror-silver narrow diamond-slit eyes
      const mirrorMat = new THREE.MeshStandardMaterial({
        color: 0xf4f8fc,
        metalness: 0.99,
        roughness: 0.04,
        emissive: 0x3b4858,
        emissiveIntensity: 0.25
      });
      const darkRimMat = new THREE.MeshStandardMaterial({ color: 0x161416, roughness: 0.5 });

      [-1, 1].forEach(side => {
        const grp = new THREE.Group();
        grp.position.set(side * 0.034, 0.022, 0.094);
        grp.rotation.z = side * 0.12;

        const frame = new THREE.Mesh(new THREE.OctahedronGeometry(0.016, 0), darkRimMat);
        frame.scale.set(1.35, 0.38, 0.4);
        const slit = new THREE.Mesh(new THREE.OctahedronGeometry(0.0135, 0), mirrorMat);
        slit.scale.set(1.32, 0.28, 0.45);
        slit.position.z = 0.002;
        grp.add(frame, slit);
        this.head.add(grp);

        this.eyeZones.push({ x: side * 0.034, y: 0.022, r: 0.023 });
        this.abstractEyes.push({
          group: grp,
          glowMat: mirrorMat,
          baseGlow: 0.25,
          side,
          basePos: grp.position.clone(),
          baseScale: grp.scale.clone()
        });

        // Knife-edge brushed-silver brow blades
        const brow = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.004, 0.008), mirrorMat);
        const rz = side * 0.14;
        brow.rotation.z = rz;
        brow.position.set(side * 0.035, 0.040, 0.100);
        this.head.add(brow);
        this.eyebrows.push({ mesh: brow, side, basePos: brow.position.clone(), baseRotZ: rz, baseScale: brow.scale.clone() });
      });
    } else {
      // Child: Two glossy jet-black vinyl button eyes with dual white catchlight beads
      const buttonMat = new THREE.MeshPhysicalMaterial({
        color: 0x101114,
        roughness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.03
      });
      const glintMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
      const browMat = new THREE.MeshStandardMaterial({ color: profile.hairColor, roughness: 0.65 });

      [-1, 1].forEach(side => {
        const grp = new THREE.Group();
        grp.position.set(side * 0.042, 0.008, 0.104);

        const btn = new THREE.Mesh(new THREE.SphereGeometry(0.0155, 20, 16), buttonMat);
        btn.scale.z = 0.62;
        const g1 = new THREE.Mesh(new THREE.SphereGeometry(0.0042, 10, 8), glintMat);
        g1.position.set(-0.004, 0.005, 0.0085);
        const g2 = new THREE.Mesh(new THREE.SphereGeometry(0.0022, 8, 6), glintMat);
        g2.position.set(0.004, -0.003, 0.0085);
        grp.add(btn, g1, g2);
        this.head.add(grp);

        this.eyeZones.push({ x: side * 0.042, y: 0.008, r: 0.025 });
        this.abstractEyes.push({
          group: grp,
          glowMat: null,
          baseGlow: 0,
          side,
          basePos: grp.position.clone(),
          baseScale: grp.scale.clone()
        });

        const brow = new THREE.Mesh(new THREE.CapsuleGeometry(0.0034, 0.015, 6, 8), browMat);
        const rz = Math.PI / 2 - side * 0.10;
        brow.rotation.z = rz;
        brow.position.set(side * 0.042, 0.030, 0.106);
        this.head.add(brow);
        this.eyebrows.push({ mesh: brow, side, basePos: brow.position.clone(), baseRotZ: rz, baseScale: brow.scale.clone() });
      });
    }
  }

  _buildBaseSkullCap(hairMat, minFrontY = 0.088, yScale = 1.18) {
    const hairGeo = new THREE.SphereGeometry(0.116, 42, 32);
    const hPos = hairGeo.attributes.position;
    for (let i = 0; i < hPos.count; i++) {
      let x = hPos.getX(i);
      let y = hPos.getY(i) * yScale;
      let z = hPos.getZ(i);

      if (z > -0.01) {
        const limitY = minFrontY - Math.abs(x) * 0.15;
        if (y < limitY) {
          z = Math.min(z, -0.024 - (limitY - y) * 0.38);
          y = Math.max(y, -0.052);
        }
      }
      hPos.setXYZ(i, x * 1.01, y + 0.006, z - 0.010);
    }
    hairGeo.computeVertexNormals();
    const mesh = new THREE.Mesh(hairGeo, hairMat);
    mesh.castShadow = true;
    this.head.add(mesh);
    return mesh;
  }

  _registerFloatingPart(mesh, opts = {}) {
    this.floatingParts.push({
      mesh,
      basePos: mesh.position.clone(),
      baseRot: mesh.rotation.clone(),
      baseScale: mesh.scale.clone(),
      hoverAmp: opts.hoverAmp ?? 0.0035,
      hoverSpeed: opts.hoverSpeed ?? 1.8,
      phase: opts.phase ?? Math.random() * Math.PI * 2,
      bounceDir: (opts.bounceDir || new THREE.Vector3(0, 1, 0)).clone().normalize(),
      bounceAmp: opts.bounceAmp ?? 0.026,
      rotKick: opts.rotKick ?? 0.25
    });
  }

  _buildHairstyle(profile) {
    const brushedTex = getBrushedMetalTexture();

    if (profile.hairStyle === 'pop_shards') {
      const obsMat = new THREE.MeshStandardMaterial({ color: 0x181a24, roughness: 0.42, flatShading: true });
      const cobaltMat = new THREE.MeshStandardMaterial({ color: 0x2654c8, metalness: 0.72, roughness: 0.24, roughnessMap: brushedTex });
      const limeAcrylic = new THREE.MeshPhysicalMaterial({
        color: 0xb8ff3c,
        emissive: 0x55a810,
        emissiveIntensity: 0.32,
        roughness: 0.20,
        clearcoat: 0.8
      });

      this._buildBaseSkullCap(obsMat, 0.088, 1.22);

      // 18 floating jagged triangular pyramids & lightning shards
      const mats = [obsMat, cobaltMat, limeAcrylic];
      for (let i = 0; i < 18; i++) {
        const ang = (i / 18) * Math.PI * 2 + (i % 2) * 0.14;
        const ring = 0.032 + (i % 3) * 0.028;
        const h = 0.055 + (i % 4) * 0.018;
        const shard = new THREE.Mesh(new THREE.ConeGeometry(0.016 + (i % 2) * 0.006, h, 3), mats[i % 3]);
        const px = Math.cos(ang) * ring;
        const py = 0.156 - (i % 3) * 0.012;
        const pz = -0.005 + Math.sin(ang) * ring * 0.82;
        shard.position.set(px, py, pz);
        shard.rotation.set(0.25 + Math.sin(ang) * 0.42, ang, -Math.cos(ang) * 0.48);
        shard.castShadow = true;
        this.head.add(shard);

        this._registerFloatingPart(shard, {
          hoverAmp: 0.0045,
          hoverSpeed: 2.4 + (i % 3) * 0.4,
          phase: i * 0.5,
          bounceDir: new THREE.Vector3(Math.cos(ang) * 0.45, 1.0, Math.sin(ang) * 0.45),
          bounceAmp: 0.032,
          rotKick: 0.42
        });
      }
    } else if (profile.hairStyle === 'mobius_ribbons') {
      const darkCeramic = new THREE.MeshPhysicalMaterial({ color: 0x281e1c, roughness: 0.28, clearcoat: 0.55 });
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xf0d28c, metalness: 0.92, roughness: 0.22, roughnessMap: brushedTex });

      this._buildBaseSkullCap(darkCeramic, 0.084, 1.28);

      // Sweeping ribbon bands
      [-1, 1].forEach(side => {
        const ribbon = new THREE.Mesh(new THREE.TorusGeometry(0.088, 0.012, 8, 32, Math.PI * 0.85), darkCeramic);
        ribbon.rotation.y = side * Math.PI * 0.42;
        ribbon.rotation.x = 0.35;
        ribbon.position.set(side * 0.025, 0.072, -0.012);
        this.head.add(ribbon);
      });

      // Mobius-twist / figure-8 ribbon bun on upper back crown
      const bunGrp = new THREE.Group();
      bunGrp.position.set(0, 0.168, -0.048);
      const loop1 = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.012, 12, 36), darkCeramic);
      loop1.rotation.set(0.55, 0.35, 0.25);
      const loop2 = new THREE.Mesh(new THREE.TorusGeometry(0.038, 0.008, 10, 32), goldMat);
      loop2.rotation.set(-0.45, -0.40, 0.65);
      bunGrp.add(loop1, loop2);
      this.head.add(bunGrp);

      this._registerFloatingPart(bunGrp, {
        hoverAmp: 0.0032,
        hoverSpeed: 1.5,
        bounceDir: new THREE.Vector3(0, 1, -0.2),
        bounceAmp: 0.028,
        rotKick: 0.35
      });
    } else if (profile.hairStyle === 'stepped_monolith') {
      // Brutalist stepped architectural top monolith slabs
      const slabMat = new THREE.MeshStandardMaterial({ color: 0x242224, roughness: 0.88, flatShading: true });
      const slateMat = new THREE.MeshStandardMaterial({ color: 0x383438, roughness: 0.84, flatShading: true });

      const tiers = [
        { w: 0.20, h: 0.026, d: 0.19, y: 0.128, z: -0.010, mat: slabMat, bounce: 0.012 },
        { w: 0.16, h: 0.024, d: 0.15, y: 0.152, z: -0.014, mat: slateMat, bounce: 0.022 },
        { w: 0.11, h: 0.022, d: 0.11, y: 0.174, z: -0.018, mat: slabMat, bounce: 0.032 }
      ];
      tiers.forEach((t, idx) => {
        const slab = new THREE.Mesh(new THREE.BoxGeometry(t.w, t.h, t.d), t.mat);
        slab.position.set(0, t.y, t.z);
        slab.castShadow = true;
        this.head.add(slab);
        if (idx > 0) {
          this._registerFloatingPart(slab, {
            hoverAmp: 0.0012,
            hoverSpeed: 1.2,
            phase: idx * 0.7,
            bounceDir: new THREE.Vector3(0, 1, 0),
            bounceAmp: t.bounce,
            rotKick: 0.08
          });
        }
      });
    } else if (profile.hairStyle === 'totem_cylinders') {
      const matteCarbon = new THREE.MeshStandardMaterial({ color: 0x16171c, roughness: 0.52 });
      const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe6edf5, metalness: 0.96, roughness: 0.12 });

      this._buildBaseSkullCap(matteCarbon, 0.092, 1.24);

      // 24 neatly arrayed radiating totem cylinders
      for (let i = 0; i < 24; i++) {
        const layer = Math.floor(i / 8);
        const ang = ((i % 8) / 8) * Math.PI * 2 + layer * 0.39;
        const rad = 0.028 + layer * 0.028;

        const grp = new THREE.Group();
        grp.position.set(Math.cos(ang) * rad, 0.148 - layer * 0.012, -0.012 + Math.sin(ang) * rad * 0.85);
        grp.rotation.set(Math.sin(ang) * 0.42, 0, -Math.cos(ang) * 0.42);

        const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0085, 0.0095, 0.044, 10), matteCarbon);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.0092, 0.0092, 0.007, 10), chromeMat);
        cap.position.y = 0.022;
        grp.add(rod, cap);
        rod.castShadow = true;
        this.head.add(grp);

        this._registerFloatingPart(grp, {
          hoverAmp: 0.0022,
          hoverSpeed: 1.7 + layer * 0.3,
          phase: i * 0.3,
          bounceDir: new THREE.Vector3(Math.cos(ang) * 0.55, 0.9, Math.sin(ang) * 0.55),
          bounceAmp: 0.028,
          rotKick: 0.30
        });
      }
    } else {
      // Child: Cocoa clay base + tilted bright canary-yellow geometric disc-beret + sculptural leaf fin
      const cocoaMat = new THREE.MeshPhysicalMaterial({ color: profile.hairColor, roughness: 0.58, sheen: 0.3 });
      this._buildBaseSkullCap(cocoaMat, 0.072, 1.04);

      const yellowMat = new THREE.MeshPhysicalMaterial({ color: 0xf7cf36, roughness: 0.32, clearcoat: 0.45 });
      const mintMat = new THREE.MeshPhysicalMaterial({ color: 0x7fd1b9, roughness: 0.35, clearcoat: 0.4 });

      const hatGrp = new THREE.Group();
      hatGrp.position.set(0.012, 0.118, -0.012);
      hatGrp.rotation.set(-0.18, 0.12, -0.24);

      const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.092, 0.088, 0.020, 28), yellowMat);
      disc.castShadow = true;
      const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.028, 0.072, 4), yellowMat);
      leaf.scale.set(0.45, 1.0, 1.25);
      leaf.position.set(0.014, 0.038, 0);
      leaf.rotation.z = -0.35;
      const pin = new THREE.Mesh(new THREE.SphereGeometry(0.012, 12, 10), mintMat);
      pin.position.set(-0.026, 0.014, 0.036);
      hatGrp.add(disc, leaf, pin);
      this.head.add(hatGrp);

      this._registerFloatingPart(hatGrp, {
        hoverAmp: 0.0028,
        hoverSpeed: 2.1,
        bounceDir: new THREE.Vector3(0.15, 1.0, 0.05),
        bounceAmp: 0.036,
        rotKick: 0.48
      });
    }
  }

  _buildAccessories(profile, body) {
    if (profile.accessoryStyle === 'headphones') {
      const hpMat = new THREE.MeshStandardMaterial({ color: 0x181a1e, roughness: 0.38, metalness: 0.35 });
      const padMat = new THREE.MeshStandardMaterial({ color: 0x2a2d33, roughness: 0.72 });
      const neonMat = new THREE.MeshStandardMaterial({ color: 0x00e5ff, emissive: 0x00c8ff, emissiveIntensity: 0.5 });

      const band = new THREE.Mesh(new THREE.TorusGeometry(0.088 * body.neckRadius, 0.012, 10, 24, Math.PI * 1.4), hpMat);
      band.rotation.x = Math.PI * 0.45;
      band.rotation.z = -Math.PI * 0.2;
      band.position.set(0, 0.46, 0.01);
      this.spine.add(band);

      [-1, 1].forEach(side => {
        const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.020, 14), padMat);
        cup.rotation.z = Math.PI / 2;
        cup.position.set(side * 0.082, 0.43, 0.068);
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0025, 8, 20), neonMat);
        rim.rotation.y = Math.PI / 2;
        rim.position.set(side * 0.092, 0.43, 0.068);
        this.spine.add(cup, rim);
      });
    } else if (profile.accessoryStyle === 'gold_jewelry') {
      const goldMat = new THREE.MeshStandardMaterial({ color: 0xf2d184, metalness: 0.94, roughness: 0.18 });
      const pearlMat = new THREE.MeshPhysicalMaterial({ color: 0xfffaf4, roughness: 0.12, clearcoat: 0.95 });

      // Floating luminous pearl orb earrings suspended beneath each ear
      [-1, 1].forEach((side, idx) => {
        const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.012, 16, 14), pearlMat);
        pearl.position.set(side * 0.104, -0.042, -0.006);
        this.head.add(pearl);
        this._registerFloatingPart(pearl, {
          hoverAmp: 0.0038,
          hoverSpeed: 2.0,
          phase: idx * Math.PI,
          bounceDir: new THREE.Vector3(side * 0.3, 1.0, 0),
          bounceAmp: 0.022,
          rotKick: 0.15
        });
      });

      const chain = new THREE.Mesh(new THREE.TorusGeometry(0.068 * body.neckRadius, 0.0025, 8, 28), goldMat);
      chain.rotation.x = Math.PI * 0.48;
      chain.position.set(0, 0.445, 0.025);
      const pendant = new THREE.Mesh(new THREE.SphereGeometry(0.007, 10, 10), pearlMat);
      pendant.position.set(0, 0.422, 0.088);
      this.spine.add(chain, pendant);
    } else if (profile.accessoryStyle === 'watch_strap') {
      const watchMat = new THREE.MeshStandardMaterial({ color: 0x1a1c20, metalness: 0.55, roughness: 0.32 });
      const watch = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.022, 14), watchMat);
      watch.position.set(0, -0.19, 0);
      this.leftArm.elbow.add(watch);
    } else if (profile.accessoryStyle === 'silver_chain') {
      const silverMat = new THREE.MeshStandardMaterial({ color: 0xe6ecf2, metalness: 0.96, roughness: 0.12 });
      const cuban = new THREE.Mesh(new THREE.TorusGeometry(0.078 * body.neckRadius, 0.0055, 10, 28), silverMat);
      cuban.rotation.x = Math.PI * 0.48;
      cuban.position.set(0, 0.452, 0.025);
      this.spine.add(cuban);
    }
  }

  _buildFacialZoneMarkers() {
    this.headMesh.updateMatrixWorld(true);
    const localRay = new THREE.Raycaster();
    const invHeadMat = new THREE.Matrix4().copy(this.headMesh.matrixWorld).invert();
    const tmpWorldOrigin = new THREE.Vector3();
    const tmpWorldDir = new THREE.Vector3();

    FACIAL_ZONES.forEach(z => {
      let localPos = new THREE.Vector3(...z.localPos);
      let localNorm = new THREE.Vector3(...z.localNormal).normalize();

      // Raycast from front (+Z = 0.25) onto the character's sculpted abstract headMesh
      const originLocal = new THREE.Vector3(z.localPos[0], z.localPos[1], 0.25);
      const targetLocal = new THREE.Vector3(z.localPos[0] * 0.25, z.localPos[1] * 0.25, -0.02);
      const dirLocal = targetLocal.sub(originLocal).normalize();

      tmpWorldOrigin.copy(originLocal).applyMatrix4(this.headMesh.matrixWorld);
      tmpWorldDir.copy(dirLocal).transformDirection(this.headMesh.matrixWorld).normalize();
      localRay.set(tmpWorldOrigin, tmpWorldDir);

      const hits = localRay.intersectObject(this.headMesh, false);
      if (hits.length > 0) {
        localPos = hits[0].point.clone().applyMatrix4(invHeadMat);
        const nMat = new THREE.Matrix3().getNormalMatrix(invHeadMat);
        localNorm = hits[0].face.normal.clone().applyMatrix3(nMat).normalize();
      }

      const anchor = new THREE.Object3D();
      anchor.position.copy(localPos);
      anchor.userData.localNormal = localNorm;
      this.head.add(anchor);
      this.zoneAnchors.set(z.id, anchor);

      const ringGeo = new THREE.RingGeometry(0.014, 0.019, 28);
      const ringMat = new THREE.MeshBasicMaterial({
        color: 0xf0c28b,
        transparent: true,
        opacity: 0.0,
        side: THREE.DoubleSide,
        depthTest: false
      });
      const ring = new THREE.Mesh(ringGeo, ringMat);
      ring.position.copy(localPos).addScaledVector(localNorm, 0.012);
      ring.lookAt(
        ring.position.x + localNorm.x,
        ring.position.y + localNorm.y,
        ring.position.z + localNorm.z
      );
      ring.userData.zoneId = z.id;
      ring.renderOrder = 10;

      const hitMesh = new THREE.Mesh(
        new THREE.SphereGeometry(0.032, 10, 8),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitMesh.userData.zoneId = z.id;
      ring.add(hitMesh);

      this.head.add(ring);
      this.zoneMeshes.set(z.id, { ring, hitMesh, mat: ringMat });
    });
  }

  _buildArm(side, body, sleeveMat, cuffColor) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * (0.205 * body.shoulderWidth), 0.41, 0);

    const isShortSleeve = this.profile.outfitStyle === 'yellow_overalls';
    const upperArm = new THREE.Mesh(new THREE.CapsuleGeometry(0.042 * body.shoulderWidth, 0.22, 8, 12), sleeveMat);
    upperArm.position.y = -0.13;
    upperArm.castShadow = true;
    shoulder.add(upperArm);

    const elbow = new THREE.Group();
    elbow.position.set(0, -0.26, 0);
    shoulder.add(elbow);

    const foreMat = (this.profile.outfitStyle === 'knit_offshoulder' || isShortSleeve)
      ? this.skinMat
      : new THREE.MeshStandardMaterial({ color: cuffColor, roughness: 0.82 });

    const forearm = new THREE.Mesh(new THREE.CapsuleGeometry(0.034 * body.shoulderWidth, 0.20, 8, 12), foreMat);
    forearm.position.y = -0.12;
    forearm.castShadow = true;
    elbow.add(forearm);

    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.035, 12, 10), this.skinMat);
    hand.scale.set(0.85, 1.25, 0.55);
    hand.position.y = -0.24;
    elbow.add(hand);

    return { shoulder, elbow };
  }

  _buildLeg(side, body, trouserMat, slipperMat) {
    const hip = new THREE.Group();
    hip.position.set(side * (0.095 * body.waistWidth), -0.02, 0);

    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.058 * body.waistWidth, 0.34, 8, 14), trouserMat);
    thigh.position.y = -0.20;
    thigh.castShadow = true;
    hip.add(thigh);

    const knee = new THREE.Group();
    knee.position.set(0, -0.41, 0);
    hip.add(knee);

    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.046 * body.waistWidth, 0.34, 8, 14), trouserMat);
    shin.position.y = -0.20;
    shin.castShadow = true;
    knee.add(shin);

    const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.040, 0.11, 8, 12), slipperMat);
    foot.rotation.x = Math.PI / 2;
    foot.position.set(0, -0.42, 0.05);
    foot.castShadow = true;
    knee.add(foot);

    return { hip, knee };
  }

  setProfile(profile) {
    this._buildRig(profile);
  }

  setInspectZonesVisible(visible, hoveredZoneId = null) {
    this._inspectMode = visible;
    this._hoveredZone = hoveredZoneId;
    this.zoneMeshes.forEach((entry, id) => {
      const isHover = id === hoveredZoneId;
      entry.mat.opacity = visible ? (isHover ? 0.92 : 0.45) : 0.0;
      entry.ring.scale.setScalar(isHover ? 1.28 : 1.0);
    });
  }

  getZoneHitTargets() {
    const list = [];
    this.zoneMeshes.forEach(entry => list.push(entry.hitMesh));
    return list;
  }

  getHeadWorldPosition(out = new THREE.Vector3()) {
    this.head.getWorldPosition(out);
    return out;
  }

  isInsideEyeZoneWorld(worldPos) {
    if (!this.head) return false;
    this.head.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.head.matrixWorld).invert();
    const localP = worldPos.clone().applyMatrix4(inv);
    if (localP.z <= 0.04) return false;

    for (const ez of this.eyeZones) {
      if (Math.hypot(localP.x - ez.x, localP.y - ez.y) < ez.r) return true;
    }
    return false;
  }

  clampOutsideEyesWorld(worldPos, outPos = new THREE.Vector3()) {
    outPos.copy(worldPos);
    if (!this.head) return outPos;
    this.head.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.head.matrixWorld).invert();
    const localP = worldPos.clone().applyMatrix4(inv);
    if (localP.z <= 0.04) return outPos;

    for (const ez of this.eyeZones) {
      const safeR = ez.r + 0.002;
      const dx = localP.x - ez.x;
      const dy = localP.y - ez.y;
      const dist = Math.hypot(dx, dy);
      if (dist < safeR) {
        const ang = dist > 1e-5 ? Math.atan2(dy, dx) : -Math.PI * 0.5;
        localP.x = ez.x + Math.cos(ang) * safeR;
        localP.y = ez.y + Math.sin(ang) * safeR;
      }
    }

    outPos.copy(localP).applyMatrix4(this.head.matrixWorld);
    return outPos;
  }

  getZoneWorldInfo(zoneId) {
    const anchor = this.zoneAnchors.get(zoneId);
    if (!anchor) return null;
    const pos = new THREE.Vector3();
    anchor.getWorldPosition(pos);
    const quat = new THREE.Quaternion();
    this.head.getWorldQuaternion(quat);
    const normal = anchor.userData.localNormal.clone().applyQuaternion(quat).normalize();
    return { pos, normal };
  }

  setWalkPose(phase, speed = 1) {
    const g = this.profile.gait;
    const strideMul = g === 'bouncy' ? 1.25 : g === 'graceful' ? 0.85 : g === 'heavy' ? 0.92 : 1.0;
    const bounceMul = g === 'bouncy' ? 0.055 : g === 'swagger' ? 0.034 : 0.024;
    const swing = Math.sin(phase) * 0.44 * strideMul * speed;

    this.pelvis.position.y = 0.90 + Math.abs(Math.cos(phase)) * bounceMul * speed;
    this.spine.rotation.x = (g === 'heavy' ? 0.07 : 0.03) * speed;
    this.spine.rotation.z = g === 'swagger' ? Math.sin(phase) * 0.04 * speed : 0;

    this.leftLeg.hip.rotation.x = swing;
    this.rightLeg.hip.rotation.x = -swing;
    this.leftLeg.knee.rotation.x = Math.max(0, -swing * 0.75);
    this.rightLeg.knee.rotation.x = Math.max(0, swing * 0.75);

    const armSwing = g === 'bouncy' ? 0.85 : 0.6;
    this.leftArm.shoulder.rotation.set(-swing * armSwing, 0, 0.12);
    this.rightArm.shoulder.rotation.set(swing * armSwing, 0, -0.12);
    this.leftArm.elbow.rotation.x = g === 'graceful' ? -0.38 : -0.25;
    this.rightArm.elbow.rotation.x = g === 'graceful' ? -0.38 : -0.25;
  }

  setSitPose(sitT) {
    const k = Math.max(0, Math.min(1, sitT));
    const targetSeatedPelvisLocal = 0.54 / this.profile.body.heightScale;
    this.pelvis.position.y = THREE.MathUtils.lerp(0.90, targetSeatedPelvisLocal, k);
    this.spine.rotation.x = -k * 0.14;
    this.spine.rotation.z = 0;

    this.leftLeg.hip.rotation.x = -k * 1.48;
    this.rightLeg.hip.rotation.x = -k * 1.48;
    this.leftLeg.knee.rotation.x = k * 1.42;
    this.rightLeg.knee.rotation.x = k * 1.42;

    this.leftArm.shoulder.rotation.set(-k * 0.35, 0, 0.22);
    this.rightArm.shoulder.rotation.set(-k * 0.35, 0, -0.22);
    this.leftArm.elbow.rotation.x = -k * 0.75;
    this.rightArm.elbow.rotation.x = -k * 0.75;
  }

  setReclinePose(reclineT) {
    const k = Math.max(0, Math.min(1, reclineT));
    const baseSeat = 0.54 / this.profile.body.heightScale;
    this.pelvis.position.y = baseSeat - k * 0.02;
    this.spine.rotation.x = -0.14 - k * 0.74;

    this.leftLeg.hip.rotation.x = -1.48 + k * 0.52;
    this.rightLeg.hip.rotation.x = -1.48 + k * 0.52;
    this.leftLeg.knee.rotation.x = 1.42 - k * 0.92;
    this.rightLeg.knee.rotation.x = 1.42 - k * 0.92;

    this.leftArm.shoulder.rotation.set(-0.35 + k * 0.35, 0, 0.24);
    this.rightArm.shoulder.rotation.set(-0.35 + k * 0.35, 0, -0.24);
    this.leftArm.elbow.rotation.x = -0.75 + k * 0.25;
    this.rightArm.elbow.rotation.x = -0.75 + k * 0.25;
  }

  applyMicroAnimation(
    breathPhase,
    blinkAmt,
    headYaw,
    headPitch,
    smileAmt,
    browLift,
    browFurrow = 0,
    eyeSquint = 0,
    flinchOffset = 0,
    fx = null
  ) {
    const p = fx ? fx.pressure : 0;
    const sx = fx ? fx.squeezeX : 0;
    const sy = fx ? fx.squeezeY : 0;
    const popBounce = fx ? fx.popBounce : 0;
    const popBurst = fx ? fx.popBurst : 0;
    const t = fx ? fx.time : breathPhase;

    // 1. Chest breathing
    const breath = Math.sin(breathPhase) * 0.014;
    this.spine.scale.set(1 + breath * 0.5, 1, 1 + breath);

    // 2. Exaggerated head contraction toward squeeze point + elastic pop recoil
    const tremor = p > 0.35 ? Math.sin(t * 42) * 0.0022 * (p - 0.35) : 0;
    const squash = p * 0.085;
    const popExpand = popBounce * 0.065;
    const s = this.headBaseScale;

    this.head.scale.set(
      s * (1 - squash * 0.55 + popExpand * 0.85),
      s * (1 - squash * 0.85 + popExpand * 1.15),
      s * (1 + squash * 0.45 - popExpand * 0.35)
    );

    this.neckPivot.rotation.set(
      headPitch * 0.35 - flinchOffset * 0.32 + p * sy * 0.08,
      headYaw * 0.35 + p * sx * 0.06,
      -p * sx * 0.05
    );
    this.head.rotation.set(
      headPitch * 0.65 - flinchOffset * 0.65 + p * (0.09 - sy * 0.14),
      headYaw * 0.65 + p * sx * 0.14,
      -p * sx * 0.12 + popBounce * 0.04
    );
    this.head.position.set(
      p * sx * 0.012 + tremor,
      this.headBaseY + p * sy * 0.010 + popBounce * 0.012,
      this.headBaseZ - flinchOffset * 0.045 - p * 0.012
    );

    // 3. Asymmetric exaggerated eye wink / squint on charge + wide pop-open on burst
    const sqDir = Math.abs(sx) > 0.12 ? Math.sign(sx) : 1;
    this.abstractEyes.forEach(e => {
      const sameSide = e.side === sqDir;
      const winkFactor = sameSide ? 1.0 : 0.42;
      const squeezeSquint = Math.max(eyeSquint * 0.78 * winkFactor, blinkAmt * 0.92);
      const scaleY = Math.max(0.12, (1 - squeezeSquint) + popBurst * 0.42);
      const scaleX = 1 + squeezeSquint * 0.18 - popBurst * 0.08;

      e.group.scale.set(
        e.baseScale.x * scaleX,
        e.baseScale.y * scaleY,
        e.baseScale.z
      );
      e.group.position.set(
        e.basePos.x - e.side * p * 0.0025,
        e.basePos.y - p * 0.003 * winkFactor + popBurst * 0.004,
        e.basePos.z + popBurst * 0.006
      );
      if (e.glowMat) {
        e.glowMat.emissiveIntensity = e.baseGlow * (1 + p * 0.8 + popBurst * 1.6);
      }
    });

    // 4. Violent inverted-V brow twist during charge + high pop flare
    this.eyebrows.forEach(b => {
      const twist = b.side * browFurrow * 0.48 - b.side * popBurst * 0.24;
      b.mesh.position.set(
        b.basePos.x - b.side * browFurrow * 0.0045,
        b.basePos.y + browLift * 0.006 - browFurrow * 0.009 + popBurst * 0.014,
        b.basePos.z
      );
      b.mesh.rotation.z = b.baseRotZ + twist;
    });

    // 5. Mouth & Nose & Child blush bumps
    if (this.mouthGroup) {
      const basePos = this.mouthGroup.userData.basePos;
      const baseRotZ = this.mouthGroup.userData.baseRotZ || 0;
      this.mouthGroup.position.set(
        basePos.x + p * sx * 0.005,
        basePos.y - p * 0.003 + popBurst * 0.003,
        basePos.z
      );
      this.mouthGroup.rotation.z = baseRotZ + p * sx * 0.22;
      this.mouthGroup.scale.set(
        1 + smileAmt * 0.14 - p * 0.20 + popBurst * 0.15,
        1 + smileAmt * 0.08 + p * 0.18 + popBurst * 0.58,
        1
      );
    }

    if (this.noseGroup) {
      const np = this.noseGroup.userData.basePos;
      this.noseGroup.position.set(
        np.x + p * sx * 0.003,
        np.y + p * 0.004 - popBurst * 0.003,
        np.z
      );
    }

    this.cheekAccents.forEach(c => {
      const puff = 1 + p * 0.14 + popBurst * 0.28;
      c.mesh.scale.set(
        c.baseScale.x * puff,
        c.baseScale.y * (1 - p * 0.08 + popBurst * 0.22),
        c.baseScale.z * puff
      );
    });

    // 6. Floating kinetic hair / accessories bounce
    this.floatingParts.forEach((fp, idx) => {
      const hover = Math.sin(t * fp.hoverSpeed + fp.phase) * fp.hoverAmp;
      const chargePull = -p * 0.008;
      const popKick = popBounce * fp.bounceAmp * (0.85 + 0.3 * Math.sin(idx * 1.7));
      const totalOffset = hover + chargePull + popKick;

      fp.mesh.position.set(
        fp.basePos.x + fp.bounceDir.x * totalOffset + (p > 0.45 ? tremor * 0.8 : 0),
        fp.basePos.y + fp.bounceDir.y * totalOffset,
        fp.basePos.z + fp.bounceDir.z * totalOffset
      );
      fp.mesh.rotation.set(
        fp.baseRot.x + popBounce * fp.rotKick * 0.6,
        fp.baseRot.y,
        fp.baseRot.z + popBounce * fp.rotKick * ((idx % 2 === 0) ? 1 : -1)
      );
    });
  }
}
