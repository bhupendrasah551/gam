// Procedural Web Audio API sound engine with independent Music, SFX, and Ambience channels

export class AudioManager {
  constructor(saveSystem) {
    this.saveSystem = saveSystem;
    this.ctx = null;
    this.musicGain = null;
    this.sfxGain = null;
    this.ambGain = null;
    this.noiseBuffer = null;
    this.ambSource = null;
    this.ambFilter = null;
    this.musicTimer = null;
    this.stepIdx = 0;
    this.coinCombo = 0;
    this.lastCoinTime = 0;
    this.currentBiome = "temple";
    this.isPlayingMusic = false;
  }

  unlock() {
    if (this.ctx) {
      if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;
    this.ctx = new AudioCtx();
    this.musicGain = this.ctx.createGain();
    this.sfxGain = this.ctx.createGain();
    this.ambGain = this.ctx.createGain();
    this.musicGain.connect(this.ctx.destination);
    this.sfxGain.connect(this.ctx.destination);
    this.ambGain.connect(this.ctx.destination);
    this.applyVolumes();

    // Generate reusable white noise buffer for footsteps, slides, wind, fire, snowstorms
    const len = this.ctx.sampleRate * 2;
    this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    this.startAmbienceLoop();
  }

  applyVolumes() {
    if (!this.ctx) return;
    const s = this.saveSystem.data.settings;
    const now = this.ctx.currentTime;
    this.musicGain.gain.setTargetAtTime(s.musicVol * 0.45, now, 0.05);
    this.sfxGain.gain.setTargetAtTime(s.sfxVol * 0.85, now, 0.03);
    this.ambGain.gain.setTargetAtTime(s.ambienceVol * 0.38, now, 0.1);
  }

  startAmbienceLoop() {
    if (!this.ctx || !this.noiseBuffer || this.ambSource) return;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    src.loop = true;
    const filter = this.ctx.createBiquadFilter();
    filter.type = "bandpass";
    filter.frequency.value = 340;
    filter.Q.value = 1.6;
    const gain = this.ctx.createGain();
    gain.gain.value = 0.28;
    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.ambGain);
    src.start();
    this.ambSource = src;
    this.ambFilter = filter;
    this.setBiome(this.currentBiome);
  }

  setBiome(biomeId) {
    this.currentBiome = biomeId;
    if (!this.ctx || !this.ambFilter) return;
    const now = this.ctx.currentTime;
    const profiles = {
      temple: { freq: 320, q: 1.5 },
      jungle: { freq: 720, q: 0.9 },
      volcano: { freq: 145, q: 2.4 },
      city: { freq: 440, q: 1.8 },
      frozen: { freq: 1180, q: 2.2 },
      dungeon: { freq: 190, q: 3.1 }
    };
    const p = profiles[biomeId] || profiles.temple;
    this.ambFilter.frequency.setTargetAtTime(p.freq, now, 0.4);
    this.ambFilter.Q.setTargetAtTime(p.q, now, 0.4);
  }

