import assert from 'node:assert/strict';
import { test } from 'node:test';
import { BackButton } from '../src/back-button.ts';

/** A browser history whose moves, as in browsers, take effect later: on settle(). */
function setup(entries: unknown[] = [null]) {
  let at = entries.length - 1;
  let moves: number[] = [];
  const pages = {
    get state() { return entries[at]; },
    pushState(state: unknown) { entries.splice(++at, Infinity, state); },
    back() { moves.push(-1); },
  };
  const button = new BackButton(pages);
  let titles = 0;
  return {
    button,
    move: (by: number) => moves.push(by),
    settle() {
      while (moves.length) {
        at += moves.shift()!;
        assert.ok(at >= 0, 'left the game');
        if (button.popped()) {
          titles++;
          button.shown(true);
        }
      }
    },
    get at() { return at; },
    get titles() { return titles; },
  };
}

test('back leads to the title from any depth, and needs no second press there', () => {
  const s = setup();
  s.button.shown(true);
  assert.equal(s.at, 0);
  for (let i = 0; i < 3; i++) s.button.shown(false);
  assert.equal(s.at, 1);
  s.move(-1);
  s.settle();
  assert.deepEqual([s.at, s.titles], [0, 1]);
});

test('leaving by a button on the screen removes the entry', () => {
  const s = setup();
  s.button.shown(false);
  s.button.shown(true);
  s.settle();
  assert.deepEqual([s.at, s.titles], [0, 0]);
});

test('a game opened before the entry is gone stays open and keeps its way back', () => {
  const s = setup();
  s.button.shown(false);
  s.button.shown(true);
  s.button.shown(false);
  s.settle();
  assert.deepEqual([s.at, s.titles], [1, 0]);
  s.move(-1);
  s.settle();
  assert.deepEqual([s.at, s.titles], [0, 1]);
});

test('forward on the title and a reload during a game end without the entry', () => {
  const s = setup();
  s.button.shown(false);
  s.move(-1);
  s.settle();
  s.move(1);
  s.settle();
  assert.deepEqual([s.at, s.titles], [0, 1]);

  const reloaded = setup([null, { inside: true }]);
  reloaded.button.shown(true);
  reloaded.settle();
  assert.deepEqual([reloaded.at, reloaded.titles], [0, 0]);
});
