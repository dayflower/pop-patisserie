import type { Sweet } from './sweets.ts';

/** A sweet to throw, at its on-screen position. */
interface Released { x: number; y: number; size: number; sweet: Sweet }

interface Particle {
  x: number; y: number; vx: number; vy: number;
  rot: number; spin: number; size: number;
  life: number; max: number; gravity: number;
  /** Share of the speed lost per second. */
  drag?: number;
  color?: string; image?: HTMLImageElement; round: boolean; alpha: number;
}
interface Ring { x: number; y: number; life: number; max: number; radius: number; color: string }

export const calmMotion = matchMedia('(prefers-reduced-motion: reduce)');

/** A full-screen particle layer. It only animates while something is alive. */
export class Fx {
  private ctx: CanvasRenderingContext2D;
  private particles: Particle[] = [];
  private rings: Ring[] = [];
  private last = 0;
  private running = false;
  private canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    const resize = () => {
      const dpr = Math.min(devicePixelRatio, 2);
      canvas.width = innerWidth * dpr;
      canvas.height = innerHeight * dpr;
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    addEventListener('resize', resize);
  }

  burst(x: number, y: number, colors: string[], count: number, power: number): void {
    if (calmMotion.matches) count = Math.ceil(count / 5);
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = power * (0.25 + Math.random() * 0.75);
      const max = 0.6 + Math.random() * 0.6;
      this.particles.push({
        x, y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - power * 0.35,
        rot: Math.random() * 6, spin: (Math.random() - 0.5) * 14,
        size: 5 + Math.random() * 11, life: max, max, gravity: 1500,
        color: colors[i % colors.length], round: Math.random() < 0.5, alpha: 1,
      });
    }
    this.rings.push({ x, y, life: 0.4, max: 0.4, radius: power * 0.3, color: colors[0] });
    this.start();
  }

  /** Throw whole sweets across the screen. */
  explode(items: Released[], copies = 3): void {
    if (calmMotion.matches) return;
    const reach = Math.max(innerWidth, innerHeight);
    for (const item of items) {
      for (let i = 0; i < copies; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = reach * (0.35 + Math.random() * 0.9);
        this.particles.push({
          x: item.x, y: item.y,
          vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - reach * 0.45,
          rot: Math.random() * 6, spin: (Math.random() - 0.5) * 16,
          size: item.size * (0.8 + Math.random() * 0.9), life: 1.5, max: 1.5, gravity: reach * 1.9,
          image: item.sweet.image, round: false, alpha: 1,
        });
      }
    }
    this.start();
  }

  /** A spark that climbs to a point and arrives after `seconds`. */
  rocket(fromX: number, fromY: number, x: number, y: number, seconds: number): void {
    if (calmMotion.matches) return;
    this.particles.push({
      x: fromX, y: fromY, vx: (x - fromX) / seconds, vy: (y - fromY) / seconds,
      rot: 0, spin: 0, size: 12, life: seconds, max: seconds, gravity: 0,
      color: '#ffcc4d', round: true, alpha: 1,
    });
    this.start();
  }

  /** A round shell: it opens at once, then hangs in the air and sinks. */
  firework(x: number, y: number, colors: string[], radius: number): void {
    const drag = 3.2;
    const spokes = calmMotion.matches ? 8 : 26;
    for (const [shell, reach] of [1, 0.66, 0.33].entries()) {
      for (let i = 0; i < spokes; i++) {
        const angle = ((i + shell / 2) / spokes) * Math.PI * 2;
        const speed = radius * reach * drag * (0.94 + Math.random() * 0.12);
        const max = 1.1 + Math.random() * 0.4;
        this.particles.push({
          x, y, vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed,
          rot: 0, spin: 0, size: Math.max(5, radius * 0.06) * (1 - shell * 0.15), life: max, max, gravity: 170, drag,
          color: colors[shell % colors.length], round: true, alpha: 1,
        });
      }
    }
    this.rings.push({ x, y, life: 0.35, max: 0.35, radius: radius * 0.8, color: colors[0] });
    this.start();
  }

  /** Move everything still flying to another layer, e.g. behind the cards. */
  handOver(to: Fx): void {
    to.particles.push(...this.particles);
    to.rings.push(...this.rings);
    this.particles = [];
    this.rings = [];
    to.start();
  }

  clear(): void {
    this.particles = [];
    this.rings = [];
  }

  private start(): void {
    if (this.running) return;
    this.running = true;
    this.last = performance.now();
    requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    const dt = Math.min(0.04, Math.max(0, (now - this.last) / 1000));
    this.last = now;
    const { ctx } = this;
    ctx.clearRect(0, 0, innerWidth, innerHeight);

    this.rings = this.rings.filter((r) => (r.life -= dt) > 0);
    for (const r of this.rings) {
      const t = 1 - r.life / r.max;
      ctx.globalAlpha = 1 - t;
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 14 * (1 - t);
      ctx.beginPath();
      ctx.arc(r.x, r.y, r.radius * (1 - (1 - t) ** 3), 0, Math.PI * 2);
      ctx.stroke();
    }

    this.particles = this.particles.filter((p) => (p.life -= dt) > 0 && p.y < innerHeight + 80);
    for (const p of this.particles) {
      p.vy += p.gravity * dt;
      if (p.drag) {
        const keep = Math.exp(-p.drag * dt);
        p.vx *= keep;
        p.vy *= keep;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      ctx.save();
      ctx.globalAlpha = Math.min(p.alpha, (p.life / p.max) * 2.5);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      if (p.image) {
        ctx.drawImage(p.image, -p.size / 2, -p.size / 2, p.size, p.size);
      } else {
        ctx.fillStyle = p.color!;
        ctx.beginPath();
        if (p.round) ctx.arc(0, 0, p.size / 2, 0, Math.PI * 2);
        else ctx.rect(-p.size / 2, -p.size / 3, p.size, p.size * 0.66);
        ctx.fill();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    if (this.particles.length || this.rings.length) {
      requestAnimationFrame(this.frame);
    } else {
      this.running = false;
      ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    }
  };
}
