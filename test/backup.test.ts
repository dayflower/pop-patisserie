import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { BACKUP_VERSION, backupName, readBackup, writeBackup, type Backup, type Progress } from '../src/backup.ts';
import { emptyTops } from '../src/ranking.ts';
import { emptySave, load, loadLang, loadRoster, replaceProgress, save, saveLang, saveRoster } from '../src/storage.ts';

const store = new Map<string, string>();
/** Characters that fit, to imitate a full device. */
let quota = Infinity;
Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => {
      const others = [...store].reduce((sum, [key, value]) => sum + (key === k ? 0 : value.length), 0);
      if (others + v.length > quota) throw new Error('QuotaExceededError');
      store.set(k, v);
    },
    removeItem: (k: string) => void store.delete(k),
  },
});
beforeEach(() => {
  store.clear();
  quota = Infinity;
});

const NOW = Date.UTC(2026, 11, 30, 3);
const sample = (): Progress => ({
  lang: 'en',
  roster: { current: 3, players: [{ id: 1, name: 'はな', icon: 2 }, { id: 3, name: '<b>', icon: 0 }] },
  saves: {
    1: {
      ...emptySave(), coins: 8, dailyAt: NOW, stamps: 3, stats: { '7x8': { times: [1200, 900], misses: 1 } }, lastRound: ['7x8'],
      log: [{ t: NOW, mode: 'quiz', correct: 19, misses: 1, ms: 1100 }, { t: NOW, mode: 'suika', correct: 0, misses: 0, ms: null }],
      tops: { ...emptyTops(), quiz: [{ score: 700, t: null }] }, album: { open: [{ id: '1f370', filled: 16 }], done: ['1f36a'] },
    },
    3: { ...emptySave(), muted: true },
  },
});
/** A file with some parts replaced, given by path. */
function altered(changes: Record<string, unknown>): string {
  const file = JSON.parse(writeBackup(sample(), NOW));
  for (const [path, value] of Object.entries(changes)) {
    const keys = path.split('.');
    const last = keys.pop()!;
    keys.reduce((part, key) => part[key], file)[last] = value;
  }
  return JSON.stringify(file);
}

test('a file brings back everything that was exported', () => {
  assert.deepEqual(readBackup(writeBackup(sample(), NOW)), { ...sample(), exportedAt: NOW });
  const unset = { ...sample(), lang: null };
  assert.equal((readBackup(writeBackup(unset, NOW)) as Backup).lang, null);
});

test('the file name has the local date', () => {
  assert.equal(backupName(new Date(2027, 0, 5, 23, 59).getTime()), 'pop-patisserie-2027-01-05.json');
});

test('files that are not from this game are refused', () => {
  for (const text of ['null', '[]', '3', '{}', '{"app":"another","version":1}']) assert.equal(readBackup(text), 'other', text);
});

test('unreadable and cut off files are refused', () => {
  for (const text of ['', 'hello', writeBackup(sample(), NOW).slice(0, -20)]) assert.equal(readBackup(text), 'broken');
});

test('a newer version is recognized even when nothing else is', () => {
  assert.equal(readBackup(JSON.stringify({ app: 'pop-patisserie', version: BACKUP_VERSION + 1, people: [] })), 'newer');
});

test('damaged parts are refused', () => {
  const damage: [string, unknown][] = [
    ['version', '1'], ['version', 0], ['exportedAt', 'today'], ['exportedAt', 1e300], ['lang', 'xx'],
    ['roster', null], ['roster.players', []], ['roster.players.0', null], ['roster.players.0.id', 3], ['roster.players.0.id', '1'],
    ['roster.players.0.name', ' '], ['roster.players.0.icon', -1], ['roster.players.0.icon', 'x'],
    ['saves', []], ['saves.3', undefined], ['saves.1', null],
    ['saves.1.muted', 1], ['saves.1.coins', -1], ['saves.1.coins', '8'], ['saves.1.dailyAt', 'today'], ['saves.1.stamps', -1], ['saves.1.stats', []], ['saves.1.stats.7x8', { misses: 0 }],
    ['saves.1.popStats', null], ['saves.1.lastRound', 'x'], ['saves.1.log', {}], ['saves.1.log.0.t', 1e300], ['saves.1.log.0.ms', 'fast'],
    ['saves.1.tops.quiz', null], ['saves.1.tops.quiz.0', { score: 'high', t: null }],
    ['saves.1.suikaStage', 'toString'], ['saves.1.suikaLevel', 'x'], ['saves.1.cakeSize', 'huge'], ['saves.1.landRival', null], ['saves.1.album', { open: [] }], ['saves.1.album.open.0.filled', null],
  ];
  for (const [path, value] of damage) assert.equal(readBackup(altered({ [path]: value })), 'broken', `${path}: ${value}`);
});

test('old saves in a file are filled in like those on the device', () => {
  // As written by the first version of the game, with a mode that is gone.
  const old = {
    muted: false, stats: {}, bestScore: 700, lastRound: [], popBest: 50, popTaught: true, popStats: {}, mergeBest: 5, mergeTop: 2,
    log: [{ t: NOW, mode: 'merge', correct: 5, misses: 0, ms: null }],
  };
  for (const saved of [old, {}, { tops: { pop: [], quiz: [] } }]) {
    store.set('pop-patisserie:v1', JSON.stringify(saved));
    assert.deepEqual((readBackup(altered({ 'saves.1': saved })) as Backup).saves[1], load(1));
  }
});

test('an unknown current player falls back to the first one', () => {
  assert.equal((readBackup(altered({ 'roster.current': 9 })) as Backup).roster.current, 1);
});

/** Two players, one of whom is not in the sample. */
function fillDevice(): void {
  saveRoster({ current: 2, players: [{ id: 1, name: 'A', icon: 0 }, { id: 2, name: 'B', icon: 1 }] });
  save(1, { ...emptySave(), coins: 1 });
  save(2, { ...emptySave(), coins: 2 });
  saveLang('ja');
  store.set('pop-patisserie:ground', 'mint');
}

test('importing replaces all players and the language, and nothing else', () => {
  fillDevice();
  const next = sample();
  assert.equal(replaceProgress(next), true);
  assert.deepEqual(loadRoster(), next.roster);
  assert.deepEqual(load(1), next.saves[1]);
  assert.deepEqual(load(3), next.saves[3]);
  assert.equal(loadLang(), 'en');
  assert.equal(store.has('pop-patisserie:v1:2'), false);
  assert.equal(store.get('pop-patisserie:ground'), 'mint');
  replaceProgress({ ...next, lang: null });
  assert.equal(loadLang(), null);
});

test('a save that fails at any point leaves the device as it was', () => {
  fillDevice();
  const before = new Map(store);
  const size = (values: Iterable<string>) => [...values].reduce((sum, v) => sum + v.length, 0);
  const next = sample();
  // Much larger than what is there, so that it fails after some parts were written.
  next.saves[3].lastRound = Array(500).fill('7x8');
  for (const spare of [0, 100, 1000, 3000]) {
    quota = size(before.values()) + spare;
    assert.equal(replaceProgress(next), false);
    assert.deepEqual(new Map([...store].sort()), new Map([...before].sort()));
  }
});

test('storage that cannot be read is left alone', () => {
  fillDevice();
  const before = new Map(store);
  const { getItem } = localStorage;
  localStorage.getItem = () => { throw new Error('SecurityError'); };
  assert.equal(replaceProgress(sample()), false);
  localStorage.getItem = getItem;
  assert.deepEqual(store, before);
});
