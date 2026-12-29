import type { Stats } from './game.ts';
import type { Tops } from './ranking.ts';
import type { LogEntry } from './records.ts';

/** Enough to find out that the pop puzzle is fun before having to earn a turn. */
const START_COINS = 3;
const KEY = 'pop-patisserie:v2';
/** Held a single player, before there was a choice of players. */
const OLD_KEY = 'pop-patisserie:v1';

export const MAX_PLAYERS = 6;
export const NAME_LENGTH = 6;
const FIRST_ICON = 6;

/** Everything is kept per player, since rewards are relative to the player's own pace. */
export interface Player {
  /** Empty until the first player chooses one. */
  name: string;
  /** Index into `SWEETS`. */
  icon: number;
  stats: Stats;
  /** Facts asked in the latest round, to avoid repeating them right away. */
  lastRound: string[];
  /** The guided first moves of the pop puzzle are done. */
  popTaught: boolean;
  /** Kept apart from `stats`: finding a sweet takes longer than picking a card. */
  popStats: Stats;
  /** Earned with 20 questions, spent on the pop puzzle. */
  coins: number;
  /** Finished games, for the page for parents. */
  log: LogEntry[];
  /** Best scores of each mode, highest first. */
  tops: Tops;
}

export interface Save {
  muted: boolean;
  /** Index of the selected player. */
  current: number;
  /** Never empty. */
  players: Player[];
}

export const emptyPlayer = (name = '', icon = FIRST_ICON): Player => ({
  name, icon, stats: {}, lastRound: [], popTaught: false, popStats: {},
  coins: START_COINS, log: [], tops: { pop: [], quiz: [] },
});

/** Read the saved text of this version, or else of the single-player version. */
export function restore(text: string | null, oldText: string | null): Save {
  try {
    if (text) {
      const saved = JSON.parse(text) as Save;
      // Fields added since the data was saved fall back to their defaults.
      const players = saved.players.map((p) => ({ ...emptyPlayer(), ...p }));
      if (players.length) return { muted: saved.muted, current: players[saved.current] ? saved.current : 0, players };
    } else if (oldText) {
      const { muted = false, bestScore = 0, popBest = 0, ...rest } = JSON.parse(oldText);
      const top = (score: number) => (score > 0 ? [{ score, t: null }] : []);
      return { muted, current: 0, players: [{ ...emptyPlayer(), ...rest, tops: { pop: top(popBest), quiz: top(bestScore) } }] };
    }
  } catch {
    // Unreadable data: start over.
  }
  return { muted: false, current: 0, players: [emptyPlayer()] };
}

export function load(): Save {
  try {
    return restore(localStorage.getItem(KEY), localStorage.getItem(OLD_KEY));
  } catch {
    return restore(null, null);
  }
}

export function save(data: Save): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage may be unavailable (private browsing). The game still works.
  }
}
