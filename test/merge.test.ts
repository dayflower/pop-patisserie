import assert from 'node:assert/strict';
import { test } from 'node:test';
import { JAR_HEIGHT, mergePoints, RADII, randomLevel, TOP_LEVEL, WILD, World, type Merge } from '../src/merge.ts';

const run = (world: World, seconds: number): Merge[] => {
  const merges: Merge[] = [];
  for (let i = 0; i < seconds * 120; i++) merges.push(...world.step());
  return merges;
};

test('two equal sweets merge into the next level', () => {
  const w = new World();
  w.drop(0.5, 2);
  run(w, 1.5);
  w.drop(0.5, 2);
  assert.deepEqual(run(w, 2).map((m) => m.level), [3]);
  assert.deepEqual(w.bodies.map((b) => b.level), [3]);
});

test('different sweets do not merge and come to rest inside the jar', () => {
  const w = new World();
  for (const level of [0, 1, 2, 3, 4]) {
    w.drop(0.5, level);
    run(w, 1);
  }
  run(w, 4);
  assert.equal(w.bodies.length, 5);
  for (const b of w.bodies) {
    assert.ok(b.x >= b.r - 1e-6 && b.x <= 1 - b.r + 1e-6 && b.y <= JAR_HEIGHT - b.r + 1e-6);
    assert.ok(Math.hypot(b.x - b.px, b.y - b.py) < 0.0008, 'still moving');
  }
});

test('a star upgrades whatever it touches', () => {
  const w = new World();
  w.drop(0.5, 5);
  run(w, 1.5);
  w.drop(0.5, WILD);
  assert.deepEqual(run(w, 2).map((m) => m.level), [6]);
});

test('two of the largest vanish with a big reward', () => {
  const w = new World();
  w.drop(0.5, TOP_LEVEL);
  run(w, 1.5);
  w.drop(0.5, WILD);
  assert.deepEqual(run(w, 2).map((m) => m.level), [TOP_LEVEL + 1]);
  assert.equal(w.bodies.length, 0);
  assert.equal(mergePoints(TOP_LEVEL + 1, 1), 5000);
});

test('chains pay more', () => {
  assert.ok(mergePoints(3, 2) > mergePoints(3, 1));
});

test('an overfull jar ends the game, a passing sweet does not', () => {
  const w = new World();
  w.drop(0.5, 0);
  run(w, 5);
  assert.ok(!w.over);
  for (let i = 0; i < 12 && !w.over; i++) {
    w.drop(i % 2 ? 0.3 : 0.7, 6 + (i % 3));
    run(w, 1);
  }
  run(w, 4);
  assert.ok(w.over);
});

test('dropped levels stay in the small range', () => {
  for (let i = 0; i < 1000; i++) assert.ok(randomLevel() >= 0 && randomLevel() <= 4);
  assert.ok(RADII.every((r, i) => i === 0 || r > RADII[i - 1]));
});
