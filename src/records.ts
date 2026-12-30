// What the page for parents reports. No DOM, so the arithmetic can be tested.
import { factKey, median, type Stats } from './game.ts';

export type Mode = 'pop' | 'quiz' | 'suika' | 'cake' | 'land';

/** One finished game. */
export interface LogEntry {
  /** Epoch milliseconds. */
  t: number;
  mode: Mode;
  /** Always 0 in the merging and chocolate games, which ask no questions. */
  correct: number;
  misses: number;
  /** Median recall time; only measured in the 20-question mode. */
  ms: number | null;
}

const LOG_LIMIT = 1000;
/** Fewer timed answers than this say too little about a round. */
const MIN_TIMED = 5;

export function logGame(log: LogEntry[], mode: Mode, correct: number, misses: number, times: number[] = [], now = Date.now()): LogEntry[] {
  const ms = times.length >= MIN_TIMED ? Math.round(median(times)!) : null;
  return [...log, { t: now, mode, correct, misses, ms }].slice(-LOG_LIMIT);
}

export interface Point { t: number; ms: number }

export const speedPoints = (log: LogEntry[]): Point[] =>
  log.flatMap((e) => (e.mode === 'quiz' && e.ms !== null ? [{ t: e.t, ms: e.ms }] : []));

export interface Change { before: number; after: number; /** Too few rounds to trust yet. */ tentative: boolean }

/** Compare three rounds at each end when possible, since a single round is noisy. */
export function speedChange(points: Point[]): Change | null {
  if (points.length < 2) return null;
  const n = points.length >= 6 ? 3 : 1;
  const mid = (part: Point[]) => median(part.map((p) => p.ms))!;
  return { before: mid(points.slice(0, n)), after: mid(points.slice(-n)), tentative: n === 1 };
}

export type Speed = 'fast' | 'usual' | 'slow' | 'unknown';

/**
 * Each fact compared with the player's own typical time. The two sources have
 * different scales, so each is normalized by its own median first.
 */
export function factSpeeds(...sources: Stats[]): Record<string, Speed> {
  const typical = sources.map((s) => median(Object.values(s).flatMap((f) => f.times)));
  const result: Record<string, Speed> = {};
  for (let a = 2; a <= 9; a++) {
    for (let b = a; b <= 9; b++) {
      const key = factKey(a, b);
      const ratios = sources.flatMap((s, i) => (s[key]?.times ?? []).map((ms) => ms / typical[i]!));
      const ratio = median(ratios);
      result[key] = ratio === undefined || ratios.length < 2 ? 'unknown' : ratio <= 0.85 ? 'fast' : ratio >= 1.25 ? 'slow' : 'usual';
    }
  }
  return result;
}

const dayOf = (t: number) => new Date(t).toDateString();

export function activity(log: LogEntry[], now = Date.now(), days = 14): { days: number; games: number; answers: number } {
  const start = new Date(now);
  start.setHours(0, 0, 0, 0);
  start.setDate(start.getDate() - (days - 1));
  const recent = log.filter((e) => e.t >= start.getTime());
  return {
    days: new Set(recent.map((e) => dayOf(e.t))).size,
    games: recent.length,
    answers: recent.reduce((sum, e) => sum + e.correct, 0),
  };
}
