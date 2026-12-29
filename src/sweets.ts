import type { Tier } from './game.ts';

export interface Sweet {
  name: string;
  tier: Tier;
  /** Crumb colours used when it bursts. */
  colors: string[];
  src: string;
  image: HTMLImageElement;
}

const INK = '#4a2238';

function make(tier: Tier, name: string, colors: string[], body: string): Sweet {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;
  const src = `data:image/svg+xml,${encodeURIComponent(svg)}`;
  const image = new Image();
  image.src = src;
  return { name, tier, colors, src, image };
}

const dots = (pts: number[][], r: number, fill: string) =>
  pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');

const chipCookie = (dough: string, edge: string, chip: string) => `
  <circle cx="50" cy="54" r="35" fill="${edge}"/>
  <circle cx="50" cy="50" r="35" fill="${dough}"/>
  ${dots([[36, 38], [58, 32], [68, 52], [46, 56], [32, 60], [58, 70]], 5, chip)}
  <path d="M24 40a29 29 0 0 1 16-15" fill="none" stroke="#fff" stroke-opacity=".55" stroke-width="4"/>`;

const jamCookie = `
  <g fill="#c98a4b">${dots([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [50 + 26 * Math.cos((i * Math.PI) / 4), 54 + 26 * Math.sin((i * Math.PI) / 4)]), 12, '#c98a4b')}</g>
  ${dots([0, 1, 2, 3, 4, 5, 6, 7].map((i) => [50 + 26 * Math.cos((i * Math.PI) / 4), 50 + 26 * Math.sin((i * Math.PI) / 4)]), 12, '#f3c987')}
  <circle cx="50" cy="50" r="27" fill="#f3c987"/>
  <circle cx="50" cy="50" r="16" fill="#d92b57"/>
  <path d="M41 46a11 11 0 0 1 8-6" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="4"/>`;

const macaron = (shell: string, shade: string, cream: string) => `
  <path d="M14 63h72v4c0 11-12 17-36 17s-36-6-36-17z" fill="${shell}"/>
  <path d="M14 66c0 12 12 18 36 18s36-6 36-18c-4 7-16 10-36 10s-32-3-36-10z" fill="${shade}"/>
  <rect x="15" y="50" width="70" height="13" rx="6" fill="${cream}"/>
  ${dots([18, 26, 34, 42, 50, 58, 66, 74, 82].map((x) => [x, 47]), 5, shade)}
  ${dots([18, 26, 34, 42, 50, 58, 66, 74, 82].map((x) => [x, 65]), 4.5, shade)}
  <path d="M13 46c0-18 14-30 37-30s37 12 37 30z" fill="${shell}"/>
  <path d="M25 36c4-7 10-10 17-11" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="5"/>`;

const berry = (x: number, y: number, s = 1) => `
  <g transform="translate(${x} ${y}) scale(${s})">
    <path d="M0 13C-9 7-11-1-7-6c4-4 10-4 14 0 4 5 2 13-7 19z" fill="#e2264d"/>
    <path d="M-7-7l7 3 7-3-4-4h-6z" fill="#4f9d5b"/>
    <path d="M-4 0v1M3 0v1M0 5v1" stroke="#ffe1a8" stroke-width="2"/>
  </g>`;

const shortcake = `
  <path d="M12 46l76-12v44H12z" fill="#fff"/>
  <path d="M12 53h76v9H12zM12 69h76v9H12z" fill="#f7d58b"/>
  <path d="M12 62h76v7H12z" fill="#fff"/>
  ${dots([[26, 65.5], [44, 65.5], [62, 65.5], [79, 65.5]], 3.4, '#e2264d')}
  <path d="M12 46C20 32 60 22 88 34v17c-4 5-8 5-11 0-4 6-9 6-13 0-4 6-9 6-13 0-4 6-9 6-13 0-4 6-9 6-13 0-4 5-9 5-13 0z" fill="#fff" stroke="#ecd9e2" stroke-width="1.5"/>
  ${berry(52, 22, 1.35)}`;

const jewelTart = `
  <path d="M12 54h76l-9 25c-1 3-3 4-6 4H27c-3 0-5-1-6-4z" fill="#d9964f"/>
  <path d="M27 56l4 26M43 56l2 26M57 56l-2 26M73 56l-4 26" stroke="#b87432" stroke-width="3"/>
  <ellipse cx="50" cy="54" rx="40" ry="8" fill="#f4c983"/>
  ${dots([[25, 46], [42, 49], [60, 49], [76, 46]], 10, '#7a3fa8')}
  ${dots([[33, 35], [66, 35]], 11, '#e2264d')}
  ${dots([[50, 38]], 11, '#ff9d2e')}
  ${dots([[50, 22]], 10, '#58b368')}
  ${dots([[22, 42], [39, 45], [57, 45], [73, 42], [30, 31], [63, 31], [47, 34], [47, 18]], 2.8, '#fff')}`;

const opera = `
  <path d="M14 40h72v42H14z" fill="#6b3524"/>
  <path d="M14 49h72v6H14zM14 62h72v6H14zM14 75h72v7H14z" fill="#e9b873"/>
  <path d="M10 30h80v12c-3 5-7 5-10 1-3 9-9 9-12 0-4 6-8 6-12 0H10z" fill="#371527"/>
  <path d="M18 35h30" stroke="#fff" stroke-opacity=".35" stroke-width="3"/>
  <path d="M50 8l5 9 10 2-7 7 1 10-9-4-9 4 1-10-7-7 10-2z" fill="#ffcc4d"/>`;

