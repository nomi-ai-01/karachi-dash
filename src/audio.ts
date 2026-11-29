const BHAIRAV = [261.63, 277.18, 329.63, 349.23, 392.0, 415.3, 493.88, 523.25];
const MELODY = [0, 2, 4, 2, 5, 4, 2, 1, 0, 2, 4, 6, 7, 6, 4, 2];

class AudioManager {
  private ctx?: AudioContext;
  private master?: GainNode;
  private musicRun = 0;
  muted = false;

  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext;
      if (!AC) return;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.muted ? 0 : 0.5;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') void this.ctx.resume();
  }

  setMuted(m: boolean) {
    this.muted = m;
    if (this.bg) this.bg.muted = m;
    if (this.master && this.ctx) this.master.gain.setTargetAtTime(m ? 0 : 0.5, this.ctx.currentTime, 0.02);
  }

  private tone(freq: number, dur: number, type: OscillatorType, vol: number, slideTo?: number, delay = 0) {
    if (!this.ctx || !this.master) return;
    const t0 = this.ctx.currentTime + delay;
    const osc = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(vol, t0 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g).connect(this.master);
    osc.start(t0);
    osc.stop(t0 + dur + 0.05);
  }

  private noise(dur: number, vol: number, cutoff: number) {
    if (!this.ctx || !this.master) return;
    const n = Math.floor(this.ctx.sampleRate * dur);
    const buf = this.ctx.createBuffer(1, n, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = cutoff;
    const g = this.ctx.createGain();
    g.gain.value = vol;
    src.connect(f).connect(g).connect(this.master);
    src.start();
  }

  coin() {
    this.tone(988, 0.08, 'square', 0.1);
    this.tone(1319, 0.16, 'square', 0.1, undefined, 0.07);
  }
  jump() {
    this.tone(320, 0.22, 'sine', 0.25, 700);
  }
  slide() {
    this.noise(0.3, 0.18, 1400);
  }
  swish() {
    this.noise(0.12, 0.08, 2500);
  }
  /** two-tone train horn (a moving train is coming) */
  horn() {
    this.tone(311, 0.45, 'sawtooth', 0.09);
    this.tone(392, 0.45, 'sawtooth', 0.09);
  }
  crash() {
    this.noise(0.55, 0.5, 500);
    this.tone(130, 0.5, 'sawtooth', 0.3, 40);
  }

  private bg?: HTMLAudioElement;

  /** Background music (public/audio/music.mp3, ~0.8 MB, loops). */
  /** footstep: short soft thud */
  step() {
    this.noise(0.06, 0.12, 700);
  }
  /** bumping the side of a train: heavy thud + scrape */
  thud() {
    this.tone(110, 0.25, 'sine', 0.35, 45);
    this.noise(0.25, 0.25, 900);
  }
  /** button tap */
  click() {
    this.tone(660, 0.06, 'triangle', 0.12);
  }
  /** a train rushing past */
  whoosh() {
    this.noise(0.5, 0.12, 1800);
  }

  startMusic() {
    if (!this.bg) {
      this.bg = new Audio('audio/music.mp3');
      this.bg.loop = true;
      this.bg.preload = 'auto';
    }
    this.bg.volume = 0.4;
    this.bg.muted = this.muted;
    void this.bg.play().catch(() => {
      /* the browser may block it until the first tap: it starts on the next call */
    });
  }

  stopMusic() {
    this.bg?.pause();
  }
}

export const audio = new AudioManager();
