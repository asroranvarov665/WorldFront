export type MusicMood = 'peace' | 'war' | 'medieval';

class SoundEngine {
  private ctx: AudioContext | null = null;
  private sfxGain: GainNode | null = null;
  private musicGain: GainNode | null = null;
  private muted = false;
  private musicEnabled = true;
  private musicVolume = 0.45;
  private sfxVolume = 0.85;
  private musicMood: MusicMood = 'peace';
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicRunning = false;
  private lastPlayed: Record<string, number> = {};

  public configure(opts: {
    muted?: boolean;
    musicEnabled?: boolean;
    musicVolume?: number;
    sfxVolume?: number;
  }) {
    if (opts.muted !== undefined) this.muted = opts.muted;
    if (opts.musicEnabled !== undefined) this.musicEnabled = opts.musicEnabled;
    if (opts.musicVolume !== undefined) this.musicVolume = Math.max(0, Math.min(1, opts.musicVolume));
    if (opts.sfxVolume !== undefined) this.sfxVolume = Math.max(0, Math.min(1, opts.sfxVolume));
    this.syncGainNodes();
    if (this.muted || !this.musicEnabled) {
      this.stopMusicTimer();
    } else if (this.musicRunning && this.musicTimer === null) {
      this.startMusicTimer();
    }
  }