const parfait = `
  <path d="M26 40h48l-8 36c-1 5-5 7-9 7H43c-4 0-8-2-9-7z" fill="#fff" fill-opacity=".9"/>
  <path d="M28 49h44l-2 10H30z" fill="#ff7fa6"/>
  <path d="M31 63h38l-3 12c-1 4-4 6-8 6H42c-4 0-7-2-8-6z" fill="#8f5bd6"/>
  <path d="M38 90h24" stroke="#d9b7ff" stroke-width="7"/>
  <path d="M22 42c-3-8 5-12 10-10 0-9 11-12 18-8 8-4 18 0 18 8 6-2 13 3 10 10-2 6-54 6-56 0z" fill="#fff6e8"/>
  <path d="M50 3l5 10 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" fill="#ffcc4d" stroke="${INK}" stroke-opacity=".15" stroke-width="1.5"/>
  ${berry(29, 32, 0.75)}${berry(71, 32, 0.75)}
  <path d="M34 44l4 28" stroke="#fff" stroke-opacity=".8" stroke-width="3"/>`;

export const SWEETS: Sweet[] = [
  make('cookie', 'チョコチップクッキー', ['#e8b06a', '#c98a4b', '#5b2c1d'], chipCookie('#e8b06a', '#c98a4b', '#5b2c1d')),
  make('cookie', 'ココアクッキー', ['#7d4632', '#55291c', '#fff1dc'], chipCookie('#7d4632', '#55291c', '#fff1dc')),
  make('cookie', 'ジャムクッキー', ['#f3c987', '#d92b57', '#c98a4b'], jamCookie),
  make('macaron', 'フランボワーズマカロン', ['#ff7fa6', '#e4527f', '#fff0f4'], macaron('#ff7fa6', '#e4527f', '#fff0f4')),
  make('macaron', 'ピスタチオマカロン', ['#9ccc72', '#74a94c', '#fff6d6'], macaron('#9ccc72', '#74a94c', '#fff6d6')),
  make('macaron', 'カシスマカロン', ['#a57be0', '#7f52c0', '#f6ebff'], macaron('#a57be0', '#7f52c0', '#f6ebff')),
  make('cake', 'ショートケーキ', ['#ffffff', '#e2264d', '#f7d58b', '#ffcc4d'], shortcake),
  make('cake', '宝石フルーツタルト', ['#7a3fa8', '#e2264d', '#ff9d2e', '#58b368', '#ffcc4d'], jewelTart),
  make('cake', 'スターオペラ', ['#371527', '#e9b873', '#ffcc4d', '#ffcc4d'], opera),
  make('special', 'リベンジパフェ', ['#ffcc4d', '#ff7fa6', '#8f5bd6', '#ffffff'], parfait),
];

export function pickSweet(tier: Tier, previous?: Sweet): Sweet {
  const all = SWEETS.filter((s) => s.tier === tier);
  const fresh = all.filter((s) => s !== previous);
  const from = fresh.length ? fresh : all;
  return from[Math.floor(Math.random() * from.length)];
}

const weddingCake = `
  <path d="M12 66h76v18c0 3-2 5-5 5H17c-3 0-5-2-5-5z" fill="#ffe3ec"/>
  <path d="M12 66h76v7c-4 6-9 6-13 0-4 6-9 6-13 0-4 6-8 6-12 0-4 6-8 6-12 0-4 6-9 6-13 0-4 6-9 6-13 0z" fill="#fff"/>
  <path d="M24 44h52v22H24z" fill="#ffc2d4"/>
  <path d="M24 44h52v6c-4 6-9 6-13 0-4 6-9 6-13 0-4 6-9 6-13 0-4 6-9 6-13 0z" fill="#fff"/>
  <path d="M35 25h30v19H35z" fill="#ffe3ec"/>
  <path d="M35 25h30v5c-3 6-7 6-10 0-3 6-7 6-10 0-3 6-7 6-10 0z" fill="#fff"/>
  ${dots([[22, 81], [36, 81], [50, 81], [64, 81], [78, 81], [34, 60], [50, 60], [66, 60]], 3, '#ffcc4d')}
  <path d="M50 25C38 17 38 7 44 6c3 0 5 2 6 4 1-2 3-4 6-4 6 1 6 11-6 19z" fill="#e2264d"/>`;

const star = `
  <path d="M50 6l13 28 31 4-23 21 6 31-27-15-27 15 6-31L6 38l31-4z" fill="#ffcc4d" stroke="#fff" stroke-width="5"/>
  <path d="M38 48v6M62 48v6M42 63c5 5 11 5 16 0" stroke="${INK}" stroke-width="5" fill="none"/>`;

/** Merge order of the puzzle, smallest first. `disc` is the round base that shows its true size. */
export const LADDER: { sweet: Sweet; disc: string }[] = [
  { sweet: SWEETS[2], disc: '#ffe08a' },
  { sweet: SWEETS[0], disc: '#ffb37a' },
  { sweet: SWEETS[3], disc: '#ffd3df' },
  { sweet: SWEETS[4], disc: '#dff0b8' },
  { sweet: SWEETS[5], disc: '#dfcdfa' },
  { sweet: SWEETS[6], disc: '#ff8f9f' },
  { sweet: SWEETS[7], disc: '#8fd6e8' },
  { sweet: SWEETS[8], disc: '#f2a65a' },
  { sweet: SWEETS[9], disc: '#5fc2a8' },
  { sweet: make('cake', 'ウェディングケーキ', ['#ffffff', '#ffc2d4', '#ffcc4d', '#e2264d'], weddingCake), disc: '#c65b8a' },
];
export const STAR = { sweet: make('special', 'なんでもスター', ['#ffcc4d', '#fff3b0', '#ffffff'], star), disc: '#7f4fc9' };
