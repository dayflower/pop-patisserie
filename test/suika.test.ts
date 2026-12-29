import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  DROP_GRADES, equation, formulasFor, GRADES, labelFor, LEVELS, lookOf, OVERFLOW_LIMIT, radiusOf, STAGE_KEYS, STAGES, SuikaBoard, TALL_JAR, WARN_AFTER, WIDE_JAR,
  type Merge, type Treat,
} from '../src/suika.ts';

/** Repeatable random numbers. */
const seeded = (seed: number) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};
const run = (board: SuikaBoard, seconds: number): Merge[] =>
  Array.from({ length: Math.round(seconds * 120) }, () => board.step()).flat();
const put = (board: SuikaBoard, grade: number, label: string, x: number, y = board.height): Treat => {
  const r = board.radius(grade);
  const treat = { grade, label, x, y: y - r, vx: 0, vy: 0, r, size: r, landed: false, over: 0 };
  board.bodies.push(treat);
  return treat;
};

test('every stage has nine growing answers from the tables', () => {
  for (const stage of STAGE_KEYS) {
    const values = STAGES[stage];
    assert.equal(values.length, GRADES);
    assert.deepEqual(values, [...values].sort((a, b) => a - b));
    assert.ok(values.every((v) => formulasFor(v).length > 0));
  }
});

test('the number and each formula, in both orders, are equally likely', () => {
  const labels = [0, 1, 2, 3, 4].map((i) => labelFor(12, () => (i + 0.5) / 5));
  assert.deepEqual(labels, ['2×6', '3×4', '4×3', '6×2', '12']);
  assert.deepEqual(formulasFor(36).map(({ a, b }) => `${a}×${b}`), ['4×9', '6×6', '9×4']);
});

test('a merge always shows a formula', () => {
  const rng = () => 0;
  assert.equal(equation(12, ['2×6', '3×4'], rng), '2×6 = 3×4 = 12');
  assert.equal(equation(12, ['3×4', '12'], rng), '3×4 = 12');
  assert.equal(equation(12, ['3×4', '3×4'], rng), '3×4 = 12');
  assert.equal(equation(12, ['12', '12'], rng), '2×6 = 12');
});

test('equal answers merge into the next number for their value, others do not', () => {
  const board = new SuikaBoard('mix', 'easy', TALL_JAR, seeded(1));
  put(board, 4, '2×6', 0.4);
  put(board, 4, '12', 0.4 + board.radius(4) * 2);
  put(board, 3, '9', 0.4 - board.radius(4) - board.radius(3));
  const merges = run(board, 1);
  assert.deepEqual(merges.map((m) => m.text), ['2×6 = 12']);
  assert.equal(board.score, 12);
  assert.deepEqual(board.bodies.map((b) => b.grade).sort(), [3, 5]);
  const grown = board.bodies.find((b) => b.grade === 5)!;
  assert.equal(grown.r, board.radius(5));
});

test('the last numbers vanish for ten times their value', () => {
  const board = new SuikaBoard('seven', 'hard', TALL_JAR, seeded(1));
  put(board, 8, '7×9', 0.3);
  put(board, 8, '63', 0.3 + board.radius(8) * 2);
  assert.equal(run(board, 0.5)[0].last, true);
  assert.equal(board.score, 630);
  assert.equal(board.bodies.length, 0);
});

test('the hard level shares looks and sizes among three numbers', () => {
  assert.deepEqual(Array.from({ length: GRADES }, (_, g) => lookOf(g, 'hard')), [0, 0, 0, 1, 1, 1, 2, 2, 2]);
  assert.equal(new Set(Array.from({ length: GRADES }, (_, g) => radiusOf(g, 'easy'))).size, GRADES);
  assert.equal(new Set(Array.from({ length: GRADES }, (_, g) => radiusOf(g, 'hard'))).size, 3);
});

test('falling past the line is fine, staying above it ends the game', () => {
  const board = new SuikaBoard('mix', 'easy', TALL_JAR, seeded(2));
  board.drop(0.5);
  run(board, 3);
  assert.equal(board.overflow, 0);
  // A sweet held in place above the line.
  const stuck = put(board, 0, '4', 0.5, 0);
  const hold = (seconds: number) => {
    for (let i = 0; i < seconds * 120; i++) {
      stuck.y = -0.1;
      stuck.vy = 0;
      board.step();
    }
  };
  hold(OVERFLOW_LIMIT - 0.1);
  assert.equal(board.full, false);
  hold(0.2);
  assert.equal(board.full, true);
});

