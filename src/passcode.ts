// Rules of the passcode in front of the page for parents. It keeps children out, not attackers.

/** Told apart at a glance, and old enough for every device to draw. Saved passcodes refer to them: a removed one unsets them. */
export const EMOJI: readonly string[] = [
  '🐶', '🐱', '🐰', '🐘', '🐧',
  '🐟', '🐢', '🦋', '🌻', '🌵',
  '🍎', '🍌', '🍇', '🍓', '🍔',
  '🚗', '🚀', '🚲', '⛵', '🏠',
  '⚽', '🎸', '🎁', '🔑', '⏰',
];
export const COLUMNS = 5;
export const CODE_LENGTH = 3;
/** Wrong tries in a row before a pause. */
export const MAX_MISSES = 3;
export const PAUSE = 60_000;

/** The passcode of this device, with the tries since it was last entered. */
export interface Lock {
  code: string[];
  misses: number;
  /** End of the pause in epoch milliseconds, or null outside one. */
  until: number | null;
}

export const newLock = (code: string[]): Lock => ({ code, misses: 0, until: null });

export const sameCode = (a: readonly string[], b: readonly string[]): boolean =>
  a.length === b.length && a.every((emoji, i) => emoji === b[i]);

/** Another order each time, so that the places of the fingers give nothing away. */
export function shuffled(rng: () => number = Math.random): string[] {
  const list = [...EMOJI];
  for (let i = list.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [list[i], list[j]] = [list[j], list[i]];
  }
  return list;
}

/** Bring a pause up to date: it ends in time, and never lasts longer than `PAUSE` when the clock was set back. */
export function settle(lock: Lock, now = Date.now()): Lock {
  if (lock.until === null) return lock;
  if (lock.until <= now) return newLock(lock.code);
  return { ...lock, until: Math.min(lock.until, now + PAUSE) };
}

/** The lock after a try. Tries during a pause do not count, not even right ones. */
export function tryCode(lock: Lock, code: readonly string[], now = Date.now()): { open: boolean; lock: Lock } {
  const current = settle(lock, now);
  if (current.until !== null) return { open: false, lock: current };
  if (sameCode(current.code, code)) return { open: true, lock: newLock(current.code) };
  const misses = current.misses + 1;
  return { open: false, lock: { ...current, misses, until: misses >= MAX_MISSES ? now + PAUSE : null } };
}

/** Check a saved lock. Without a usable passcode there is none, as nobody could enter it. */
export function readLock(saved: unknown): Lock | null {
  const { code, misses, until } = (saved ?? {}) as Partial<Lock>;
  if (!Array.isArray(code) || code.length !== CODE_LENGTH || !code.every((emoji) => EMOJI.includes(emoji))) return null;
  return {
    code,
    misses: Number.isSafeInteger(misses) && misses! > 0 ? misses! : 0,
    until: Number.isFinite(until) ? until! : null,
  };
}
