import { CAKE_COST, CAKE_SIZES, CakeGame, CAKES, cakeTable, overlaps, rectBetween, type CakeSize, type Cut, type Rect, type Slice, type Spot } from './cake.ts';
import { showCoinResult } from './coin-result.ts';
import { showSetup } from './coin-setup.ts';
import type { Tier } from './game.ts';
import { t } from './i18n.ts';
import { logGame } from './records.ts';
import { SWEETS } from './sweets.ts';
import { $, app, countUp, data, floatText, front, PARTY, praise, save, screen, shake, show, sound } from './ui.ts';

/** Units of the drawing for one square. */
const S = 100;
const CREAMS = ['#ffc9d6', '#ffe49a', '#d9c6f5', '#c4e8b0', '#ffd0a3', '#bfe1f7', '#e6c7a8'];
/** Finer sweets for faster cuts, a different one on each cake. */
const TOPPINGS: Record<Tier, number[]> = { cookie: [0, 1, 2], macaron: [3, 4, 5], cake: [6, 7, 8], special: [9, 9, 9] };
/** Time to enjoy a finished cake. */
const DONE_DELAY = 1900;

const text = (x: number, y: number, size: number, body: string | number, fill = '#4a2238') =>
  `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}">${body}</text>`;

/** A piece of 3×4 squares with its number, as an example. */
const example = (): string => `
  <svg class="cake-example" viewBox="0 0 400 300" aria-hidden="true">
    <rect x="5" y="5" width="390" height="290" rx="22" fill="${CREAMS[0]}" stroke="#4a2238" stroke-width="7"/>
    <path d="M100 5v290M200 5v290M300 5v290M5 100h390M5 200h390" stroke="#4a2238" stroke-opacity=".3" stroke-width="3" stroke-dasharray="8 8"/>
    <circle cx="150" cy="150" r="42" fill="#fffdf8"/>${text(150, 152, 48, 12)}
  </svg>`;

/** Choose a size. `earn` starts the mode where coins are won. */
export function showCake(exit: () => void, earn: () => void): void {
  showSetup({
    title: t.cake,
    rule: t.cakeRule,
    choices: [{ keys: CAKE_SIZES, labels: t.cakeSizes, current: () => data.cakeSize, choose: (key) => (data.cakeSize = key as CakeSize) }],
    help: () => t.cakeGoal(CAKES),
    preview: example,
    cost: CAKE_COST,
    start: () => playCake(data.cakeSize, exit, earn),
    exit,
  });
}

