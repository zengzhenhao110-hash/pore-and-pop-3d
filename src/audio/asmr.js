/**
 * ClinicAudioEngine
 * 100% Procedural Web Audio API soundscape for Act 1, Act 2 & Phase 2 ASMR:
 * - Doorbell, footsteps, hydraulic chair, character greet, ring light, camera dolly
 * - Real-time squeeze tension friction noise
 * - Character & blemish-tailored ASMR pop + micro-crackle extrusion
 * - Cotton swab wipe breeze + healing chime + tool switch feedback
 */
export class ClinicAudioEngine {
  constructor() {
    this.ctx = null;
    this.masterGain = null;
    this.compressor = null;
    this.reverb = null;
    this.noiseBuf = null;
    this.whiteBuf = null;
    this.muted = false;
    this.ambientOn = false;
    this.ambientGain = null;

    this.squeezeFilter = null;
    this.squeezeGain = null;
    this.swabFilter = null;
    this.swabGain = null;
  }

  unlock() {
    if (!this.ctx) {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      this.ctx = new Ctx();

      this.compressor = this.ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.ratio.value = 4;

      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.muted ? 0 : 0.85;

      this.compressor.connect(this.masterGain);
      this.masterGain.connect(this.ctx.destination);

      this.reverb = this.ctx.createConvolver();
      this.reverb.buffer = this._makeImpulse(0.60, 2.9);
      this.revGain = this.ctx.createGain();
      this.revGain.gain.value = 0.25;
      this.reverb.connect(this.revGain);
      this.revGain.connect(this.masterGain);

      this.noiseBuf = this._makePinkNoise(3.0);
      this.whiteBuf = this._makeWhiteNoise(2.0);
      this._setupAmbient();
      this._setupSqueezeAndSwab();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }
  }

