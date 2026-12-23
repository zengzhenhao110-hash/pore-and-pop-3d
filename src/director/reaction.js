/**
 * ReactionSystem
 * Drives living & stylized abstract character animation:
 * - Organic chest breathing & breath-holding under squeeze pressure
 * - Randomized natural eye blinking
 * - Smooth head look-at tracking toward the esthetician
 * - Exaggerated squeeze contraction toward squeeze point, asymmetric wink/brow twist, and underdamped pop-burst bounce
 */
export class ReactionSystem {
  constructor(characterRig) {
    this.rig = characterRig;
    this.animTime = 0;
    this.breathTime = 0;
    this.blinkTimer = 2.2;
    this.blinkState = 0;
    this.targetYaw = 0;
    this.targetPitch = 0;
    this.curYaw = 0;
    this.curPitch = 0;
    this.smile = 0;
    this.targetSmile = 0;
    this.browLift = 0;
    this.targetBrowLift = 0;
    this.deepBreathBoost = 0;

    // Phase 2 squeeze & pop reflex
    this.targetPressure = 0;
    this.curPressure = 0;
    this.targetSqueezeX = 0;
    this.targetSqueezeY = 0;
    this.curSqueezeX = 0;
    this.curSqueezeY = 0;

    this.flinch = 0;
    this.flinchVel = 0;
    this.popBounce = 0;
    this.popBounceVel = 0;
    this.popBurst = 0;
    this.winceTimer = 0;
  }

  triggerGreeting() {
    this.targetSmile = 0.85;
    this.targetBrowLift = 0.65;
    setTimeout(() => {
      this.targetSmile = 0.25;
      this.targetBrowLift = 0.0;
    }, 2400);
  }

  triggerDeepBreath() {
    this.deepBreathBoost = 1.0;
  }

  setLookTarget(yaw, pitch) {
    this.targetYaw = yaw;
    this.targetPitch = pitch;
  }

  setSqueezePressure(pressure01, squeezeX = 0, squeezeY = 0) {
    this.targetPressure = Math.max(0, Math.min(1, pressure01));
    this.targetSqueezeX = Math.max(-1, Math.min(1, squeezeX / 0.09));
    this.targetSqueezeY = Math.max(-1, Math.min(1, squeezeY / 0.09));
  }

  triggerPopWince(squeezeX = 0, squeezeY = 0) {
    this.targetPressure = 0;
    this.targetSqueezeX = Math.max(-1, Math.min(1, squeezeX / 0.09));
    this.targetSqueezeY = Math.max(-1, Math.min(1, squeezeY / 0.09));
    this.flinchVel = 1.35;
    this.popBounceVel = 11.5;
    this.popBurst = 1.0;
    this.winceTimer = 0.28;
    this.deepBreathBoost = 0.95;
  }

  update(dt) {
    this.animTime += dt;
    const breathHold = this.curPressure > 0.45 ? 0.25 : 1.0;
    this.breathTime += dt * 1.55 * breathHold;
    if (this.deepBreathBoost > 0) {
      this.deepBreathBoost = Math.max(0, this.deepBreathBoost - dt * 0.45);
    }

    this.curPressure += (this.targetPressure - this.curPressure) * Math.min(1, dt * 9.5);
    this.curSqueezeX += (this.targetSqueezeX - this.curSqueezeX) * Math.min(1, dt * 10.0);
    this.curSqueezeY += (this.targetSqueezeY - this.curSqueezeY) * Math.min(1, dt * 10.0);
    if (this.winceTimer > 0) this.winceTimer = Math.max(0, this.winceTimer - dt);
    if (this.popBurst > 0) this.popBurst = Math.max(0, this.popBurst - dt * 2.6);

    // Spring-damper head flinch
    const springF = -this.flinch * 95.0 - this.flinchVel * 14.0;
    this.flinchVel += springF * dt;
    this.flinch += this.flinchVel * dt;

    // Underdamped pop bounce spring for hair/accessories & head recoil
    const popF = -this.popBounce * 135.0 - this.popBounceVel * 9.0;
    this.popBounceVel += popF * dt;
    this.popBounce += this.popBounceVel * dt;

    // Natural blink timer
    this.blinkTimer -= dt;
    let blinkAmt = 0;
    if (this.blinkTimer <= 0) {
      this.blinkState += dt * 7.2;
      if (this.blinkState >= 1) {
        this.blinkState = 0;
        this.blinkTimer = 2.2 + Math.random() * 3.0;
      } else {
        blinkAmt = Math.sin(this.blinkState * Math.PI);
      }
    }

    this.curYaw += (this.targetYaw - this.curYaw) * Math.min(1, dt * 4.5);
    this.curPitch += (this.targetPitch - this.curPitch) * Math.min(1, dt * 4.5);
    this.smile += (this.targetSmile - this.smile) * Math.min(1, dt * 3.2);
    this.browLift += (this.targetBrowLift - this.browLift) * Math.min(1, dt * 3.5);

    const winceBoost = this.winceTimer > 0 ? Math.sin((this.winceTimer / 0.28) * Math.PI) * 0.45 : 0;
    const browFurrow = Math.min(1, this.curPressure * 0.95 + winceBoost);
    const eyeSquint = Math.min(1, this.curPressure * 0.90 + winceBoost * 0.6);

    this.rig.applyMicroAnimation(
      this.breathTime + this.deepBreathBoost * 0.8,
      blinkAmt,
      this.curYaw,
      this.curPitch,
      this.smile,
      this.browLift,
      browFurrow,
      eyeSquint,
      this.flinch,
      {
        pressure: this.curPressure,
        squeezeX: this.curSqueezeX,
        squeezeY: this.curSqueezeY,
        popBounce: this.popBounce,
        popBurst: this.popBurst,
        time: this.animTime
      }
    );
  }
}
