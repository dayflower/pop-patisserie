// Pure game rules: no DOM, no storage, so they can be unit-tested directly.

export const ROUND_LENGTH = 20;
export const FEVER_COMBO = 7;
const MISS_COMBO_PENALTY = 3;
const RETRY_DELAY = 3;
const HISTORY_LENGTH = 10;
const DEFAULT_PACE_MS = 2500;

export type Tier = 'cookie' | 'macaron' | 'cake' | 'special';
export type Rng = () => number;

export interface Question {
  a: number;
  b: number;
  retry: boolean;
  /** A surprise question worth extra. */
  gold: boolean;
  /** Asked as `a × ? = product`, so the answer is `b`. */
  hole: boolean;
}

/** Every question right the first time. A retry takes the place of another question, so a comeback never adds up to this. */
export const isPerfect = (correct: number): boolean => correct === ROUND_LENGTH;

export const answerOf = (q: Question): number => (q.hole ? q.b : q.a * q.b);

export interface FactStats {
  /** Recent reaction times of correct answers, oldest first. */
  times: number[];
  misses: number;
}

export type Stats = Record<string, FactStats>;

/** 7x8 and 8x7 are the same fact. */
export const factKey = (a: number, b: number): string =>
  `${Math.min(a, b)}x${Math.max(a, b)}`;

