import * as THREE from 'three';

/**
 * CinematicCamera
 * Manages smooth damped camera transitions across Act 1 & Act 2:
 * - ENTRANCE, SEATED_READY, INSPECT, MACRO_DOLLY
 * - Includes damped camera micro-shake for pop climax impact
 */
export class CinematicCamera {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'ENTRANCE';

    this.curPos = new THREE.Vector3(0.18, 1.32, 1.78);
    this.curLook = new THREE.Vector3(0, 1.32, -2.5);
    this.curFov = 46;

    this.targetPos = this.curPos.clone();
    this.targetLook = this.curLook.clone();
    this.targetFov = 46;

    this.orbitYaw = 0;
    this.orbitPitch = 0.14;
    this.inspectDist = 0.92;
    this.bokehAmount = 0;

    this._handheldTime = 0;
    this._shakeTimer = 0;
    this._shakeDuration = 0.2;
    this._shakeAmp = 0;
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'INSPECT') {
      this.orbitYaw = 0;
      this.orbitPitch = 0.14;
      this.inspectDist = 0.88;
    } else if (mode === 'MACRO_DOLLY') {
      this.orbitYaw = 0;
      this.orbitPitch = 0;
    }
  }

  adjustOrbit(dyaw, dpitch) {
    if (this.mode === 'INSPECT') {
      this.orbitYaw = Math.max(-0.85, Math.min(0.85, this.orbitYaw + dyaw));
      this.orbitPitch = Math.max(-0.32, Math.min(0.48, this.orbitPitch + dpitch));
    } else if (this.mode === 'MACRO_DOLLY') {
      this.orbitYaw = Math.max(-0.22, Math.min(0.22, this.orbitYaw + dyaw * 0.45));
      this.orbitPitch = Math.max(-0.18, Math.min(0.18, this.orbitPitch + dpitch * 0.45));
    }
  }

  adjustZoom(delta) {
    if (this.mode === 'INSPECT') {
      this.inspectDist = Math.max(0.56, Math.min(1.25, this.inspectDist + delta));
    }
  }

  triggerShake(amp = 0.007, duration = 0.20) {
    this._shakeAmp = amp;
    this._shakeDuration = duration;
    this._shakeTimer = duration;
  }

  update(dt, headWorldPos, zoneInfo = null) {
    this._handheldTime += dt;
    const breathX = Math.sin(this._handheldTime * 0.9) * 0.003;
    const breathY = Math.cos(this._handheldTime * 1.3) * 0.003;

    if (this.mode === 'ENTRANCE') {
      this.targetPos.set(0.16, 1.32, 1.78);
      if (headWorldPos) {
        this.targetLook.lerp(headWorldPos, Math.min(1, dt * 3.5));
      }
      this.targetFov = 46;
      this.bokehAmount += (0 - this.bokehAmount) * Math.min(1, dt * 5);
    } else if (this.mode === 'SEATED_READY') {
      this.targetPos.set(0.10, 1.46, 1.24);
      if (headWorldPos) {
        this.targetLook.set(headWorldPos.x, headWorldPos.y + 0.04, headWorldPos.z);
      }
      this.targetFov = 44;
      this.bokehAmount += (0.15 - this.bokehAmount) * Math.min(1, dt * 4);
    } else if (this.mode === 'INSPECT' && headWorldPos) {
      const dist = this.inspectDist;
      const offsetX = Math.sin(this.orbitYaw) * Math.cos(this.orbitPitch) * dist;
      const offsetY = Math.sin(this.orbitPitch) * dist + 0.14;
      const offsetZ = Math.cos(this.orbitYaw) * Math.cos(this.orbitPitch) * dist;
      this.targetPos.set(
        headWorldPos.x + offsetX,
        headWorldPos.y + offsetY,
        headWorldPos.z + offsetZ
      );
      this.targetLook.copy(headWorldPos);
      this.targetFov = 40;
      this.bokehAmount += (0.35 - this.bokehAmount) * Math.min(1, dt * 4);
    } else if (this.mode === 'MACRO_DOLLY' && zoneInfo) {
      const n = zoneInfo.normal.clone();
      n.applyAxisAngle(new THREE.Vector3(0, 1, 0), this.orbitYaw);
      n.applyAxisAngle(new THREE.Vector3(1, 0, 0), this.orbitPitch);
      n.normalize();
      this.targetPos.copy(zoneInfo.pos).addScaledVector(n, 0.32);
      this.targetLook.copy(zoneInfo.pos);
      this.targetFov = 25;
      this.bokehAmount += (1.0 - this.bokehAmount) * Math.min(1, dt * 4.5);
    }

    const damp = 1 - Math.exp(-5.2 * dt);
    this.curPos.lerp(this.targetPos, damp);
    this.curLook.lerp(this.targetLook, damp);
    this.curFov += (this.targetFov - this.curFov) * damp;

    let sx = 0, sy = 0;
    if (this._shakeTimer > 0) {
      this._shakeTimer = Math.max(0, this._shakeTimer - dt);
      const m = this._shakeAmp * (this._shakeTimer / this._shakeDuration);
      sx = (Math.random() * 2 - 1) * m;
      sy = (Math.random() * 2 - 1) * m;
    }

    this.camera.position.set(this.curPos.x + breathX + sx, this.curPos.y + breathY + sy, this.curPos.z);
    this.camera.fov = this.curFov;
    this.camera.updateProjectionMatrix();
    this.camera.lookAt(this.curLook);
  }
}
