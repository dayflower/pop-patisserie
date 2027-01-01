// Rules of the cake cutting game. No DOM, so they can be tested.
import { median, multiplier, tierFor, type Rng, type Tier } from './game.ts';

/** Coins for one game. */
export const CAKE_COST = 1;
/** Side of the cake, in squares. */
export const CAKE_SIDES = { small: 6, medium: 8, large: 10 };
export type CakeSize = keyof typeof CAKE_SIDES;
export const CAKE_SIZES = Object.keys(CAKE_SIDES) as CakeSize[];
export type CakeTable = `cake-${CakeSize}`;
export const cakeTable = (size: CakeSize): CakeTable => `cake-${size}`;
export const CAKE_TABLES = CAKE_SIZES.map(cakeTable);

/** Cakes in one game. A number of cakes, never a time, so that a slow game still finishes. */
export const CAKES = 3;
const CAKE_BONUS = 500;
/** For a cake without a wrong size or a hint. */
export const PERFECT_BONUS = 1000;
/** Fewer cuts than this say too little about the player's pace in this game. */
const MIN_CUTS = 3;
const LONGEST_SIDE = 9;
/** Share of cakes with one piece that is a single row. Rows are counted rather than recalled, so they stay a rare surprise. */
export const ROW_CHANCE = 0.2;
/** A row of two is seen at a glance. */
const SHORTEST_ROW = 3;

export interface Spot { x: number; y: number }
export interface Rect extends Spot { w: number; h: number }
/** The number on a cake tells how many squares its piece has. */
export interface Clue extends Spot { value: number }
export interface Cake { side: number; clues: Clue[]; answer: Rect[] }

export const areaOf = (r: Rect): number => r.w * r.h;
export const covers = (r: Rect, s: Spot): boolean => s.x >= r.x && s.x < r.x + r.w && s.y >= r.y && s.y < r.y + r.h;
export const overlaps = (a: Rect, b: Rect): boolean => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
export const rectBetween = (a: Spot, b: Spot): Rect =>
  ({ x: Math.min(a.x, b.x), y: Math.min(a.y, b.y), w: Math.abs(a.x - b.x) + 1, h: Math.abs(a.y - b.y) + 1 });

/** Indexes of the squares of a piece, row by row. */
function squaresOf(r: Rect, side: number): number[] {
  return Array.from({ length: areaOf(r) }, (_, i) => (r.y + Math.floor(i / r.w)) * side + r.x + (i % r.w));
}

/** A single row or column somewhere on the cake. */
function randomRow(side: number, rng: Rng): Rect {
  const pick = (from: number, to: number) => from + Math.floor(rng() * (to - from + 1));
  const length = pick(SHORTEST_ROW, Math.min(LONGEST_SIDE, side));
  const along = pick(0, side - length);
  const across = pick(0, side - 1);
  return rng() < 0.5 ? { x: along, y: across, w: length, h: 1 } : { x: across, y: along, w: 1, h: length };
}

/** Fill the cake with pieces whose sides are all from 2 to 9, around a single row if asked. Returns null after a bad start. */
function tile(side: number, withRow: boolean, rng: Rng): Rect[] | null {
  const used: boolean[] = Array(side * side).fill(false);
  const pieces: Rect[] = [];
  if (withRow) {
    const row = randomRow(side, rng);
    for (const i of squaresOf(row, side)) used[i] = true;
    pieces.push(row);
  }
  // Ruling out a bad start can take seconds. Giving up and starting afresh is quicker.
  let budget = 300;
  const step = (): boolean => {
    if (budget-- <= 0) return false;
    const at = used.indexOf(false);
    if (at < 0) return true;
    const x = at % side;
    const y = Math.floor(at / side);
    const options: { piece: Rect; key: number }[] = [];
    for (let h = 2; h <= Math.min(LONGEST_SIDE, side - y); h++) {
      for (let w = 2; w <= Math.min(LONGEST_SIDE, side - x); w++) {
        const piece = { x, y, w, h };
        if (w * h > (side * side) / 3 || squaresOf(piece, side).some((i) => used[i])) continue;
        // Tiny pieces are solved by looking rather than recalling, so they are rare.
        const weight = w * h <= 4 ? 0.2 : w * h <= 6 ? 0.7 : 1.5;
        options.push({ piece, key: rng() ** (1 / weight) });
      }
    }
    options.sort((a, b) => b.key - a.key);
    for (const { piece } of options) {
      const squares = squaresOf(piece, side);
      for (const i of squares) used[i] = true;
      pieces.push(piece);
      if (step()) return true;
      pieces.pop();
      for (const i of squares) used[i] = false;
    }
    return false;
  };
  // Hints follow this order, so the row must not always come first.
  return step() ? pieces.sort((a, b) => a.y - b.y || a.x - b.x) : null;
}

