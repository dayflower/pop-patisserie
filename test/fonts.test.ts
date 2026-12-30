import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { fontText } from '../scripts/font-text.mjs';

const css = readFileSync(new URL('../src/fonts.css', import.meta.url), 'utf8');

test('the bundled fonts cover every character in the game', () => {
  const ranges = [...css.matchAll(/unicode-range: (.*?);/g)].map(([, list]) =>
    list.split(', ').map((r) => r.slice(2).split('-').map((hex) => parseInt(hex, 16))));
  assert.ok(ranges.length > 0);
  for (const range of ranges) {
    const missing = fontText().filter((c: string) => !range.some(([from, to = from]) => c.codePointAt(0)! >= from && c.codePointAt(0)! <= to));
    assert.equal(missing.join(''), '', 'run node scripts/fonts.mjs');
  }
});

test('every font is bundled instead of downloaded', () => {
  const urls = [...css.matchAll(/url\((.*?)\)/g)].map(([, url]) => url);
  assert.ok(urls.length > 0);
  for (const url of urls) assert.ok(existsSync(new URL(url, new URL('../src/', import.meta.url))), url);
});
