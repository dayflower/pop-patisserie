// Rules of the pictures that fill up with dots after each game that costs a coin. No DOM, so they can be tested.
import type { Rng } from './game.ts';
import { PICTURE_ROWS } from './picture-data.ts';

export const SIDE = 20;
/** Pictures in progress at the same time, once the first ones are finished. */
export const MAX_OPEN = 3;
/** The first pictures are small, so that the first finish comes soon. */
const SMALL = 150;
const SMALL_UNTIL = 3;
const BASE_DOTS = 16;
const BONUS_DOTS = 4;

/** How well a game went. Even the worst game adds dots, so a slow player also gets there. */
export type Play = 0 | 1 | 2;
export const dotsFor = (play: Play): number => BASE_DOTS + BONUS_DOTS * play;

export interface Picture {
  id: string;
  ja: string;
  en: string;
  colors: string[];
  /** Position and colour of every dot, in the order they appear. */
  dots: { x: number; y: number; color: number }[];
}

export interface OpenPicture {
  id: string;
  /** Number of dots filled so far. */
  filled: number;
}

export interface Album {
  open: OpenPicture[];
  /** Finished pictures, oldest first. */
  done: string[];
}

export const emptyAlbum = (): Album => ({ open: [], done: [] });

/** Scatter the dots, so that the picture stays a riddle. Always the same way, since a save only counts them. */
function scatter<T>(items: T[], id: string): T[] {
  let seed = 7;
  for (const c of id) seed = (seed * 31 + c.charCodeAt(0)) % 2147483647;
  const list = [...items];
  for (let i = list.length - 1; i > 0; i--) {
    seed = (seed * 48271) % 2147483647;
    const j = seed % (i + 1);
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

const rows = new Map(PICTURE_ROWS.map((row) => [row[0], row]));
const sizes = new Map(PICTURE_ROWS.map(([id, , , , dots]) => [id, dots.replaceAll('.', '').length]));
const cache = new Map<string, Picture>();

export const hasPicture = (id: string): boolean => rows.has(id);
export const sizeOf = (id: string): number => sizes.get(id) ?? 0;

export function pictureOf(id: string): Picture {
  let picture = cache.get(id);
  if (!picture) {
    const [, ja, en, colors, cells] = rows.get(id)!;
    const dots = [...cells].flatMap((c, i) => (c === '.' ? [] : [{ x: i % SIDE, y: Math.floor(i / SIDE), color: Number(c) }]));
    picture = { id, ja, en, colors: colors.match(/#.{6}/g)!, dots: scatter(dots, id) };
    cache.set(id, picture);
  }
  return picture;
}

/**
 * Open new pictures until there are enough: one at first, and one more after each of the first two finishes.
 * Nothing repeats before every picture is finished.
 */
export function refill(album: Album, rng: Rng = Math.random): void {
  // A picture may have been removed from the game, or have lost dots, since the save was written.
  album.open = album.open.filter((o) => hasPicture(o.id) && o.filled < sizeOf(o.id));
  const wanted = Math.min(MAX_OPEN, album.done.length + 1);
  while (album.open.length < wanted) {
    const free = [...sizes.keys()].filter((id) => album.open.every((o) => o.id !== id));
    const fresh = free.filter((id) => !album.done.includes(id));
    const small = album.done.length < SMALL_UNTIL ? fresh.filter((id) => sizeOf(id) <= SMALL) : [];
    const pool = small.length ? small : fresh.length ? fresh : free;
    album.open.push({ id: pool[Math.floor(rng() * pool.length)], filled: 0 });
  }
}

export interface Painting {
  /** Ids and dots of the open pictures before this game. */
  before: OpenPicture[];
  /** Index in `before` of the picture that got the dots. */
  index: number;
  /** Dots filled afterwards. */
  filled: number;
  finished: boolean;
  /** Finishing it also made room for one more picture than before. */
  grew: boolean;
}

/** Put all dots of one game into one picture, chosen by chance. Dots left over after the last one are lost. */
export function paint(album: Album, dots: number, rng: Rng = Math.random): Painting {
  refill(album, rng);
  const before = album.open.map((o) => ({ ...o }));
  const index = Math.floor(rng() * before.length);
  const target = album.open[index];
  target.filled = Math.min(sizeOf(target.id), target.filled + dots);
  const { id, filled } = target;
  const finished = filled === sizeOf(id);
  if (finished) {
    album.open.splice(index, 1);
    if (!album.done.includes(id)) album.done.push(id);
    refill(album, rng);
  }
  return { before, index, filled, finished, grew: album.open.length > before.length };
}
