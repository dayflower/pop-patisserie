// Circle physics shared by the puzzle modes. No DOM, so it can be simulated in tests.
// Units: the jar is 1 wide, y grows downwards and y = 0 is the rim.

export const STEP = 1 / 120;
const GRAVITY = 14;
const ITERATIONS = 8;

export interface Ball {
  x: number; y: number; px: number; py: number;
  r: number; rot: number; age: number;
}

export class Pile<T extends Ball> {
  bodies: T[] = [];
  readonly height: number;

  constructor(height: number) {
    this.height = height;
  }

  /** Advance by STEP seconds and return the pairs that touched. */
  protected advance(): [T, T][] {
    for (const b of this.bodies) {
      const vx = (b.x - b.px) * 0.99;
      const vy = (b.y - b.py) * 0.995;
      b.px = b.x;
      b.py = b.y;
      b.x += vx;
      b.y += vy + GRAVITY * STEP * STEP;
      b.rot += vx / b.r;
      b.age += STEP;
    }
    const touching: [T, T][] = [];
    for (let n = 0; n < ITERATIONS; n++) this.separate(n === 0 ? touching : null);
    return touching;
  }

  private separate(touching: [T, T][] | null): void {
    const { bodies } = this;
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const reach = a.r + b.r;
        if (Math.abs(dx) > reach || Math.abs(dy) > reach) continue;
        const d = Math.hypot(dx, dy) || 1e-6;
        if (d >= reach) continue;
        touching?.push([a, b]);
        const nx = dx / d;
        const ny = dy / d;
        const shareA = (b.r * b.r) / (a.r * a.r + b.r * b.r);
        const push = reach - d;
        a.x -= nx * push * shareA;
        a.y -= ny * push * shareA;
        b.x += nx * push * (1 - shareA);
        b.y += ny * push * (1 - shareA);
        // Friction: bleed off sliding along the contact.
        const slip = ((b.x - b.px - a.x + a.px) * -ny + (b.y - b.py - a.y + a.py) * nx) * 0.03;
        a.x += -ny * slip * shareA;
        a.y += nx * slip * shareA;
        b.x -= -ny * slip * (1 - shareA);
        b.y -= nx * slip * (1 - shareA);
      }
    }
    for (const b of bodies) {
      b.x = Math.min(1 - b.r, Math.max(b.r, b.x));
      if (b.y > this.height - b.r) {
        b.y = this.height - b.r;
        b.px += (b.x - b.px) * 0.05;
      }
    }
  }
}
