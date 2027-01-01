import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAILY_COINS, dailyDue, takeDaily } from '../src/daily.ts';
import { completeSave, emptySave } from '../src/storage.ts';

const at = (day: number, hour: number, minute = 0) => new Date(2027, 0, day, hour, minute).getTime();

test('the coins of the day come once per local date', () => {
  const data = { ...emptySave(), coins: 0 };
  assert.deepEqual(takeDaily(data, at(5, 0, 1)), { coins: 1, stamps: 1 });
  assert.equal(takeDaily(data, at(5, 23, 59)), null);
  assert.equal(data.coins, 1);
  // Only the date matters, not how many hours have passed.
  assert.deepEqual(takeDaily(data, at(6, 0)), { coins: 1, stamps: 2 });
  assert.equal(data.coins, 2);
});

test('seven days in a row fill a card, and the next day starts a new one', () => {
  const data = { ...emptySave(), coins: 0 };
  // Across the end of a month.
  const gifts = Array.from({ length: 8 }, (_, i) => takeDaily(data, at(28 + i, i % 2 ? 7 : 22))!);
  assert.deepEqual(gifts.map((g) => g.stamps), [1, 2, 3, 4, 5, 6, 7, 1]);
  assert.deepEqual(gifts.map((g) => g.coins), [1, 1, 2, 1, 1, 1, 4, 1]);
  assert.equal(data.coins, 12);
  assert.equal(DAILY_COINS.length, 7);
});

test('a missed day starts again from the first stamp, with one gift however long it was', () => {
  for (const day of [7, 9, 30]) {
    const data = { ...emptySave(), coins: 2, dailyAt: at(5, 12), stamps: 6 };
    assert.deepEqual(takeDaily(data, at(day, 12)), { coins: 1, stamps: 1 });
    assert.equal(takeDaily(data, at(day, 13)), null);
    assert.equal(data.coins, 3);
  }
});

test('a clock that was ahead does not withhold the coins', () => {
  assert.equal(dailyDue({ dailyAt: at(20, 12) }, at(5, 12)), true);
});

test('progress saved before there were stamps starts a card', () => {
  for (const old of [{ coins: 9 }, { coins: 9, dailyAt: at(4, 12) }]) {
    const data = completeSave(old);
    assert.deepEqual(takeDaily(data, at(5, 12)), { coins: 1, stamps: 1 });
    assert.equal(data.coins, 10);
  }
});