export function median(values: number[]): number | undefined {
  if (values.length === 0) return undefined;
  const sorted = [...values].sort((x, y) => x - y);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** The player's usual reaction time. Rewards are relative to this, not to other people. */
export function personalPace(stats: Stats): number {
  const all = Object.values(stats).flatMap((s) => s.times);
  if (all.length < 10) return DEFAULT_PACE_MS;
  return Math.min(4000, Math.max(1100, median(all)!));
}

function weight(fact: FactStats | undefined, pace: number): number {
  if (!fact) return 1;
  const slowness = (median(fact.times) ?? pace) / pace;
  return Math.min(3, Math.max(0.5, slowness)) + Math.min(1, fact.misses * 0.25);
}

const MAX_HOLES = 5;

const isFluent = (fact: FactStats | undefined, pace: number): boolean =>
  fact !== undefined && fact.times.length >= 2 && fact.misses === 0 && median(fact.times)! <= pace;

/** How strongly facts from the previous round are held back. */
const REPEAT_WEIGHT = 0.15;

/** Pick distinct facts, favouring slow ones and those absent from the previous round. */
export function createRound(stats: Stats, previous: string[] = [], rng: Rng = Math.random): Question[] {
  const pace = personalPace(stats);
  const pool: { a: number; b: number; w: number }[] = [];
  for (let a = 2; a <= 9; a++) {
    for (let b = a; b <= 9; b++) {
      const key = factKey(a, b);
      pool.push({ a, b, w: weight(stats[key], pace) * (previous.includes(key) ? REPEAT_WEIGHT : 1) });
    }
  }
  const picked: Question[] = [];
  while (picked.length < ROUND_LENGTH) {
    let r = rng() * pool.reduce((sum, f) => sum + f.w, 0);
    let i = 0;
    while (i < pool.length - 1 && (r -= pool[i].w) >= 0) i++;
    const [{ a, b }] = pool.splice(i, 1);
    picked.push(rng() < 0.5 ? { a, b, retry: false, gold: false, hole: false } : { a: b, b: a, retry: false, gold: false, hole: false });
  }
  // Two or three surprises, never right at the start.
  const golds = rng() < 0.5 ? 2 : 3;
  for (let placed = 0; placed < golds; ) {
    const q = picked[3 + Math.floor(rng() * (ROUND_LENGTH - 3))];
    if (q.gold) continue;
    q.gold = true;
    placed++;
  }
  // Only facts already recalled quickly are asked backwards, and never as the opener.
  const ready = picked.slice(2).filter((q) => isFluent(stats[factKey(q.a, q.b)], pace));
  for (const q of shuffle(ready, rng).slice(0, MAX_HOLES)) q.hole = true;
  return picked;
}

function shuffle<T>(items: T[], rng: Rng): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/**
 * The answer plus three believable mistakes (neighbours in the table, ten off,
 * swapped digits), so that recalling beats guessing or eliminating.
 */
export function choicesFor(a: number, b: number, rng: Rng = Math.random): number[] {
  const answer = a * b;
  const swapped = (answer % 10) * 10 + Math.floor(answer / 10);
  const wrong = new Set([answer - a, answer + a, answer - b, answer + b, answer - 10, answer + 10]);
  if (answer >= 10 && swapped >= 10) wrong.add(swapped);
  const pool = [...wrong].filter((n) => n > 1 && n !== answer);
  return shuffle([answer, ...shuffle(pool, rng).slice(0, 3)], rng);
}

/** Choices for a missing factor: the answer and nearby one-digit numbers. */
export function holeChoicesFor(answer: number, rng: Rng = Math.random): number[] {
  const near = [-3, -2, -1, 1, 2, 3].map((d) => answer + d).filter((n) => n >= 2 && n <= 9);
  return shuffle([answer, ...shuffle(near, rng).slice(0, 3)], rng);
}

/**
 * Bring a missed question back a few questions later. It replaces a queued
 * question so the round length stays fixed. Returns false if no slot is left.
 */
export function scheduleRetry(round: Question[], index: number): boolean {
  const free = (i: number) => i > index && i < round.length && !round[i].retry;
  let slot = Math.min(index + RETRY_DELAY, round.length - 1);
  while (slot < round.length && !free(slot)) slot++;
  if (slot >= round.length) {
    slot = round.length - 1;
    while (slot > index && !free(slot)) slot--;
  }
  if (!free(slot)) return false;
  round[slot] = { a: round[index].a, b: round[index].b, retry: true, gold: false, hole: round[index].hole };
  return true;
}

export const nextCombo = (combo: number, correct: boolean): number =>
  correct ? combo + 1 : Math.max(0, combo - MISS_COMBO_PENALTY);

/**
 * Time to the first key, plus any long pause before the last key, so that
 * tapping the first digit early and then thinking does not count as fast.
 */
export const reactionTime = (shownAt: number, firstKeyAt: number, lastKeyAt: number): number =>
  firstKeyAt - shownAt + Math.max(0, lastKeyAt - firstKeyAt - 600);

export function tierFor(ms: number, pace: number, retry: boolean): Tier {
  if (retry) return 'special';
  if (ms <= pace * 0.75) return 'cake';
  if (ms <= pace * 1.15) return 'macaron';
  return 'cookie';
}

/** Lights on the garland. Once all are lit, the fireworks go off. */
export const GARLAND_LENGTH = 12;

/** Lights lit by an answer: faster answers bring the fireworks sooner. */
export const lightsFor = (tier: Tier, gold: boolean): number =>
  ({ cookie: 2, macaron: 3, cake: 4, special: 6 })[tier] * (gold ? 2 : 1);

export const multiplier = (combo: number): number => Math.min(10, 1 + Math.floor(combo / 2));

export const pointsFor = (tier: Tier, combo: number, gold: boolean): number =>
  ({ cookie: 100, macaron: 150, cake: 200, special: 300 })[tier] * multiplier(combo) * (gold ? 5 : 1);

/** Each blast in a round is worth more than the previous one. */
export const boomPoints = (nth: number): number => nth * 1000;

const SKIES = 5;

/** The time of day in the scenery, from morning to a festival night. Each blast moves it on. */
export const skyAfter = (booms: number): number => Math.min(booms, SKIES - 1);

/** `ms` is null when the time could not be measured reliably. */
export function recordAnswer(stats: Stats, q: Question, correct: boolean, ms: number | null): void {
  const fact = (stats[factKey(q.a, q.b)] ??= { times: [], misses: 0 });
  if (!correct) {
    fact.misses++;
    return;
  }
  fact.misses = Math.max(0, fact.misses - 1);
  // A retry was just shown its answer, and a missing factor takes longer by
  // nature, so neither time says how fast the product is recalled.
  if (ms !== null && !q.retry && !q.hole) fact.times = [...fact.times, Math.round(ms)].slice(-HISTORY_LENGTH);
}
