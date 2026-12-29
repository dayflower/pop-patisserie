// High scores kept for each player. No DOM, so the rules can be tested.
import type { Mode } from './records.ts';

export interface Rank {
  score: number;
  /** Epoch milliseconds, or null for a best score saved before dates were kept. */
  t: number | null;
}

export type Tops = Record<Mode, Rank[]>;

/** Rows on the ranking page. */
export const RANKS = 5;
/** Places shown and celebrated after a game. */
export const PODIUM = 3;

/** `place` counts from 0, or is -1 when the score did not make the list. */
export function addRank(list: Rank[], score: number, now = Date.now()): { list: Rank[]; place: number } {
  if (score <= 0) return { list, place: -1 };
  // On a tie the earlier score stays ahead.
  const place = list.filter((r) => r.score >= score).length;
  if (place >= RANKS) return { list, place: -1 };
  return { list: [...list.slice(0, place), { score, t: now }, ...list.slice(place)].slice(0, RANKS), place };
}

/** The best scores of all players together. One player may hold several places. */
export function everyone<P extends { tops: Tops }>(players: P[], mode: Mode): (Rank & { player: P })[] {
  return players
    .flatMap((player) => player.tops[mode].map((r) => ({ ...r, player })))
    .sort((a, b) => b.score - a.score || (a.t ?? 0) - (b.t ?? 0))
    .slice(0, RANKS);
}
