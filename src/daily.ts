// The coins of the day and the card of stamps for days in a row. No DOM, so it can be tested.
import type { Save } from './storage.ts';

/** Coins for each stamp of a card. */
export const DAILY_COINS = [1, 1, 2, 1, 1, 1, 4];

type Daily = Pick<Save, 'dailyAt' | 'stamps'>;

/** `back` days before the date of `t`. Not a number of hours, as days with a clock change are longer or shorter. */
const dayOf = (t: number, back = 0) => {
  const d = new Date(t);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() - back).toDateString();
};

/**
 * Any other local date counts, even an earlier one: a clock that was wrongly set ahead
 * must not withhold the coins until that date comes.
 */
export const dailyDue = (data: Pick<Daily, 'dailyAt'>, now = Date.now()): boolean =>
  data.dailyAt === null || dayOf(data.dailyAt) !== dayOf(now);

/** Adds a stamp and its coins unless today's were already given. A missed day or a full card starts a new card. */
export function takeDaily(data: Daily & Pick<Save, 'coins'>, now = Date.now()): { coins: number; stamps: number } | null {
  if (!dailyDue(data, now)) return null;
  const inARow = data.dailyAt !== null && dayOf(data.dailyAt) === dayOf(now, 1);
  data.stamps = inARow && data.stamps < DAILY_COINS.length ? data.stamps + 1 : 1;
  const coins = DAILY_COINS[data.stamps - 1];
  data.coins += coins;
  data.dailyAt = now;
  return { coins, stamps: data.stamps };
}
