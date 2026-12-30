// Dot pictures as inline SVG.
import { pictureOf, SIDE, type Picture } from './pictures.ts';

/** One path per colour keeps an album with hundreds of pictures light. */
function squares(picture: Picture, count: number): string {
  const paths = picture.colors.map(() => '');
  for (const { x, y, color } of picture.dots.slice(0, count)) paths[color] += `M${x + 0.04} ${y + 0.04}h.92v.92h-.92z`;
  return paths.map((d, i) => (d ? `<path d="${d}" fill="${picture.colors[i]}"/>` : '')).join('');
}

/** Every empty cell is marked, not only those that will be filled: the outline would give the picture away. */
const GRID = Array.from({ length: SIDE * SIDE }, (_, i) => `M${(i % SIDE) + 0.5} ${Math.floor(i / SIDE) + 0.5}h0`).join('');

export function drawing(id: string, filled: number, inner = ''): string {
  const picture = pictureOf(id);
  const finished = filled >= picture.dots.length;
  return `<svg class="dots" viewBox="0 0 ${SIDE} ${SIDE}" aria-hidden="true">${finished ? '' : `<path class="grid" d="${GRID}"/>`}${squares(picture, filled)}${inner}</svg>`;
}

/** Dots number `from` to `to` as elements of their own, in the order they land. */
export const looseDots = (id: string, from: number, to: number): string => {
  const { dots, colors } = pictureOf(id);
  return dots.slice(from, to).map(({ x, y, color }) => `<rect x="${x + 0.04}" y="${y + 0.04}" width=".92" height=".92" fill="${colors[color]}"/>`).join('');
};
