// Rules of the merging game. No DOM, so it can be simulated in tests.
import type { Rng } from './game.ts';
import { STEP } from './physics.ts';
import type { Fact } from './pop.ts';

/** Coins for one game. */
export const SUIKA_COST = 2;
/** Answers in the order they grow. */
export const STAGES = {
  mix: [4, 6, 8, 9, 12, 16, 18, 24, 36],
  five: [5, 10, 15, 20, 25, 30, 35, 40, 45],
  seven: [7, 14, 21, 28, 35, 42, 49, 56, 63],
};
export type Stage = keyof typeof STAGES;
export const STAGE_KEYS = Object.keys(STAGES) as Stage[];

/** `easy` gives every number its own look; `hard` shares one look among three numbers. */
export const LEVELS = ['easy', 'hard'] as const;
export type Level = (typeof LEVELS)[number];

export const GRADES = 9;
/** Only the smallest grades fall from above. */
export const DROP_GRADES = 5;
/** Seconds above the line that end the game. */
export const OVERFLOW_LIMIT = 1.5;
/** Seconds above the line that count as a danger. Longer than any sweet takes to fall past it. */
export const WARN_AFTER = 0.6;
const LAST_FACTOR = 10;
/** The danger begins when the pile reaches this share of the jar's height below the line. */
const DANGER_ZONE = 0.25;
/** This many drops in a row without a merge end the combo. Never a time, so nobody has to hurry. */
const COMBO_DROPS = 2;

// Physics. Units: the jar is 1 wide, y grows downwards and y = 0 is the line. Unlike the pile of the pop puzzle,
// sweets fall gently and roll without friction, so that the player can follow them and small ones slip into gaps.
/** Many small steps keep a high pile from trembling or sinking into itself. */
const SUBSTEPS = 4;
const H = STEP / SUBSTEPS;
const GRAVITY = 3.75;
const MAX_SPEED = 2.25;
/** Share of the speed kept in each small step. */
const KEEP_X = 0.998;
const KEEP_Y = 0.999;
const TOUCH_GAP = 0.00125;
/** A merged sweet starts at this share of its size and swells, so that it does not blast its neighbours away. */
const NEWBORN = 0.6;
/** Share of its full size that a sweet gains per second. */
const GROWTH = 2;
/** Keeps sweets dropped at the same place from balancing in a perfect tower. Far less than a pixel, so it cannot be seen. */
const WOBBLE = 0.0004;

const EASY_RADII = [0.066, 0.078, 0.091, 0.106, 0.122, 0.139, 0.157, 0.176, 0.196];
const HARD_RADII = [0.085, 0.122, 0.165];

export interface JarShape { height: number; /** Factor for all radii. */ scale: number }
/** Both jars hold about the same number of sweets. */
export const TALL_JAR: JarShape = { height: 1.15, scale: 1 };
export const WIDE_JAR: JarShape = { height: 0.6, scale: 0.72 };

/** Which look a grade has: its own, or one of three. */
export const lookOf = (grade: number, level: Level): number => (level === 'easy' ? grade : Math.floor(grade / 3));
export const radiusOf = (grade: number, level: Level): number => (level === 'easy' ? EASY_RADII : HARD_RADII)[lookOf(grade, level)];
/** Room needed above the line for the sweet that is about to fall. */
export const headroom = (shape: JarShape): number => 2 * EASY_RADII[DROP_GRADES - 1] * shape.scale + 0.03;

/** Every multiplication from 1×1 to 9×9 with this answer, in both orders. */
export function formulasFor(value: number): Fact[] {
  const facts: Fact[] = [];
  for (let a = 1; a <= 9; a++) {
    const b = value / a;
    if (Number.isInteger(b) && b <= 9) facts.push({ a, b });
  }
  return facts;
}

const pick = <T>(list: T[], rng: Rng): T => list[Math.floor(rng() * list.length)];
const write = ({ a, b }: Fact): string => `${a}×${b}`;

/** What is written on a sweet: one of its formulas or, just as likely as each of them, the plain number. */
export const labelFor = (value: number, rng: Rng): string => pick([...formulasFor(value).map(write), String(value)], rng);

/** `2×6 = 3×4 = 12`. Two plain numbers still show one formula. */
export function equation(value: number, labels: string[], rng: Rng): string {
  const formulas = [...new Set(labels)].filter((label) => label !== String(value));
  if (!formulas.length) formulas.push(write(pick(formulasFor(value), rng)));
  return [...formulas, value].join(' = ');
}

/** Each combination of stage and level has its own ranking, since their scores are not comparable. */
export type SuikaTable = `suika-${Stage}-${Level}`;
export const suikaTable = (stage: Stage, level: Level): SuikaTable => `suika-${stage}-${level}`;
export const SUIKA_TABLES = STAGE_KEYS.flatMap((stage) => LEVELS.map((level) => suikaTable(stage, level)));

export interface Piece { grade: number; label: string }

export interface Treat extends Piece {
  x: number; y: number;
  /** Speed in jar widths per second. */
  vx: number; vy: number;
  r: number;
  /** Full size; `r` grows towards it after a merge. */
  size: number;
  /** It has touched the floor or another sweet, so it counts as part of the pile. */
  landed: boolean;
  /** Seconds spent above the line without a break. */
  over: number;
}

export interface Merge { x: number; y: number; grade: number; points: number; text: string; /** The last number leaves nothing behind. */ last: boolean; combo: number }

export class SuikaBoard {
  bodies: Treat[] = [];
  readonly height: number;
  score = 0;
  /** Merges since the last time the combo broke. It changes only the effects, not the score. */
  combo = 0;
  private idleDrops = 0;
  held: Piece;
  next: Piece;
  readonly values: number[];
  private level: Level;
  private shape: JarShape;
  private rng: Rng;

