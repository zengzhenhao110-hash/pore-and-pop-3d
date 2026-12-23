import * as THREE from 'three';
import { StudioLighting, ClinicScene } from './scene/clinic.js';
import { ClinicAudioEngine } from './audio/asmr.js';
import { CHARACTER_PROFILES, FACIAL_ZONES } from './characters/presets.js';
import { CharacterRig } from './characters/builder.js';
import { FacialBlemishSystem } from './interaction/blemishes.js';
import { FirstPersonHands } from './interaction/hands.js';
import { ReactionSystem } from './director/reaction.js';
import { CinematicCamera } from './director/camera.js';
import { GameDirector } from './director/director.js';

const canvas = document.getElementById('clinic-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.92;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x1b1615);
scene.fog = new THREE.FogExp2(0x1b1615, 0.055);

const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.05, 30);

const studioLighting = new StudioLighting(scene, renderer);
const clinicScene = new ClinicScene(scene);
const audio = new ClinicAudioEngine();

let currentProfile = CHARACTER_PROFILES[0];
const characterRig = new CharacterRig(scene, currentProfile);
const blemishSystem = new FacialBlemishSystem(characterRig);
const fpHands = new FirstPersonHands(scene, camera);
const reactionSystem = new ReactionSystem(characterRig);
const cinematicCamera = new CinematicCamera(camera);
studioLighting.setCharacterLighting(currentProfile);

// DOM Elements
const hudClientName = document.getElementById('hud-client-name');
const hudStateLabel = document.getElementById('hud-state-label');
const hudBlemishCount = document.getElementById('hud-blemish-count');
const subtitleBox = document.getElementById('subtitle-box');
const macroReticle = document.getElementById('macro-reticle');
const ctaWrap = document.getElementById('cta-wrap');
const btnLight = document.getElementById('btn-activate-light');
const bokehVignette = document.getElementById('bokeh-vignette');
const charRack = document.getElementById('char-rack');
const zoneRack = document.getElementById('zone-rack');
const toolRack = document.getElementById('tool-rack');
const btnExitMacro = document.getElementById('btn-exit-macro');
const btnRespawn = document.getElementById('btn-respawn');
const btnReplay = document.getElementById('btn-replay');
const btnAmbient = document.getElementById('btn-ambient');
const btnMute = document.getElementById('btn-mute');

const STATE_INFO = {
  ENTRANCE_DOOR: { label: '第一幕 · 顾客到店', sub: '“叮咚~” 欢迎光临肌肤解压所，请进。' },
  ENTRANCE_WALK: { label: '第一幕 · 走进诊室', sub: '顾客正走向护理躺椅……' },
  SEATING: { label: '第一幕 · 落座', sub: '顾客缓缓坐上真皮护理椅。' },
  RECLINING: { label: '第一幕 · 仰靠放松', sub: '躺椅平稳放倒，顾客深呼吸放松。' },
  WAIT_LIGHT: { label: '第一幕 · 准备就绪', sub: '' },
  LIGHT_ACTIVATING: { label: '开启补光灯', sub: '环形美颜补光灯亮起，肌肤纹理清晰呈现。' },
  INSPECT: { label: '第二幕 · 全脸观察', sub: '拖拽旋转视角观察肌肤，点击面部高光圈或下方分区进入微距护理。' },
  MACRO_FOCUS: { label: '第二幕 · 微距护理', sub: '按住痘痘蓄力挤压 | 1 指腹 / 2 粉刺针 / 3 棉签' }
};

function updateBlemishHUD() {
  const { total, active } = blemishSystem.getCounts();
  hudBlemishCount.textContent = `${active} / ${total}`;
}

function updateDynamicHint() {
  if (director.state !== 'MACRO_FOCUS') return;
  const { active, needSwab } = blemishSystem.getCounts();
  if (active === 0 && needSwab === 0) {
    subtitleBox.textContent = '肌肤已焕亮平滑 ✨ 可切换其他分区或顾客继续护理';
  } else if (fpHands.toolMode === 'swab') {
    subtitleBox.textContent = '按住并在红肿残留处来回轻擦，舒缓修复肌肤';
  } else if (needSwab > 0) {
    subtitleBox.textContent = '使用 [3 棉签] 擦拭残留，开启舒缓治愈';
  } else {
    subtitleBox.textContent = '按住痘痘蓄力挤压 | 1 指腹 / 2 粉刺针 / 3 棉签';
  }
}

