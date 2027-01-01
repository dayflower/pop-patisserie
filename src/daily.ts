// The coin of the day. No DOM, so it can be tested.
import type { Save } from './storage.ts';

const DAILY_COINS = 1;

const dayOf = (t: number) => new Date(t).toDateString();

/**
 * Any other local date counts, even an earlier one: a clock that was wrongly set ahead
 * must not withhold the coin until that date comes.
 */
export const dailyDue = (data: Pick<Save, 'dailyAt'>, now = Date.now()): boolean =>
  data.dailyAt === null || dayOf(data.dailyAt) !== dayOf(now);

/** Adds the coin unless today's was already given. Days away do not add up. Returns the coins added. */
export function takeDaily(data: Pick<Save, 'coins' | 'dailyAt'>, now = Date.now()): number {
  if (!dailyDue(data, now)) return 0;
  data.coins += DAILY_COINS;
  data.dailyAt = now;
  return DAILY_COINS;
}
