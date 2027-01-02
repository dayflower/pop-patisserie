import { showCoinResult } from './coin-result.ts';
import { showSetup } from './coin-setup.ts';
import { calmMotion } from './fx.ts';
import { t } from './i18n.ts';
import { ANSWERS, chooseMove, DEMO_RIVAL, LAND_COST, LAND_DEMOS, LAND_RIVALS, LAND_SIDE, LandGame, LandSeries, landTable, type LandRival, type Row, type Side } from './land.ts';
import { logGame } from './records.ts';
import { SWEETS } from './sweets.ts';
import { $, app, countUp, data, floatText, front, PARTY, praise, renewGround, save, screen, shake, show, sound } from './ui.ts';

/** Sweets of the two sides, different in shape and brightness as well as in colour. */
const MARKS = [SWEETS[6], SWEETS[8]];
/** Long enough to read the player's own formula before the computer answers. */
const THINK_TIME = 1300;
const END_DELAY = 2400;
/** Before the buttons for the next game take the place of the numbers, so that a late tap hits none of them. */
const REMATCH_DELAY = 1200;

const mark = (side: Side): string => `<img src="${MARKS[side].src}" alt="">`;

/** How long each step of a demo stays: the formula before, the changed number, its square, and the finished line. */
const DEMO_STEPS = [1100, 1500, 1300, 2600];

