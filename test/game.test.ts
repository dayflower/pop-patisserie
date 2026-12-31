import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  answerOf, boomPoints, choicesFor, createRound, factKey, holeChoicesFor, isPerfect, nextCombo, personalPace, pointsFor, reactionTime,
  recordAnswer, ROUND_LENGTH, scheduleRetry, lightsFor, skyAfter, tierFor, type Stats,
} from '../src/game.ts';

test('a round has 20 distinct facts and never uses the 1s table', () => {
  for (let n = 0; n < 200; n++) {
    const round = createRound({});
    assert.equal(round.length, ROUND_LENGTH);
    assert.equal(new Set(round.map((q) => factKey(q.a, q.b))).size, ROUND_LENGTH);
    assert.ok(round.every((q) => q.a >= 2 && q.a <= 9 && q.b >= 2 && q.b <= 9));
  }
});

test('slow facts appear more often than fast ones', () => {
  const stats: Stats = {};
  for (let a = 2; a <= 9; a++) for (let b = a; b <= 9; b++) stats[factKey(a, b)] = { times: [1500], misses: 0 };
  stats['7x8'].times = [5000];
  stats['2x2'].times = [500];
  let slow = 0;
  let fast = 0;
  for (let n = 0; n < 500; n++) {
    const keys = createRound(stats).map((q) => factKey(q.a, q.b));
    if (keys.includes('7x8')) slow++;
    if (keys.includes('2x2')) fast++;
  }
  assert.ok(slow > fast * 1.5, `${slow} vs ${fast}`);
});

test('a missed question returns three questions later without changing the length', () => {
  const round = createRound({});
  assert.ok(scheduleRetry(round, 4));
  assert.deepEqual(round[7], { a: round[4].a, b: round[4].b, retry: true, gold: false, hole: false });
  assert.ok(scheduleRetry(round, 5));
  assert.ok(round[8].retry);
  assert.equal(round.length, ROUND_LENGTH);
});

test('retries near the end use what is left, and never overwrite another retry', () => {
  const round = createRound({});
  assert.ok(scheduleRetry(round, 17));
  assert.ok(round[19].retry);
  assert.ok(!scheduleRetry(round, 18));
  assert.ok(!scheduleRetry(round, 19));
});

test('a miss lowers the combo but does not reset it', () => {
  assert.equal(nextCombo(9, true), 10);
  assert.equal(nextCombo(9, false), 6);
  assert.equal(nextCombo(1, false), 0);
});

test('thinking after the first digit counts as reaction time', () => {
  assert.equal(reactionTime(0, 900, 1200), 900);
  assert.equal(reactionTime(0, 300, 2900), 2300);
});

test('rewards are relative to pace and a retry is always special', () => {
  assert.equal(tierFor(1000, 2000, false), 'cake');
  assert.equal(tierFor(2000, 2000, false), 'macaron');
  assert.equal(tierFor(9000, 2000, false), 'cookie');
  assert.equal(tierFor(9000, 2000, true), 'special');
});

test('stats skip unreliable and retry times and keep the latest ten', () => {
  const stats: Stats = {};
  const q = { a: 8, b: 7, retry: false, gold: false, hole: false };
  recordAnswer(stats, q, false, 100);
  recordAnswer(stats, q, true, null);
  recordAnswer(stats, { ...q, retry: true }, true, 100);
  assert.deepEqual(stats['7x8'], { times: [], misses: 0 });
  for (let i = 1; i <= 12; i++) recordAnswer(stats, q, true, i * 1000);
  assert.equal(stats['7x8'].times.length, 10);
  assert.equal(stats['7x8'].times[0], 3000);
  assert.equal(personalPace(stats), 4000);
});

test('each round hides two or three golden questions, never in the first three', () => {
  for (let n = 0; n < 200; n++) {
    const round = createRound({});
    const golds = round.filter((q) => q.gold).length;
    assert.ok(golds === 2 || golds === 3);
    assert.ok(round.slice(0, 3).every((q) => !q.gold));
  }
});

test('speed, combo, gold and repeated bursts all pay more', () => {
  assert.ok(pointsFor('cake', 1, false) > pointsFor('cookie', 1, false));
  assert.ok(pointsFor('cookie', 8, false) > pointsFor('cookie', 1, false));
  assert.equal(pointsFor('cookie', 1, true), 500);
  assert.ok(lightsFor('cake', false) > lightsFor('cookie', false));
  assert.ok(boomPoints(3) > boomPoints(2));
});

test('every fact offers four distinct choices including the answer', () => {
  const positions = [0, 0, 0, 0];
  for (let a = 2; a <= 9; a++) {
    for (let b = 2; b <= 9; b++) {
      for (let n = 0; n < 50; n++) {
        const choices = choicesFor(a, b);
        assert.equal(choices.length, 4);
        assert.equal(new Set(choices).size, 4);
        assert.ok(choices.every((c) => c > 0 && c < 100));
        assert.ok(choices.includes(a * b));
        positions[choices.indexOf(a * b)]++;
      }
    }
  }
  assert.ok(positions.every((p) => p > 600 && p < 1000), positions.join());
});

test('consecutive rounds mostly ask different facts', () => {
  let previous: string[] = [];
  let repeated = 0;
  for (let n = 0; n <= 500; n++) {
    const keys = createRound({}, previous).map((q) => factKey(q.a, q.b));
    if (n) repeated += keys.filter((k) => previous.includes(k)).length;
    previous = keys;
  }
  // At least 4 of 20 must repeat, since only 36 facts exist.
  assert.ok(repeated / 500 < 8, String(repeated / 500));
});

test('only fluent facts are asked with a missing factor, at most five per round', () => {
  assert.ok(createRound({}).every((q) => !q.hole));
  const stats: Stats = {};
  for (let a = 2; a <= 9; a++) for (let b = a; b <= 9; b++) stats[factKey(a, b)] = { times: a < 6 ? [1200, 1200] : [3000, 3000], misses: 0 };
  stats['2x3'].misses = 1;
  for (let n = 0; n < 200; n++) {
    const round = createRound(stats);
    const holes = round.filter((q) => q.hole);
    assert.ok(holes.length > 0 && holes.length <= 5);
    assert.ok(!round[0].hole && !round[1].hole);
    assert.ok(holes.every((q) => Math.min(q.a, q.b) < 6 && factKey(q.a, q.b) !== '2x3'));
  }
});

test('a missing factor keeps its form on retry and does not affect recorded times', () => {
  const round = createRound({});
  round[4].hole = true;
  assert.equal(answerOf(round[4]), round[4].b);
  scheduleRetry(round, 4);
  assert.ok(round[7].hole);
  const stats: Stats = {};
  recordAnswer(stats, round[4], true, 900);
  assert.deepEqual(stats[factKey(round[4].a, round[4].b)].times, []);
});

test('missing-factor choices are four distinct one-digit numbers', () => {
  for (let b = 2; b <= 9; b++) {
    const choices = holeChoicesFor(b);
    assert.equal(new Set(choices).size, 4);
    assert.ok(choices.includes(b) && choices.every((c) => c >= 2 && c <= 9));
  }
});

test('each blast moves the sky on, and it stays at the last one', () => {
  assert.deepEqual([0, 1, 2, 3, 4, 5, 9].map(skyAfter), [0, 1, 2, 3, 4, 4, 4]);
});

test('only a round without a miss is perfect, even after a comeback', () => {
  assert.equal(isPerfect(20), true);
  const round = createRound({});
  assert.equal(scheduleRetry(round, 0), true);
  assert.equal(isPerfect(round.length - 1), false);
});