/** Number of ways to cut the cake, counted up to `limit`. */
export function countCuts(side: number, clues: Clue[], limit = 2): number {
  const options: { clue: number; squares: number[] }[][] = Array.from({ length: side * side }, () => []);
  clues.forEach((clue, index) => {
    for (let w = 1; w <= side; w++) {
      const h = clue.value / w;
      if (!Number.isInteger(h) || h > side) continue;
      for (let y = Math.max(0, clue.y - h + 1); y <= Math.min(clue.y, side - h); y++) {
        for (let x = Math.max(0, clue.x - w + 1); x <= Math.min(clue.x, side - w); x++) {
          const piece = { x, y, w, h };
          if (clues.some((other, i) => i !== index && covers(piece, other))) continue;
          const option = { clue: index, squares: squaresOf(piece, side) };
          for (const i of option.squares) options[i].push(option);
        }
      }
    }
  });
  const used: boolean[] = Array(side * side).fill(false);
  const done = clues.map(() => false);
  let found = 0;
  const step = (): void => {
    // Go on where the fewest pieces fit, which keeps the search short.
    let best: (typeof options)[number] | null = null;
    for (let i = 0; i < used.length; i++) {
      if (used[i]) continue;
      const open = options[i].filter((o) => !done[o.clue] && o.squares.every((s) => !used[s]));
      if (!best || open.length < best.length) best = open;
      if (!open.length) return;
    }
    if (!best) {
      found++;
      return;
    }
    for (const o of best) {
      done[o.clue] = true;
      for (const i of o.squares) used[i] = true;
      step();
      done[o.clue] = false;
      for (const i of o.squares) used[i] = false;
      if (found >= limit) return;
    }
  };
  step();
  return found;
}

/** A cake that can be cut in one way only, so that a careful player never has to guess. */
export function makeCake(side: number, rng: Rng = Math.random): Cake {
  // Decided once, since cakes with a row are thrown away at another rate than those without.
  const withRow = rng() < ROW_CHANCE;
  for (;;) {
    const answer = tile(side, withRow, rng);
    if (!answer) continue;
    // Moving the numbers is often enough to leave a single way.
    for (let i = 0; i < 6; i++) {
      const clues = answer.map((r) => ({ x: r.x + Math.floor(rng() * r.w), y: r.y + Math.floor(rng() * r.h), value: areaOf(r) }));
      if (countCuts(side, clues) === 1) return { side, clues, answer };
    }
  }
}

export interface Slice extends Rect { clue: Clue; tier: Tier }

export type Cut =
  /** A piece needs exactly one number. */
  | { kind: 'none' | 'many' }
  | { kind: 'size'; clue: Clue }
  | { kind: 'cut'; slice: Slice; points: number; /** Set when this was the last piece. */ finished: { bonus: number; perfect: boolean } | null };

/** One game: some cakes in a row. */
export class CakeGame {
  readonly side: number;
  cake: Cake;
  slices: Slice[] = [];
  score = 0;
  combo = 0;
  /** Right cuts and wrong sizes in the whole game. */
  cuts = 0;
  misses = 0;
  /** Finished cakes, and those among them without a wrong size or a hint. */
  finished = 0;
  perfect = 0;
  private flawless = true;
  /** Clues of this cake that already gave points, so that cutting them again gives none. */
  private paid = new Set<Clue>();
  private times: number[] = [];
  private rng: Rng;

  constructor(size: CakeSize, rng: Rng = Math.random) {
    this.side = CAKE_SIDES[size];
    this.rng = rng;
    this.cake = makeCake(this.side, rng);
  }

  get done(): boolean {
    return this.slices.reduce((sum, s) => sum + areaOf(s), 0) === this.side ** 2;
  }

  /** `ms` is the time since the latest cut, or null when it was interrupted. */
  cut(rect: Rect, ms: number | null): Cut {
    const inside = this.cake.clues.filter((c) => covers(rect, c));
    if (inside.length !== 1) return { kind: inside.length ? 'many' : 'none' };
    const [clue] = inside;
    if (clue.value !== areaOf(rect)) {
      this.misses++;
      this.combo = 0;
      this.flawless = false;
      return { kind: 'size', clue };
    }
    if (this.paid.has(clue)) return this.place(rect, clue, 'cookie', 0);
    this.cuts++;
    this.combo++;
    const pace = this.times.length >= MIN_CUTS ? median(this.times)! : null;
    const tier = ms === null || pace === null ? 'macaron' : tierFor(ms, pace, false);
    if (ms !== null) this.times.push(ms);
    return this.place(rect, clue, tier, clue.value * 10 * multiplier(this.combo) * (tier === 'cake' ? 2 : 1));
  }

  /** Cut one of the missing pieces for the player, for a small part of its points. */
  hint(): Cut | null {
    const { answer, clues } = this.cake;
    const rect = answer.find((r) => !this.slices.some((s) => s.x === r.x && s.y === r.y && s.w === r.w && s.h === r.h));
    if (!rect || this.done) return null;
    this.flawless = false;
    const clue = clues.find((c) => covers(rect, c))!;
    return this.place(rect, clue, 'cookie', this.paid.has(clue) ? 0 : clue.value * 5);
  }

  /** Take back the piece on a square. */
  removeAt(spot: Spot): boolean {
    const before = this.slices.length;
    if (!this.done) this.slices = this.slices.filter((s) => !covers(s, spot));
    return this.slices.length < before;
  }

  undo(): boolean {
    return !this.done && this.slices.pop() !== undefined;
  }

  /** Returns false after the last cake. */
  next(): boolean {
    if (this.finished >= CAKES) return false;
    this.cake = makeCake(this.side, this.rng);
    this.slices = [];
    this.paid.clear();
    this.flawless = true;
    return true;
  }

  /** A new piece replaces those in its way. */
  private place(rect: Rect, clue: Clue, tier: Tier, points: number): Cut {
    const slice = { ...rect, clue, tier };
    this.slices = [...this.slices.filter((s) => !overlaps(s, rect)), slice];
    this.paid.add(clue);
    this.score += points;
    if (!this.done) return { kind: 'cut', slice, points, finished: null };
    const perfect = this.flawless;
    const bonus = perfect ? PERFECT_BONUS : CAKE_BONUS;
    this.finished++;
    if (perfect) this.perfect++;
    this.score += bonus;
    return { kind: 'cut', slice, points, finished: { bonus, perfect } };
  }
}