function playCake(size: CakeSize, exit: () => void, earn: () => void): void {
  if (data.coins < CAKE_COST) {
    earn();
    return;
  }
  const game = new CakeGame(size);
  const side = game.side * S;
  const creams = new Map<Slice, string>();
  /** Counts the cakes from 0. */
  let nth = 0;
  let paid = false;
  /** Between two cakes, when nothing can be cut. */
  let resting = false;
  let drag: { from: Spot; to: Spot; pointer: number | null } | null = null;
  let cursor: Spot | null = null;
  let fresh: Slice | null = null;
  let cutAt = performance.now();
  let interrupted = document.hidden;
  let stopScore = () => {};
  const timers: number[] = [];

  show(`
    <main class="cutting">
      <p class="cakes" aria-hidden="true">${`<img src="${SWEETS[6].src}" alt="">`.repeat(CAKES)}</p>
      <p class="say" role="status"></p>
      <section class="field">
        <svg class="cake" viewBox="-6 -6 ${side + 12} ${side + 12}" tabindex="0" role="application" aria-label="${t.cakeBoard}">
          <defs>${SWEETS.map((s, i) => `<image id="topping-${i}" href="${s.src}" width="46" height="46"/>`).join('')}</defs>
          <g class="pieces"></g><g class="drag"></g>
        </svg>
        <p class="praise" aria-hidden="true"></p>
      </section>
      <div class="tools">
        <button class="hint" type="button">${t.hintButton}</button>
        <button class="undo" type="button">${t.undo}</button>
      </div>
      <p class="score">0</p>
      <button class="quit" type="button">${t.quit}</button>
    </main>`);

  const svg = app.querySelector<SVGSVGElement>('.cake')!;
  const pieces = svg.querySelector('.pieces')!;
  const overlay = svg.querySelector('.drag')!;
  const lamps = app.querySelectorAll('.cakes img');
  const say = (message: string) => {
    $('.say').textContent = message;
  };

  /** Different from every neighbour, although the edges alone are enough to tell the pieces apart. */
  const creamFor = (slice: Slice): string => {
    const around = { x: slice.x - 1, y: slice.y - 1, w: slice.w + 2, h: slice.h + 2 };
    const taken = game.slices.filter((s) => s !== slice && overlaps(s, around)).map((s) => creams.get(s));
    const free = CREAMS.filter((c) => !taken.includes(c));
    const pool = free.length ? free : CREAMS;
    return pool[Math.floor(Math.random() * pool.length)];
  };

  const drawSlice = (s: Slice): string => {
    const topping = TOPPINGS[s.tier][nth % 3];
    let body = `<rect x="${s.x * S + 5}" y="${s.y * S + 5}" width="${s.w * S - 10}" height="${s.h * S - 10}" rx="22" fill="${creams.get(s)}" stroke="#4a2238" stroke-width="6"/>`;
    for (let y = s.y; y < s.y + s.h; y++) {
      for (let x = s.x; x < s.x + s.w; x++) {
        if (x !== s.clue.x || y !== s.clue.y) body += `<use href="#topping-${topping}" x="${x * S + 27}" y="${y * S + 27}"/>`;
      }
    }
    const x = s.clue.x * S + 50;
    const y = s.clue.y * S + 50;
    body += `<circle cx="${x}" cy="${y}" r="42" fill="#fffdf8"/>${text(x, y - 12, 36, s.clue.value)}${text(x, y + 20, 25, `${s.h}×${s.w}`)}`;
    return `<g class="${s === fresh ? 'slice fresh' : 'slice'}">${body}</g>`;
  };

  const draw = () => {
    let body = `<rect width="${side}" height="${side}" rx="24" fill="#fff6e3" stroke="#c98a4b" stroke-width="10"/>`;
    for (let i = 1; i < game.side; i++) body += `<path d="M${i * S} 0V${side}M0 ${i * S}H${side}" stroke="#d3b38d" stroke-width="3" stroke-dasharray="8 8"/>`;
    body += game.slices.map(drawSlice).join('');
    for (const c of game.cake.clues) {
      if (game.slices.some((s) => s.clue === c)) continue;
      const x = c.x * S + 50;
      const y = c.y * S + 50;
      body += `<circle cx="${x}" cy="${y}" r="40" fill="#fffdf8" stroke="#4a2238" stroke-width="5"/>${text(x, y + 2, 48, c.value)}`;
    }
    pieces.innerHTML = body;
    lamps.forEach((lamp, i) => lamp.classList.toggle('on', i < game.finished));
    $<HTMLButtonElement>('.hint').disabled = resting;
    $<HTMLButtonElement>('.undo').disabled = resting || !game.slices.length;
  };

  const drawDrag = () => {
    let body = '';
    if (drag) {
      const r = rectBetween(drag.from, drag.to);
      body = `<rect x="${r.x * S + 5}" y="${r.y * S + 5}" width="${r.w * S - 10}" height="${r.h * S - 10}" rx="20" fill="#d92b57" fill-opacity=".2" stroke="#d92b57" stroke-width="9"/>`;
      if (r.w * r.h > 1) {
        // The sides without the answer: working that out is the game. Above the piece, where no finger hides it.
        const x = Math.min(side - 80, Math.max(80, (r.x + r.w / 2) * S));
        const y = r.y > 0 ? r.y * S - 38 : 38;
        body += `<rect x="${x - 76}" y="${y - 34}" width="152" height="68" rx="34" fill="#a3173d"/>${text(x, y + 2, 50, `${r.h}×${r.w}`, '#fff')}`;
      }
    }
    if (cursor && !resting) body += `<rect x="${cursor.x * S + 9}" y="${cursor.y * S + 9}" width="82" height="82" rx="16" fill="none" stroke="#2f6fd0" stroke-width="9"/>`;
    overlay.innerHTML = body;
  };

  /** Page position of a place on the cake, in squares. */
  const toPage = (x: number, y: number) => {
    const p = new DOMPoint(x * S, y * S).matrixTransform(svg.getScreenCTM()!);
    return { x: p.x, y: p.y };
  };

  const pay = () => {
    // Pay with the first piece, so opening the game by accident costs nothing.
    if (paid) return;
    paid = true;
    data.coins -= CAKE_COST;
    save();
  };

  const finish = () => {
    data.log = logGame(data.log, 'cake', game.cuts, game.misses);
    save();
    sound.stopMusic();
    showCoinResult(
      cakeTable(size), game.score, t.cakesPerfect(game.perfect), game.perfect === CAKES ? 2 : game.perfect ? 1 : 0, CAKE_COST,
      () => playCake(size, exit, earn), exit,
    );
  };

  const serve = (perfect: boolean, bonus: number) => {
    resting = true;
    cursor &&= { x: 0, y: 0 };
    const at = toPage(game.side / 2, game.side / 2);
    say(t.cakeDone);
    praise(perfect ? t.cakePerfect : t.cakeDone, true);
    floatText(`+${bonus.toLocaleString()}`, at.x, at.y + 70, true);
    front.burst(at.x, at.y, PARTY, perfect ? 200 : 90, perfect ? 1400 : 900);
    svg.classList.add('done');
    if (perfect) sound.fever();
    else sound.finish();
    timers.push(window.setTimeout(() => {
      if (!game.next()) {
        finish();
        return;
      }
      nth++;
      resting = false;
      svg.classList.remove('done');
      creams.clear();
      fresh = null;
      cutAt = performance.now();
      interrupted = document.hidden;
      say(t.cakeHelp);
      draw();
      drawDrag();
    }, DONE_DELAY));
  };

  const react = (cut: Cut, before: number) => {
    if (cut.kind !== 'cut') {
      say(t.oneNumber);
      shake($('.field'), 4);
      return;
    }
    pay();
    const { slice, points, finished } = cut;
    fresh = slice;
    creams.set(slice, creamFor(slice));
    cutAt = performance.now();
    interrupted = document.hidden;
    say(t.rightSize(slice.h, slice.w));
    const at = toPage(slice.x + slice.w / 2, slice.y + slice.h / 2);
    if (points) floatText(`+${points.toLocaleString()}`, at.x, at.y);
    front.burst(at.x, at.y, SWEETS[TOPPINGS[slice.tier][0]].colors, 14 + slice.w * slice.h, slice.tier === 'cake' ? 700 : 420);
    navigator.vibrate?.(12);
    stopScore();
    stopScore = countUp($('.score'), before, game.score, 350);
    sound.intensity = Math.min(6, game.combo);
    if (finished) serve(finished.perfect, finished.bonus);
    else {
      sound.correct(slice.tier, Math.max(1, game.combo));
      if (slice.tier === 'cake') praise(t.quick);
    }
    draw();
  };

  const cut = (r: Rect) => {
    if (r.w * r.h === 1) {
      // A tap, which takes a piece back instead of cutting one.
      if (game.removeAt(r)) {
        sound.key();
        say(t.tookBack);
        draw();
      }
      return;
    }
    const before = game.score;
    const result = game.cut(r, interrupted ? null : performance.now() - cutAt);
    if (result.kind === 'size') {
      say(t.wrongSize(r.h, r.w, result.clue.value));
      sound.miss();
      sound.intensity = 0;
      shake($('.field'), 6);
    } else react(result, before);
  };

  // ---- Input ----

  const spotAt = (e: PointerEvent): Spot => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.getScreenCTM()!.inverse());
    const clamp = (v: number) => Math.min(game.side - 1, Math.max(0, Math.floor(v / S)));
    return { x: clamp(p.x), y: clamp(p.y) };
  };
  const release = () => {
    const { from, to } = drag!;
    drag = null;
    cut(rectBetween(from, to));
    drawDrag();
  };
  svg.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || resting || (drag && drag.pointer !== null)) return;
    svg.setPointerCapture(e.pointerId);
    cursor = null;
    const spot = spotAt(e);
    drag = { from: spot, to: spot, pointer: e.pointerId };
    drawDrag();
  });
  svg.addEventListener('pointermove', (e) => {
    if (drag?.pointer !== e.pointerId) return;
    const to = spotAt(e);
    if (to.x === drag.to.x && to.y === drag.to.y) return;
    drag.to = to;
    drawDrag();
  });
  svg.addEventListener('pointerup', (e) => {
    if (drag?.pointer === e.pointerId) release();
  });
  svg.addEventListener('pointercancel', (e) => {
    if (drag?.pointer !== e.pointerId) return;
    drag = null;
    drawDrag();
  });
  $('.hint').onclick = () => {
    if (resting) return;
    drag = null;
    const before = game.score;
    const result = game.hint();
    if (result) react(result, before);
    drawDrag();
  };
  $('.undo').onclick = () => {
    if (resting || !game.undo()) return;
    sound.key();
    say(t.tookBack);
    draw();
  };
  $('.quit').onclick = exit;
  screen.onKey = (key) => {
    if (resting) return;
    const step = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[key];
    if (step) {
      // The first press only shows where the cursor is.
      const last = game.side - 1;
      cursor = cursor ? { x: Math.min(last, Math.max(0, cursor.x + step[0])), y: Math.min(last, Math.max(0, cursor.y + step[1])) } : { x: 0, y: 0 };
      if (drag?.pointer === null) drag.to = cursor;
    } else if (key === 'Enter' || key === ' ') {
      if (drag?.pointer === null) {
        release();
        return;
      }
      cursor ??= { x: 0, y: 0 };
      drag ??= { from: cursor, to: cursor, pointer: null };
    } else if (key === 'Escape') drag = null;
    else if (key === 'Backspace') $('.undo').click();
    drawDrag();
  };
  const onHide = () => {
    if (document.hidden) interrupted = true;
  };
  document.addEventListener('visibilitychange', onHide);
  screen.leave = () => {
    timers.forEach(clearTimeout);
    stopScore();
    sound.stopMusic();
    document.removeEventListener('visibilitychange', onHide);
  };

  say(t.cakeHelp);
  draw();
  sound.startMusic();
}