test('a combo grows with each merge and ends after two drops without one', () => {
  const board = new SuikaBoard('mix', 'easy', TALL_JAR, seeded(1));
  const drop = (grade: number, x: number) => {
    board.held = { grade, label: '' };
    board.drop(x);
    return run(board, 2);
  };
  drop(0, 0.2);
  assert.deepEqual(drop(0, 0.2).map((m) => m.combo), [1]);
  // Waiting costs nothing.
  run(board, 10);
  assert.deepEqual(drop(1, 0.2).map((m) => m.combo), [2]);
  drop(0, 0.6);
  drop(3, 0.9);
  assert.equal(board.combo, 2);
  drop(4, 0.4);
  assert.equal(board.combo, 0);
});

test('danger follows the pile, not a sweet that is still falling', () => {
  const board = new SuikaBoard('mix', 'easy', TALL_JAR, seeded(1));
  assert.equal(board.danger, 0);
  board.drop(0.5);
  run(board, 0.2);
  assert.equal(board.danger, 0);
  board.bodies = [];
  const top = put(board, 0, '4', 0.5, 0.2);
  assert.equal(board.danger, 0);
  top.landed = true;
  const low = board.danger;
  top.y = top.r;
  assert.ok(low > 0 && low < 1);
  assert.equal(board.danger, 1);
});

test('a falling sweet goes straight down and sets off no warning', () => {
  for (const shape of [TALL_JAR, WIDE_JAR]) {
    for (let grade = 0; grade < DROP_GRADES; grade++) {
      const board = new SuikaBoard('mix', 'easy', shape, seeded(grade));
      board.held = { grade, label: '' };
      board.drop(0.5);
      const [sweet] = board.bodies;
      let longest = 0;
      for (let i = 0; i < 240; i++) {
        board.step();
        longest = Math.max(longest, board.overflow);
        assert.ok(Math.abs(sweet.x - 0.5) < 0.0005);
      }
      assert.ok(longest < WARN_AFTER - 0.1, `${longest} s above the line`);
    }
  }
});

test('sweets dropped at one place do not balance in a tower', () => {
  for (const x of [0, 0.5, 1]) {
    const board = new SuikaBoard('mix', 'easy', TALL_JAR, seeded(3));
    for (let n = 0; n < 4; n++) {
      // Alternate, so that nothing merges.
      board.held = { grade: n % 2, label: '' };
      board.drop(x);
      run(board, 1.5);
    }
    const xs = board.bodies.map((b) => b.x);
    assert.ok(Math.max(...xs) - Math.min(...xs) > 0.05, `x ${xs}`);
  }
});

test('a merge does not throw its neighbours around', () => {
  const board = new SuikaBoard('mix', 'easy', TALL_JAR, seeded(1));
  put(board, 4, '12', 0.4);
  put(board, 4, '12', 0.4 + board.radius(4) * 2);
  const small = put(board, 0, '4', 0.4 - board.radius(4) - board.radius(0));
  let highest = small.y;
  for (let i = 0; i < 120; i++) {
    board.step();
    highest = Math.min(highest, small.y);
  }
  assert.ok(board.height - small.r - highest < 0.1, `rose ${board.height - small.r - highest}`);
});

test('a pile comes to rest without overlaps', () => {
  for (const shape of [TALL_JAR, WIDE_JAR]) {
    const board = new SuikaBoard('mix', 'hard', shape, seeded(5));
    for (let n = 0; n < 16; n++) {
      // No two equal neighbours in time, though some may still meet and merge.
      board.held = { grade: [0, 3, 1, 4, 2][n % 5], label: '' };
      board.drop((n * 0.37) % 1);
      run(board, 0.6);
    }
    run(board, 4);
    const before = board.bodies.map((b) => ({ x: b.x, y: b.y }));
    run(board, 1);
    board.bodies.forEach((b, i) => assert.ok(Math.hypot(b.x - before[i].x, b.y - before[i].y) < 0.01, `sweet ${i} still moves`));
    board.bodies.forEach((a, i) => board.bodies.slice(i + 1).forEach((b) =>
      assert.ok(a.r + b.r - Math.hypot(a.x - b.x, a.y - b.y) < 0.004, 'overlap')));
  }
});

test('games of random drops last a while, stay in the jar and end', () => {
  for (const [shape, level] of [[TALL_JAR, LEVELS[0]], [WIDE_JAR, LEVELS[0]], [TALL_JAR, LEVELS[1]], [WIDE_JAR, LEVELS[1]]] as const) {
    const rng = seeded(7);
    const board = new SuikaBoard('mix', level, shape, rng);
    let drops = 0;
    while (!board.full && drops < 2000) {
      assert.ok(board.held.grade < DROP_GRADES);
      board.drop(rng());
      drops++;
      run(board, 0.6);
      for (const b of board.bodies) assert.ok(b.x >= b.r - 1e-6 && b.x <= 1 - b.r + 1e-6 && b.y <= board.height);
    }
    assert.ok(drops > 20 && drops < 2000, `${drops} drops`);
    if (process.env.VERBOSE) console.log(level, shape.height, { drops, score: board.score, left: board.bodies.length });
  }
});
