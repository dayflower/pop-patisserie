import type { Progress } from './backup.ts';
import type { CakeSize } from './cake.ts';
import type { Stats } from './game.ts';
import { isLang, t, type Lang } from './i18n.ts';
import type { LandRival } from './land.ts';
import { readLock, type Lock } from './passcode.ts';
import { emptyAlbum, type Album } from './pictures.ts';
import { emptyTops, type Tops } from './ranking.ts';
import type { LogEntry } from './records.ts';
import type { Level, Stage } from './suika.ts';

/** Enough to find out that the pop puzzle is fun before having to earn a turn. */
const START_COINS = 3;
const KEY = 'pop-patisserie:v1';
const ROSTER_KEY = 'pop-patisserie:players';
/** The language belongs to the device, like the list of players. */
const LANG_KEY = 'pop-patisserie:lang';
const GROUND_KEY = 'pop-patisserie:ground';
/** Belongs to the device too, and stays out of exported files, which anyone can read. */
const PASSCODE_KEY = 'pop-patisserie:passcode';
export const NAME_LENGTH = 12;

export interface Player {
  id: number;
  name: string;
  /** Index into the sweets, used as a portrait. */
  icon: number;
}

export interface Roster {
  current: number;
  players: Player[];
}

export interface Save {
  muted: boolean;
  stats: Stats;
  /** Facts asked in the latest round, to avoid repeating them right away. */
  lastRound: string[];
  /** The guided first moves of the pop puzzle are done. */
  popTaught: boolean;
  /** Kept apart from `stats`: finding a sweet takes longer than picking a card. */
  popStats: Stats;
  /** Earned with 20 questions and once a day, spent on the other games. */
  coins: number;
  /** When the latest coins of the day were given, in epoch milliseconds. */
  dailyAt: number | null;
  /** Stamps on the current card, one for each day in a row. */
  stamps: number;
  /** Finished games, for the page for parents. */
  log: LogEntry[];
  /** Best scores of each mode, highest first. */
  tops: Tops;
  /** Latest choice in the merging game. */
  suikaStage: Stage;
  suikaLevel: Level;
  /** Latest choices in the cake and chocolate games. */
  cakeSize: CakeSize;
  landRival: LandRival;
  /** Pictures that fill up with dots. */
  album: Album;
}

export const emptySave = (): Save => ({
  muted: false, stats: {}, lastRound: [],
  popTaught: false, popStats: {},
  coins: START_COINS, dailyAt: null, stamps: 0, log: [], tops: emptyTops(),
  suikaStage: 'mix', suikaLevel: 'easy', cakeSize: 'small', landRival: 'novice', album: emptyAlbum(),
});

/** Player 1 keeps the key used before there were several players, so old progress stays theirs. */
const saveKey = (id: number): string => (id === 1 ? KEY : `${KEY}:${id}`);

/** The language chosen on this device, or null to follow the browser. */
export function loadLang(): Lang | null {
  try {
    const saved = localStorage.getItem(LANG_KEY);
    return isLang(saved) ? saved : null;
  } catch {
    return null;
  }
}

export function saveLang(lang: Lang): void {
  try {
    localStorage.setItem(LANG_KEY, lang);
  } catch {
    // See save().
  }
}

/** Colours of the title screen at the last visit, so that the next one can differ. */
export function loadGround(): string | null {
  try {
    return localStorage.getItem(GROUND_KEY);
  } catch {
    return null;
  }
}

export function saveGround(ground: string): void {
  try {
    localStorage.setItem(GROUND_KEY, ground);
  } catch {
    // See save().
  }
}

/** The passcode of the page for parents, or null if none is set. */
export function loadLock(): Lock | null {
  try {
    return readLock(JSON.parse(localStorage.getItem(PASSCODE_KEY) ?? 'null'));
  } catch {
    return null;
  }
}

