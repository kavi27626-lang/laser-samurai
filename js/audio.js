(function (global) {
  const LS = (global.LaserSamurai = global.LaserSamurai || {});

  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.masterGain = null;
      this.sfxGain = null;
      this.musicGain = null;
      this.enabled = true;
      this.musicMode = 'menu';
      this.musicTimer = null;
      this.step = 0;
      this.noiseBuffer = null;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') {
          this.ctx.resume().catch(() => {});
        }
        return;
      }
      const AudioCtx = global.AudioContext || global.webkitAudioContext;
      if (!AudioCtx) return;

      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.enabled ? 0.75 : 0;
      this.masterGain.connect(this.ctx.destination);

      this.sfxGain = this.ctx.createGain();
      this.sfxGain.gain.value = 0.85;
      this.sfxGain.connect(this.masterGain);

      this.musicGain = this.ctx.createGain();
      this.musicGain.gain.value = 0.24;
      this.musicGain.connect(this.masterGain);

      // Pre-build white noise buffer for explosions, clashes, and snares
      const len = this.ctx.sampleRate * 0.6;
      this.noiseBuffer = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
      const data = this.noiseBuffer.getChannelData(0);
      for (let i = 0; i < len; i++) {
        data[i] = Math.random() * 2 - 1;
      }

      this.startMusicLoop();
    }

    setEnabled(val) {
      this.enabled = !!val;
      if (this.masterGain && this.ctx) {
        this.masterGain.gain.setTargetAtTime(this.enabled ? 0.75 : 0, this.ctx.currentTime, 0.03);
      }
    }

    setMusicMode(mode) {
      this.musicMode = mode;
    }

    playTone(freqStart, freqEnd, duration, type = 'sawtooth', gainVal = 0.2, dest = 'sfx', delay = 0) {
      if (!this.ctx || !this.enabled) return;
      const now = this.ctx.currentTime + delay;
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = type;
      osc.frequency.setValueAtTime(Math.max(20, freqStart), now);
      if (freqEnd !== freqStart) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(20, freqEnd), now + duration);
      }

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(gainVal, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      osc.connect(gain);
      gain.connect(dest === 'music' ? this.musicGain : this.sfxGain);

      osc.start(now);
      osc.stop(now + duration + 0.02);
    }

    playNoise(duration, filterFreq = 1800, gainVal = 0.25, filterType = 'bandpass', delay = 0) {
      if (!this.ctx || !this.enabled || !this.noiseBuffer) return;
      const now = this.ctx.currentTime + delay;
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);

      const gain = this.ctx.createGain();
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);

      src.start(now);
      src.stop(now + duration + 0.02);
    }

    uiClick() {
      this.init();
      this.playTone(680, 980, 0.06, 'triangle', 0.14);
    }

    jump() {
      this.playTone(220, 520, 0.12, 'triangle', 0.16);
    }

    dash() {
      this.playNoise(0.14, 1400, 0.18, 'highpass');
      this.playTone(420, 160, 0.12, 'sawtooth', 0.12);
    }

    swordSlash() {
      this.playNoise(0.11, 2400, 0.2, 'bandpass');
      this.playTone(540, 170, 0.12, 'sawtooth', 0.15);
    }

    laserShoot() {
      this.playTone(980, 210, 0.15, 'sawtooth', 0.14);
      this.playTone(1320, 380, 0.1, 'square', 0.06);
    }

    swordClash() {
      this.playNoise(0.12, 3600, 0.28, 'highpass');
      this.playTone(1480, 920, 0.14, 'square', 0.16);
      this.playTone(2210, 1180, 0.12, 'triangle', 0.12);
    }

    block() {
      this.playNoise(0.09, 2600, 0.2, 'bandpass');
      this.playTone(580, 880, 0.13, 'triangle', 0.22);
    }

    perfectBlock() {
      this.playNoise(0.12, 4200, 0.24, 'highpass');
      this.playTone(880, 1760, 0.18, 'triangle', 0.28);
      this.playTone(1320, 2640, 0.22, 'sine', 0.22, 'sfx', 0.02);
    }

    counterAttack() {
      this.playNoise(0.18, 1900, 0.34, 'bandpass');
      this.playTone(260, 75, 0.24, 'sawtooth', 0.3);
      this.playTone(920, 1840, 0.14, 'square', 0.18);
    }

    playerHit() {
      this.playNoise(0.22, 600, 0.32, 'lowpass');
      this.playTone(180, 55, 0.25, 'sawtooth', 0.28);
    }

    enemyDefeat() {
      this.playNoise(0.28, 900, 0.34, 'lowpass');
      this.playTone(320, 60, 0.28, 'sawtooth', 0.24);
      this.playTone(640, 140, 0.22, 'square', 0.14, 'sfx', 0.04);
    }

    bossAttack() {
      this.playTone(190, 70, 0.3, 'sawtooth', 0.26);
      this.playTone(760, 260, 0.26, 'square', 0.16, 'sfx', 0.03);
    }

    bossEntrance() {
      this.playTone(110, 55, 0.6, 'sawtooth', 0.25);
      this.playTone(220, 440, 0.5, 'square', 0.14, 'sfx', 0.1);
      this.playTone(330, 660, 0.45, 'sawtooth', 0.14, 'sfx', 0.25);
    }

    levelComplete() {
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((n, idx) => {
        this.playTone(n, n, 0.22, 'triangle', 0.2, 'sfx', idx * 0.09);
      });
    }

    victory() {
      const notes = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
      notes.forEach((n, idx) => {
        this.playTone(n, n * 1.01, 0.32, 'triangle', 0.22, 'sfx', idx * 0.1);
      });
    }

    gameOver() {
      const notes = [392, 349.23, 311.13, 261.63];
      notes.forEach((n, idx) => {
        this.playTone(n, n * 0.96, 0.26, 'sawtooth', 0.18, 'sfx', idx * 0.14);
      });
    }

    startMusicLoop() {
      if (this.musicTimer) return;
      // Cyberpunk synthwave 16-step groove (~135 BPM => ~111ms per 16th)
      const bassMenu = [55, 0, 55, 0, 65.41, 0, 73.42, 0, 55, 0, 55, 0, 82.41, 0, 73.42, 0];
      const bassCombat = [55, 55, 110, 55, 65.41, 65.41, 130.81, 65.41, 73.42, 73.42, 146.83, 73.42, 82.41, 73.42, 65.41, 55];
      const bassBoss = [55, 110, 55, 110, 58.27, 116.54, 58.27, 116.54, 65.41, 130.81, 73.42, 146.83, 82.41, 164.81, 73.42, 65.41];
      const arpNotes = [220, 261.63, 329.63, 440, 392, 329.63, 293.66, 329.63];

      this.musicTimer = global.setInterval(() => {
        if (!this.ctx || !this.enabled || this.ctx.state !== 'running' || this.musicMode === 'silent') {
          return;
        }
        const s = this.step % 16;
        this.step++;

        const bassPattern =
          this.musicMode === 'boss'
            ? bassBoss
            : this.musicMode === 'combat'
              ? bassCombat
              : bassMenu;

        const bassFreq = bassPattern[s];
        if (bassFreq > 0) {
          this.playTone(bassFreq, bassFreq, 0.11, 'sawtooth', this.musicMode === 'menu' ? 0.12 : 0.18, 'music');
        }

        if (this.musicMode === 'combat' || this.musicMode === 'boss') {
          // Kick on 0, 4, 8, 12
          if (s % 4 === 0) {
            this.playTone(115, 38, 0.11, 'sine', 0.24, 'music');
          }
          // Cyber arp
          if (s % 2 === 0 || this.musicMode === 'boss') {
            const note = arpNotes[(s + (this.musicMode === 'boss' ? 3 : 0)) % arpNotes.length];
            const mult = this.musicMode === 'boss' ? 1.5 : 1;
            this.playTone(note * mult, note * mult, 0.09, 'triangle', 0.09, 'music');
          }
        } else if (this.musicMode === 'menu' || this.musicMode === 'victory') {
          if (s % 4 === 0) {
            const note = arpNotes[(s / 2) % arpNotes.length];
            this.playTone(note, note, 0.24, 'sine', 0.09, 'music');
          }
        }
      }, 120);
    }
  }

  LS.Audio = new SoundEngine();
})(window);
