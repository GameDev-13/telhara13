const SOUND_KEY = 'joker_ludo_sound_enabled_v1';
const MUSIC_KEY = 'joker_ludo_music_enabled_v1';

type AudioListener = () => void;

// Warm royal ambient loop notes (D minor / golden lounge pentatonic in Hz)
const MUSIC_MELODY_SEQ: number[] = [
  293.66, 349.23, 440.0, 523.25, 440.0, 349.23, 329.63, 293.66,
  261.63, 329.63, 392.0, 440.0, 392.0, 329.63, 293.66, 220.0,
];
const MUSIC_BASS_SEQ: number[] = [
  146.83, 146.83, 146.83, 146.83, 130.81, 130.81, 116.54, 110.0,
];

class SoundEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private crystalFilter: BiquadFilterNode | null = null;
  private compressor: DynamicsCompressorNode | null = null;
  private musicGain: GainNode | null = null;
  private musicTimer: number | null = null;
  private musicStep = 0;
  private musicActive = false;
  private listeners = new Set<AudioListener>();

  public enabled = true;
  public musicEnabled = true;
  public volume = 0.95;

  constructor() {
    if (typeof window !== 'undefined') {
      try {
        const s = window.localStorage.getItem(SOUND_KEY);
        if (s === '0') this.enabled = false;
        const m = window.localStorage.getItem(MUSIC_KEY);
        if (m === '0') this.musicEnabled = false;
      } catch {
        // ignore storage restrictions
      }
    }
  }

  public subscribe(listener: AudioListener): () => void {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  }

  private notify() {
    this.listeners.forEach((fn) => fn());
  }

  public setSoundEnabled(next: boolean) {
    this.enabled = next;
    try {
      window.localStorage.setItem(SOUND_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
    this.notify();
  }

  public toggleSound() {
    this.setSoundEnabled(!this.enabled);
  }

  public setMusicEnabled(next: boolean) {
    this.musicEnabled = next;
    try {
      window.localStorage.setItem(MUSIC_KEY, next ? '1' : '0');
    } catch {
      // ignore
    }
    if (next && this.musicActive) {
      this.beginMusicLoop();
    } else if (!next) {
      this.stopMusicLoop();
    }
    this.notify();
  }

  public toggleMusic() {
    this.setMusicEnabled(!this.musicEnabled);
  }

  private getOrCreateContext(): AudioContext | null {
    if (typeof window === 'undefined') return null;
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (AudioCtx) {
        this.ctx = new AudioCtx();
        this.crystalFilter = this.ctx.createBiquadFilter();
        this.crystalFilter.type = 'highshelf';
        this.crystalFilter.frequency.value = 2600;
        this.crystalFilter.gain.value = 6.5;

        this.compressor = this.ctx.createDynamicsCompressor();
        this.compressor.threshold.value = -10;
        this.compressor.knee.value = 18;
        this.compressor.ratio.value = 6;
        this.compressor.attack.value = 0.003;
        this.compressor.release.value = 0.14;

        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 1.45;

        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.16;

        this.crystalFilter.connect(this.compressor);
        this.compressor.connect(this.masterGain);
        this.masterGain.connect(this.ctx.destination);
        this.musicGain.connect(this.ctx.destination);
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  private ensureContext(): { ctx: AudioContext; destination: AudioNode } | null {
    if (!this.enabled) return null;
    const ctx = this.getOrCreateContext();
    if (!ctx) return null;
    return { ctx, destination: this.crystalFilter || ctx.destination };
  }

  private playMusicStep() {
    if (!this.musicEnabled || !this.musicActive) return;
    const ctx = this.getOrCreateContext();
    if (!ctx || !this.musicGain || ctx.state !== 'running') return;

    const now = ctx.currentTime;
    const mFreq = MUSIC_MELODY_SEQ[this.musicStep % MUSIC_MELODY_SEQ.length];
    const bFreq = MUSIC_BASS_SEQ[Math.floor(this.musicStep / 2) % MUSIC_BASS_SEQ.length];

    // Gentle plucked royal melody note
    const melOsc = ctx.createOscillator();
    const melGain = ctx.createGain();
    melOsc.type = 'triangle';
    melOsc.frequency.setValueAtTime(mFreq, now);
    melGain.gain.setValueAtTime(0.0001, now);
    melGain.gain.linearRampToValueAtTime(0.24, now + 0.03);
    melGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.62);
    melOsc.connect(melGain);
    melGain.connect(this.musicGain);
    melOsc.start(now);
    melOsc.stop(now + 0.68);

    // Warm shimmer overtone every other beat
    if (this.musicStep % 2 === 0) {
      const padOsc = ctx.createOscillator();
      const padGain = ctx.createGain();
      padOsc.type = 'sine';
      padOsc.frequency.setValueAtTime(bFreq, now);
      padGain.gain.setValueAtTime(0.0001, now);
      padGain.gain.linearRampToValueAtTime(0.28, now + 0.12);
      padGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.25);
      padOsc.connect(padGain);
      padGain.connect(this.musicGain);
      padOsc.start(now);
      padOsc.stop(now + 1.3);
    }

    this.musicStep += 1;
  }

  private beginMusicLoop() {
    if (this.musicTimer !== null) return;
    if (typeof window === 'undefined') return;
    this.playMusicStep();
    this.musicTimer = window.setInterval(() => this.playMusicStep(), 560);
  }

  private stopMusicLoop() {
    if (this.musicTimer !== null) {
      window.clearInterval(this.musicTimer);
      this.musicTimer = null;
    }
  }

  public startMusic() {
    this.musicActive = true;
    if (this.musicEnabled) {
      this.getOrCreateContext();
      this.beginMusicLoop();
    }
  }

  public stopMusic() {
    this.musicActive = false;
    this.stopMusicLoop();
  }

  private playTone(
    freq: number,
    duration: number,
    type: OscillatorType = 'triangle',
    gainScale = 0.28,
    delay = 0,
    slideTo?: number
  ) {
    const graph = this.ensureContext();
    if (!graph) return;
    const { ctx, destination } = graph;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo !== undefined) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, slideTo), now + duration);
    }
    const peak = Math.max(0.001, Math.min(0.85, gainScale * Math.max(0.25, this.volume)));
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(destination);
    osc.start(now);
    osc.stop(now + duration + 0.025);
  }

  private playNoiseBurst(duration: number, filterFreq: number, gainScale = 0.18, delay = 0) {
    const graph = this.ensureContext();
    if (!graph) return;
    const { ctx, destination } = graph;
    const sampleCount = Math.max(64, Math.floor(ctx.sampleRate * duration));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }
    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = filterFreq;
    filter.Q.value = 1.6;

    const gain = ctx.createGain();
    const peak = Math.max(0.001, Math.min(0.75, gainScale * Math.max(0.25, this.volume)));
    const now = ctx.currentTime + delay;
    gain.gain.setValueAtTime(peak, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(destination);
    src.start(now);
    src.stop(now + duration + 0.01);
  }

  click() {
    this.playTone(760, 0.055, 'triangle', 0.24, 0, 520);
  }

  diceRoll() {
    [0, 0.065, 0.13, 0.20, 0.275, 0.34].forEach((delay, idx) => {
      this.playNoiseBurst(0.04, 1800 + idx * 320, 0.22, delay);
      this.playTone(300 + idx * 75 + Math.random() * 60, 0.045, 'triangle', 0.24, delay, 190);
    });
  }

  tokenHop() {
    this.playTone(540, 0.085, 'triangle', 0.30, 0, 780);
    this.playTone(1080, 0.05, 'sine', 0.16, 0.01, 1320);
  }

  tokenStep(stepNum: number, totalSteps = 6) {
    const safeStep = Math.max(1, Math.min(totalSteps || 6, stepNum));
    const baseFreqs = [392, 440, 493.88, 554.37, 659.25, 739.99];
    const freq = baseFreqs[(safeStep - 1) % baseFreqs.length] + Math.floor((safeStep - 1) / 6) * 160;
    this.playTone(freq, 0.085, 'triangle', 0.32, 0, freq * 1.15);
    this.playTone(freq * 2, 0.045, 'sine', 0.14, 0.005, freq * 2.1);
  }

  chessBoxStep() {
    // Crisp wooden chess piece tap per square
    this.playNoiseBurst(0.042, 1350, 0.24, 0);
    this.playTone(230, 0.085, 'triangle', 0.28, 0, 145);
    this.playTone(460, 0.04, 'sine', 0.12, 0.005, 310);
  }

  tokenCapture() {
    this.playNoiseBurst(0.08, 1200, 0.22, 0);
    this.playTone(280, 0.13, 'sawtooth', 0.26, 0, 620);
    this.playTone(620, 0.20, 'triangle', 0.34, 0.08, 980);
    this.playTone(1240, 0.16, 'sine', 0.22, 0.12, 1560);
  }

  captureReturn() {
    const graph = this.ensureContext();
    if (!graph) return;
    const { ctx, destination } = graph;
    const dur = 0.3;
    const now = ctx.currentTime;

    const sampleCount = Math.max(256, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      const env = Math.sin((i / sampleCount) * Math.PI);
      data[i] = (Math.random() * 2 - 1) * (0.4 + 0.6 * env);
    }
    const noise = ctx.createBufferSource();
    noise.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.setValueAtTime(3.2, now);
    filter.frequency.setValueAtTime(4200, now);
    filter.frequency.exponentialRampToValueAtTime(680, now + dur);

    const nGain = ctx.createGain();
    const peak = Math.max(0.001, Math.min(0.85, 0.52 * Math.max(0.3, this.volume)));
    nGain.gain.setValueAtTime(0.001, now);
    nGain.gain.linearRampToValueAtTime(peak, now + 0.03);
    nGain.gain.exponentialRampToValueAtTime(0.001, now + dur);

    noise.connect(filter);
    filter.connect(nGain);
    nGain.connect(destination);
    noise.start(now);
    noise.stop(now + dur + 0.02);

    this.playTone(1380, dur, 'sine', 0.24, 0, 220);
    this.playTone(920, dur * 0.9, 'triangle', 0.14, 0.02, 160);
  }

  private playCrowdCheer(durationSec: number, gainLevel = 0.34, delay = 0) {
    const graph = this.ensureContext();
    if (!graph) return;
    const { ctx, destination } = graph;
    const now = ctx.currentTime + delay;

    [760, 1480].forEach((freq, idx) => {
      const sampleCount = Math.max(512, Math.floor(ctx.sampleRate * durationSec));
      const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < sampleCount; i++) {
        const t = i / sampleCount;
        const swell = Math.sin(t * Math.PI) ** 0.7;
        const wobble = 0.72 + 0.28 * Math.sin(t * Math.PI * (8 + idx * 5));
        data[i] = (Math.random() * 2 - 1) * swell * wobble;
      }
      const src = ctx.createBufferSource();
      src.buffer = buffer;

      const filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(freq, now);
      filter.frequency.linearRampToValueAtTime(freq * 1.18, now + durationSec * 0.4);
      filter.frequency.linearRampToValueAtTime(freq * 0.95, now + durationSec);
      filter.Q.value = idx === 0 ? 1.1 : 1.5;

      const gain = ctx.createGain();
      const peak = Math.max(0.001, Math.min(0.75, gainLevel * (idx === 0 ? 1 : 0.75) * Math.max(0.3, this.volume)));
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(peak, now + 0.12);
      gain.gain.setValueAtTime(peak * 0.9, now + durationSec * 0.65);
      gain.gain.exponentialRampToValueAtTime(0.001, now + durationSec);

      src.connect(filter);
      filter.connect(gain);
      gain.connect(destination);
      src.start(now);
      src.stop(now + durationSec + 0.05);
    });

    const clapStep = 0.11;
    const clapCount = Math.min(18, Math.floor(durationSec / clapStep));
    for (let i = 0; i < clapCount; i++) {
      const jitter = Math.random() * 0.035;
      this.playNoiseBurst(0.045, 2200 + (i % 4) * 380, gainLevel * 0.58, delay + i * clapStep + jitter);
    }
  }

  passCelebration() {
    this.playCrowdCheer(1.35, 0.34, 0.04);
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => {
      this.playTone(f, 0.24, 'triangle', 0.34, i * 0.075);
      this.playTone(f * 2, 0.16, 'sine', 0.18, i * 0.075 + 0.01);
    });
    this.playTone(1318.51, 0.45, 'sine', 0.30, 0.32);
  }

  trapTrigger() {
    this.playTone(320, 0.22, 'sawtooth', 0.24, 0, 120);
    this.playTone(210, 0.28, 'square', 0.18, 0.12, 85);
  }

  ladderClimb() {
    [392, 493.88, 587.33, 739.99, 987.77].forEach((f, i) => {
      this.playTone(f, 0.11, 'triangle', 0.26, i * 0.06);
      this.playTone(f * 2, 0.06, 'sine', 0.12, i * 0.06 + 0.01);
    });
  }

  snakeSlide() {
    this.playTone(760, 0.44, 'sawtooth', 0.22, 0, 170);
    this.playTone(380, 0.42, 'sine', 0.20, 0.02, 120);
  }

  powerUp() {
    this.playTone(587.33, 0.12, 'triangle', 0.28, 0, 783.99);
    this.playTone(880, 0.22, 'sine', 0.32, 0.09, 1174.66);
  }

  victory() {
    this.playCrowdCheer(2.6, 0.42, 0.05);
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51, 1567.98];
    notes.forEach((f, i) => {
      this.playTone(f, 0.42, 'triangle', 0.34, i * 0.095);
      this.playTone(f * 2, 0.24, 'sine', 0.18, i * 0.095 + 0.015);
    });
    [523.25, 659.25, 783.99, 1046.5].forEach((f) => {
      this.playTone(f, 0.85, 'triangle', 0.24, 0.62);
    });
  }

  coin() {
    this.playTone(1046.5, 0.09, 'sine', 0.28, 0);
    this.playTone(1396.91, 0.24, 'sine', 0.32, 0.065);
    this.playTone(2093.0, 0.14, 'triangle', 0.16, 0.08);
  }

  emojiPop() {
    this.playTone(680, 0.09, 'sine', 0.26, 0, 1060);
  }

  chatPing() {
    this.playTone(880, 0.075, 'sine', 0.26, 0, 1180);
    this.playTone(1320, 0.12, 'sine', 0.22, 0.06, 1520);
  }

  unlock() {
    this.getOrCreateContext();
    if (this.musicActive && this.musicEnabled) {
      this.beginMusicLoop();
    }
  }
}

export const soundEngine = new SoundEngine();

if (typeof window !== 'undefined') {
  const unlockAudio = () => {
    soundEngine.unlock();
    window.removeEventListener('pointerdown', unlockAudio);
    window.removeEventListener('touchstart', unlockAudio);
  };
  window.addEventListener('pointerdown', unlockAudio, { passive: true });
  window.addEventListener('touchstart', unlockAudio, { passive: true });
}