/** Returns false if it could not be saved. */
export function saveLock(lock: Lock): boolean {
  try {
    localStorage.setItem(PASSCODE_KEY, JSON.stringify(lock));
    return true;
  } catch {
    return false;
  }
}

export function removeLock(): void {
  try {
    localStorage.removeItem(PASSCODE_KEY);
  } catch {
    // See save().
  }
}

export function loadRoster(): Roster {
  try {
    const saved = JSON.parse(localStorage.getItem(ROSTER_KEY) ?? 'null') as Roster | null;
    if (saved?.players?.length) {
      const known = saved.players.some((p) => p.id === saved.current);
      return { players: saved.players, current: known ? saved.current : saved.players[0].id };
    }
  } catch {
    // Fall through to a single player.
  }
  return { current: 1, players: [{ id: 1, name: t.defaultName(1), icon: 0 }] };
}

export function saveRoster(roster: Roster): void {
  try {
    localStorage.setItem(ROSTER_KEY, JSON.stringify(roster));
  } catch {
    // See save().
  }
}

/** `icons` is the number of available portraits. */
export function addPlayer(roster: Roster, icons: number): Player {
  const id = Math.max(...roster.players.map((p) => p.id)) + 1;
  const unused = Array.from({ length: icons }, (_, i) => i).find((i) => roster.players.every((p) => p.icon !== i));
  const player = { id, name: t.defaultName(id), icon: unused ?? id % icons };
  roster.players.push(player);
  saveRoster(roster);
  return player;
}

/** Deletes a player with all their progress. The last player always stays. */
export function removePlayer(roster: Roster, id: number): void {
  if (roster.players.length < 2) return;
  roster.players = roster.players.filter((p) => p.id !== id);
  if (roster.current === id) roster.current = roster.players[0].id;
  saveRoster(roster);
  try {
    localStorage.removeItem(saveKey(id));
  } catch {
    // See save().
  }
}

/** Bring a save of any age up to date. Its values are taken as they are. */
export function completeSave(old: Record<string, any>): Save {
  // Fields added since the data was saved fall back to their defaults.
  // A single best score per mode was kept before there were rankings.
  const { bestScore = 0, popBest = 0, ...saved } = old;
  const top = (score: number) => (score > 0 ? [{ score, t: null }] : []);
  return { ...emptySave(), ...saved, tops: { ...emptyTops(), pop: top(popBest), quiz: top(bestScore), ...saved.tops } };
}

export function load(id: number): Save {
  try {
    return completeSave(JSON.parse(localStorage.getItem(saveKey(id)) ?? '{}'));
  } catch {
    return emptySave();
  }
}

export function save(id: number, data: Save): void {
  try {
    localStorage.setItem(saveKey(id), JSON.stringify(data));
  } catch {
    // Storage may be unavailable (private browsing). The game still works.
  }
}

/** Replace the progress of every player on this device. If that fails, puts everything back and returns false. */
export function replaceProgress({ lang, roster, saves }: Progress): boolean {
  const next = new Map<string, string | null>();
  // Players who are not in the new list go away.
  for (const { id } of loadRoster().players) next.set(saveKey(id), null);
  for (const { id } of roster.players) next.set(saveKey(id), JSON.stringify(saves[id]));
  next.set(ROSTER_KEY, JSON.stringify(roster));
  next.set(LANG_KEY, lang);

  const write = (values: Map<string, string | null>) => {
    // Remove first: old and new progress together may not fit.
    for (const key of values.keys()) localStorage.removeItem(key);
    for (const [key, value] of values) if (value !== null) localStorage.setItem(key, value);
  };
  const before = new Map<string, string | null>();
  try {
    for (const key of next.keys()) before.set(key, localStorage.getItem(key));
  } catch {
    return false;
  }
  try {
    write(next);
    return true;
  } catch {
    try {
      write(before);
    } catch {
      // It fitted before, so only storage that has stopped working gets here.
    }
    return false;
  }
}