const director = new GameDirector({
  clinicScene,
  studioLighting,
  characterRig,
  reactionSystem,
  cinematicCamera,
  audio,
  onStateChange: (state, zoneId) => {
    const info = STATE_INFO[state] || { label: state, sub: '' };
    hudStateLabel.textContent = info.label;
    subtitleBox.textContent = state === 'WAIT_LIGHT' ? currentProfile.greetingLine : info.sub;
    ctaWrap.classList.toggle('show', state === 'WAIT_LIGHT');

    const inInspectOrMacro = state === 'INSPECT' || state === 'MACRO_FOCUS';
    zoneRack.classList.toggle('show', inInspectOrMacro);
    toolRack.classList.toggle('show', state === 'MACRO_FOCUS');
    btnExitMacro.style.display = state === 'MACRO_FOCUS' ? 'inline-flex' : 'none';

    fpHands.setActive(state === 'MACRO_FOCUS');
    if (state !== 'MACRO_FOCUS') {
      macroReticle.classList.remove('show', 'target', 'pressing', 'blocked');
    }
    if (state === 'MACRO_FOCUS') {
      updateDynamicHint();
    } else {
      reactionSystem.setSqueezePressure(0, 0, 0);
      audio.updateSqueezeTension(false, 0, currentProfile.audio);
      audio.updateSwabWipe(false, 0);
    }

    document.querySelectorAll('[data-zone]').forEach(el => {
      el.classList.toggle('active', el.dataset.zone === zoneId);
    });
  }
});

// Character Switcher
CHARACTER_PROFILES.forEach(p => {
  const btn = document.createElement('button');
  btn.className = 'chip-btn' + (p.id === currentProfile.id ? ' active' : '');
  btn.dataset.char = p.id;
  btn.textContent = `${p.name} · ${p.skinTag}`;
  btn.addEventListener('click', () => {
    audio.unlock();
    currentProfile = p;
    hudClientName.textContent = `${p.name}（${p.skinTag}）`;
    document.querySelectorAll('[data-char]').forEach(el => {
      el.classList.toggle('active', el.dataset.char === p.id);
    });
    characterRig.setProfile(p);
    blemishSystem.respawnForProfile(p);
    fpHands.resetSwabStain();
    updateBlemishHUD();
    studioLighting.setCharacterLighting(p);
    director.startEntrance();
  });
  charRack.appendChild(btn);
});

// Facial Zone Buttons
FACIAL_ZONES.forEach(z => {
  const btn = document.createElement('button');
  btn.className = 'chip-btn';
  btn.dataset.zone = z.id;
  btn.textContent = z.label;
  btn.title = z.desc;
  btn.addEventListener('click', () => {
    audio.unlock();
    director.focusZone(z.id);
  });
  zoneRack.appendChild(btn);
});

function selectTool(toolId) {
  fpHands.setToolMode(toolId);
  audio.playToolSwitch(toolId);
  document.querySelectorAll('[data-tool]').forEach(el => {
    el.classList.toggle('active', el.dataset.tool === toolId);
  });
  updateDynamicHint();
}

document.querySelectorAll('[data-tool]').forEach(btn => {
  btn.addEventListener('click', () => {
    audio.unlock();
    selectTool(btn.dataset.tool);
  });
});

btnLight.addEventListener('click', () => {
  audio.unlock();
  director.activateRingLight();
});

btnExitMacro.addEventListener('click', () => {
  audio.unlock();
  director.exitMacro();
});

btnRespawn.addEventListener('click', () => {
  audio.unlock();
  blemishSystem.respawnForProfile(currentProfile);
  fpHands.resetSwabStain();
  updateBlemishHUD();
  updateDynamicHint();
  audio.playHealSparkle();
});

btnReplay.addEventListener('click', () => {
  audio.unlock();
  director.startEntrance();
});

btnAmbient.addEventListener('click', () => {
  const on = audio.toggleAmbient();
  btnAmbient.textContent = on ? '环境音: 开' : '环境音: 关';
});

btnMute.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.muted;
  audio.setMuted(next);
  btnMute.textContent = next ? '静音中' : '音效 开';
});

