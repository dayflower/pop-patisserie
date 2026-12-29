import type { Stats } from './game.ts';
import type { LogEntry } from './records.ts';

/** Enough to find out that the pop puzzle is fun before having to earn a turn. */
const START_COINS = 3;
const KEY = 'pop-patisserie:v1';

export interface Save {
  muted: boolean;
  stats: Stats;
  bestScore: number;
  /** Facts asked in the latest round, to avoid repeating them right away. */
  lastRound: string[];
  popBest: number;
  /** The guided first moves of the pop puzzle are done. */
  popTaught: boolean;
  /** Kept apart from `stats`: finding a sweet takes longer than picking a card. */
  popStats: Stats;
  /** Earned with 20 questions, spent on the pop puzzle. */
  coins: number;
  /** Finished games, for the page for parents. */
  log: LogEntry[];
}

export const emptySave = (): Save => ({
  muted: false, stats: {}, bestScore: 0, lastRound: [],
  popBest: 0, popTaught: false, popStats: {},
  coins: START_COINS, log: [],
});

export function load(): Save {
  try {
    // Fields added since the data was saved fall back to their defaults.
    return { ...emptySave(), ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
  } catch {
    return emptySave();
  }
}

export function save(data: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage may be unavailable (private browsing). The game still works.
  }
}
