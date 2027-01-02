import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { writeBackup } from '../src/backup.ts';
import { CODE_LENGTH, COLUMNS, EMOJI, newLock, PAUSE, settle, shuffled, tryCode, type Lock } from '../src/passcode.ts';
import { emptySave, loadLock, loadRoster, removeLock, replaceProgress, saveLock } from '../src/storage.ts';

const KEY = 'pop-patisserie:passcode';
const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
});
beforeEach(() => store.clear());

const CODE = ['🐶', '🍎', '🐶'];
const WRONG = ['🐶', '🐶', '🍎'];
const miss = (lock: Lock, times: number, now: number): Lock => {
  for (let i = 0; i < times; i++) lock = tryCode(lock, WRONG, now).lock;
  return lock;
};

test('the board is a square of different emoji that the device draws in colour', () => {
  assert.equal(EMOJI.length, COLUMNS ** 2);
  assert.equal(new Set(EMOJI).size, EMOJI.length);
  for (const emoji of EMOJI) assert.match(emoji, /^\p{Emoji_Presentation}$/u);
});

test('shuffling moves the emoji and keeps them all', () => {
  const order = shuffled(() => 0);
  assert.notDeepEqual(order, EMOJI);
  assert.deepEqual([...order].sort(), [...EMOJI].sort());
  assert.deepEqual(shuffled(() => 0.999), EMOJI);
});

test('only the right emoji in the right order open the lock', () => {
  const lock = newLock(CODE);
  assert.equal(tryCode(lock, CODE).open, true);
  assert.equal(tryCode(lock, WRONG).open, false);
  assert.equal(tryCode(lock, CODE.slice(0, CODE_LENGTH - 1)).open, false);
});

test('the third miss in a row starts a pause, which refuses even the right code', () => {
  assert.equal(miss(newLock(CODE), 2, 1000).until, null);
  const paused = miss(newLock(CODE), 3, 1000);
  assert.equal(paused.until, 1000 + PAUSE);
  assert.equal(tryCode(paused, CODE, 999 + PAUSE).open, false);
  assert.equal(tryCode(paused, CODE, 1000 + PAUSE).open, true);
});

test('three new tries follow a pause or the right code', () => {
  assert.equal(miss(miss(newLock(CODE), 3, 0), 2, PAUSE).until, null);
  const opened = tryCode(miss(newLock(CODE), 2, 0), CODE, 0).lock;
  assert.equal(miss(opened, 2, 0).until, null);
});

test('setting the clock back does not make a pause longer', () => {
  assert.equal(settle(miss(newLock(CODE), 3, 1e9), 5000).until, 5000 + PAUSE);
});

test('misses and pauses outlive a reload', () => {
  saveLock(miss(newLock(CODE), 2, 0));
  assert.equal(miss(loadLock()!, 1, 0).until, PAUSE);
  const paused = miss(newLock(CODE), 3, 0);
  saveLock(paused);
  assert.deepEqual(loadLock(), paused);
  removeLock();
  assert.equal(loadLock(), null);
});

test('a broken passcode counts as none', () => {
  for (const text of ['{oops', 'null', '5', '{}', '{"code":["🐶"]}', '{"code":["🐶","🐶","x"]}', '{"code":"🐶🐶🐶"}']) {
    store.set(KEY, text);
    assert.equal(loadLock(), null, text);
  }
  store.set(KEY, JSON.stringify({ code: CODE, misses: 'x', until: 'y' }));
  assert.deepEqual(loadLock(), newLock(CODE));
});

test('the passcode stays on the device when progress moves', () => {
  saveLock(newLock(CODE));
  const progress = { lang: null, roster: loadRoster(), saves: { 1: emptySave() } };
  assert.ok(!writeBackup(progress).includes('🐶'));
  assert.ok(replaceProgress(progress));
  assert.deepEqual(loadLock(), newLock(CODE));
});
