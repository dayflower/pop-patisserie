import assert from 'node:assert/strict';
import { test } from 'node:test';
import { dailyDue, takeDaily } from '../src/daily.ts';
import { completeSave, emptySave } from '../src/storage.ts';

const at = (day: number, hour: number, minute = 0) => new Date(2027, 0, day, hour, minute).getTime();

test('the coin of the day comes once per local date', () => {
  const data = { ...emptySave(), coins: 0 };
  assert.equal(takeDaily(data, at(5, 0, 1)), 1);
  assert.equal(takeDaily(data, at(5, 23, 59)), 0);
  assert.equal(data.coins, 1);
  // Only the date matters, not how many hours have passed.
  assert.equal(takeDaily(data, at(6, 0)), 1);
  assert.equal(data.coins, 2);
});

test('days away add one coin, not one each', () => {
  const data = { ...emptySave(), coins: 2, dailyAt: at(5, 12) };
  assert.equal(takeDaily(data, at(9, 12)), 1);
  assert.equal(takeDaily(data, at(9, 13)), 0);
  assert.equal(data.coins, 3);
});

test('a clock that was ahead does not withhold the coin', () => {
  assert.equal(dailyDue({ dailyAt: at(20, 12) }, at(5, 12)), true);
});

test('progress saved before there was a coin of the day gets it', () => {
  const data = completeSave({ coins: 9 });
  assert.equal(takeDaily(data, at(5, 12)), 1);
  assert.equal(data.coins, 10);
});