/** Plays the last moves of won games in the box, one direction after the other, until the player picks one to repeat. */
function playDemo(el: HTMLElement): () => void {
  let current = 0;
  let picked = false;
  let timer = 0;
  el.innerHTML = `
    <p class="formula" aria-hidden="true"></p>
    <div class="sample">
      <div class="box" role="img" aria-label="${t.landRule}"></div>
      <div class="ways">${LAND_DEMOS.map((_, i) => `<button type="button"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${['M3 12H21M7 8L3 12L7 16M17 8L21 12L17 16', 'M12 3V21M8 7L12 3L16 7M8 17L12 21L16 17', 'M5 5L19 19M5 11V5H11M19 13V19H13'][i]}"/></svg>${t.landWays[i]}</button>`).join('')}</div>
    </div>
    <p class="caption" aria-hidden="true"></p>`;
  const [formula, box, caption] = ['.formula', '.box', '.caption'].map((name) => el.querySelector<HTMLElement>(name)!);
  const buttons = [...el.querySelectorAll('button')];

  const draw = (step: number) => {
    const { line, factors: [kept, from], to } = LAND_DEMOS[current];
    const goal = line[3];
    const changed = step > 0;
    const won = step === 3;
const second = changed ? to : from;
    const keys = (pressed: number, left?: number) => `<span class="minis">${Array.from({ length: 9 }, (_, i) => `<i class="${i + 1 === pressed ? `on${left ? ' moved' : ''}` : i + 1 === left ? 'left' : ''}">${i + 1}</i>`).join('')}</span>`;
    // The same two rows of numbers as in the game, so that the demo also shows what to press.
    formula.innerHTML = `<span>${keys(kept)}${keys(second, changed ? from : undefined)}</span><b>${kept}×${second}${step > 1 ? `<br>=${goal}` : ''}</b>`;
    const centre = (answer: number) => {
      const i = ANSWERS.indexOf(answer);
      // The squares are 1.18 times as wide as high.
      return `${((i % LAND_SIDE) + 0.5) * 1.18} ${Math.floor(i / LAND_SIDE) + 0.5}`;
    };
    box.innerHTML = ANSWERS.map((n) => {
      const own = line.includes(n) && (n !== goal || won);
      const side = own ? 0 : DEMO_RIVAL.includes(n) ? 1 : null;
      if (side !== null) return `<span class="square${own && won ? ' line' : ''}" data-owner="${side}">${mark(side)}</span>`;
      return `<span class="square${n === goal && step === 2 ? ' aim' : ''}"><b>${n}</b></span>`;
    }).join('') + (won ? `<svg class="through" viewBox="0 0 7.08 6" aria-hidden="true"><path pathLength="1" d="M${centre(line[0])}L${centre(goal)}"/></svg>` : '');
    const win = t.landWayWins[current];
    // A still picture has to tell everything at once.
    caption.innerHTML = calmMotion.matches ? `${t.landDemoChange}<br>${win}` : won ? win : step === 2 ? t.landDemoTake : t.landDemoChange;
  };
  const play = (step: number) => {
    draw(step);
    timer = window.setTimeout(() => {
      if (step < 3) play(step + 1);
      else start(picked ? current : (current + 1) % LAND_DEMOS.length);
    }, DEMO_STEPS[step]);
  };
  const start = (way: number) => {
    clearTimeout(timer);
    current = way;
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === way)));
    if (calmMotion.matches) draw(3);
    else play(0);
  };
  buttons.forEach((button, i) => {
    button.onclick = () => {
      picked = true;
      start(i);
    };
  });
  start(0);
  return () => clearTimeout(timer);
}

/** Choose a rival. `earn` starts the mode where coins are won. */
export function showLand(exit: () => void, earn: () => void): void {
  showSetup({
    title: t.land,
    choices: [{ keys: LAND_RIVALS, labels: t.landRivals, current: () => data.landRival, choose: (key) => (data.landRival = key as LandRival) }],
    help: () => t.landHelp[data.landRival],
    demo: playDemo,
    cost: LAND_COST,
    start: () => playLand(data.landRival, exit, earn),
    exit,
  });
}

/** Two people play game after game, for no coins, no dots and no records of the current player. */
export function showLandSeries(exit: () => void): void {
  playLand('friend', exit, exit, new LandSeries());
}

/** With a `series` the game is free, and the next one starts from the same screen. */
function playLand(rival: LandRival, exit: () => void, earn: () => void, series?: LandSeries): void {
  if (!series && data.coins < LAND_COST) {
    earn();
    return;
  }
  const friend = rival === 'friend';
  const game = new LandGame(Math.random, series?.first);
  let paid = series !== undefined;
  let misses = 0;
  /** Square of the current hint. */
  let aim: number | null = null;
  /** Row chosen with the arrow keys, or null while there is no keyboard in use. */
  let row: Row | null = null;
  let timer = 0;
  let stopScore = () => {};

  const keys = (label: string) => `
    <div class="keys" role="group" aria-label="${label}">${Array.from({ length: 9 }, (_, i) => `<button type="button">${i + 1}</button>`).join('')}</div>`;
  show(`
    <main class="land">
      <p class="say" role="status"></p>
      <section class="field"><div class="box">${ANSWERS.map(() => '<span class="square"></span>').join('')}</div><p class="praise" aria-hidden="true"></p></section>
      <div class="pad">
        ${keys(t.upperNumber)}<b class="times" aria-hidden="true">×</b>${keys(t.lowerNumber)}
        <div class="tools">
          <button class="hint" type="button">${t.hintButton}</button>
          <button class="undo" type="button">${t.undo}</button>
        </div>
      </div>
      ${series ? '<p class="tally" role="img"></p>' : friend ? '' : '<p class="score">0</p>'}
      <button class="quit" type="button">${t.quit}</button>
    </main>`);

  const squares = [...app.querySelectorAll<HTMLElement>('.square')];
  const rows = [...app.querySelectorAll('.keys')].map((el) => ({ el, buttons: [...el.querySelectorAll('button')] }));
  const nameOf = (side: Side): string => (friend ? t.landPair[side] : t.landRivals[rival]);
  /** The computer never plays side 0. */
  const isMe = (side: Side): boolean => !friend && side === 0;
  const winText = (side: Side | null): string => (side === null ? t.landDraw : isMe(side) ? t.youWon : t.landWon(nameOf(side)));
  /** Whether the computer is about to move. */
  const waiting = () => !friend && !game.over && game.position.turn === 1;

  const say = (message: string, side: Side | null = game.over ? null : game.position.turn) => {
    const el = $('.say');
    el.innerHTML = `${side === null ? '' : mark(side)}<span>${message}</span>`;
    if (side === null) delete el.dataset.side;
    else el.dataset.side = String(side);
  };
  const ask = () => say(`<b>${isMe(game.position.turn) ? t.yourTurn : t.turnOf(nameOf(game.position.turn))}</b>${waiting() ? t.thinking : t.moveOne}`);

  const drawTally = () => {
    if (!series) return;
    const { wins, draws } = series;
    const el = $('.tally');
    el.setAttribute('aria-label', t.tally(wins[0], wins[1], draws));
    el.innerHTML = `<span>${mark(0)}${wins[0]}<i>-</i>${wins[1]}${mark(1)}</span>${draws ? `<small>${t.draws(draws)}</small>` : ''}`;
  };

  const draw = () => {
    const { owners, factors } = game.position;
    squares.forEach((el, i) => {
      const owner = owners[i];
      // Only what changed, or the sweets would flicker.
      if (owner === null) {
        delete el.dataset.owner;
        el.innerHTML = `<b>${ANSWERS[i]}</b>`;
      } else if (el.dataset.owner !== String(owner)) {
        el.dataset.owner = String(owner);
        el.innerHTML = `${mark(owner)}<b>${ANSWERS[i]}</b>`;
      }
      el.classList.toggle('latest', i === game.latest && !game.line);
      el.classList.toggle('aim', i === aim);
      el.classList.toggle('line', game.line?.includes(i) ?? false);
    });
    const locked = game.over || waiting();
    rows.forEach(({ el, buttons }, r) => {
      el.classList.toggle('chosen', r === row);
      buttons.forEach((button, i) => {
        button.setAttribute('aria-pressed', String(factors[r] === i + 1));
        button.disabled = locked;
      });
    });
    $<HTMLButtonElement>('.hint').disabled = locked;
    $<HTMLButtonElement>('.undo').disabled = locked || !game.canUndo(friend);
  };

  /** The box stays in view, with the buttons in place of the numbers. */
  const offerRematch = (series: LandSeries) => {
    renewGround();
    const pad = $('.pad');
    pad.classList.add('over');
    pad.insertAdjacentHTML('beforeend', `
      <div class="actions">
        <button class="primary" type="button">${t.again}</button>
        <button class="secondary" type="button">${t.finishSeries}</button>
      </div>`);
    const again = () => playLand(rival, exit, earn, series);
    $('.pad .primary').onclick = again;
    $('.pad .secondary').onclick = exit;
    screen.onKey = (key) => {
      if (key === 'Enter' || key === ' ') again();
    };
  };

  const finish = () => {
    const { winner } = game;
    if (series) {
      series.record(winner);
      drawTally();
    } else {
      data.log = logGame(data.log, 'land', 0, misses);
      save();
    }
    sound.stopMusic();
    const glad = winner !== null && (friend || winner === 0);
    say(winText(winner), winner);
    if (glad) {
      praise(t.fourInRow, true);
      sound.boom(0.05, 3);
      front.burst(innerWidth / 2, innerHeight * 0.4, PARTY, 200, 1400);
    } else sound.finish();
    if (series) {
      timer = window.setTimeout(() => offerRematch(series), REMATCH_DELAY);
      return;
    }
    timer = window.setTimeout(() => {
      const again = () => playLand(rival, exit, earn);
      if (friend) showCoinResult({ heading: winText(winner) }, 0, '', 1, LAND_COST, again, exit);
      else showCoinResult(
        landTable(rival), game.score, winner === null ? t.landDraw : winner ? t.landLost(nameOf(1)) : t.fourInRow, winner === null ? 1 : winner ? 0 : 2, LAND_COST,
        again, exit,
      );
    }, END_DELAY);
  };

  const move = (r: Row, to: number) => {
    const before = game.score;
    const turn = game.play(r, to);
    const [a, b] = game.position.factors;
    if (turn.kind === 'same') {
      say(t.sameNumber);
      return;
    }
    if (turn.kind === 'taken') {
      misses++;
      say(r ? t.squareTaken(a, to) : t.squareTaken(to, b));
      sound.miss();
      shake($('.pad'), 5);
      return;
    }
    // Pay with the player's first move, so opening the game by accident costs nothing.
    if (!paid && (friend || turn.by === 0)) {
      paid = true;
      data.coins -= LAND_COST;
      save();
    }
    aim = null;
    draw();
    const box = squares[turn.square].getBoundingClientRect();
    const at = { x: box.x + box.width / 2, y: box.y + box.height / 2 };
    front.burst(at.x, at.y, MARKS[turn.by].colors, 22, 420);
    floatText(`${a}×${b}=${a * b}`, Math.min(innerWidth - 90, Math.max(90, at.x)), at.y);
    sound.correct('cookie', turn.by ? 1 : 3);
    navigator.vibrate?.(12);
    if (!friend && game.score !== before) {
      stopScore();
      stopScore = countUp($('.score'), before, game.score, 350);
    }
    if (game.over) finish();
    else {
      ask();
      think();
    }
  };

  const think = () => {
    if (!waiting() || rival === 'friend') return;
    timer = window.setTimeout(() => {
      const { row: r, to } = chooseMove(game.position, rival);
      move(r, to);
    }, THINK_TIME);
  };

  const press = (r: Row, to: number) => {
    if (!game.over && !waiting()) move(r, to);
  };
  rows.forEach(({ buttons }, r) => buttons.forEach((button, i) => {
    button.onclick = () => press(r as Row, i + 1);
  }));
  $('.hint').onclick = () => {
    aim = game.hint();
    say(t.aimFor(ANSWERS[aim]));
    draw();
  };
  $('.undo').onclick = () => {
    game.undo(friend);
    aim = null;
    stopScore();
    if (!friend) $('.score').textContent = game.score.toLocaleString();
    sound.key();
    ask();
    draw();
  };
  $('.quit').onclick = exit;
  screen.onKey = (key) => {
    if (key === 'ArrowUp' || key === 'ArrowDown') row = key === 'ArrowUp' ? 0 : 1;
    else if (/^[1-9]$/.test(key)) {
      row ??= 0;
      press(row, Number(key));
    }
    draw();
  };
  screen.leave = () => {
    clearTimeout(timer);
    stopScore();
    sound.stopMusic();
  };

  ask();
  drawTally();
  draw();
  sound.startMusic();
  think();
}
