import { showCoinResult } from './coin-result.ts';
import { calmMotion } from './fx.ts';
import { t } from './i18n.ts';
import { Jar } from './jar.ts';
import { STEP } from './physics.ts';
import { logGame } from './records.ts';
import {
  GRADES, headroom, LEVELS, lookOf, radiusOf, STAGE_KEYS, STAGES, SuikaBoard, suikaTable, TALL_JAR, WARN_AFTER, WIDE_JAR,
  type Level, type Merge, type Piece, type Stage,
} from './suika.ts';
import { SWEETS, type Sweet } from './sweets.ts';
import { $, app, coins, countUp, data, front, PARTY, praise, save, screen, show, sound } from './ui.ts';

interface Look { sweet: Sweet; disc: string }

const LOOKS: Record<Level, Look[]> = {
  easy: ['#ecd2ad', '#ffb27a', '#ffe486', '#ff9dbb', '#b9e07f', '#c9abf5', '#fffdf8', '#93ccff', '#ffcc4d']
    .map((disc, i) => ({ sweet: SWEETS[i], disc })),
  hard: [{ sweet: SWEETS[0], disc: '#ecd2ad' }, { sweet: SWEETS[3], disc: '#ff9dbb' }, { sweet: SWEETS[7], disc: '#b9e07f' }],
};
/** Pause between two drops, so that a double tap does not drop two sweets. */
const DROP_PAUSE = 500;
const KEY_STEP = 0.04;
const EQUATION_TIME = 1900;

const chip = (label: string | number, look: Look): string =>
  `<span class="chip" style="--disc:${look.disc}"><img src="${look.sweet.src}" alt=""><b>${label}</b></span>`;

/** The numbers in the order they grow, sized like the sweets themselves. */
const evolution = (stage: Stage, level: Level): string => `
  <ol class="evolution" aria-label="${t.order}">
    ${STAGES[stage].map((value, grade) =>
      `<li style="--size:${(radiusOf(grade, level) / radiusOf(GRADES - 1, level)).toFixed(2)}">${chip(value, LOOKS[level][lookOf(grade, level)])}</li>`).join('')}
  </ol>`;

/** Choose a stage and a level. `earn` starts the mode where coins are won. */
export function showSuika(exit: () => void, earn: () => void): void {
  const tab = (key: string, label: string) => `<button data-tab="${key}" type="button">${label}</button>`;
  show(`
    <main class="suika-setup">
      <button class="quit" type="button">${t.back}</button>
      <h1>${t.suika}</h1>
      <p>${t.suikaRule}</p>
      <div class="tables">
        <div class="tabs">${STAGE_KEYS.map((s) => tab(s, t.stages[s])).join('')}</div>
        <div class="tabs">${LEVELS.map((l) => tab(l, t.levels[l])).join('')}</div>
      </div>
      <p class="level-help" aria-live="polite"></p>
      <div class="preview"></div>
      <button class="primary" type="button">${t.start}</button>
      <p class="purse">${coins(data.coins)}<small>${t.startCost}</small></p>
    </main>`);
  const tabs = app.querySelectorAll<HTMLButtonElement>('[data-tab]');
  const render = () => {
    $('.preview').innerHTML = evolution(data.suikaStage, data.suikaLevel);
    $('.level-help').textContent = t.levelHelp[data.suikaLevel];
    for (const button of tabs) {
      const key = button.dataset.tab;
      button.setAttribute('aria-pressed', String(key === data.suikaStage || key === data.suikaLevel));
    }
  };
  for (const button of tabs) {
    button.onclick = () => {
      const key = button.dataset.tab;
      if (LEVELS.includes(key as Level)) data.suikaLevel = key as Level;
      else data.suikaStage = key as Stage;
      save();
      render();
    };
  }
  const start = () => playSuika(data.suikaStage, data.suikaLevel, exit, earn);
  $('.quit').onclick = exit;
  $('.primary').onclick = start;
  screen.onKey = (key) => {
    if (key === 'Enter' || key === ' ') start();
  };
  render();
}

