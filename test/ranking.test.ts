import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addRank, everyone, type Rank } from '../src/ranking.ts';

const ranks = (...scores: number[]): Rank[] => scores.map((score, t) => ({ score, t }));

test('a score is placed in order, behind an equal earlier one', () => {
  assert.deepEqual(addRank([], 100, 9), { list: [{ score: 100, t: 9 }], place: 0 });
  const { list, place } = addRank(ranks(300, 200, 100), 200, 9);
  assert.equal(place, 2);
  assert.deepEqual(list.map((r) => r.t), [0, 1, 9, 2]);
});

test('only five scores are kept, and zero never counts', () => {
  const full = ranks(500, 400, 300, 200, 100);
  assert.deepEqual(addRank(full, 100), { list: full, place: -1 });
  assert.deepEqual(addRank(full, 600).list.map((r) => r.score), [600, 500, 400, 300, 200]);
  assert.deepEqual(addRank([], 0), { list: [], place: -1 });
});

test('the ranking of everyone lets one player hold several places', () => {
  const a = { name: 'A', tops: { pop: ranks(500, 300, 100), quiz: [] } };
  const b = { name: 'B', tops: { pop: ranks(400, 200, 50), quiz: ranks(900) } };
  assert.deepEqual(everyone([a, b], 'pop').map((r) => r.player.name + r.score), ['A500', 'B400', 'A300', 'B200', 'A100']);
});
