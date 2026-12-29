import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { detectLang, MESSAGES, playerName, setLang, t } from '../src/i18n.ts';

afterEach(() => setLang('ja'));

test('the first supported browser language wins, and English is the fallback', () => {
  assert.equal(detectLang(['ja-JP', 'en']), 'ja');
  assert.equal(detectLang(['fr-FR', 'en-GB', 'ja']), 'en');
  assert.equal(detectLang(['fr', 'JA']), 'ja');
  assert.equal(detectLang(['fr']), 'en');
  assert.equal(detectLang([]), 'en');
});

test('switching the language changes the texts', () => {
  setLang('en');
  assert.equal(t.quit, MESSAGES.en.quit);
  assert.equal(t.coins(1), '1 coin');
  assert.equal(t.coins(3), '3 coins');
  setLang('ja');
  assert.equal(t.quit, MESSAGES.ja.quit);
});

test('default player names follow the language, chosen names do not', () => {
  setLang('en');
  assert.equal(playerName({ id: 2, name: 'プレイヤー2' }), 'Player 2');
  assert.equal(playerName({ id: 2, name: 'プレイヤー3' }), 'プレイヤー3');
  assert.equal(playerName({ id: 1, name: 'はな' }), 'はな');
  setLang('ja');
  assert.equal(playerName({ id: 2, name: 'Player 2' }), 'プレイヤー2');
});