  /** Call synchronously inside a user gesture (pointerdown/touchstart/click) to unlock mobile audio. */
  public unlock() {
    if (this.muted) return;
    const ctx = this.ensureCtx();
    if (ctx && ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    if (this.musicEnabled && this.musicRunning && this.musicTimer === null) {
      this.startMusicTimer();
    }
  }

  public setMuted(m: boolean) {
    this.configure({ muted: m });
  }

  public isMuted(): boolean {
    return this.muted;
  }

  public setMusicEnabled(on: boolean) {
    this.configure({ musicEnabled: on });
  }

  public isMusicEnabled(): boolean {
    return this.musicEnabled;
  }

  public getVolumes() {
    return {
      muted: this.muted,
      musicEnabled: this.musicEnabled,
      musicVolume: this.musicVolume,
      sfxVolume: this.sfxVolume,
    };
  }

  private syncGainNodes() {
    const now = this.ctx?.currentTime ?? 0;
    if (this.sfxGain) {
      this.sfxGain.gain.setTargetAtTime(this.muted ? 0 : this.sfxVolume, now, 0.03);
    }
    if (this.musicGain) {
      const target = this.muted || !this.musicEnabled ? 0 : this.musicVolume * 0.8;
      this.musicGain.gain.setTargetAtTime(target, now, 0.1);
    }
  }

  private ensureCtx(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx && typeof window !== 'undefined') {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AC) {
        try {
          this.ctx = new AC();
          this.sfxGain = this.ctx.createGain();
          this.sfxGain.gain.value = this.sfxVolume;
          this.sfxGain.connect(this.ctx.destination);

          this.musicGain = this.ctx.createGain();
          this.musicGain.gain.value = this.musicEnabled ? this.musicVolume * 0.8 : 0;
          this.musicGain.connect(this.ctx.destination);
        } catch {
          return null;
        }
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      void this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  /** Creates a temporary panner that auto-disconnects after cleanupMs (zero memory leak!). */
  private dest(ctx: AudioContext, pan = 0, cleanupMs = 900): AudioNode {
    const target = this.sfxGain || ctx.destination;
    if (Math.abs(pan) > 0.05 && typeof ctx.createStereoPanner === 'function') {
      const panner = ctx.createStereoPanner();
      panner.pan.value = Math.max(-0.85, Math.min(0.85, pan));
      panner.connect(target);
      window.setTimeout(() => {
        try {
          panner.disconnect();
        } catch {
          // ignore already disconnected
        }
      }, cleanupMs);
      return panner;
    }
    return target;
  }

  private canPlay(key: string, minGapMs: number): boolean {
    const now = performance.now();
    if ((this.lastPlayed[key] || 0) + minGapMs > now) return false;
    this.lastPlayed[key] = now;
    return true;
  }

  // ---------------- ADAPTIVE BACKGROUND MUSIC ENGINE ----------------
  public startMusic(mood?: MusicMood) {
    if (mood) this.musicMood = mood;
    this.musicRunning = true;
    if (this.muted || !this.musicEnabled) return;
    this.ensureCtx();
    this.syncGainNodes();
    if (this.musicTimer === null) this.startMusicTimer();
  }

  public stopMusic() {
    this.musicRunning = false;
    this.stopMusicTimer();
  }

  public setMusicMood(mood: MusicMood) {
    if (this.musicMood === mood) return;
    this.musicMood = mood;
  }

  private stopMusicTimer() {
    if (this.musicTimer !== null && typeof window !== 'undefined') {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  private startMusicTimer() {
    if (typeof window === 'undefined' || this.musicTimer !== null) return;
    this.musicTimer = window.setInterval(() => {
      if (this.muted || !this.musicEnabled || !this.musicRunning) return;
      if (typeof document !== 'undefined' && document.hidden) return;
      this.playMusicBeat();
    }, 520);
  }

  private playMusicBeat() {
    const ctx = this.ctx;
    const out = this.musicGain;
    if (!ctx || !out || ctx.state !== 'running') return;
    try {
      const t = ctx.currentTime;
      const step = this.musicStep++ % 16;

      if (this.musicMood === 'medieval') {
        const roots = [146.83, 146.83, 155.56, 146.83];
        const root = roots[Math.floor(step / 4)];
        const melody = [293.66, 311.13, 369.99, 392.0, 440.0, 392.0, 369.99, 311.13];

        if (step % 4 === 0) {
          this.playSynthPad(ctx, out, root, 1.9, 0.22, 'triangle');
        }
        if (step % 2 === 0) {
          const note = melody[(step / 2 + (step >= 8 ? 2 : 0)) % melody.length];
          const osc = ctx.createOscillator();
          const f = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(note, t);
          f.type = 'lowpass';
          f.frequency.setValueAtTime(1400, t);
          f.frequency.exponentialRampToValueAtTime(320, t + 0.36);
          g.gain.setValueAtTime(0.11, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.38);
          osc.connect(f);
          f.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.4);
        }
        if (step % 4 === 0 || step % 4 === 3) {
          this.playSoftDrum(ctx, out, step % 4 === 0 ? 105 : 155, step % 4 === 0 ? 0.26 : 0.12);
        }
        return;
      }

      if (this.musicMood === 'war') {
        const bassNotes = [65.41, 65.41, 58.27, 51.91];
        const bass = bassNotes[Math.floor(step / 4)];

        if (step % 2 === 0) {
          this.playSoftDrum(ctx, out, step % 4 === 0 ? 92 : 120, step % 4 === 0 ? 0.36 : 0.18);
        }
        if (step % 4 === 0 || step % 4 === 2) {
          const osc = ctx.createOscillator();
          const filter = ctx.createBiquadFilter();
          const g = ctx.createGain();
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(bass, t);
          filter.type = 'lowpass';
          filter.frequency.setValueAtTime(step % 4 === 0 ? 480 : 280, t);
          g.gain.setValueAtTime(0.28, t);
          g.gain.exponentialRampToValueAtTime(0.001, t + 0.46);
          osc.connect(filter);
          filter.connect(g);
          g.connect(out);
          osc.start(t);
          osc.stop(t + 0.48);
        }
        if (step === 0 || step === 8) {
          this.playSynthPad(ctx, out, bass * 4, 2.0, 0.12, 'sawtooth');
          this.playSynthPad(ctx, out, bass * 6, 2.0, 0.08, 'triangle');
        }
        return;
      }

      const chords = [
        [130.81, 155.56, 196.0],
        [103.83, 130.81, 155.56],
        [155.56, 196.0, 233.08],
        [116.54, 146.83, 174.61],
      ];
      const chord = chords[Math.floor(step / 4)];
      if (step % 4 === 0) {
        chord.forEach((freq) => this.playSynthPad(ctx, out, freq, 2.05, 0.12, 'sine'));
      }
      if (step % 2 === 1) {
        const arpFreq = chord[step % chord.length] * 2;
        const osc = ctx.createOscillator();
        const g = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(arpFreq, t);
        g.gain.setValueAtTime(0.085, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.45);
        osc.connect(g);
        g.connect(out);
        osc.start(t);
        osc.stop(t + 0.48);
      }
    } catch {
      // keep music timer resilient on mobile browsers
    }
  }

  private playSynthPad(
    ctx: AudioContext,
    out: AudioNode,
    freq: number,
    dur: number,
    vol: number,
    type: OscillatorType
  ) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(720, t);
    g.gain.setValueAtTime(0.001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.22);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(filter);
    filter.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + dur + 0.05);
  }

  private playSoftDrum(ctx: AudioContext, out: AudioNode, freq: number, vol: number) {
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(freq, t);
    osc.frequency.exponentialRampToValueAtTime(36, t + 0.16);
    g.gain.setValueAtTime(vol, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(g);
    g.connect(out);
    osc.start(t);
    osc.stop(t + 0.2);
  }

  // ---------------- SOUND EFFECTS (AUTO-CLEANING STEREO PAN) ----------------
  public playAttack(pan = 0) {
    if (!this.canPlay('attack', 140)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(190, t);
    osc.frequency.exponentialRampToValueAtTime(340, t + 0.08);
    osc.frequency.exponentialRampToValueAtTime(140, t + 0.16);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.17);
    osc.connect(gain);
    gain.connect(this.dest(ctx, pan, 400));
    osc.start(t);
    osc.stop(t + 0.18);
  }

  public playChargeHorn() {
    if (!this.canPlay('horn', 3500)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [196, 293.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const f = ctx.createBiquadFilter();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + i * 0.06);
      f.type = 'lowpass';
      f.frequency.setValueAtTime(980, t);
      g.gain.setValueAtTime(0.001, t + i * 0.06);
      g.gain.linearRampToValueAtTime(0.11, t + i * 0.06 + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.55);
      osc.connect(f);
      f.connect(g);
      g.connect(this.dest(ctx));
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.58);
    });
  }

