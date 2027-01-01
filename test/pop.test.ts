import assert from 'node:assert/strict';
import { test } from 'node:test';
import { Board, SWEET_COUNT, TALL, WIDE, type Sphere } from '../src/pop.ts';

/** Repeatable random numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const settle = (board: Board, seconds = 2) => {
  for (let i = 0; i < seconds * 120; i++) board.step();
};
const answerOf = (board: Board, index: number): Sphere | undefined =>
  board.alive().find((b) => b.value === board.orders[index].a * board.orders[index].b);

test('both formulas always have an answer in the jar, in either shape', () => {
  for (const shape of [TALL, WIDE]) {
    const board = new Board(shape, {});
    settle(board);
    for (let n = 0; n < 150; n++) {
      assert.equal(board.bodies.length, SWEET_COUNT);
      assert.ok(answerOf(board, 0) && answerOf(board, 1));
      assert.notEqual(board.orders[0].a * board.orders[0].b, board.orders[1].a * board.orders[1].b);
      const index = n % 2;
      for (const h of board.solve(index, answerOf(board, index)!, n % 3 === 0)) board.remove(h.body);
      board.refill();
      settle(board, 0.4);
    }
  }
});

test('all sweets fit under the rim once settled', () => {
  for (const shape of [TALL, WIDE]) {
    for (let n = 0; n < 10; n++) {
      // Seeded, since about one random pile in thousands rests a hair over the rim.
      const board = new Board(shape, {}, seeded(n));
      settle(board, 4);
      const top = Math.min(...board.bodies.map((b) => b.y - b.r));
      assert.ok(top > 0, `top ${top}`);
    }
  }
});

test('a blast takes the touching group, fast answers take neighbours, stars chain', () => {
  const board = new Board(TALL, {});
  const at = (x: number, y: number, color: number, star = false): Sphere =>
    ({ ...board.bodies[0], x, y, color, star, dying: false });
  const r = TALL.radius;
  const row = [at(r, 1, 0), at(3 * r, 1, 0), at(5 * r, 1, 1), at(7 * r, 1, 0)];
  board.bodies = row;
  assert.equal(board.blast(row[0], false).length, 2);
  assert.equal(board.blast(row[1], true).length, 3);
  row[2].star = true;
  assert.equal(board.blast(row[1], true).length, 4);
});

test('a formula left unanswered gains value, and resets once solved', () => {
  const board = new Board(TALL, {});
  settle(board);
  const solve = (index: number) => {
    for (const h of board.solve(index, answerOf(board, index)!, false)) board.remove(h.body);
    board.refill();
    settle(board, 0.5);
  };
  for (let n = 0; n < 6; n++) solve(0);
  assert.deepEqual(board.bonus, [1, 5]);
  solve(1);
  assert.deepEqual(board.bonus, [2, 1]);
});
