import type { Sweet } from './sweets.ts';

// Coordinates are normalized to the jar width, so resizing never breaks the pile.
const RADIUS = 0.125;
const STEP = 1 / 120;

interface Body { x: number; y: number; px: number; py: number; rot: number; sweet: Sweet }
export interface Released { x: number; y: number; size: number; sweet: Sweet }

/** A jar in which sweets physically pile up until it bursts. */
export class Jar {
  private bodies: Body[] = [];
  private queue: Sweet[] = [];
  private raf = 0;
  private last = performance.now();
  private debt = 0;
  private spawnWait = 0;
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.raf = requestAnimationFrame(this.frame);
  }

  add(sweet: Sweet, count: number): void {
    for (let i = 0; i < count; i++) this.queue.push(sweet);
  }

  /** Empty the jar and return every sweet with its on-screen position. */
  release(): Released[] {
    const box = this.canvas.getBoundingClientRect();
    const released = this.bodies.map((b) => ({
      x: box.x + b.x * box.width, y: box.y + b.y * box.width,
      size: RADIUS * 2.3 * box.width, sweet: b.sweet,
    }));
    for (const sweet of this.queue) {
      released.push({ x: box.x + box.width / 2, y: box.y + box.height / 2, size: RADIUS * 2.3 * box.width, sweet });
    }
    this.bodies = [];
    this.queue = [];
    return released;
  }

  stop(): void {
    cancelAnimationFrame(this.raf);
  }

  private step(floor: number): void {
    this.spawnWait -= STEP;
    if (this.queue.length && this.spawnWait <= 0) {
      this.spawnWait = 0.045;
      const x = 0.3 + Math.random() * 0.4;
      this.bodies.push({
        x, y: -RADIUS, px: x + (Math.random() - 0.5) * 0.01, py: -RADIUS - 0.018,
        rot: Math.random() * 6, sweet: this.queue.shift()!,
      });
    }
    for (const b of this.bodies) {
      const vx = (b.x - b.px) * 0.985;
      const vy = (b.y - b.py) * 0.995;
      b.px = b.x;
      b.py = b.y;
      b.x += vx;
      b.y += vy + 9 * STEP * STEP;
      b.rot += vx * 5;
    }
    for (let n = 0; n < 6; n++) {
      for (let i = 0; i < this.bodies.length; i++) {
        const a = this.bodies[i];
        for (let j = i + 1; j < this.bodies.length; j++) {
          const b = this.bodies[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const d = Math.hypot(dx, dy) || 0.001;
          const push = (RADIUS * 2 - d) / 2;
          if (push <= 0) continue;
          a.x -= (dx / d) * push;
          a.y -= (dy / d) * push;
          b.x += (dx / d) * push;
          b.y += (dy / d) * push;
        }
        a.x = Math.min(1 - RADIUS, Math.max(RADIUS, a.x));
        a.y = Math.min(floor - RADIUS, a.y);
      }
    }
  }

  private frame = (now: number): void => {
    const { canvas, ctx } = this;
    const width = canvas.clientWidth;
    const dpr = Math.min(devicePixelRatio, 2);
    const w = Math.round(width * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    this.debt += Math.min(0.05, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    for (; this.debt >= STEP; this.debt -= STEP) this.step(h / Math.max(1, w));

    ctx.clearRect(0, 0, w, h);
    const size = RADIUS * 2.3 * w;
    for (const b of this.bodies) {
      ctx.save();
      ctx.translate(b.x * w, b.y * w);
      ctx.rotate(b.rot);
      ctx.drawImage(b.sweet.image, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
    this.raf = requestAnimationFrame(this.frame);
  };
}
