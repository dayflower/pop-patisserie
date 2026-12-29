// Rules of the merge puzzle. No DOM, so it can be simulated in tests.
import { Pile, STEP, type Ball } from './physics.ts';

export const JAR_HEIGHT = 1.15;
export const DROP_Y = -0.12;
export const RADII = [0.055, 0.075, 0.097, 0.12, 0.145, 0.172, 0.202, 0.235, 0.27, 0.31];
export const TOP_LEVEL = RADII.length - 1;
/** A star that merges with whatever it touches. */
export const WILD = -1;
const WILD_RADIUS = 0.07;
/** Initial speed, so rapid drops do not collide at the spawn point. */
const DROP_SPEED = 2;
/** Seconds a sweet may stick out over the rim before the game ends. */
const OVERFLOW_LIMIT = 1.5;
const CHAIN_WINDOW = 1;
const DROP_WEIGHTS = [0.3, 0.27, 0.2, 0.14, 0.09];

export interface Body extends Ball { target: number; level: number; over: number }

export interface Merge {
  x: number; y: number;
  /** Level of the new sweet, or TOP_LEVEL + 1 when two of the largest vanish. */
  level: number;
  chain: number;
}

export const radiusOf = (level: number): number => (level === WILD ? WILD_RADIUS : RADII[level]);

export const mergePoints = (level: number, chain: number): number =>
  level > TOP_LEVEL ? 5000 : (10 * (level + 1) * (level + 2) * Math.min(chain, 5)) / 2;

export function randomLevel(rng: () => number = Math.random): number {
  let r = rng();
  for (let level = 0; level < DROP_WEIGHTS.length; level++) {
    if ((r -= DROP_WEIGHTS[level]) < 0) return level;
  }
  return 0;
}

export class World extends Pile<Body> {
  over = false;
  private chain = 0;
  private sinceMerge = Infinity;

  constructor() {
    super(JAR_HEIGHT);
  }

  drop(x: number, level: number): void {
    const r = radiusOf(level);
    const cx = Math.min(1 - r, Math.max(r, x));
    this.bodies.push({ x: cx, y: DROP_Y, px: cx, py: DROP_Y - DROP_SPEED * STEP, r, target: r, level, rot: 0, age: 0, over: 0 });
  }

  /** How close the pile is to the rim: 0 when empty, 1 when reaching it. */
  danger(): number {
    let top = JAR_HEIGHT;
    for (const b of this.bodies) if (b.age > 1) top = Math.min(top, b.y - b.r);
    return Math.min(1, Math.max(0, 1 - top / JAR_HEIGHT));
  }

  /** Longest time any sweet has been over the rim, as a share of the limit. */
  overflow(): number {
    return Math.min(1, Math.max(0, ...this.bodies.map((b) => b.over / OVERFLOW_LIMIT)));
  }

  /** Advance by STEP seconds. */
  step(): Merge[] {
    if (this.over) return [];
    this.sinceMerge += STEP;
    // Grow gradually so that a merge nudges its neighbours instead of launching them.
    for (const b of this.bodies) b.r = Math.min(b.target, b.r + STEP);
    const touching = this.advance();
    const merges = this.merge(touching);
    for (const b of this.bodies) {
      b.over = b.age > 1 && b.y - b.r < 0 ? b.over + STEP : 0;
      if (b.over > OVERFLOW_LIMIT) this.over = true;
    }
    return merges;
  }

  private merge(touching: [Body, Body][]): Merge[] {
    const used = new Set<Body>();
    const merges: Merge[] = [];
    for (const [a, b] of touching) {
      if (used.has(a) || used.has(b)) continue;
      const wild = a.level === WILD || b.level === WILD;
      if (wild ? a.level === b.level : a.level !== b.level) continue;
      used.add(a).add(b);
      this.chain = this.sinceMerge < CHAIN_WINDOW ? this.chain + 1 : 1;
      this.sinceMerge = 0;
      const level = Math.max(a.level, b.level) + 1;
      const base = a.level === WILD ? b : b.level === WILD ? a : null;
      const x = base ? base.x : (a.x + b.x) / 2;
      const y = base ? base.y : (a.y + b.y) / 2;
      merges.push({ x, y, level, chain: this.chain });
      if (level > TOP_LEVEL) continue;
      const target = RADII[level];
      this.bodies.push({
        x, y, px: x, py: y, r: Math.min(target, RADII[level - 1] ?? target), target, level,
        rot: base?.rot ?? 0, age: 0, over: 0,
      });
    }
    if (used.size) this.bodies = this.bodies.filter((b) => !used.has(b));
    return merges;
  }
}