// Raycasting, Orbit & Phase 2 Hand Controls
const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
let leftDown = false;
let rightDown = false;
let dragMoved = false;
let lastX = 0;
let lastY = 0;
let hitstopTimer = 0;

let faceHitValid = false;
let eyeBlocked = false;
const faceHitPoint = new THREE.Vector3();
const faceHitNormal = new THREE.Vector3(0, 0, 1);
let activeBlemish = null;

function raycastFaceSurface(clientX, clientY) {
  ndc.x = (clientX / window.innerWidth) * 2 - 1;
  ndc.y = -(clientY / window.innerHeight) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  if (!characterRig.headMesh) return;

  macroReticle.style.left = `${clientX}px`;
  macroReticle.style.top = `${clientY}px`;

  const hits = raycaster.intersectObject(characterRig.headMesh, false);
  if (hits.length > 0) {
    faceHitValid = true;
    eyeBlocked = characterRig.isInsideEyeZoneWorld(hits[0].point);
    characterRig.clampOutsideEyesWorld(hits[0].point, faceHitPoint);
    const nMat = new THREE.Matrix3().getNormalMatrix(characterRig.headMesh.matrixWorld);
    faceHitNormal.copy(hits[0].face.normal).applyMatrix3(nMat).normalize();

    const nearB = !eyeBlocked ? blemishSystem.findNearestBlemishWorld(faceHitPoint, 0.025) : null;
    macroReticle.classList.add('show');
    macroReticle.classList.toggle('blocked', eyeBlocked);
    macroReticle.classList.toggle('target', Boolean(nearB));
  } else {
    faceHitValid = false;
    eyeBlocked = false;
    macroReticle.classList.remove('show', 'target', 'blocked');
  }
}

canvas.addEventListener('pointerdown', e => {
  audio.unlock();
  if (e.button === 2) {
    rightDown = true;
    lastX = e.clientX;
    lastY = e.clientY;
    return;
  }

  leftDown = true;
  dragMoved = false;
  lastX = e.clientX;
  lastY = e.clientY;

  if (director.state === 'MACRO_FOCUS') {
    raycastFaceSurface(e.clientX, e.clientY);
    macroReticle.classList.add('pressing');
    if (eyeBlocked) {
      subtitleBox.textContent = '请避开眼部安全区，操作面部周围瑕疵';
    } else if (faceHitValid && fpHands.toolMode !== 'swab') {
      activeBlemish = blemishSystem.findNearestBlemishWorld(faceHitPoint, 0.032);
    }
  }
});

window.addEventListener('pointermove', e => {
  const dx = e.clientX - lastX;
  const dy = e.clientY - lastY;
  if (Math.hypot(dx, dy) > 2) dragMoved = true;

  if (rightDown && (director.state === 'INSPECT' || director.state === 'MACRO_FOCUS')) {
    cinematicCamera.adjustOrbit(-dx * 0.0055, -dy * 0.0055);
  } else if (leftDown && director.state === 'INSPECT') {
    cinematicCamera.adjustOrbit(-dx * 0.0055, -dy * 0.0055);
  }

  lastX = e.clientX;
  lastY = e.clientY;

  if (director.state === 'INSPECT') {
    ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(characterRig.getZoneHitTargets(), false);
    const hoveredId = hits.length > 0 ? hits[0].object.userData.zoneId : null;
    characterRig.setInspectZonesVisible(true, hoveredId);
    canvas.style.cursor = hoveredId ? 'pointer' : 'grab';
  } else if (director.state === 'MACRO_FOCUS') {
    raycastFaceSurface(e.clientX, e.clientY);
    canvas.style.cursor = faceHitValid ? 'none' : 'default';
  } else {
    canvas.style.cursor = 'default';
  }
});

window.addEventListener('pointerup', e => {
  if (e.button === 2) {
    rightDown = false;
    return;
  }

  if (leftDown && !dragMoved && director.state === 'INSPECT') {
    ndc.x = (e.clientX / window.innerWidth) * 2 - 1;
    ndc.y = -(e.clientY / window.innerHeight) * 2 + 1;
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(characterRig.getZoneHitTargets(), false);
    if (hits.length > 0) {
      director.focusZone(hits[0].object.userData.zoneId);
    }
  }

  leftDown = false;
  activeBlemish = null;
  macroReticle.classList.remove('pressing');
  blemishSystem.releaseSqueeze();
  reactionSystem.setSqueezePressure(0, 0, 0);
  audio.updateSqueezeTension(false, 0, currentProfile.audio);
  audio.updateSwabWipe(false, 0);
});

