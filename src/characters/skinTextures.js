import * as THREE from 'three';

/**
 * skinTextures.js
 * Generates organic, non-repetitive facial skin textures (Albedo, Normal, Roughness),
 * realistic iris textures, matte lip textures, and custom fabric textures (striped tee, knitwear).
 */
const skinCache = new Map();
const irisCache = new Map();
const lipCache = new Map();
const fabricCache = new Map();
let brushedMetalCache = null;

function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function makeNoise2D(size, seed) {
  const rand = mulberry32(seed);
  const grid = new Float32Array(size * size);
  for (let i = 0; i < grid.length; i++) grid[i] = rand();
  return (x, y) => {
    const xi = ((Math.floor(x) % size) + size) % size;
    const yi = ((Math.floor(y) % size) + size) % size;
    const x1 = (xi + 1) % size;
    const y1 = (yi + 1) % size;
    const xf = x - Math.floor(x);
    const yf = y - Math.floor(y);
    const u = xf * xf * (3 - 2 * xf);
    const v = yf * yf * (3 - 2 * yf);
    const a = grid[yi * size + xi];
    const b = grid[yi * size + x1];
    const c = grid[y1 * size + xi];
    const d = grid[y1 * size + x1];
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
}

export function getOrganicSkinTextures(profile) {
  if (skinCache.has(profile.id)) return skinCache.get(profile.id);

  const S = 768;
  const cfg = profile.skinCfg;
  const seed = profile.id.split('').reduce((a, c) => a * 37 + c.charCodeAt(0), 19);
  const rand = mulberry32(seed);

  const nMacro = makeNoise2D(16, seed + 3);
  const nMid = makeNoise2D(48, seed + 17);
  const nFine = makeNoise2D(128, seed + 41);
  const nMicro = makeNoise2D(256, seed + 79);

  const heightBuf = new Float32Array(S * S);

  const albedoCanvas = document.createElement('canvas');
  albedoCanvas.width = S;
  albedoCanvas.height = S;
  const aCtx = albedoCanvas.getContext('2d');
  const aImg = aCtx.createImageData(S, S);
  const aData = aImg.data;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = S;
  roughCanvas.height = S;
  const rCtx = roughCanvas.getContext('2d');
  const rImg = rCtx.createImageData(S, S);
  const rData = rImg.data;

  for (let y = 0; y < S; y++) {
    const v = y / S;
    for (let x = 0; x < S; x++) {
      const u = x / S;
      const idx = y * S + x;
      const p4 = idx * 4;

      const fbm =
        nMacro(u * 10, v * 10) * 0.45 +
        nMid(u * 28, v * 28) * 0.30 +
        nFine(u * 76, v * 76) * 0.16 +
        nMicro(u * 180, v * 180) * 0.09;

      const wu = u * 90 + fbm * 4.2;
      const wv = v * 90 + nFine(u * 40 + 5, v * 40 + 2) * 3.8;
      const cell = Math.abs(nMicro(wu, wv) - 0.5) * 2.0;
      const furrow = Math.pow(cell, 0.72);
      heightBuf[idx] = (furrow - 0.5) * cfg.grainDepth + (fbm - 0.5) * 0.10;

      // Subtle forehead expression lines for mature man
      if (cfg.ageLines && v > 0.25 && v < 0.36 && Math.abs(u - 0.5) < 0.09) {
        const lineWave = Math.sin((v - 0.25) * 140) * 0.5 + 0.5;
        heightBuf[idx] -= Math.pow(lineWave, 4) * 0.16;
      }

      const dxFace = u - 0.5;
      const dyCheek = v - 0.54;
      const cheekL = Math.exp(-(((u - 0.41) ** 2) / 0.0022 + (dyCheek ** 2) / 0.0032));
      const cheekR = Math.exp(-(((u - 0.59) ** 2) / 0.0022 + (dyCheek ** 2) / 0.0032));
      const noseRed = Math.exp(-((dxFace ** 2) / 0.0008 + ((v - 0.52) ** 2) / 0.0045)) * 0.55;
      const blush = Math.min(1, cheekL + cheekR + noseRed) * cfg.blushStrength;

      let beardShadow = 0;
      if (cfg.beardShadow > 0 && v > 0.56 && v < 0.85 && Math.abs(dxFace) < 0.16) {
        beardShadow = cfg.beardShadow * (0.6 + 0.4 * nMicro(u * 210, v * 210));
      }

      const mottle = (fbm - 0.5) * cfg.mottleAmp;
      let r = cfg.baseRgb[0] + mottle - (1 - furrow) * cfg.grainDepth * 10;
      let g = cfg.baseRgb[1] + mottle * 0.84 - (1 - furrow) * cfg.grainDepth * 10;
      let b = cfg.baseRgb[2] + mottle * 0.76 - (1 - furrow) * cfg.grainDepth * 8;

      r = r * (1 - blush) + cfg.blushRgb[0] * blush - beardShadow * 28;
      g = g * (1 - blush) + cfg.blushRgb[1] * blush - beardShadow * 22;
      b = b * (1 - blush) + cfg.blushRgb[2] * blush - beardShadow * 14;

      aData[p4] = Math.max(0, Math.min(255, r));
      aData[p4 + 1] = Math.max(0, Math.min(255, g));
      aData[p4 + 2] = Math.max(0, Math.min(255, b));
      aData[p4 + 3] = 255;

      const tZone = Math.exp(-((dxFace ** 2) / 0.0025 + ((v - 0.44) ** 2) / 0.012));
      let rough = cfg.roughBase - tZone * cfg.tZoneOil + (fbm - 0.5) * 0.09;
      rough = Math.max(cfg.roughMin, Math.min(0.92, rough));
      const rv = Math.round(rough * 255);
      rData[p4] = rv;
      rData[p4 + 1] = rv;
      rData[p4 + 2] = rv;
      rData[p4 + 3] = 255;
    }
  }

  for (let i = 0; i < cfg.poreCount; i++) {
    const px = Math.floor((0.30 + rand() * 0.40) * S);
    const py = Math.floor((0.26 + rand() * 0.50) * S);
    const rad = cfg.poreRadius[0] + rand() * (cfg.poreRadius[1] - cfg.poreRadius[0]);
    const rCeil = Math.ceil(rad * 1.9);
    const depth = cfg.poreDepth * (0.5 + rand() * 0.8);

    for (let dy = -rCeil; dy <= rCeil; dy++) {
      const yy = py + dy;
      if (yy < 0 || yy >= S) continue;
      for (let dx = -rCeil; dx <= rCeil; dx++) {
        const xx = px + dx;
        if (xx < 0 || xx >= S) continue;
        const w = Math.exp(-(dx * dx + dy * dy) / (2 * rad * rad * 0.45));
        if (w < 0.02) continue;
        const idx = yy * S + xx;
        heightBuf[idx] -= w * depth;
        const p4 = idx * 4;
        const dark = 1 - w * cfg.poreDarken;
        aData[p4] = Math.round(aData[p4] * dark);
        aData[p4 + 1] = Math.round(aData[p4 + 1] * dark);
        aData[p4 + 2] = Math.round(aData[p4 + 2] * dark);
      }
    }
  }

  aCtx.putImageData(aImg, 0, 0);
  rCtx.putImageData(rImg, 0, 0);

  if (cfg.freckles > 0) {
    aCtx.save();
    for (let i = 0; i < cfg.freckles; i++) {
      const fx = (0.36 + rand() * 0.28) * S;
      const fy = (0.44 + rand() * 0.16) * S;
      const fr = 1.0 + rand() * 1.9;
      const grad = aCtx.createRadialGradient(fx, fy, 0, fx, fy, fr);
      grad.addColorStop(0, `rgba(145, 86, 62, ${cfg.freckleAlpha})`);
      grad.addColorStop(1, 'rgba(145, 86, 62, 0)');
      aCtx.fillStyle = grad;
      aCtx.beginPath();
      aCtx.arc(fx, fy, fr, 0, Math.PI * 2);
      aCtx.fill();
    }
    aCtx.restore();
  }

  const normCanvas = document.createElement('canvas');
  normCanvas.width = S;
  normCanvas.height = S;
  const nCtx = normCanvas.getContext('2d');
  const nImg = nCtx.createImageData(S, S);
  const nData = nImg.data;
  const strength = 2.4;

  for (let y = 0; y < S; y++) {
    const ym = Math.max(0, y - 1);
    const yp = Math.min(S - 1, y + 1);
    for (let x = 0; x < S; x++) {
      const xm = Math.max(0, x - 1);
      const xp = Math.min(S - 1, x + 1);
      const tl = heightBuf[ym * S + xm];
      const t = heightBuf[ym * S + x];
      const tr = heightBuf[ym * S + xp];
      const l = heightBuf[y * S + xm];
      const r = heightBuf[y * S + xp];
      const bl = heightBuf[yp * S + xm];
      const b = heightBuf[yp * S + x];
      const br = heightBuf[yp * S + xp];

      const dX = (tr + 2 * r + br) - (tl + 2 * l + bl);
      const dY = (bl + 2 * b + br) - (tl + 2 * t + tr);
      let nx = -dX * strength;
      let ny = -dY * strength;
      let nz = 1.0;
      const inv = 1 / Math.hypot(nx, ny, nz);
      nx *= inv; ny *= inv; nz *= inv;

      const p4 = (y * S + x) * 4;
      nData[p4] = Math.round((nx * 0.5 + 0.5) * 255);
      nData[p4 + 1] = Math.round((ny * 0.5 + 0.5) * 255);
      nData[p4 + 2] = Math.round((nz * 0.5 + 0.5) * 255);
      nData[p4 + 3] = 255;
    }
  }
  nCtx.putImageData(nImg, 0, 0);

  const map = new THREE.CanvasTexture(albedoCanvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.anisotropy = 4;

  const normalMap = new THREE.CanvasTexture(normCanvas);
  normalMap.anisotropy = 4;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = 4;

  const res = { map, normalMap, roughnessMap };
  skinCache.set(profile.id, res);
  return res;
}

export function getEyeIrisTexture(hexColor) {
  if (irisCache.has(hexColor)) return irisCache.get(hexColor);

  const S = 256;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d');

  ctx.fillStyle = '#f8f5f2';
  ctx.fillRect(0, 0, S, S);

  const cx = S / 2;
  const cy = S / 2;
  const irisR = S * 0.25;
  const col = new THREE.Color(hexColor);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  const grad = ctx.createRadialGradient(cx, cy, irisR * 0.2, cx, cy, irisR);
  grad.addColorStop(0, `rgb(${Math.min(255, r + 35)}, ${Math.min(255, g + 30)}, ${Math.min(255, b + 25)})`);
  grad.addColorStop(0.75, `rgb(${r}, ${g}, ${b})`);
  grad.addColorStop(1, `rgb(${Math.round(r * 0.35)}, ${Math.round(g * 0.35)}, ${Math.round(b * 0.35)})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(cx, cy, irisR, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = 'rgba(255, 255, 255, 0.14)';
  ctx.lineWidth = 1;
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * irisR * 0.36, cy + Math.sin(a) * irisR * 0.36);
    ctx.lineTo(cx + Math.cos(a) * irisR * 0.92, cy + Math.sin(a) * irisR * 0.92);
    ctx.stroke();
  }

  ctx.fillStyle = '#09090b';
  ctx.beginPath();
  ctx.arc(cx, cy, irisR * 0.42, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  irisCache.set(hexColor, tex);
  return tex;
}

export function getMatteLipTexture(hexColor) {
  if (lipCache.has(hexColor)) return lipCache.get(hexColor);

  const W = 256, H = 128;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const ctx = c.getContext('2d');

  const col = new THREE.Color(hexColor);
  const r = Math.round(col.r * 255);
  const g = Math.round(col.g * 255);
  const b = Math.round(col.b * 255);

  const grad = ctx.createLinearGradient(0, 0, 0, H);
  grad.addColorStop(0, `rgb(${Math.max(0, r - 18)}, ${Math.max(0, g - 15)}, ${Math.max(0, b - 14)})`);
  grad.addColorStop(0.5, `rgb(${r}, ${g}, ${b})`);
  grad.addColorStop(1, `rgb(${Math.max(0, r - 24)}, ${Math.max(0, g - 20)}, ${Math.max(0, b - 18)})`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, W, H);

  const rand = mulberry32(hexColor ^ 0x55aa);
  for (let i = 0; i < 65; i++) {
    const lx = rand() * W;
    ctx.strokeStyle = `rgba(40, 12, 12, ${0.06 + rand() * 0.08})`;
    ctx.lineWidth = 1 + rand() * 1.2;
    ctx.beginPath();
    ctx.moveTo(lx, 8);
    ctx.quadraticCurveTo(lx + (rand() - 0.5) * 6, H * 0.5, lx + (rand() - 0.5) * 4, H - 8);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  lipCache.set(hexColor, tex);
  return tex;
}

export function getStripedTeeTexture(stripeHex = '#7fd1b9') {
  const key = `stripe_${stripeHex}`;
  if (fabricCache.has(key)) return fabricCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = stripeHex;
  for (let y = 0; y < 256; y += 32) {
    ctx.fillRect(0, y, 256, 12);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  fabricCache.set(key, tex);
  return tex;
}

export function getKnitFabricTexture(baseHex = '#f4ebe2') {
  const key = `knit_${baseHex}`;
  if (fabricCache.has(key)) return fabricCache.get(key);
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.045)';
  for (let x = 0; x < 256; x += 8) {
    ctx.fillRect(x, 0, 3, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 3);
  fabricCache.set(key, tex);
  return tex;
}

export function getBrushedMetalTexture() {
  if (brushedMetalCache) return brushedMetalCache;
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#888888';
  ctx.fillRect(0, 0, 256, 256);
  const rand = mulberry32(90421);
  for (let y = 0; y < 256; y++) {
    const v = 112 + Math.floor(rand() * 48);
    ctx.fillStyle = `rgb(${v},${v},${v})`;
    ctx.fillRect(0, y, 256, 1);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  brushedMetalCache = tex;
  return tex;
}
