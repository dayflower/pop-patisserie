import assert from 'node:assert/strict';
import { test } from 'node:test';
import { areaOf, CAKE_SIDES, CAKE_SIZES, CakeGame, CAKES, countCuts, covers, makeCake, overlaps, PERFECT_BONUS, rectBetween, ROW_CHANCE, type Rect } from '../src/cake.ts';

/** Repeatable random numbers. */
function seeded(seed: number): () => number {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}
const clueIn = (game: CakeGame, r: Rect) => game.cake.clues.find((c) => covers(r, c))!;

test('every cake is filled by table facts and can be cut in one way only', () => {
  const rng = seeded(5);
  for (const size of CAKE_SIZES) {
    const side = CAKE_SIDES[size];
    for (let i = 0; i < 60; i++) {
      const { answer, clues } = makeCake(side, rng);
      assert.equal(answer.reduce((sum, r) => sum + areaOf(r), 0), side ** 2);
      answer.forEach((r, k) => {
        assert.ok((Math.min(r.w, r.h) >= 2 || Math.max(r.w, r.h) >= 3) && r.w <= 9 && r.h <= 9 && r.x + r.w <= side && r.y + r.h <= side);
        assert.ok(answer.every((o, j) => j === k || !overlaps(o, r)));
        assert.deepEqual(clues.filter((c) => covers(r, c)).map((c) => c.value), [areaOf(r)]);
      });
      assert.ok(answer.filter((r) => r.w === 1 || r.h === 1).length <= 1);
      assert.equal(countCuts(side, clues), 1);
    }
  }
});

test('a few cakes have a single row', () => {
  const rng = seeded(21);
  for (const size of CAKE_SIZES) {
    const rows = Array.from({ length: 300 }, () => makeCake(CAKE_SIDES[size], rng).answer.some((r) => r.w === 1 || r.h === 1));
    const share = rows.filter(Boolean).length / rows.length;
    assert.ok(Math.abs(share - ROW_CHANCE) < 0.08, `${size}: ${share}`);
  }
});

test('cakes with several or no solutions are told apart', () => {
  assert.equal(countCuts(2, [{ x: 0, y: 0, value: 2 }, { x: 1, y: 1, value: 2 }]), 2);
  assert.equal(countCuts(2, [{ x: 0, y: 0, value: 3 }, { x: 1, y: 1, value: 1 }]), 0);
});

test('a drag works from any corner', () => {
  assert.deepEqual(rectBetween({ x: 4, y: 1 }, { x: 2, y: 3 }), { x: 2, y: 1, w: 3, h: 3 });
});

test('a game is a fixed number of cakes, and flawless ones earn more', () => {
  const game = new CakeGame('small', seeded(9));
  for (let i = 1; i <= CAKES; i++) {
    const { answer } = game.cake;
    answer.forEach((r, k) => {
      const cut = game.cut(r, 1000);
      assert.equal(cut.kind, 'cut');
      if (cut.kind === 'cut') assert.deepEqual(cut.finished, k === answer.length - 1 ? { bonus: PERFECT_BONUS, perfect: true } : null);
    });
    assert.equal(game.finished, i);
    assert.equal(game.next(), i < CAKES);
  }
  assert.equal(game.perfect, CAKES);
  assert.equal(game.misses, 0);
});

test('a wrong size ends the combo but takes no points', () => {
  const game = new CakeGame('medium', seeded(3));
  const [first, second] = game.cake.answer;
  game.cut(first, 1000);
  const { score } = game;
  const { x, y, value } = clueIn(game, second);
  const cut = game.cut({ x, y, w: 1, h: 1 }, 1000);
  assert.ok(cut.kind === 'size' && cut.clue.value === value);
  assert.deepEqual([game.score, game.combo, game.misses, game.slices.length], [score, 0, 1, 1]);
});

test('a piece needs exactly one number, and forgetting that is not a wrong answer', () => {
  const game = new CakeGame('small', seeded(4));
  assert.equal(game.cut({ x: 0, y: 0, w: 6, h: 6 }, 1000).kind, 'many');
  const empty = Array.from({ length: 36 }, (_, i) => ({ x: i % 6, y: Math.floor(i / 6), w: 1, h: 1 })).find((r) => !clueIn(game, r))!;
  assert.equal(game.cut(empty, 1000).kind, 'none');
  assert.equal(game.misses, 0);
});

test('cutting the same piece again gives no more points', () => {
  const game = new CakeGame('small', seeded(7));
  const [r] = game.cake.answer;
  game.cut(r, 1000);
  const { score, combo } = game;
  assert.ok(game.removeAt(r));
  assert.equal(game.slices.length, 0);
  assert.equal(game.cut(r, 1000).kind, 'cut');
  assert.deepEqual([game.score, game.combo, game.cuts], [score, combo, 1]);
  assert.ok(game.undo());
  assert.equal(game.undo(), false);
});

test('a cut faster than usual in this game gets the finest sweet', () => {
  const game = new CakeGame('large', seeded(11));
  const tiers = game.cake.answer.slice(0, 5).map((r, i) => {
    const cut = game.cut(r, [4000, 4000, 4000, 1000, 9000][i]);
    return cut.kind === 'cut' && cut.slice.tier;
  });
  assert.deepEqual(tiers, ['macaron', 'macaron', 'macaron', 'cake', 'cookie']);
});

test('hints can finish a cake, but not a flawless one', () => {
  const game = new CakeGame('medium', seeded(13));
  let cut = game.hint();
  while (cut?.kind === 'cut' && !cut.finished) cut = game.hint();
  assert.ok(cut?.kind === 'cut' && cut.finished && !cut.finished.perfect);
  assert.equal(game.hint(), null);
  assert.deepEqual([game.finished, game.perfect, game.cuts], [1, 0, 0]);
});
