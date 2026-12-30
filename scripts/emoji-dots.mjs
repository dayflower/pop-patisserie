// Prints the line of src/picture-data.ts for an emoji. Fill in both names, and touch up the dots by hand if needed.
//
//   npm install --no-save @resvg/resvg-js
//   curl -O https://raw.githubusercontent.com/googlefonts/noto-emoji/main/2D/svg/emoji_u1f353.svg
//   node scripts/emoji-dots.mjs emoji_u1f353.svg
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { Resvg } from '@resvg/resvg-js';

const SIDE = 20;
const COLORS = 8;
/** Samples per dot, in each direction. */
const SAMPLES = 12;
/** Share of a dot that the emoji must cover. */
const COVERAGE = 0.45;
/** Palette colours closer than this become one. */
const SAME_COLOR = 1800;

/** Weighted RGB distance, close to how different two colours look. */
function distance(a, b) {
  const mean = (a[0] + b[0]) / 2;
  const [r, g, l] = a.map((v, i) => v - b[i]);
  return (2 + mean / 256) * r * r + 4 * g * g + (3 - mean / 256) * l * l;
}
const nearest = (palette, c) => palette.reduce((best, p, i) => (distance(p, c) < distance(palette[best], c) ? i : best), 0);
const average = (list) => [0, 1, 2].map((k) => list.reduce((sum, c) => sum + c[k], 0) / list.length);

function dotsOf(svg) {
  const { width, height, pixels } = new Resvg(svg, { fitTo: { mode: 'width', value: 768 } }).render();
  let [left, right, top, bottom] = [width, 0, height, 0];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (pixels[(y * width + x) * 4 + 3] <= 127) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = Math.max(bottom, y);
    }
  }
  const size = Math.max(right - left, bottom - top) + 1;
  const x0 = (left + right + 1 - size) / 2;
  const y0 = (top + bottom + 1 - size) / 2;
  const colorAt = (px, py) => {
    const [x, y] = [Math.floor(px), Math.floor(py)];
    if (x < 0 || y < 0 || x >= width || y >= height) return null;
    const i = (y * width + x) * 4;
    const alpha = pixels[i + 3];
    return alpha > 127 ? [0, 1, 2].map((k) => Math.min(255, (pixels[i + k] * 255) / alpha)) : null;
  };
  const cells = Array.from({ length: SIDE * SIDE }, (_, i) => {
    const found = [];
    for (let v = 0; v < SAMPLES; v++) {
      for (let u = 0; u < SAMPLES; u++) {
        const color = colorAt(x0 + (((i % SIDE) + (u + 0.5) / SAMPLES) * size) / SIDE, y0 + ((Math.floor(i / SIDE) + (v + 0.5) / SAMPLES) * size) / SIDE);
        if (color) found.push(color);
      }
    }
    return found.length >= SAMPLES * SAMPLES * COVERAGE ? found : null;
  });

  const all = cells.flatMap((c) => c ?? []);
  const some = all.filter((_, i) => i % 7 === 0);
  // Start from colours far apart, so that small features such as eyes keep their own.
  let palette = [average(all)];
  while (palette.length < COLORS) {
    const gaps = some.map((c) => distance(palette[nearest(palette, c)], c));
    palette.push(some[gaps.indexOf(gaps.reduce((a, b) => Math.max(a, b)))]);
  }
  for (let round = 0; round < 15; round++) {
    const groups = palette.map(() => []);
    for (const c of some) groups[nearest(palette, c)].push(c);
    palette = palette.map((p, i) => (groups[i].length ? average(groups[i]) : p));
  }
  for (let i = 0; i < palette.length; i++) {
    for (let j = palette.length - 1; j > i; j--) if (distance(palette[i], palette[j]) < SAME_COLOR) palette.splice(j, 1);
  }

  // The most common colour of each cell, never a blend.
  const chosen = cells.map((c) => {
    if (!c) return null;
    const votes = palette.map(() => 0);
    for (const color of c) votes[nearest(palette, color)]++;
    return votes.indexOf(Math.max(...votes));
  });
  const used = [...new Set(chosen.filter((c) => c !== null))];
  const hex = (c) => `#${c.map((v) => Math.round(v).toString(16).padStart(2, '0')).join('')}`;
  return { colors: used.map((i) => hex(palette[i])).join(''), dots: chosen.map((c) => (c === null ? '.' : used.indexOf(c))).join('') };
}

for (const file of process.argv.slice(2)) {
  const { colors, dots } = dotsOf(readFileSync(file, 'utf8'));
  const id = basename(file, '.svg').replace('emoji_u', '').replaceAll('_', '-');
  console.log(`  ['${id}', '', '', '${colors}', '${dots}'],`);
  console.error(dots.match(/.{20}/g).join('\n'));
}
