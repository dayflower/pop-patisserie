import assert from 'node:assert/strict';
import { test } from 'node:test';
import { ANSWERS, chooseMove, DEMO_RIVAL, FREE_SQUARE, LAND_DEMOS, LAND_LEVELS, LandGame, LandSeries, lineThrough, movesOf, type LandLevel, type Position, type Side } from '../src/land.ts';

/** Repeatable random numbers. */
function seeded(seed: number): () => number {
  return () => (seed = (seed * 48271) % 2147483647) / 2147483647;
}
const at = (answer: number): number => ANSWERS.indexOf(answer);
function position(factors: [number, number], own: number[], rival: number[] = [], turn: Side = 0): Position {
  const owners: Position['owners'] = Array(36).fill(null);
  for (const n of own) owners[at(n)] = 0;
  for (const n of rival) owners[at(n)] = 1;
  return { owners, factors, turn };
}
function gameAt(p: Position): LandGame {
  const game = new LandGame(seeded(1));
  game.position = p;
  return game;
}

test('the box holds every answer of the tables once', () => {
  assert.equal(ANSWERS.length, 36);
  assert.deepEqual([ANSWERS[0], ANSWERS[35]], [1, 81]);
});

test('one factor always stays, and taken squares are left out', () => {
  const moves = movesOf(position([5, 7], [], [63]));
  assert.ok(moves.every((m) => ANSWERS[m.square] === m.to * (m.row ? 5 : 7)));
  assert.ok(!moves.some((m) => [35, 63].includes(ANSWERS[m.square])));
  // From a double, both rows lead to the same places.
  assert.equal(movesOf(position([7, 7], [])).length, 8);
});

test('four in a row win in every direction, but not around the edge', () => {
  for (const line of [[1, 2, 3, 4], [1, 7, 15, 25], [1, 8, 18, 30], [4, 9, 16, 25]]) {
    const { owners } = position([1, 1], line);
    assert.deepEqual([...lineThrough(owners, at(line[2]))!].sort((a, b) => a - b), line.map(at).sort((a, b) => a - b), String(line));
  }
  assert.equal(lineThrough(position([1, 1], [4, 5, 6, 7]).owners, at(5)), null);
  assert.equal(lineThrough(position([1, 1], [1, 2, 3], [4]).owners, at(2)), null);
});

test('taking a square scores its answer, for the player only', () => {
  const game = gameAt(position([5, 7], []));
  assert.deepEqual(game.play(0, 5), { kind: 'same' });
  assert.deepEqual(game.play(0, 8), { kind: 'took', by: 0, square: at(56) });
  assert.equal(game.score, 56);
  assert.deepEqual(game.play(0, 9), { kind: 'took', by: 1, square: at(63) });
  assert.equal(game.score, 56);
  assert.deepEqual(game.play(0, 8), { kind: 'taken' });
  assert.equal(game.position.turn, 0);
});

test('a win ends the game with a bonus that shrinks with every square', () => {
  const win = (rival: number[]) => {
    const game = gameAt(position([1, 5], [1, 2, 3], rival));
    game.play(1, 4);
    assert.deepEqual([game.over, game.winner, game.line], [true, 0, [0, 1, 2, 3]]);
    return game.score;
  };
  assert.equal(win([81]) - win([81, 72]), FREE_SQUARE);
  // Two squares are taken before the player's next chance to win.
  assert.ok(2 * FREE_SQUARE > Math.max(...ANSWERS));
});

test('the game is a draw when no free square can be reached', () => {
  const game = gameAt(position([1, 9], []));
  // Alternating pairs, so that nobody has four in a row.
  game.position.owners = ANSWERS.map((n, i) => (n === 64 || n === 9 ? null : ((Math.floor(i / 2) + Math.floor(i / 6)) % 2) as Side));
  // 64 stays free, but neither 1 nor 9 leads there.
  game.position.factors = [2, 9];
  game.play(0, 1);
  assert.deepEqual([game.over, game.winner, game.line], [true, null, null]);
});

test('undo returns to the own latest move and halves the bonus', () => {
  const game = gameAt(position([5, 7], []));
  assert.equal(game.canUndo(false), false);
  const { winBonus } = game;
  game.play(0, 8);
  game.play(0, 9);
  game.undo(false);
  assert.deepEqual([game.position, game.score, game.latest], [position([5, 7], []), 0, null]);
  assert.equal(game.winBonus, winBonus / 2);
  game.play(0, 8);
  game.play(0, 9);
  game.undo(true);
  assert.equal(game.position.turn, 1);
});

test('every level takes a win, and all but the novice see the threat of one', () => {
  for (const level of LAND_LEVELS) {
    // Above every chance of a slip.
    assert.equal(ANSWERS[chooseMove(position([1, 5], [1, 2, 3], [81]), level, () => 0.99).square], 4);
  }
  // Keeping the 1 or the 4 in play would let the rival finish 1, 2, 3, 4.
  for (const level of ['chef', 'master'] as const) {
    const game = gameAt(position([1, 9], [54, 40], [1, 2, 3]));
    const { row, to } = chooseMove(game.position, level, () => 0.99);
    game.play(row, to);
    assert.ok(!movesOf(game.position).some((m) => ANSWERS[m.square] === 4), level);
  }
});

test('stronger levels beat weaker ones', () => {
  const rng = seeded(21);
  const wins = (strong: LandLevel, weak: LandLevel, games: number) => {
    let won = 0;
    for (let i = 0; i < games; i++) {
      const game = new LandGame(rng);
      while (!game.over) {
        const { row, to } = chooseMove(game.position, game.position.turn ? weak : strong, rng);
        assert.equal(game.play(row, to).kind, 'took');
      }
      if (game.winner === 0) won++;
    }
    return won / games;
  };
  assert.ok(wins('chef', 'novice', 40) > 0.7);
  assert.ok(wins('master', 'chef', 20) > 0.7);
});

test('games in a row count wins and draws, and take turns at starting', () => {
  const series = new LandSeries(() => 0);
  const starts = ([0, 0, null, 1] as const).map((winner) => {
    const { turn } = new LandGame(seeded(1), series.first).position;
    series.record(winner);
    return turn;
  });
  assert.deepEqual(starts, [0, 1, 0, 1]);
  assert.deepEqual([series.wins, series.draws], [[2, 1], 1]);
});

test('every demo wins with its last move, in a direction of its own', () => {
  const steps = LAND_DEMOS.map(({ line, factors, to }) => {
    const game = gameAt(position([...factors], line.slice(0, 3), [...DEMO_RIVAL]));
    assert.deepEqual(game.play(1, to), { kind: 'took', by: 0, square: at(line[3]) });
    assert.equal(game.winner, 0);
    assert.deepEqual([...game.line!].sort((a, b) => a - b), line.map(at));
    return at(line[1]) - at(line[0]);
  });
  assert.deepEqual(steps, [1, 6, 7]);
});
