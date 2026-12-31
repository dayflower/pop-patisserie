import { calmMotion } from './fx.ts';
import type { Tier } from './game.ts';

interface Building { colors: string[]; body: string }

// Drawn in a 100 × 120 box, standing on the bottom edge. `win` parts light up in the evening.
const INK = '#4a2238';

const dots = (pts: number[][], r: number, fill: string) =>
  pts.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>`).join('');

const windowAt = (x: number, y: number, w = 14, h = 16) =>
  `<rect class="win" x="${x - w / 2}" y="${y}" width="${w}" height="${h}" rx="${w / 2.5}" stroke="#fff" stroke-width="3"/>`;

const door = (x: number, h = 26) =>
  `<path d="M${x - 9} 118v${-h + 9}a9 9 0 0 1 18 0v${h - 9}z" fill="#7d4632"/><circle cx="${x + 4}" cy="${118 - h / 2 + 2}" r="2" fill="#ffcc4d"/>`;

const cookieHut = (roof: string, chip: string): Building => ({
  colors: [roof, chip, '#fff1dc'],
  body: `
    <path d="M20 66h60v52H20z" fill="#f7dfb4"/>
    <path d="M6 72a44 40 0 0 1 88 0c0 6-88 6-88 0z" fill="${roof}"/>
    ${dots([[28, 56], [44, 44], [60, 56], [74, 62], [46, 64]], 4.5, chip)}
    ${door(38)}${windowAt(63, 86)}`,
});

const lollipops = (left: string, right: string): Building => {
  const pop = (x: number, y: number, r: number, fill: string) => `
    <path d="M${x} ${y}V118" stroke="#fff" stroke-width="6"/>
    <circle cx="${x}" cy="${y}" r="${r}" fill="${fill}"/>
    <path d="M${x} ${y}c5-7 13 2 5 9s-21 1-17-10 20-14 27-5" fill="none" stroke="#fff" stroke-width="4"/>`;
  return { colors: [left, right, '#ffffff'], body: pop(68, 74, 21, right) + pop(33, 56, 25, left) };
};

const macaronTree = (shell: string, shade: string): Building => {
  const one = (y: number, w: number) => `
    <rect x="${50 - w * 0.94}" y="${y + 9}" width="${w * 1.88}" height="8" fill="#fff6e8"/>
    <path d="M${50 - w} ${y + 10}c0-20 ${w * 2}-20 ${w * 2} 0z" fill="${shell}"/>
    <path d="M${50 - w} ${y + 16}h${w * 2}c0 12-${w * 2} 12-${w * 2} 0z" fill="${shade}"/>`;
  return {
    colors: [shell, shade, '#fff6e8'],
    body: `<path d="M50 60v58" stroke="#a5683a" stroke-width="11"/>${one(72, 40)}${one(46, 31)}${one(22, 21)}`,
  };
};

const macaronHouse = (shell: string, shade: string): Building => ({
  colors: [shell, shade, '#fff6e8'],
  body: `
    <path d="M16 68h68v50H16z" fill="#fff6e8"/>
    <rect x="10" y="60" width="80" height="11" rx="5" fill="${shade}"/>
    <path d="M7 60c0-24 18-38 43-38s43 14 43 38z" fill="${shell}"/>
    <path d="M22 46c5-8 12-12 20-13" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="5"/>
    ${door(50)}${windowAt(28, 82, 12)}${windowAt(72, 82, 12)}`,
});

const cakeTower = (cream: string, sponge: string): Building => ({
  colors: [cream, '#e2264d', sponge, '#ffcc4d'],
  body: `
    <path d="M10 84h80v34H10zM22 54h56v32H22zM34 28h32v28H34z" fill="${sponge}"/>
    <path d="M7 80h86v12c-5 7-9 7-14 0-5 7-10 7-15 0-5 7-9 7-14 0-5 7-10 7-15 0-5 7-9 7-14 0-5 7-9 7-14 0z" fill="${cream}"/>
    <path d="M19 50h62v11c-5 6-10 6-15 0-6 6-11 6-16 0-5 6-10 6-16 0-5 6-10 6-15 0z" fill="${cream}"/>
    <path d="M31 25h38v9c-4 5-9 5-13 0-4 5-8 5-12 0-4 5-9 5-13 0z" fill="${cream}"/>
    <path d="M50 26c-12-7-12-20-4-22h8c8 2 8 15-4 22z" fill="#e2264d"/>
    ${windowAt(50, 38, 10, 12)}${windowAt(38, 66, 11, 13)}${windowAt(62, 66, 11, 13)}${door(50, 23)}${windowAt(25, 98, 11, 13)}${windowAt(75, 98, 11, 13)}`,
});

const castle: Building = {
  colors: ['#ff7fa6', '#ffffff', '#ffcc4d', '#8f5bd6'],
  body: `
    <path d="M30 62h40v56H30zM8 58h24v60H8zM68 58h24v60H68zM38 36h24v30H38z" fill="#fff" stroke="#ecd9e2" stroke-width="2"/>
    <path d="M4 60L20 30l16 30zM64 60l16-30 16 30z" fill="#8f5bd6"/>
    <path d="M33 38L50 8l17 30z" fill="#ff7fa6"/>
    <path d="M50 10V0l12 4-12 4M20 32V20l10 4-10 4M80 32V20l10 4-10 4" fill="#ffcc4d" stroke="#ffcc4d" stroke-width="2"/>
    ${windowAt(50, 44, 10, 14)}${windowAt(20, 70, 10, 14)}${windowAt(80, 70, 10, 14)}${windowAt(50, 70, 13, 14)}${door(50, 28)}`,
};

const wheelAngles = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => (i * Math.PI) / 4);
const ferrisWheel: Building = {
  colors: ['#ffcc4d', '#ff7fa6', '#9ccc72', '#a57be0'],
  body: `
    <path d="M50 50L28 118M50 50l22 68" stroke="#a57be0" stroke-width="7"/>
    <g class="wheel">
      <circle cx="50" cy="50" r="48" fill="none"/>
      <circle cx="50" cy="50" r="37" fill="none" stroke="#fff" stroke-width="5"/>
      ${wheelAngles.map((t) => `<path d="M50 50L${50 + 37 * Math.cos(t)} ${50 + 37 * Math.sin(t)}" stroke="#fff" stroke-width="3"/>`).join('')}
      ${wheelAngles.map((t, i) => dots([[50 + 37 * Math.cos(t), 50 + 37 * Math.sin(t)]], 9, ['#ffcc4d', '#ff7fa6', '#9ccc72', '#a57be0'][i % 4])).join('')}
    </g>
    <circle class="win" cx="50" cy="50" r="9" stroke="#fff" stroke-width="3"/>`,
};

const BUILDINGS: Record<Tier, Building[]> = {
  cookie: [cookieHut('#e8b06a', '#5b2c1d'), lollipops('#ff7fa6', '#ffb81f'), cookieHut('#8a5038', '#fff1dc'), lollipops('#6cbcdc', '#a57be0')],
  macaron: [macaronTree('#9ccc72', '#74a94c'), macaronHouse('#ff7fa6', '#e4527f'), macaronTree('#ff9dbb', '#e4527f'), macaronHouse('#a57be0', '#7f52c0')],
  cake: [cakeTower('#fff', '#f7c97f'), cakeTower('#ffc2d4', '#fff0dc'), cakeTower('#6b3524', '#e9b873')],
  special: [castle, ferrisWheel],
};

const SPROUT = `
  <path d="M34 118c2-9 30-9 32 0z" fill="#a5683a"/>
  <path d="M50 112V92" stroke="#4f9d5b" stroke-width="5"/>
  <path d="M50 96c-18 2-20-10-20-14 12-2 20 4 20 14zM50 92c0-12 10-17 21-15 0 10-8 17-21 15z" fill="#74b85c" stroke="${INK}" stroke-opacity=".25" stroke-width="1.5"/>`;

const svg = (body: string) =>
  `<svg viewBox="0 0 100 120" stroke-linejoin="round" stroke-linecap="round">${body}</svg>`;

// Three staggered rows, back to front, as percentages of the scene.
const ROWS = [{ count: 6, bottom: 46 }, { count: 7, bottom: 23 }, { count: 7, bottom: 0 }];
const LOTS = ROWS.flatMap(({ count, bottom }, row) =>
  Array.from({ length: count }, (_, i) => ({
    row, bottom, x: count === 6 ? 15 + i * 14 : 8 + i * 14 + (row === 1 ? 0 : 1),
  })));
/** Alternates between sides and rows, so the town looks balanced however far it has grown. */
const ORDER = [9, 2, 17, 6, 14, 4, 12, 0, 19, 10, 15, 1, 7, 5, 18, 8, 3, 13, 11, 16];
/** The same for a wide scene: lots 0–9 are the back row and 10–19 the front row. */
const WIDE_ORDER = [14, 3, 17, 7, 11, 5, 1, 19, 8, 12, 16, 0, 4, 10, 9, 15, 2, 13, 6, 18];

/** The scenery of the 20 questions: a town that gains a building with every correct answer. */
export class Town {
  readonly el = document.createElement('div');
  /** Buildings so far. */
  size = 0;
  private backdrop = document.createElement('div');
  private lots = new Map<string, HTMLElement>();
  private used = 0;
  private previous?: Building;
  private observer = new ResizeObserver(() => this.alignHorizon());

  constructor(slot: HTMLElement) {
    this.el.className = 'town';
    this.backdrop.className = 'backdrop';
    this.backdrop.innerHTML = '<i class="stars"></i><i class="sun"></i><i class="cloud"></i><i class="cloud"></i><i class="hill far"></i><i class="hill"></i>';
    slot.prepend(this.el);
    // First in the body, so that the particles behind the cards still fly in front of the sky.
    document.body.prepend(this.backdrop);
    this.setSky(0);
    this.alignHorizon();
    this.observer.observe(this.el);
    addEventListener('resize', this.alignHorizon);
  }

  /** Build for the fact `key`: where it was missed earlier, otherwise on a new lot. */
  build(key: string, tier: Tier, gold: boolean): { x: number; y: number; colors: string[] } {
    const lot = this.lots.get(key) ?? this.newLot();
    this.lots.delete(key);
    const all = BUILDINGS[gold ? 'special' : tier];
    const fresh = all.filter((b) => b !== this.previous);
    const building = fresh[Math.floor(Math.random() * fresh.length)];
    this.previous = building;
    lot.className = 'lot';
    lot.innerHTML = svg(building.body);
    lot.style.setProperty('--i', String(this.size++));
    if (!calmMotion.matches) {
      lot.firstElementChild!.animate(
        [
          { transform: 'scale(.6, 0)' },
          { transform: 'scale(.85, 1.3)', offset: 0.45 },
          { transform: 'scale(1.12, .88)', offset: 0.7 },
          { transform: 'none' },
        ],
        { duration: 420, easing: 'ease-out' },
      );
    }
    const box = lot.getBoundingClientRect();
    return { x: box.x + box.width / 2, y: box.y + box.height / 2, colors: building.colors };
  }

  /** Something small still grows after a miss, and becomes a building on the comeback. */
  sprout(key: string): void {
    if (this.lots.has(key)) return;
    const lot = this.newLot();
    lot.className = 'lot sprout';
    lot.innerHTML = svg(SPROUT);
    this.lots.set(key, lot);
  }

  setSky(stage: number): void {
    this.el.dataset.sky = document.body.dataset.sky = String(stage);
  }

  setFever(on: boolean): void {
    this.el.classList.toggle('lively', on);
  }

  /** Every building jumps, as if shaken by the fireworks. */
  hop(): void {
    if (calmMotion.matches) return;
    for (const lot of this.el.children) {
      lot.firstElementChild!.animate(
        [{ transform: 'none' }, { transform: 'translateY(-22%) scale(.94, 1.08)' }, { transform: 'scale(1.1, .88)', offset: 0.75 }, { transform: 'none' }],
        { duration: 460, delay: Math.random() * 120, easing: 'ease-out' },
      );
    }
  }

  /** The buildings jump one after another, from left to right and back, within `ms`. */
  parade(ms: number): void {
    if (calmMotion.matches) return;
    const lots = [...this.el.children]
      .map((lot) => ({ lot, x: lot.getBoundingClientRect().x }))
      .sort((a, b) => a.x - b.x)
      .map(({ lot }) => lot);
    const jump = 420;
    const step = (ms - jump) / (lots.length * 2);
    [...lots, ...[...lots].reverse()].forEach((lot, i) => {
      lot.firstElementChild!.animate(
        [{ transform: 'none' }, { transform: 'translateY(-30%) scale(.94, 1.08)' }, { transform: 'scale(1.1, .88)', offset: 0.75 }, { transform: 'none' }],
        { duration: jump, delay: i * step, easing: 'ease-out' },
      );
    });
  }

  /** Remove the sky from the page. `el` stays usable as a picture of the finished town. */
  leave(): void {
    this.observer.disconnect();
    removeEventListener('resize', this.alignHorizon);
    this.backdrop.remove();
    this.setFever(false);
    delete document.body.dataset.sky;
  }

  private newLot(): HTMLElement {
    const nth = this.used++ % ORDER.length;
    const { x, bottom, row } = LOTS[ORDER[nth]];
    const wide = WIDE_ORDER[nth];
    const front = wide >= 10;
    const lot = document.createElement('div');
    // Both places are given, and the style sheet picks one: the scene can change shape at any time.
    lot.style.cssText = `--x:${x}%;--y:${bottom}%;--row:${row};`
      + `--wide-x:${(front ? 8.5 : 6) + (wide % 10) * 9.5}%;--wide-y:${front ? 0 : 36}%;--wide-row:${Number(front)}`;
    this.el.append(lot);
    return lot;
  }

  /** The hills start behind the back row, wherever the layout has put the scene. */
  private alignHorizon = (): void => {
    const box = this.el.getBoundingClientRect();
    this.backdrop.style.setProperty('--horizon', `${box.y + box.height * 0.42}px`);
  };
}
