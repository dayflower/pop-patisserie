import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { Stats } from '../src/game.ts';
import { activity, factSpeeds, logGame, speedChange, speedPoints, type LogEntry } from '../src/records.ts';

test('a round is timed only with enough measured answers', () => {
  let log: LogEntry[] = logGame([], 'quiz', 18, 2, [1000, 2000, 3000, 9000, 2500], 1);
  log = logGame(log, 'quiz', 4, 16, [1000, 1000], 2);
  log = logGame(log, 'pop', 30, 1, [], 3);
  assert.deepEqual(speedPoints(log), [{ t: 1, ms: 2500 }]);
});

test('speed change compares three rounds at each end once there are six', () => {
  const points = (...ms: number[]) => ms.map((m, t) => ({ t, ms: m }));
  assert.equal(speedChange(points(3000)), null);
  assert.deepEqual(speedChange(points(3000, 2000)), { before: 3000, after: 2000, tentative: true });
  assert.deepEqual(speedChange(points(3000, 9000, 3200, 2000, 1900, 100)), { before: 3200, after: 1900, tentative: false });
});

test('fact speeds are relative to each mode of play', () => {
  const quiz: Stats = {
    '2x2': { times: [1000, 1000], misses: 0 }, '3x3': { times: [2000, 2000], misses: 0 },
    '7x8': { times: [4000, 4000], misses: 0 }, '9x9': { times: [2000], misses: 0 },
  };
  const pop: Stats = { '3x3': { times: [6000, 6000], misses: 0 }, '4x4': { times: [6000, 6000], misses: 0 } };
  const speeds = factSpeeds(quiz, pop);
  assert.equal(speeds['2x2'], 'fast');
  assert.equal(speeds['3x3'], 'usual');
  assert.equal(speeds['4x4'], 'usual');
  assert.equal(speeds['7x8'], 'slow');
  assert.equal(speeds['9x9'], 'unknown');
  assert.equal(Object.keys(speeds).length, 36);
});

test('activity counts distinct days inside the window', () => {
  const now = new Date(2026, 11, 29, 20).getTime();
  const at = (daysAgo: number): LogEntry => ({ t: now - daysAgo * 86400000, mode: 'pop', correct: 10, misses: 0, ms: null });
  assert.deepEqual(activity([at(20), at(13), at(1), at(0), at(0)], now), { days: 3, games: 4, answers: 40 });
});