function playSuika(stage: Stage, level: Level, exit: () => void, earn: () => void): void {
  if (data.coins <= 0) {
    earn();
    return;
  }
  const shape = innerWidth > innerHeight ? WIDE_JAR : TALL_JAR;
  const board = new SuikaBoard(stage, level, shape);
  const looks = LOOKS[level];
  let paid = false;
  let ended = false;
  let aim = 0.5;
  let readyAt = 0;
  /** Highest grade merged so far, or -1. */
  let best = -1;
  let pressed: number | null = null;
  let stopScore = () => {};
  let equations: { y: number; until: number }[] = [];
  const timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

  show(`
    <main class="suika ${shape === WIDE_JAR ? 'wide' : 'tall'}">
      <div class="guide">${evolution(stage, level)}<div class="next"><small>${t.next}</small><div></div></div></div>
      <section class="field"><canvas></canvas><p class="coach">${t.dropHelp}</p><p class="praise" aria-hidden="true"></p></section>
      <p class="score">0</p>
      <button class="quit" type="button">${t.quit}</button>
    </main>`);

  const canvas = $<HTMLCanvasElement>('.field canvas');
  const jar = new Jar(canvas, shape.height, headroom(shape));
  const { ctx } = jar;
  const lookFor = (piece: Piece): Look => looks[lookOf(piece.grade, level)];

  const renderNext = () => {
    $('.next div').innerHTML = chip(board.next.label, lookFor(board.next));
  };

  /** Show the formulas of a merge long enough to read, without covering those of the same chain. */
  const showEquation = (text: string, x: number, y: number) => {
    const el = document.createElement('span');
    el.className = 'float equation';
    el.textContent = text;
    app.append(el);
    const half = el.offsetWidth / 2 + 6;
    const height = el.offsetHeight;
    const field = canvas.getBoundingClientRect();
    const now = performance.now();
    equations = equations.filter((e) => e.until > now);
    const clash = (at: number) => equations.some((e) => Math.abs(e.y - at) < height);
    const lowest = field.bottom - height;
    let top = Math.min(lowest, Math.max(field.top + height, y));
    while (clash(top) && top > field.top + height) top -= height / 2;
    while (clash(top) && top < lowest) top += height / 2;
    equations.push({ y: top, until: now + EQUATION_TIME });
    el.style.left = `${Math.min(innerWidth - half, Math.max(half, x))}px`;
    el.style.top = `${top}px`;
    el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(.5)', opacity: 0 },
        { transform: 'translate(-50%, -50%) scale(1.1)', opacity: 1, offset: 0.1 },
        { transform: 'translate(-50%, -50%)', opacity: 1, offset: 0.2 },
        { transform: 'translate(-50%, -50%)', opacity: 1, offset: 0.85 },
        { transform: 'translate(-50%, -50%)', opacity: 0 },
      ],
      { duration: EQUATION_TIME, easing: 'ease-out' },
    ).onfinish = () => el.remove();
  };

  const celebrate = (m: Merge) => {
    const at = jar.toPage(m);
    const look = looks[lookOf(m.grade, level)];
    front.burst(at.x, at.y, [look.disc, ...look.sweet.colors], 14 + m.grade * 5, at.scale * (0.7 + m.grade * 0.08));
    showEquation(m.text, at.x, at.y);
    sound.correct(m.grade < 3 ? 'cookie' : m.grade < 6 ? 'macaron' : 'cake', m.grade + 1);
    navigator.vibrate?.(10 + m.grade * 6);
    best = Math.max(best, m.grade + (m.last ? 0 : 1));
    // Stay below the fever music, which would hurry the player.
    sound.intensity = Math.min(6, best);
    if (m.last) {
      sound.boom(0.05, 3);
      front.burst(at.x, at.y, PARTY, 160, Math.max(innerWidth, innerHeight));
      praise(t.lastMerge(board.values[m.grade]), true);
    }
  };

  const drop = () => {
    const now = performance.now();
    if (ended || now < readyAt) return;
    // Pay with the first sweet, so opening the game by accident costs nothing.
    if (!paid) {
      data.coins--;
      save();
      paid = true;
      $('.coach').textContent = '';
    }
    readyAt = now + DROP_PAUSE;
    board.drop(aim);
    sound.key();
    renderNext();
  };

  const finish = () => {
    ended = true;
    data.log = logGame(data.log, 'suika', 0, 0);
    save();
    sound.stopMusic();
    sound.miss();
    praise(t.jarFull, true);
    later(() => showCoinResult(
      suikaTable(stage, level), board.score, best < 0 ? '' : t.suikaBest(board.values[best]),
      () => playSuika(stage, level, exit, earn), exit,
    ), 1500);
  };

  // ---- Drawing ----

  const drawPiece = (piece: Piece, x: number, y: number, r: number) => {
    const look = lookFor(piece);
    ctx.save();
    ctx.translate(x, y);
    // Browsers misplace glyphs at sub-pixel font sizes, so draw at a normal size and scale down.
    ctx.scale(r / 100, r / 100);
    ctx.beginPath();
    ctx.arc(0, 0, 100, 0, Math.PI * 2);
    ctx.fillStyle = look.disc;
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgb(74 34 56 / .28)';
    ctx.beginPath();
    ctx.arc(0, 0, 97, 0, Math.PI * 2);
    ctx.stroke();
    ctx.drawImage(look.sweet.image, -36, -92, 72, 72);
    ctx.fillStyle = '#4a2238';
    ctx.font = `700 ${piece.label.length > 2 ? 90 : 104}px 'Fredoka Variable', sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(piece.label, 0, 30, 176);
    ctx.restore();
  };

  const draw = (now: number) => {
    jar.draw();
    const warn = !ended && board.overflow > WARN_AFTER;
    ctx.lineCap = 'butt';
    ctx.strokeStyle = '#d92b57';
    ctx.lineWidth = warn ? 0.014 : 0.006;
    ctx.setLineDash(warn ? [] : [0.03, 0.02]);
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(1, 0);
    ctx.stroke();

    const held = !ended && now >= readyAt ? board.aim(aim) : null;
    if (held) {
      ctx.strokeStyle = 'rgb(74 34 56 / .45)';
      ctx.lineWidth = 0.007;
      ctx.setLineDash([0.02, 0.018]);
      ctx.beginPath();
      ctx.moveTo(held.x, held.y);
      ctx.lineTo(held.x, shape.height);
      ctx.stroke();
    }
    ctx.setLineDash([]);
    for (const b of board.bodies) {
      const shiver = b.over > WARN_AFTER && !ended && !calmMotion.matches ? Math.sin(now / 18) * 0.004 : 0;
      drawPiece(b, b.x + shiver, b.y, b.r);
    }
    if (held) drawPiece(board.held, held.x, held.y, board.radius(board.held.grade));
  };

  let raf = 0;
  let last = performance.now();
  let debt = 0;
  const frame = (now: number) => {
    debt += Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    const before = board.score;
    for (; debt >= STEP && !ended; debt -= STEP) {
      board.step().forEach(celebrate);
      if (board.full) finish();
    }
    if (board.score !== before) {
      stopScore();
      stopScore = countUp($('.score'), before, board.score, 300);
    }
    draw(now);
    raf = requestAnimationFrame(frame);
  };

  // ---- Input ----

  const point = (e: PointerEvent) => {
    aim = Math.min(1, Math.max(0, jar.fromPage(e.clientX)));
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || pressed !== null) return;
    e.preventDefault();
    pressed = e.pointerId;
    canvas.setPointerCapture(e.pointerId);
    point(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    // A mouse aims without a button; a second finger does nothing.
    if (pressed === null || pressed === e.pointerId) point(e);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (pressed !== e.pointerId) return;
    pressed = null;
    point(e);
    drop();
  });
  canvas.addEventListener('pointercancel', (e) => {
    if (pressed === e.pointerId) pressed = null;
  });
  $('.quit').onclick = exit;
  screen.onKey = (key) => {
    // Start from where the sweet hangs, or steps at a wall would seem to do nothing.
    if (key === 'ArrowLeft') aim = board.aim(board.aim(aim).x - KEY_STEP).x;
    else if (key === 'ArrowRight') aim = board.aim(board.aim(aim).x + KEY_STEP).x;
    else if (key === 'Enter' || key === ' ') drop();
  };
  screen.leave = () => {
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    stopScore();
    sound.stopMusic();
  };

  renderNext();
  sound.startMusic();
  raf = requestAnimationFrame(frame);
}
