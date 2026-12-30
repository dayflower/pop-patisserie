// The characters that the bundled fonts must contain. Shared by scripts/fonts.mjs and its test.
import { readdirSync, readFileSync } from 'node:fs';

const ROOT = new URL('../', import.meta.url);
/** Characters from `from` to `to`, both included. */
const span = (from, to) => Array.from({ length: to.codePointAt(0) - from.codePointAt(0) + 1 }, (_, i) => String.fromCodePoint(from.codePointAt(0) + i));
/** Letters likely in player names, which are typed in by hand, and in dates formatted by the browser. */
const EXTRA = [...span('!', '~'), ...span('ぁ', 'ゖ'), ...span('ァ', 'ヺ'), ...'ー・年月日時分'];

export function fontText() {
  const files = ['index.html', ...readdirSync(new URL('src/', ROOT)).filter((f) => /\.(ts|css)$/.test(f)).map((f) => `src/${f}`)];
  const text = files.map((f) => readFileSync(new URL(f, ROOT), 'utf8')).join('');
  // Emoji come from the device.
  return [...new Set([...EXTRA, ...text])].filter((c) => c > ' ' && !/\p{Emoji_Presentation}/u.test(c)).sort();
}
