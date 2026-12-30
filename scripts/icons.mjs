// Draws the app icons in public/ from the shortcake of the game. Home screens need PNG files.
//
//   npm install --no-save @resvg/resvg-js
//   node scripts/icons.mjs
import { writeFileSync } from 'node:fs';
import { Resvg } from '@resvg/resvg-js';

// The artwork module also prepares images for the canvas, which needs a browser.
globalThis.Image = class {};
const { SWEETS } = await import('../src/sweets.ts');
const cake = decodeURIComponent(SWEETS[6].src.split(',')[1]).replace(/^<svg[^>]*>|<\/svg>$/g, '');

/** `share` is the part of the width taken by the cake, `radius` rounds the corners. */
function icon(name, size, share, radius) {
  const stripes = [0, 25, 50, 75].map((x, i) => `<path d="M${x} 0h25v100h-25z" fill="${i % 2 ? '#f6c6d3' : '#fbdfe6'}"/>`).join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" stroke-linejoin="round" stroke-linecap="round">
    <clipPath id="c"><rect width="100" height="100" rx="${radius}"/></clipPath>
    <g clip-path="url(#c)">${stripes}</g>
    <g transform="translate(50 50) scale(${share / 0.78}) translate(-50 -45)">
      <ellipse cx="50" cy="80" rx="42" ry="6" fill="#d995a8"/>${cake}
    </g></svg>`;
  writeFileSync(new URL(`../public/${name}.png`, import.meta.url), new Resvg(svg, { fitTo: { mode: 'width', value: size } }).render().asPng());
}

icon('icon-192', 192, 0.76, 20);
icon('icon-512', 512, 0.76, 20);
// Android may cut this one down to a circle of 80%, and iOS rounds the corners itself.
icon('icon-maskable-512', 512, 0.6, 0);
icon('apple-touch-icon', 180, 0.74, 0);
