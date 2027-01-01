// The file that carries all progress to another device or address. No DOM, so it can be tested.
import { CAKE_SIZES } from './cake.ts';
import { isLang, type Lang } from './i18n.ts';
import { LAND_RIVALS } from './land.ts';
import { completeSave, type Player, type Roster, type Save } from './storage.ts';
import { LEVELS, STAGE_KEYS } from './suika.ts';

const APP = 'pop-patisserie';
/**
 * Raise this when the game before the change could not read the new files, such as after adding a stage.
 * A new `Save` field with a default does not need it.
 */
export const BACKUP_VERSION = 1;

/** Everything worth keeping on a device. */
export interface Progress {
  /** Null while the language follows the browser. */
  lang: Lang | null;
  roster: Roster;
  /** By player id. */
  saves: Record<number, Save>;
}

export interface Backup extends Progress {
  /** Epoch milliseconds. */
  exportedAt: number;
}

/** `other`: not a file of this game. `newer`: written by a later version of it. */
export type Problem = 'broken' | 'other' | 'newer';

export const writeBackup = ({ lang, roster, saves }: Progress, now = Date.now()): string =>
  JSON.stringify({ app: APP, version: BACKUP_VERSION, exportedAt: now, lang, roster, saves });

/** Named after the local date, as that is what a parent remembers. */
export function backupName(now = Date.now()): string {
  const d = new Date(now);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${APP}-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.json`;
}

type Fields = Record<string, unknown>;
type Check = (value: unknown) => boolean;

const isObject = (v: unknown): v is Fields => typeof v === 'object' && v !== null && !Array.isArray(v);
const isText: Check = (v) => typeof v === 'string';
const isFlag: Check = (v) => typeof v === 'boolean';
const isAmount: Check = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const isCount: Check = (v) => Number.isSafeInteger(v) && (v as number) >= 0;
/** Formatting a time outside the range of `Date` throws. */
const isTime: Check = (v) => typeof v === 'number' && !Number.isNaN(new Date(v).getTime());
const orNull = (check: Check): Check => (v) => v === null || check(v);
const oneOf = (values: readonly unknown[]): Check => (v) => values.includes(v);
const listOf = (check: Check): Check => (v) => Array.isArray(v) && v.every(check);
const mapOf = (check: Check): Check => (v) => isObject(v) && Object.values(v).every(check);
/** Unknown fields are fine: old saves still carry those of modes that are gone. */
const shape = (checks: Record<string, Check>): Check => (v) =>
  isObject(v) && Object.entries(checks).every(([key, check]) => check(v[key]));

const isStats = mapOf(shape({ times: listOf(isAmount), misses: isCount }));
const SAVE_CHECKS: Record<keyof Save, Check> = {
  muted: isFlag,
  stats: isStats,
  lastRound: listOf(isText),
  popTaught: isFlag,
  popStats: isStats,
  coins: isCount,
  dailyAt: orNull(isTime),
  stamps: isCount,
  // Any mode, since old logs name one that was removed.
  log: listOf(shape({ t: isTime, mode: isText, correct: isCount, misses: isCount, ms: orNull(isAmount) })),
  tops: mapOf(listOf(shape({ score: isAmount, t: orNull(isTime) }))),
  suikaStage: oneOf(STAGE_KEYS),
  suikaLevel: oneOf(LEVELS),
  cakeSize: oneOf(CAKE_SIZES),
  landRival: oneOf(LAND_RIVALS),
  album: shape({ open: listOf(shape({ id: isText, filled: isCount })), done: listOf(isText) }),
};
const isSave = shape(SAVE_CHECKS);
const isPlayer = shape({
  id: (v) => isCount(v) && v !== 0,
  name: (v) => typeof v === 'string' && v.trim() !== '',
  icon: isCount,
});

/** Check a whole file before anything is replaced. A mistake let through here could keep the game from starting. */
export function readBackup(text: string): Backup | Problem {
  let file: unknown;
  try {
    file = JSON.parse(text);
  } catch {
    return 'broken';
  }
  if (!isObject(file) || file.app !== APP) return 'other';
  const { version, exportedAt, lang, roster, saves } = file;
  if (!isCount(version) || version === 0) return 'broken';
  // Before looking at the rest, which a later version may have arranged differently.
  if ((version as number) > BACKUP_VERSION) return 'newer';
  if (!isTime(exportedAt) || !(lang === null || isLang(lang)) || !isObject(roster) || !isObject(saves)) return 'broken';
  if (!Array.isArray(roster.players) || !roster.players.length || !roster.players.every(isPlayer)) return 'broken';

  const players = (roster.players as Player[]).map(({ id, name, icon }) => ({ id, name, icon }));
  if (new Set(players.map((p) => p.id)).size < players.length) return 'broken';
  const complete: Record<number, Save> = {};
  for (const { id } of players) {
    const saved = saves[id];
    if (!isObject(saved)) return 'broken';
    const save = completeSave(saved);
    if (!isSave(save)) return 'broken';
    complete[id] = save;
  }
  const current = players.find((p) => p.id === roster.current) ?? players[0];
  return { exportedAt: exportedAt as number, lang, roster: { current: current.id, players }, saves: complete };
}