  constructor(stage: Stage, level: Level, shape: JarShape, rng: Rng = Math.random) {
    this.height = shape.height;
    this.values = STAGES[stage];
    this.level = level;
    this.shape = shape;
    this.rng = rng;
    this.held = this.draw();
    this.next = this.draw();
  }

  radius(grade: number): number {
    return radiusOf(grade, this.level) * this.shape.scale;
  }

  /** Where the held sweet hangs when aimed at `x`. */
  aim(x: number): { x: number; y: number } {
    const r = this.radius(this.held.grade);
    return { x: Math.min(1 - r, Math.max(r, x)), y: -r - 0.015 };
  }

  drop(x: number): void {
    // Checked with the next drop, since the latest sweet may still be on its way.
    if (this.idleDrops >= COMBO_DROPS) this.combo = 0;
    this.idleDrops++;
    const at = this.aim(x);
    this.add(this.held, at.x + (this.rng() - 0.5) * WOBBLE, at.y);
    this.held = this.next;
    this.next = this.draw();
  }

  /** Advance by STEP seconds and return the merges that happened. */
  step(): Merge[] {
    const merges: Merge[] = [];
    for (let n = 0; n < SUBSTEPS; n++) merges.push(...this.substep());
    for (const b of this.bodies) b.over = b.y - b.r < 0 ? b.over + STEP : 0;
    return merges;
  }

  /** Move everything, push overlaps apart, then take the speed from where each sweet really ended up. */
  private substep(): Merge[] {
    const { bodies } = this;
    // Relative to the size of the sweets, both jars feel the same.
    const { scale } = this.shape;
    const from = bodies.map((b) => {
      const { x, y } = b;
      b.r = Math.min(b.size, b.r + b.size * GROWTH * H);
      b.vy += GRAVITY * scale * H;
      b.x += b.vx * H;
      b.y += b.vy * H;
      return { x, y };
    });
    const pairs = this.separate();
    bodies.forEach((b, i) => {
      b.x = Math.min(1 - b.r, Math.max(b.r, b.x));
      if (b.y >= this.height - b.r) {
        b.y = this.height - b.r;
        b.landed = true;
      }
      b.vx = ((b.x - from[i].x) / H) * KEEP_X;
      b.vy = ((b.y - from[i].y) / H) * KEEP_Y;
      const brake = Math.min(1, (MAX_SPEED * scale) / (Math.hypot(b.vx, b.vy) || 1));
      b.vx *= brake;
      b.vy *= brake;
    });
    if (!pairs.length) return [];
    const used = new Set<Treat>();
    const merges: Merge[] = [];
    for (const [a, b] of pairs) {
      if (used.has(a) || used.has(b)) continue;
      used.add(a).add(b);
      merges.push(this.merge(a, b));
    }
    this.bodies = bodies.filter((b) => !used.has(b));
    for (const m of merges) if (!m.last) this.grow(m);
    return merges;
  }

  /** Push overlapping sweets apart, the lighter one further, and return the touching pairs of equal value. */
  private separate(): [Treat, Treat][] {
    const { bodies } = this;
    const pairs: [Treat, Treat][] = [];
    for (let i = 0; i < bodies.length; i++) {
      const a = bodies[i];
      for (let j = i + 1; j < bodies.length; j++) {
        const b = bodies[j];
        const dx = b.x - a.x || 1e-6;
        const dy = b.y - a.y;
        const reach = a.r + b.r;
        if (Math.abs(dx) > reach + TOUCH_GAP || Math.abs(dy) > reach + TOUCH_GAP) continue;
        const d = Math.hypot(dx, dy);
        if (d > reach + TOUCH_GAP) continue;
        a.landed = b.landed = true;
        if (a.grade === b.grade) {
          pairs.push([a, b]);
          continue;
        }
        if (d >= reach) continue;
        const massA = a.r * a.r;
        const massB = b.r * b.r;
        const push = (reach - d) / d / (massA + massB);
        a.x -= dx * push * massB;
        a.y -= dy * push * massB;
        b.x += dx * push * massA;
        b.y += dy * push * massA;
      }
    }
    return pairs;
  }

  /** The longest time any sweet has been above the line. */
  get overflow(): number {
    return Math.max(0, ...this.bodies.map((b) => b.over));
  }

  /** How close the pile is to the line: 0 with room to spare, 1 when it gets there. */
  get danger(): number {
    const top = Math.min(this.height, ...this.bodies.filter((b) => b.landed).map((b) => b.y - b.r));
    return Math.min(1, Math.max(0, 1 - top / (DANGER_ZONE * this.height)));
  }

  get full(): boolean {
    return this.overflow >= OVERFLOW_LIMIT;
  }

  private piece(grade: number): Piece {
    return { grade, label: labelFor(this.values[grade], this.rng) };
  }

  private draw(): Piece {
    return this.piece(Math.floor(this.rng() * DROP_GRADES));
  }

  private add(piece: Piece, x: number, y: number): Treat {
    const r = this.radius(piece.grade);
    const treat: Treat = { ...piece, x, y, vx: 0, vy: 0, r, size: r, landed: false, over: 0 };
    this.bodies.push(treat);
    return treat;
  }

  private merge(a: Treat, b: Treat): Merge {
    const { grade } = a;
    const value = this.values[grade];
    const last = grade === GRADES - 1;
    const points = last ? value * LAST_FACTOR : value;
    this.score += points;
    this.combo++;
    this.idleDrops = 0;
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, grade, points, text: equation(value, [a.label, b.label], this.rng), last, combo: this.combo };
  }

  private grow({ grade, x, y }: Merge): void {
    const treat = this.add(this.piece(grade + 1), x, y);
    treat.r = treat.size * NEWBORN;
    treat.landed = true;
  }
}