  startMusic(mode = "menu") {
    this.unlock();
    if (!this.ctx) return;
    this.stopMusic();
    this.isPlayingMusic = true;
    const bpm = mode === "run" ? 136 : 92;
    const intervalMs = (60 / bpm / 2) * 1000;

    const scales = {
      temple: [220, 261.63, 293.66, 329.63, 392, 440],
      jungle: [196, 233.08, 261.63, 293.66, 349.23, 392],
      volcano: [146.83, 174.61, 185, 220, 261.63, 293.66],
      city: [174.61, 207.65, 233.08, 261.63, 311.13, 349.23],
      frozen: [246.94, 293.66, 329.63, 369.99, 440, 493.88],
      dungeon: [130.81, 155.56, 174.61, 196, 233.08, 261.63]
    };

    this.musicTimer = setInterval(() => {
      if (!this.ctx || this.ctx.state !== "running" || !this.isPlayingMusic) return;
      const now = this.ctx.currentTime;
      const scale = scales[this.currentBiome] || scales.temple;
      const s = this.stepIdx++;

      // Bass pulse on beats
      if (s % 2 === 0) {
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = "triangle";
        osc.frequency.setValueAtTime(scale[0] * (s % 8 === 0 ? 0.5 : 0.75), now);
        g.gain.setValueAtTime(0.18, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.24);
      }

      // Percussive tribal/action beat when running
      if (mode === "run" && (s % 4 === 0 || s % 4 === 2 || s % 8 === 7)) {
        this.triggerNoiseBurst(0.055, s % 4 === 0 ? 130 : 850, 0.14, this.musicGain);
      }

      // Atmospheric melody motif
      if (s % 3 === 0 || (mode === "run" && s % 2 === 1 && Math.random() > 0.35)) {
        const note = scale[(s * 3 + (s % 5)) % scale.length];
        const osc = this.ctx.createOscillator();
        const g = this.ctx.createGain();
        osc.type = mode === "run" ? "sawtooth" : "sine";
        const filt = this.ctx.createBiquadFilter();
        filt.type = "lowpass";
        filt.frequency.value = mode === "run" ? 1350 : 880;
        osc.frequency.setValueAtTime(note, now);
        g.gain.setValueAtTime(0.07, now);
        g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
        osc.connect(filt);
        filt.connect(g);
        g.connect(this.musicGain);
        osc.start(now);
        osc.stop(now + 0.3);
      }
    }, intervalMs);
  }

  stopMusic() {
    this.isPlayingMusic = false;
    if (this.musicTimer) {
      clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  triggerNoiseBurst(duration, freq, volume, target = this.sfxGain) {
    if (!this.ctx || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filt = this.ctx.createBiquadFilter();
    filt.type = "bandpass";
    filt.frequency.setValueAtTime(freq, now);
    filt.Q.value = 1.2;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(volume, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    src.connect(filt);
    filt.connect(g);
    g.connect(target);
    src.start(now);
    src.stop(now + duration + 0.02);
  }

  playTone(freqStart, freqEnd, duration, type = "sine", vol = 0.22) {
    if (!this.ctx) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqStart, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + duration);
    osc.connect(g);
    g.connect(this.sfxGain);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  playClick() {
    this.unlock();
    this.playTone(680, 920, 0.06, "triangle", 0.14);
  }

  playFootstep(isIce = false) {
    this.triggerNoiseBurst(0.045, isIce ? 1400 : 280 + Math.random() * 120, 0.1);
  }

  playJump() {
    this.playTone(190, 520, 0.16, "sine", 0.2);
    this.triggerNoiseBurst(0.09, 650, 0.1);
  }

  playSlide() {
    this.triggerNoiseBurst(0.26, 460, 0.24);
    this.playTone(260, 120, 0.22, "triangle", 0.12);
  }

  playLaneSwitch() {
    this.triggerNoiseBurst(0.07, 980, 0.12);
  }

  playCoin(kind = "gold") {
    const now = performance.now();
    if (now - this.lastCoinTime < 450) this.coinCombo = Math.min(10, this.coinCombo + 1);
    else this.coinCombo = 0;
    this.lastCoinTime = now;

    const base = kind === "diamond" ? 1174 : kind === "artifact" ? 880 : 784;
    const mult = Math.pow(1.045, this.coinCombo);
    this.playTone(base * mult, base * mult * 1.48, 0.11, "sine", 0.18);
    if (kind === "diamond" || kind === "artifact") {
      setTimeout(() => this.playTone(base * 1.5, base * 2.0, 0.18, "triangle", 0.16), 55);
    }
  }

  playPowerUp() {
    this.playTone(330, 660, 0.15, "triangle", 0.22);
    setTimeout(() => this.playTone(523, 1046, 0.24, "sine", 0.22), 90);
  }

  playStumble() {
    this.playTone(140, 55, 0.22, "sawtooth", 0.28);
    this.triggerNoiseBurst(0.18, 220, 0.26);
  }

  playGameOver() {
    this.playTone(260, 90, 0.45, "sawtooth", 0.26);
    setTimeout(() => this.playTone(170, 65, 0.65, "triangle", 0.24), 220);
  }
}
