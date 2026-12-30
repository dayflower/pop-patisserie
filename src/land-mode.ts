import { showCoinResult } from './coin-result.ts';
import { showSetup } from './coin-setup.ts';
import { t } from './i18n.ts';
import { ANSWERS, chooseMove, LAND_COST, LAND_RIVALS, LandGame, landTable, type LandRival, type Row, type Side } from './land.ts';
import { logGame } from './records.ts';
import { SWEETS } from './sweets.ts';
import { $, app, countUp, data, floatText, front, PARTY, praise, save, screen, shake, show, sound } from './ui.ts';

/** Sweets of the two sides, different in shape and brightness as well as in colour. */
const MARKS = [SWEETS[6], SWEETS[8]];
/** Long enough to read the player's own formula before the computer answers. */
const THINK_TIME = 1300;
const END_DELAY = 2400;

const mark = (side: Side): string => `<img src="${MARKS[side].src}" alt="">`;

/** Three squares of one side and the fourth that wins. */
const example = (): string => `
  <div class="box land-example" aria-hidden="true">
    ${[24, 25, 27, 28].map((n, i) => `<span class="square" data-owner="0">${i < 3 ? mark(0) : ''}<b>${i < 3 ? n : '4×7'}</b></span>`).join('')}
  </div>`;

/** Choose a rival. `earn` starts the mode where coins are won. */
export function showLand(exit: () => void, earn: () => void): void {
  showSetup({
    title: t.land,
    rule: t.landRule,
    choices: [{ keys: LAND_RIVALS, labels: t.landRivals, current: () => data.landRival, choose: (key) => (data.landRival = key as LandRival) }],
    help: () => t.landHelp[data.landRival],
    preview: example,
    cost: LAND_COST,
    start: () => playLand(data.landRival, exit, earn),
    exit,
  });
}

function playLand(rival: LandRival, exit: () => void, earn: () => void): void {
  if (data.coins < LAND_COST) {
    earn();
    return;
  }
  const friend = rival === 'friend';
  const game = new LandGame();
  let paid = false;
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
      ${friend ? '' : '<p class="score">0</p>'}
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

  const finish = () => {
    const { winner } = game;
    data.log = logGame(data.log, 'land', 0, misses);
    save();
    sound.stopMusic();
    const glad = winner !== null && (friend || winner === 0);
    say(winText(winner), winner);
    if (glad) {
      praise(t.fourInRow, true);
      sound.boom(0.05, 3);
      front.burst(innerWidth / 2, innerHeight * 0.4, PARTY, 200, 1400);
    } else sound.finish();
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
  draw();
  sound.startMusic();
  think();
}
