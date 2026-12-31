import { FEVER_COMBO, type Tier } from './game.ts';

// All sounds are synthesized, so there are no audio files to load.
const SCALE = [0, 2, 4, 7, 9]; // Major pentatonic: any sequence sounds pleasant.
const BASE = 523.25;

const pitch = (step: number): number => {
  const s = Math.min(step, 14);
  return BASE * 2 ** (Math.floor(s / 5) + SCALE[s % 5] / 12);
};

export class Sound {
  muted = false;
  private ctx?: AudioContext;
  private out?: AudioNode;

  /** Must be called from a user gesture; browsers block audio until then. */
  unlock(): void {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      const comp = this.ctx.createDynamicsCompressor();
      const gain = this.ctx.createGain();
      gain.gain.value = 0.6;
      gain.connect(comp).connect(this.ctx.destination);
      this.out = gain;
    }
    if (this.ctx.state !== 'running') void this.ctx.resume();
  }

  private tone(freq: number, at: number, dur: number, vol: number, type: OscillatorType = 'triangle', to = freq): void {
    if (this.muted || !this.ctx || !this.out) return;
    const t = this.ctx.currentTime + at;
    const osc = this.ctx.createOscillator();
    const env = this.ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (to !== freq) osc.frequency.exponentialRampToValueAtTime(to, t + dur);
    env.gain.setValueAtTime(0.0001, t);
    env.gain.exponentialRampToValueAtTime(vol, t + 0.006);
    env.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(env).connect(this.out);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  private noise(vol: number, dur: number, freq: number, at = 0): void {
    if (this.muted || !this.ctx || !this.out) return;
    const { ctx } = this;
    const buf = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
    const src = ctx.createBufferSource();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    src.buffer = buf;
    filter.type = 'bandpass';
    filter.frequency.value = freq;
    gain.gain.value = vol;
    src.connect(filter).connect(gain).connect(this.out);
    src.start(ctx.currentTime + at);
  }

  key(): void {
    this.tone(880, 0, 0.05, 0.12, 'sine');
  }

  correct(tier: Tier, combo: number): void {
    const f = pitch(combo - 1);
    this.tone(180, 0, 0.12, 0.5, 'sine', 70); // Low thump gives the pop some weight.
    this.noise(0.5, 0.09, 2600);
    this.tone(f, 0, 0.35, 0.35);
    if (tier !== 'cookie') this.tone(f * 1.5, 0.05, 0.35, 0.22);
    if (tier === 'cake' || tier === 'special') {
      this.tone(f * 2, 0.1, 0.5, 0.2);
      this.tone(f * 3, 0.15, 0.6, 0.08, 'sine');
    }
    if (tier === 'special') [0, 1, 2, 3, 5].forEach((s, i) => this.tone(pitch(s + 5), 0.2 + i * 0.06, 0.4, 0.2));
  }

  gold(): void {
    [7, 9, 10, 12].forEach((s, i) => this.tone(pitch(s), i * 0.05, 0.3, 0.14, 'sine'));
  }

  /** Rising tension followed by the blast, `delay` seconds later. */
  boom(delay: number, nth: number): void {
    this.tone(160, 0, delay, 0.22, 'sawtooth', 1100);
    this.tone(150, delay, 0.7, 1, 'sine', 32);
    this.noise(1.6, 0.6, 500, delay);
    this.noise(0.7, 0.35, 3500, delay);
    [0, 2, 3, 5, 7, 8, 10, 12].forEach((s, i) => this.tone(pitch(s + Math.min(nth - 1, 2)), delay + 0.08 + i * 0.045, 0.5, 0.24));
  }

  private beatTimer = 0;
  private nextBeat = 0;
  private stepNo = 0;
  /** Current combo: more instruments join as it grows. */
  intensity = 0;

  startMusic(): void {
    this.stopMusic();
    this.stepNo = 0;
    this.nextBeat = 0;
    this.intensity = 0;
    this.beatTimer = window.setInterval(() => this.schedule(), 40);
  }

  stopMusic(): void {
    clearInterval(this.beatTimer);
  }

  /** Schedule slightly ahead on the audio clock, since timers are not precise. */
  private schedule(): void {
    if (!this.ctx || this.ctx.state !== 'running' || document.hidden) return;
    const now = this.ctx.currentTime;
    if (this.nextBeat < now) this.nextBeat = now + 0.03;
    while (this.nextBeat < now + 0.15) {
      this.playStep(this.stepNo++, this.nextBeat - now);
      this.nextBeat += 60 / (this.intensity >= FEVER_COMBO ? 144 : 126) / 4;
    }
  }

  private playStep(step: number, at: number): void {
    const beat = step % 16;
    const root = [0, 7, 9, 5][Math.floor(step / 16) % 4]; // C G Am F
    const hz = (semi: number) => 65.41 * 2 ** (semi / 12);
    const fever = this.intensity >= FEVER_COMBO;
    if (beat % 4 === 0) this.tone(120, at, 0.14, 0.4, 'sine', 45);
    if (fever ? beat % 2 === 0 : beat % 8 === 0 || beat % 8 === 3) this.tone(hz(root + (fever && beat % 4 === 2 ? 12 : 0)), at, 0.16, 0.24);
    if (this.intensity >= 2 && beat % 4 === 2) this.noise(0.16, 0.05, 8000, at);
    if (this.intensity >= 4 && beat % 8 === 4) this.noise(0.4, 0.12, 1800, at);
    if (this.intensity >= 5 && (fever || beat % 2 === 0)) {
      const chord = [0, root === 9 ? 3 : 4, 7, 12];
      this.tone(hz(root + 24 + chord[(fever ? beat : beat / 2) % 4]), at, 0.12, fever ? 0.09 : 0.06, 'square');
    }
  }

  /** Two soft thumps, louder as `strength` goes from 0 to 1. */
  heartbeat(strength: number): void {
    const vol = 0.35 + strength * 0.55;
    // Phone speakers hardly play the low part, so start higher and let it fall.
    this.tone(150, 0, 0.13, vol, 'sine', 55);
    this.tone(120, 0.16, 0.15, vol * 0.7, 'sine', 48);
  }

  /** Deliberately soft: a miss should not feel like a punishment. */
  miss(): void {
    this.tone(330, 0, 0.22, 0.16, 'sine', 262);
  }

  fever(): void {
    [0, 2, 3, 5, 7, 8, 10].forEach((s, i) => this.tone(pitch(s), i * 0.055, 0.45, 0.25));
  }

  /** For a perfect round: a run up to a long, full chord. */
  fanfare(): void {
    [0, 0, 0, 2, 3, 5].forEach((s, i) => this.tone(pitch(s + 2), i * 0.12, 0.3, 0.26));
    [0, 2, 3, 5, 7, 10].forEach((s) => this.tone(pitch(s), 0.78, 1.3, 0.17));
    this.tone(130.81, 0.78, 1.2, 0.4);
  }

  finish(): void {
    [0, 2, 4, 5].forEach((s, i) => this.tone(pitch(s), i * 0.11, 0.7, 0.28));
  }

  place(i: number): void {
    this.tone(pitch(i % 15), 0, 0.18, 0.14);
  }
}
