import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { emptyTops } from '../src/ranking.ts';
import { addPlayer, emptySave, load, loadLang, loadRoster, removePlayer, save, saveLang } from '../src/storage.ts';

const store = new Map<string, string>();
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
});
beforeEach(() => store.clear());

test('progress saved before there were players belongs to the first one', () => {
  store.set('pop-patisserie:v1', JSON.stringify({ coins: 9 }));
  const roster = loadRoster();
  assert.equal(roster.players.length, 1);
  assert.equal(load(roster.current).coins, 9);
});

test('players have separate progress and different portraits', () => {
  const roster = loadRoster();
  const second = addPlayer(roster, 10);
  save(1, { ...emptySave(), coins: 7 });
  save(second.id, { ...emptySave(), coins: 1 });
  assert.equal(load(1).coins, 7);
  assert.equal(load(second.id).coins, 1);
  assert.notEqual(second.icon, roster.players[0].icon);
  assert.deepEqual(loadRoster(), roster);
});

test('removing a player erases their progress, but the last one stays', () => {
  const roster = loadRoster();
  const second = addPlayer(roster, 10);
  save(1, { ...emptySave(), coins: 7 });
  removePlayer(roster, 1);
  assert.equal(roster.current, second.id);
  assert.equal(load(1).coins, emptySave().coins);
  removePlayer(roster, second.id);
  assert.equal(roster.players.length, 1);
});

test('a broken roster falls back to a usable one', () => {
  store.set('pop-patisserie:players', '{oops');
  assert.equal(loadRoster().current, 1);
  store.set('pop-patisserie:players', JSON.stringify({ current: 5, players: [{ id: 2, name: 'A', icon: 0 }] }));
  assert.equal(loadRoster().current, 2);
});

test('best scores saved before there were rankings become first places', () => {
  store.set('pop-patisserie:v1', JSON.stringify({ bestScore: 700, popBest: 0 }));
  const data = load(1);
  assert.deepEqual(data.tops, { ...emptyTops(), quiz: [{ score: 700, t: null }] });
  data.tops.quiz.unshift({ score: 900, t: 5 });
  save(1, data);
  assert.deepEqual(load(1), data);
});

test('rankings saved before the merging game gain empty lists for it', () => {
  store.set('pop-patisserie:v1', JSON.stringify({ tops: { pop: [{ score: 5, t: 1 }], quiz: [] } }));
  const { tops, suikaStage, suikaLevel, cakeSize, landRival } = load(1);
  assert.deepEqual(tops, { ...emptyTops(), pop: [{ score: 5, t: 1 }] });
  assert.deepEqual(tops['suika-seven-hard'], []);
  assert.deepEqual([tops['cake-large'], tops['land-master']], [[], []]);
  assert.deepEqual([suikaStage, suikaLevel, cakeSize, landRival], ['mix', 'easy', 'small', 'novice']);
});

test('progress saved before there were pictures starts with an empty album', () => {
  store.set('pop-patisserie:v1', JSON.stringify({ coins: 9 }));
  assert.deepEqual(load(1).album, { open: [], done: [] });
});

test('the language is remembered, and an unknown one is ignored', () => {
  assert.equal(loadLang(), null);
  saveLang('en');
  assert.equal(loadLang(), 'en');
  store.set('pop-patisserie:lang', 'xx');
  assert.equal(loadLang(), null);
});