  public playBuild() {
    if (!this.canPlay('build', 90)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523, 659, 784].forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + idx * 0.045);
      gain.gain.setValueAtTime(0.1, t + idx * 0.045);
      gain.gain.exponentialRampToValueAtTime(0.001, t + idx * 0.045 + 0.14);
      osc.connect(gain);
      gain.connect(this.dest(ctx));
      osc.start(t + idx * 0.045);
      osc.stop(t + idx * 0.045 + 0.15);
    });
  }

  public playFactoryReady() {
    if (!this.canPlay('factoryReady', 300)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [587.33, 880.0, 1174.66].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      gain.gain.setValueAtTime(0.13, t + i * 0.055);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.32);
      osc.connect(gain);
      gain.connect(this.dest(ctx));
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.34);
    });
  }

  public playExplosion(heavy = false, pan = 0) {
    if (!this.canPlay(heavy ? 'heavyBoom' : 'boom', heavy ? 120 : 280)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = heavy ? 0.55 : 0.22;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, heavy ? 1.8 : 2.5);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(heavy ? 600 : 420, t);
    filter.frequency.exponentialRampToValueAtTime(75, t + dur);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(heavy ? 0.25 : 0.09, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);

    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.dest(ctx, pan, 800));
    noise.start(t);
  }

  public playTakeover() {
    if (!this.canPlay('takeover', 220)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [392, 523, 659, 784].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.06);
      gain.gain.setValueAtTime(0.11, t + i * 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.06 + 0.24);
      osc.connect(gain);
      gain.connect(this.dest(ctx));
      osc.start(t + i * 0.06);
      osc.stop(t + i * 0.06 + 0.25);
    });
  }

  public playAlly() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [440, 554, 659].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t + i * 0.07);
      gain.gain.setValueAtTime(0.09, t + i * 0.07);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.07 + 0.2);
      osc.connect(gain);
      gain.connect(this.dest(ctx));
      osc.start(t + i * 0.07);
      osc.stop(t + i * 0.07 + 0.22);
    });
  }

  public playMissile(pan = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(620, t);
    osc.frequency.exponentialRampToValueAtTime(160, t + 0.42);
    gain.gain.setValueAtTime(0.08, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.44);
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(750, t);
    osc.connect(filter);
    filter.connect(gain);
    gain.connect(this.dest(ctx, pan, 650));
    osc.start(t);
    osc.stop(t + 0.45);
  }

  public playVictory() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [523, 659, 784, 1046].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + i * 0.11);
      gain.gain.setValueAtTime(0.13, t + i * 0.11);
      gain.gain.exponentialRampToValueAtTime(0.001, t + i * 0.11 + 0.45);
      osc.connect(gain);
      gain.connect(this.dest(ctx));
      osc.start(t + i * 0.11);
      osc.stop(t + i * 0.11 + 0.46);
    });
  }

  public playNuke(pan = 0) {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 1.35;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / bufSize, 1.3);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(520, t);
    filter.frequency.exponentialRampToValueAtTime(42, t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.32, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.dest(ctx, pan, 1600));
    noise.start(t);

    const osc = ctx.createOscillator();
    const og = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(110, t);
    osc.frequency.exponentialRampToValueAtTime(28, t + 0.9);
    og.gain.setValueAtTime(0.28, t);
    og.gain.exponentialRampToValueAtTime(0.001, t + 0.95);
    osc.connect(og);
    og.connect(this.dest(ctx, pan, 1200));
    osc.start(t);
    osc.stop(t + 1.0);
  }

  public playJet(pan = 0) {
    if (!this.canPlay('jet', 260)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.65;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = Math.random() * 2 - 1;
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 3.5;
    filter.frequency.setValueAtTime(1200, t);
    filter.frequency.exponentialRampToValueAtTime(260, t + dur);
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.001, t);
    gain.gain.linearRampToValueAtTime(0.12, t + 0.14);
    gain.gain.exponentialRampToValueAtTime(0.001, t + dur);
    noise.connect(filter);
    filter.connect(gain);
    gain.connect(this.dest(ctx, pan, 850));
    noise.start(t);
  }

  public playTank(pan = 0) {
    if (!this.canPlay('tank', 180)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, t);
    osc.frequency.exponentialRampToValueAtTime(48, t + 0.18);
    gain.gain.setValueAtTime(0.16, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
    osc.connect(gain);
    gain.connect(this.dest(ctx, pan, 400));
    osc.start(t);
    osc.stop(t + 0.22);
  }

  public playError() {
    if (!this.canPlay('err', 150)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'square';
    osc.frequency.setValueAtTime(150, t);
    osc.frequency.setValueAtTime(115, t + 0.06);
    gain.gain.setValueAtTime(0.06, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.14);
    osc.connect(gain);
    gain.connect(this.dest(ctx));
    osc.start(t);
    osc.stop(t + 0.15);
  }

  public playCannon(pan = 0) {
    if (!this.canPlay('cannon', 180)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(145, t);
    osc.frequency.exponentialRampToValueAtTime(34, t + 0.24);
    g.gain.setValueAtTime(0.18, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.26);
    osc.connect(g);
    g.connect(this.dest(ctx, pan, 500));
    osc.start(t);
    osc.stop(t + 0.28);
  }

  public playSplash(pan = 0) {
    if (!this.canPlay('splash', 220)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.24;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1100, t);
    filter.frequency.exponentialRampToValueAtTime(420, t + dur);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.09, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.dest(ctx, pan, 450));
    src.start(t);
  }

  public playSwordClash(pan = 0) {
    if (!this.canPlay('sword', 160)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [1680, 2140].forEach((f, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'square';
      osc.frequency.setValueAtTime(f, t + idx * 0.02);
      osc.frequency.exponentialRampToValueAtTime(920, t + 0.14);
      g.gain.setValueAtTime(0.045, t + idx * 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.16);
      osc.connect(g);
      g.connect(this.dest(ctx, pan, 400));
      osc.start(t + idx * 0.02);
      osc.stop(t + 0.18);
    });
  }

  public playDrum() {
    if (!this.canPlay('drum', 200)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [0, 0.14].forEach((offset) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(96, t + offset);
      osc.frequency.exponentialRampToValueAtTime(42, t + offset + 0.14);
      g.gain.setValueAtTime(0.2, t + offset);
      g.gain.exponentialRampToValueAtTime(0.001, t + offset + 0.16);
      osc.connect(g);
      g.connect(this.dest(ctx));
      osc.start(t + offset);
      osc.stop(t + offset + 0.17);
    });
  }

  public playParachute() {
    if (!this.canPlay('chute', 240)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const dur = 0.36;
    const bufSize = Math.floor(ctx.sampleRate * dur);
    const buffer = ctx.createBuffer(1, bufSize, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < bufSize; i++) data[i] = (Math.random() * 2 - 1) * Math.sin((i / bufSize) * Math.PI);
    const src = ctx.createBufferSource();
    src.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'highpass';
    filter.frequency.setValueAtTime(900, t);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.08, t);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.dest(ctx));
    src.start(t);
  }

  public playSabotage() {
    if (!this.canPlay('spy', 200)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [320, 260, 190].forEach((freq, i) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, t + i * 0.055);
      g.gain.setValueAtTime(0.06, t + i * 0.055);
      g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.055 + 0.1);
      osc.connect(g);
      g.connect(this.dest(ctx));
      osc.start(t + i * 0.055);
      osc.stop(t + i * 0.055 + 0.11);
    });
  }

  public playSatellite() {
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(880, t);
    osc.frequency.exponentialRampToValueAtTime(1760, t + 0.16);
    osc.frequency.exponentialRampToValueAtTime(660, t + 0.45);
    g.gain.setValueAtTime(0.11, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(g);
    g.connect(this.dest(ctx));
    osc.start(t);
    osc.stop(t + 0.5);
  }

  public playTrain() {
    if (!this.canPlay('train', 2500)) return;
    const ctx = this.ensureCtx();
    if (!ctx) return;
    const t = ctx.currentTime;
    [415, 523].forEach((f) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t);
      g.gain.setValueAtTime(0.05, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + 0.35);
      osc.connect(g);
      g.connect(this.dest(ctx));
      osc.start(t);
      osc.stop(t + 0.36);
    });
  }
}

export const sound = new SoundEngine();