  _makeImpulse(dur, decay) {
    const len = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(2, len, this.ctx.sampleRate);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      for (let i = 0; i < len; i++) {
        d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
      }
    }
    return buf;
  }

  _makePinkNoise(sec) {
    const len = Math.floor(this.ctx.sampleRate * sec);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + w * 0.029;
      b1 = 0.985 * b1 + w * 0.032;
      b2 = 0.950 * b2 + w * 0.048;
      d[i] = (b0 + b1 + b2 + w * 0.05) * 0.4;
    }
    return buf;
  }

  _makeWhiteNoise(sec) {
    const len = Math.floor(this.ctx.sampleRate * sec);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    return buf;
  }

  _setupAmbient() {
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    src.loop = true;

    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 460;

    this.ambientGain = this.ctx.createGain();
    this.ambientGain.gain.value = 0;

    src.connect(lp);
    lp.connect(this.ambientGain);
    this.ambientGain.connect(this.masterGain);
    src.start();
  }

  _setupSqueezeAndSwab() {
    const sqSrc = this.ctx.createBufferSource();
    sqSrc.buffer = this.noiseBuf;
    sqSrc.loop = true;
    this.squeezeFilter = this.ctx.createBiquadFilter();
    this.squeezeFilter.type = 'bandpass';
    this.squeezeFilter.frequency.value = 280;
    this.squeezeFilter.Q.value = 1.6;
    this.squeezeGain = this.ctx.createGain();
    this.squeezeGain.gain.value = 0;
    sqSrc.connect(this.squeezeFilter);
    this.squeezeFilter.connect(this.squeezeGain);
    this.squeezeGain.connect(this.compressor);
    sqSrc.start();

    const swSrc = this.ctx.createBufferSource();
    swSrc.buffer = this.noiseBuf;
    swSrc.loop = true;
    this.swabFilter = this.ctx.createBiquadFilter();
    this.swabFilter.type = 'bandpass';
    this.swabFilter.frequency.value = 1100;
    this.swabFilter.Q.value = 0.9;
    this.swabGain = this.ctx.createGain();
    this.swabGain.gain.value = 0;
    swSrc.connect(this.swabFilter);
    this.swabFilter.connect(this.swabGain);
    this.swabGain.connect(this.compressor);
    swSrc.start();
  }

  setMuted(m) {
    this.muted = m;
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(m ? 0 : 0.85, this.ctx.currentTime, 0.05);
    }
  }

  toggleAmbient() {
    this.unlock();
    this.ambientOn = !this.ambientOn;
    if (this.ambientGain && this.ctx) {
      this.ambientGain.gain.setTargetAtTime(this.ambientOn ? 0.14 : 0, this.ctx.currentTime, 0.4);
    }
    return this.ambientOn;
  }

  playDoorbell() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const chime = (freq, start, dur) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, start);
      g.gain.setValueAtTime(0.0001, start);
      g.gain.linearRampToValueAtTime(0.14, start + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, start + dur);
      osc.connect(g);
      g.connect(this.reverb);
      g.connect(this.masterGain);
      osc.start(start);
      osc.stop(start + dur + 0.05);
    };
    chime(659.25, now, 0.65);
    chime(523.25, now + 0.24, 0.85);
  }

  playFootstep(stepIdx = 0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const lp = this.ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = stepIdx % 2 === 0 ? 320 : 280;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.09, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.11);
    src.connect(lp);
    lp.connect(g);
    g.connect(this.reverb);
    g.connect(this.masterGain);
    src.start(now, Math.random() * 0.5, 0.14);
  }

  playChairRecline() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(92, now);
    osc.frequency.linearRampToValueAtTime(106, now + 0.9);
    osc.frequency.linearRampToValueAtTime(84, now + 1.8);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.032, now + 0.35);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
    osc.connect(g);
    g.connect(this.masterGain);
    osc.start(now);
    osc.stop(now + 1.9);
  }

  playCharacterGreet(pitch = 1.0) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(620 * pitch, now);
    bp.Q.value = 2.4;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.055, now + 0.12);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.reverb);
    src.start(now, 0.2, 0.6);
  }

  playRingLightOn() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const click = this.ctx.createOscillator();
    const cg = this.ctx.createGain();
    click.type = 'triangle';
    click.frequency.setValueAtTime(1800, now);
    click.frequency.exponentialRampToValueAtTime(420, now + 0.025);
    cg.gain.setValueAtTime(0.11, now);
    cg.gain.exponentialRampToValueAtTime(0.0001, now + 0.03);
    click.connect(cg);
    cg.connect(this.masterGain);
    click.start(now);
    click.stop(now + 0.04);

    [523.25, 659.25, 783.99, 987.77].forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      const t = now + 0.05 + idx * 0.055;
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.045, t + 0.08);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.85);
      osc.connect(g);
      g.connect(this.reverb);
      osc.start(t);
      osc.stop(t + 0.9);
    });
  }

  playCameraDolly(zoomIn = true) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuf;
    const bp = this.ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.setValueAtTime(zoomIn ? 320 : 680, now);
    bp.frequency.exponentialRampToValueAtTime(zoomIn ? 780 : 280, now + 0.45);
    bp.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.035, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.5);
    src.connect(bp);
    bp.connect(g);
    g.connect(this.reverb);
    src.start(now, 0.1, 0.55);
  }

  // --- Phase 2 ASMR Interactive Sounds ---

  playToolSwitch(toolId) {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = toolId === 'extractor' ? 'triangle' : 'sine';
    osc.frequency.setValueAtTime(toolId === 'extractor' ? 2800 : 540, now);
    osc.frequency.exponentialRampToValueAtTime(toolId === 'extractor' ? 1400 : 320, now + 0.04);
    g.gain.setValueAtTime(0.05, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + 0.045);
    osc.connect(g);
    g.connect(this.compressor);
    osc.start(now);
    osc.stop(now + 0.05);
  }

  updateSqueezeTension(active, pressure01, audioCfg) {
    if (!this.ctx || !this.squeezeGain) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.squeezeGain.gain.setTargetAtTime(0, now, 0.035);
      return;
    }
    const p = Math.min(1, Math.max(0, pressure01));
    const baseCut = audioCfg?.popType === 'man' ? 180 : audioCfg?.popType === 'child' ? 380 : 260;
    this.squeezeFilter.frequency.setTargetAtTime(baseCut + p * 1200, now, 0.03);
    this.squeezeFilter.Q.setTargetAtTime(1.5 + p * 3.8, now, 0.04);
    this.squeezeGain.gain.setTargetAtTime(0.028 + p * 0.11, now, 0.03);
  }

  playPopSound(audioCfg, extrusionType) {
    if (!this.ctx || this.muted || !audioCfg) return;
    const now = this.ctx.currentTime;
    const jitter = 0.94 + Math.random() * 0.12;

    const fireStage = (offset, fStart, fEnd, dur, amp) => {
      const t0 = now + offset;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = audioCfg.popType === 'man' ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(fStart * jitter, t0);
      osc.frequency.exponentialRampToValueAtTime(Math.max(38, fEnd * jitter), t0 + dur);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(amp, t0 + 0.004);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur + 0.02);
      osc.connect(g);
      g.connect(this.compressor);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);

      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.whiteBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime(Math.min(4600, fStart * 2.4), t0);
      bp.Q.value = audioCfg.popType === 'woman' ? 2.2 : 1.3;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(amp * (0.42 + audioCfg.grit * 0.35), t0);
      ng.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.035 + audioCfg.wetness * 0.04);
      nSrc.connect(bp);
      bp.connect(ng);
      ng.connect(this.compressor);
      nSrc.start(t0, Math.random() * 0.5, 0.09);
    };

    fireStage(0, audioCfg.freqStart, audioCfg.freqEnd, audioCfg.duration, 0.48);

    if (audioCfg.dualStage) {
      fireStage(0.032, audioCfg.freqStart * 1.85, audioCfg.freqEnd * 2.1, 0.065, 0.34);
    }

    if (audioCfg.subThump > 0.15) {
      const sub = this.ctx.createOscillator();
      const sg = this.ctx.createGain();
      sub.type = 'sine';
      sub.frequency.setValueAtTime(120 * jitter, now);
      sub.frequency.exponentialRampToValueAtTime(40, now + 0.12);
      sg.gain.setValueAtTime(audioCfg.subThump * 0.40, now);
      sg.gain.exponentialRampToValueAtTime(0.0001, now + 0.14);
      sub.connect(sg);
      sg.connect(this.compressor);
      sub.start(now);
      sub.stop(now + 0.15);
    }

    // Extrusion crackle grains
    const steps = extrusionType === 'liquid' ? 5 : 9;
    const span = extrusionType === 'liquid' ? 0.18 : 0.52 / (audioCfg.extrusionRate || 1);
    for (let i = 0; i < steps; i++) {
      const t = now + 0.03 + (i / steps) * span + Math.random() * 0.02;
      const nSrc = this.ctx.createBufferSource();
      nSrc.buffer = this.whiteBuf;
      const bp = this.ctx.createBiquadFilter();
      bp.type = 'bandpass';
      bp.frequency.setValueAtTime((1200 + Math.random() * 2200) * (audioCfg.popType === 'man' ? 0.65 : 1.0), t);
      bp.Q.value = 3.0;
      const g = this.ctx.createGain();
      g.gain.setValueAtTime((0.035 + audioCfg.grit * 0.05) * (1 - i / (steps + 2)), t);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.024);
      nSrc.connect(bp);
      bp.connect(g);
      g.connect(this.compressor);
      nSrc.start(t, Math.random() * 0.8, 0.03);
    }
  }

  updateSwabWipe(active, speedNorm = 0.5) {
    if (!this.ctx || !this.swabGain) return;
    const now = this.ctx.currentTime;
    if (!active || this.muted) {
      this.swabGain.gain.setTargetAtTime(0, now, 0.05);
      return;
    }
    this.swabFilter.frequency.setTargetAtTime(950 + speedNorm * 650, now, 0.04);
    this.swabGain.gain.setTargetAtTime(Math.min(0.11, 0.025 + speedNorm * 0.06), now, 0.04);
  }

  playHealSparkle() {
    if (!this.ctx || this.muted) return;
    const now = this.ctx.currentTime;
    [1046.5, 1318.5, 1567.98, 2349.32].forEach((freq, idx) => {
      const t = now + idx * 0.045;
      const osc = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(0.065, t + 0.012);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.45);
      osc.connect(g);
      g.connect(this.reverb);
      g.connect(this.compressor);
      osc.start(t);
      osc.stop(t + 0.48);
    });
  }
}
