import * as THREE from 'three';

function smoothstep(edge0, edge1, x) {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * GameDirector
 * Finite State Machine orchestrating Act 1 (Entrance -> Seating -> Recline -> Ring Light)
 * and Act 2 (Full Face Inspection -> Smooth Macro Dolly-In).
 */
export class GameDirector {
  constructor({ clinicScene, studioLighting, characterRig, reactionSystem, cinematicCamera, audio, onStateChange }) {
    this.clinic = clinicScene;
    this.lighting = studioLighting;
    this.rig = characterRig;
    this.reaction = reactionSystem;
    this.cam = cinematicCamera;
    this.audio = audio;
    this.onStateChange = onStateChange;

    this.state = 'ENTRANCE_DOOR';
    this.timer = 0;
    this.stepAccum = 0;
    this.stepCount = 0;
    this.selectedZoneId = null;
    this.ringLightActive = false;

    this._walkWaypoints = [
      new THREE.Vector3(0.0, 0, -3.55),
      new THREE.Vector3(0.46, 0, -1.75),
      new THREE.Vector3(0.58, 0, 0.35),
      new THREE.Vector3(0.0, 0, 0.56)
    ];
    this._walkCurve = new THREE.CatmullRomCurve3(this._walkWaypoints);
  }

  startEntrance() {
    this.state = 'ENTRANCE_DOOR';
    this.timer = 0;
    this.stepAccum = 0;
    this.stepCount = 0;
    this.selectedZoneId = null;
    this.ringLightActive = false;

    this.clinic.setDoorOpen(0);
    this.clinic.setRecline(0);
    this.clinic.setRingLightState(0, 0);
    this.lighting.setRingLightPower(0);
    this.rig.setInspectZonesVisible(false);

    this.rig.root.position.set(0, 0, -3.55);
    this.rig.root.rotation.set(0, 0, 0);
    this.rig.setWalkPose(0, 0);
    this.reaction.setLookTarget(0, 0);
    this.cam.setMode('ENTRANCE');

    this.audio.playDoorbell();
    this._emitState();
  }

  activateRingLight() {
    if (this.state !== 'WAIT_LIGHT') return;
    this.state = 'LIGHT_ACTIVATING';
    this.timer = 0;
    this.audio.playRingLightOn();
    this._emitState();
  }

  focusZone(zoneId) {
    if (this.state !== 'INSPECT' && this.state !== 'MACRO_FOCUS') return;
    this.selectedZoneId = zoneId;
    this.state = 'MACRO_FOCUS';
    this.cam.setMode('MACRO_DOLLY');
    this.rig.setInspectZonesVisible(false);
    this.audio.playCameraDolly(true);
    this._emitState();
  }

  exitMacro() {
    if (this.state !== 'MACRO_FOCUS') return;
    this.selectedZoneId = null;
    this.state = 'INSPECT';
    this.cam.setMode('INSPECT');
    this.rig.setInspectZonesVisible(true);
    this.audio.playCameraDolly(false);
    this._emitState();
  }

  _emitState() {
    if (this.onStateChange) {
      this.onStateChange(this.state, this.selectedZoneId);
    }
  }

  update(dt) {
    this.timer += dt;

    if (this.state === 'ENTRANCE_DOOR') {
      const t = Math.min(1, this.timer / 1.0);
      this.clinic.setDoorOpen(smoothstep(0, 1, t));
      this.rig.setWalkPose(0, 0);
      if (t >= 1) {
        this.state = 'ENTRANCE_WALK';
        this.timer = 0;
        this._emitState();
      }
    } else if (this.state === 'ENTRANCE_WALK') {
      const dur = 3.8;
      const t = Math.min(1, this.timer / dur);
      const ease = smoothstep(0, 1, t);

      const pos = this._walkCurve.getPointAt(ease);
      const tan = this._walkCurve.getTangentAt(Math.min(0.99, ease));
      this.rig.root.position.copy(pos);

      // Turn cleanly toward +Z near end of walk
      const moveYaw = Math.atan2(tan.x, tan.z);
      const finalBlend = smoothstep(0.82, 1.0, t);
      this.rig.root.rotation.y = moveYaw * (1 - finalBlend);

      // Walking gait + footsteps
      const speed = t < 0.92 ? 1.0 : (1 - t) / 0.08;
      this.rig.setWalkPose(this.timer * 6.4, speed);
      this.stepAccum += dt * speed;
      if (this.stepAccum > 0.46 && t < 0.94) {
        this.stepAccum = 0;
        this.audio.playFootstep(this.stepCount++);
      }

      // Close door behind character after they pass threshold
      if (t > 0.35) {
        this.clinic.setDoorOpen(1 - smoothstep(0.35, 0.72, t));
      }

      if (t >= 1) {
        this.state = 'SEATING';
        this.timer = 0;
        this._emitState();
      }
    } else if (this.state === 'SEATING') {
      const dur = 1.5;
      const t = Math.min(1, this.timer / dur);
      const k = smoothstep(0, 1, t);

      this.rig.root.position.set(0, 0, 0.56 - k * 0.48);
      this.rig.root.rotation.y = 0;
      this.rig.setSitPose(k);

      if (t >= 1) {
        this.state = 'RECLINING';
        this.timer = 0;
        this.audio.playChairRecline();
        this._emitState();
      }
    } else if (this.state === 'RECLINING') {
      const dur = 2.0;
      const t = Math.min(1, this.timer / dur);
      const k = smoothstep(0, 1, t);

      this.clinic.setRecline(k);
      this.rig.setReclinePose(k);
      this.cam.setMode('SEATED_READY');

      if (t > 0.55 && t < 0.65) {
        this.reaction.triggerDeepBreath();
      }

      if (t >= 1) {
        this.state = 'WAIT_LIGHT';
        this.timer = 0;
        this.reaction.setLookTarget(0.06, -0.18);
        this.reaction.triggerGreeting();
        this.audio.playCharacterGreet(this.rig.profile.voicePitch);
        this._emitState();
      }
    } else if (this.state === 'LIGHT_ACTIVATING') {
      const dur = 1.35;
      const t = Math.min(1, this.timer / dur);
      const k = smoothstep(0, 1, t);
      this.clinic.setRingLightState(k, k);
      this.lighting.setRingLightPower(k);

      if (t >= 1) {
        this.ringLightActive = true;
        this.state = 'INSPECT';
        this.timer = 0;
        this.cam.setMode('INSPECT');
        this.rig.setInspectZonesVisible(true);
        this.reaction.setLookTarget(0, -0.05);
        this._emitState();
      }
    }

    // Update living reactions, ring light target & camera
    this.reaction.update(dt);
    const headPos = this.rig.getHeadWorldPosition();
    const ringPos = this.clinic.getRingWorldPosition(new THREE.Vector3());
    this.lighting.updateRingLightTarget(headPos, ringPos);

    const zoneInfo = this.state === 'MACRO_FOCUS' && this.selectedZoneId
      ? this.rig.getZoneWorldInfo(this.selectedZoneId)
      : null;
    this.cam.update(dt, headPos, zoneInfo);
  }
}