canvas.addEventListener('contextmenu', e => e.preventDefault());

canvas.addEventListener('wheel', e => {
  e.preventDefault();
  cinematicCamera.adjustZoom(e.deltaY * 0.0008);
}, { passive: false });

window.addEventListener('keydown', e => {
  audio.unlock();
  if (e.key === '1') selectTool('finger');
  if (e.key === '2') selectTool('extractor');
  if (e.key === '3') selectTool('swab');
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// Start Act 1 Entrance
hudClientName.textContent = `${currentProfile.name}（${currentProfile.skinTag}）`;
updateBlemishHUD();
director.startEntrance();

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  if (hitstopTimer > 0) {
    hitstopTimer -= dt;
    renderer.render(scene, camera);
    return;
  }

  director.update(dt);

  if (director.state === 'MACRO_FOCUS') {
    const hoverB = faceHitValid ? blemishSystem.findNearestBlemishWorld(faceHitPoint, 0.025) : null;
    const focusB = activeBlemish || hoverB;
    const bInfo = focusB ? blemishSystem.getBlemishWorldInfo(focusB) : null;

    let curPressure = activeBlemish ? activeBlemish.pressure : 0;

    if (leftDown && faceHitValid && !eyeBlocked) {
      if (fpHands.toolMode === 'swab') {
        const res = blemishSystem.applySwabWipe(faceHitPoint, dt);
        audio.updateSwabWipe(res.wipedResidue, 0.7);
        if (res.wipedResidue) fpHands.addSwabStain(dt * 0.45);
        if (res.healedAny) {
          audio.playHealSparkle();
          updateBlemishHUD();
          updateDynamicHint();
        }
      } else if (activeBlemish && activeBlemish.state === 'active') {
        const { p1, p2 } = fpHands.getFingerWorldPositions();
        const isBlackheadOrNodule = activeBlemish.type === 'blackhead' || activeBlemish.type === 'nodule' || activeBlemish.type === 'closed_comedone';
        const eff = (fpHands.toolMode === 'extractor' && isBlackheadOrNodule) ? 1.55 : 1.0;

        const res = blemishSystem.applySqueeze(activeBlemish, p1, p2, dt, eff);
        curPressure = res.pressure;
        reactionSystem.setSqueezePressure(curPressure, activeBlemish.localPos.x, activeBlemish.localPos.y);
        audio.updateSqueezeTension(true, curPressure, currentProfile.audio);

        if (res.popped) {
          hitstopTimer = currentProfile.physics.hitstopMs / 1000;
          cinematicCamera.triggerShake(currentProfile.physics.shakeAmp, 0.22);
          fpHands.triggerPopRecoil();
          reactionSystem.triggerPopWince(activeBlemish.localPos.x, activeBlemish.localPos.y);
          audio.updateSqueezeTension(false, 0, currentProfile.audio);
          audio.playPopSound(currentProfile.audio, res.blemish.spec.extrusion);
          activeBlemish = null;
          updateBlemishHUD();
          updateDynamicHint();
        }
      } else {
        const { p1, p2 } = fpHands.getFingerWorldPositions();
        blemishSystem.applyBareSkinPinch(p1, p2, faceHitPoint);
        const invHead = new THREE.Matrix4().copy(characterRig.headMesh.matrixWorld).invert();
        const localPinch = faceHitPoint.clone().applyMatrix4(invHead);
        reactionSystem.setSqueezePressure(0.26, localPinch.x, localPinch.y);
        audio.updateSqueezeTension(true, 0.22, currentProfile.audio);
      }
    }

    fpHands.update(dt, {
      hasHit: faceHitValid,
      hitPoint: faceHitPoint,
      hitNormal: bInfo ? bInfo.normal : faceHitNormal,
      targetBlemishPos: bInfo ? bInfo.pos : null,
      isPressed: leftDown && !eyeBlocked,
      pressure: curPressure
    });
  }

  blemishSystem.update(dt);
  bokehVignette.style.opacity = cinematicCamera.bokehAmount.toFixed(3);
  renderer.render(scene, camera);
}
animate();
