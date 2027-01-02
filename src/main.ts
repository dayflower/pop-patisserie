import './fonts.css';
import './style.css';
import { showCake } from './cake-mode.ts';
import { CAKE_COST } from './cake.ts';
import { giveDaily } from './daily-coin.ts';
import { dailyDue, takeDaily } from './daily.ts';
import { calmMotion } from './fx.ts';
import {
  answerOf, boomPoints, choicesFor, createRound, factKey, FEVER_COMBO, GARLAND_LENGTH, holeChoicesFor, isPerfect, lightsFor, multiplier, nextCombo, personalPace,
  pointsFor, reactionTime, recordAnswer, ROUND_LENGTH, scheduleRetry, skyAfter, tierFor, type Question, type Tier,
} from './game.ts';
import { lang, playerName, t } from './i18n.ts';
import { showLand } from './land-mode.ts';
import { LAND_COST } from './land.ts';
import { playPop } from './pop-mode.ts';
import { POP_COST } from './pop.ts';
import { askPasscode } from './passcode-page.ts';
import { openThumbs, showAlbum } from './picture-pages.ts';
import { rankResult, showRanking } from './ranking-page.ts';
import { logGame } from './records.ts';
import { showPlayers } from './players-page.ts';
import { installOffline } from './pwa.ts';
import { showRecords } from './records-page.ts';
import { showSuika } from './suika-mode.ts';
import { SUIKA_COST } from './suika.ts';
import { SWEETS } from './sweets.ts';
import { Town } from './town.ts';
import { $, app, back, coins, countUp, currentPlayer, data, front, HOLE_ALLOWANCE, paintGround, PARTY, playerLabel, roster, save, screen, show, sound, renewGround, SWAP_ICON, TAP_GUARD, titleGround, toggleLang } from './ui.ts';

/** Coins for finishing a round, however many answers were wrong. */
const QUIZ_COINS = 3;
const RECORD_COINS = 1;
const NEXT_DELAY = 260;
const MISS_DELAY = 1700;
const FUSE = 380;
const BOOM_DELAY = 1250;
/** The finale of a perfect round, once the last blast has faded. */
const FINALE_DELAY = 1400;
const FINALE = 2000;
const PRAISE = { cookie: 'NICE!', macaron: 'GREAT!', cake: 'EXCELLENT!' };
/** Colours of the shells in one volley, outermost ring first. */
const SHELLS = [['#ffcc4d', '#ffffff', '#ff7fa6'], ['#ff7fa6', '#fff3b0', '#ffffff'], ['#a57be0', '#ffffff', '#ffcc4d'], ['#6cd0c4', '#ffffff', '#ff7fa6'], ['#ff9d2e', '#fff3b0', '#e2264d']];

const CROWN = '<svg viewBox="0 0 32 24" aria-hidden="true"><path d="M3 21L1 6l8 6 7-10 7 10 8-6-2 15z" fill="#ffcc4d" stroke="#4a2238" stroke-width="2" stroke-linejoin="round"/></svg>';

/** Opens the 20 questions instead when there are too few coins left. */
const startPop = () => playPop(showTitle, play);
const startSuika = () => showSuika(showTitle, play);
const startCake = () => showCake(showTitle, play);
const startLand = () => showLand(showTitle, play);

/** One game on the title screen, with the coins it takes or gives. */
const modeButton = (cls: string, sweet: number, label: string, tag: string, tagLabel: string, enabled = true): string => `
  <button class="mode ${cls}" type="button"${enabled ? '' : ' disabled'}>
    <img src="${SWEETS[sweet].src}" alt=""><span>${label}</span>
    <b role="img" aria-label="${tagLabel}">${tag}</b>
  </button>`;

/** Now and then one sweet jiggles like jelly, or all of them in a wave. Returns a function that stops it. */
function jiggleSweets(sweets: HTMLElement[]): () => void {
  let timer = 0;
  let last = -1;
  const jiggle = (el: HTMLElement, delay = 0) =>
    el.animate(
      ['1, 1', '1.13, .87', '.91, 1.1', '1.07, .94', '.96, 1.04', '1.02, .98', '1, 1'].map((scale) => ({ transform: `scale(${scale})` })),
      { duration: 850, delay, easing: 'ease-in-out' },
    );
  const wait = (ms: number) => {
    timer = window.setTimeout(() => {
      // Checked every time, since the setting can change while the title is open.
      if (!calmMotion.matches) {
        if (Math.random() < 0.25) sweets.forEach((el, i) => jiggle(el, i * 90));
        else {
          // Never the same sweet twice in a row.
          last = (last + 1 + Math.floor(Math.random() * (sweets.length - 1))) % sweets.length;
          jiggle(sweets[last]);
        }
      }
      wait(2500 + Math.random() * 3000);
    }, ms);
  };
  wait(1200);
  return () => clearTimeout(timer);
}

function showTitle(): void {
  const daily = takeDaily(data);
  if (daily) save();
  const coin = '<i class="coin"></i>';
  const canPay = data.coins >= Math.min(POP_COST, SUIKA_COST, CAKE_COST, LAND_COST);
  const paid = (cls: string, sweet: number, label: string, cost: number) =>
    modeButton(cls, sweet, label, `${coin}${cost}`, t.costs(cost), data.coins >= cost);
  show(`
    <main class="title">
      <div class="title-sweets">
        ${[4, 7, 9, 6, 3].map((i) => `<img src="${SWEETS[i].src}" alt="">`).join('')}
      </div>
      <h1>Pop Pâtisserie</h1>
      <div class="actions">
        <div class="tiles">
          ${paid('pop-start', 3, t.tabs.pop, POP_COST)}
          ${paid('to-suika', 7, t.tabs.suika, SUIKA_COST)}
          ${paid('to-cake', 6, t.tabs.cake, CAKE_COST)}
          ${paid('to-land', 8, t.tabs.land, LAND_COST)}
        </div>
        ${modeButton(canPay ? 'quiz-start' : 'quiz-start lead', 0, t.quiz, `+${coin}${QUIZ_COINS}`, t.earns(QUIZ_COINS))}
        <div class="extras">
          <button class="secondary to-album" type="button">${openThumbs()}<span>${t.album}</span></button>
          <button class="secondary to-ranking" type="button">🏆 ${t.ranking}</button>
        </div>
      </div>
      <p class="purse${canPay ? '' : ' need'}"><span>${canPay ? coins(data.coins - (daily?.coins ?? 0)) : t.needCoins(QUIZ_COINS)}</span>${data.stamps > 1 ? ` <small>${t.daysInARow(data.stamps)}</small>` : ''}</p>
      <div class="title-foot">
        <button class="parents" type="button">${t.parentsHold}</button>
        <button class="lang" type="button" lang="${lang === 'ja' ? 'en' : 'ja'}">${t.switchTo}</button>
      </div>
      ${roster.players.length > 1 ? `<button class="player" type="button" title="${t.changePlayer}">${playerLabel(currentPlayer())}${SWAP_ICON}</button>` : ''}
    </main>`, true);
  paintGround(titleGround());
  // A long press keeps children from landing on a page about their speed by accident.
  let hold = 0;
  const parents = $('.parents');
  const open = () => askPasscode(() => showRecords(showTitle), showTitle);
  parents.addEventListener('pointerdown', () => {
    parents.classList.add('holding');
    hold = window.setTimeout(open, 1000);
  });
  for (const type of ['pointerup', 'pointerleave', 'pointercancel']) {
    parents.addEventListener(type, () => {
      parents.classList.remove('holding');
      clearTimeout(hold);
    });
  }
  parents.addEventListener('contextmenu', (e) => e.preventDefault());
  parents.addEventListener('click', (e) => {
    if (e.detail === 0) open();
  });
  const stopJiggling = jiggleSweets([...app.querySelectorAll<HTMLElement>('.title-sweets img')]);
  // An app left open on the title screen may come back on another day.
  const onReturn = () => {
    if (!document.hidden && dailyDue(data)) showTitle();
  };
  document.addEventListener('visibilitychange', onReturn);
  const stopGift = daily ? giveDaily(daily.coins, daily.stamps) : undefined;
  screen.leave = () => {
    clearTimeout(hold);
    stopJiggling();
    stopGift?.();
    document.removeEventListener('visibilitychange', onReturn);
  };
  if (roster.players.length > 1) {
    const player = $('.player');
    player.setAttribute('aria-label', `${playerName(currentPlayer())} ${t.changePlayer}`);
    player.onclick = () => showPlayers(showTitle);
  }
  $('.lang').onclick = () => {
    toggleLang();
    showTitle();
  };
  $('.pop-start').onclick = startPop;
  $('.to-suika').onclick = startSuika;
  $('.to-cake').onclick = startCake;
  $('.to-land').onclick = startLand;
  $('.quiz-start').onclick = play;
  $('.to-album').onclick = () => showAlbum(showTitle);
  $('.to-ranking').onclick = () => showRanking(showTitle);
  // The games are equals, so Enter starts none of them until one is chosen.
  screen.onKey = (key) => {
    const buttons = [...app.querySelectorAll<HTMLButtonElement>('.title .actions button:enabled')];
    const at = buttons.indexOf(document.activeElement as HTMLButtonElement);
    if (key === 'ArrowRight') buttons[(at + 1) % buttons.length].focus();
    else if (key === 'ArrowLeft') buttons[at > 0 ? at - 1 : buttons.length - 1].focus();
    else if (key === 'ArrowDown' || key === 'ArrowUp') {
      const down = key === 'ArrowDown';
      if (at < 0) {
        buttons[down ? 0 : buttons.length - 1].focus();
        return;
      }
      const from = buttons[at].getBoundingClientRect();
      const boxes = buttons.map((button) => ({ button, box: button.getBoundingClientRect() }));
      const beyond = boxes.filter(({ box }) => (down ? box.top >= from.bottom : box.bottom <= from.top));
      // The nearest row first, then the nearest button in it. Past the last row it goes on at the other end.
      const rank = ({ box }: (typeof boxes)[number]) => (down ? box.top : -box.top) * 10000 + Math.abs(box.left - from.left);
      (beyond.length ? beyond : boxes).reduce((a, b) => (rank(b) < rank(a) ? b : a)).button.focus();
    }
  };
}

function play(): void {
  const round = createRound(data.stats, data.lastRound);
  data.lastRound = round.map((q) => factKey(q.a, q.b));
  save();
  const pace = personalPace(data.stats);
  let index = 0;
  let combo = 0;
  let bestCombo = 0;
  let typed = '';
  let locked = true;
  let shownAt = 0;
  let firstKeyAt = 0;
  let interrupted = false;
  let timer = 0;
  let blasts: number[] = [];
  let score = 0;
  let filled = 0;
  let booms = 0;
  /** Recall times of plain questions, for the page for parents. */
  const times: number[] = [];

  show(`
    <main class="play">
      <section class="stage">
        <div class="progress" aria-hidden="true">${round.map(() => '<i></i>').join('')}</div>
        <div class="garland" aria-hidden="true">${'<i></i>'.repeat(GARLAND_LENGTH)}</div>
        <div class="scene" aria-hidden="true"><p class="praise"></p></div>
        <p class="combo" aria-live="polite"></p>
        <p class="formula"><span class="expr"></span><span class="answer"></span><span class="tail"></span></p>
        <p class="note" aria-live="polite"></p>
      </section>
      <div class="choices">${'<button type="button"></button>'.repeat(4)}</div>
      <p class="score">0</p>
      <button class="quit" type="button">${t.quit}</button>
    </main>`);

  const stage = $('.stage');
  const scene = $('.scene');
  const town = new Town(scene);
  const garland = $('.garland');
  const bulbs = garland.querySelectorAll('i');
  const scoreLabel = $('.score');
  const answer = $('.answer');
  const note = $('.note');
  const comboLabel = $('.combo');
  const cards = app.querySelectorAll<HTMLButtonElement>('.choices button');
  const dots = app.querySelectorAll<HTMLElement>('.progress i');
  const current = (): Question => round[index];
  const digits = () => String(answerOf(current())).length;

  const renderAnswer = () => {
    answer.innerHTML = `<b>${typed || '?'}</b>`;
  };

  const renderGarland = () => {
    bulbs.forEach((bulb, i) => bulb.classList.toggle('on', i < filled));
    garland.classList.toggle('nearly', filled >= GARLAND_LENGTH - 4 && filled < GARLAND_LENGTH);
  };

  let lively = false;
  const renderCombo = () => {
    comboLabel.textContent = combo >= 2 ? `${combo} COMBO  ×${multiplier(combo)}` : '';
    sound.intensity = combo;
    if (combo >= 2) {
      comboLabel.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
    }
    const fever = combo >= FEVER_COMBO;
    if (fever !== lively) {
      lively = fever;
      town.setFever(fever);
      if (fever) sound.fever();
    }
  };

  const ask = () => {
    // Leftover effects continue behind the cards so the new numbers are readable.
    front.handOver(back);
    app.querySelectorAll('.float').forEach((el) => el.classList.add('under'));
    typed = '';
    firstKeyAt = 0;
    interrupted = document.hidden;
    const q = current();
    $('.expr').textContent = q.hole ? `${q.a} ×` : `${q.a} × ${q.b} =`;
    $('.tail').textContent = q.hole ? `= ${q.a * q.b}` : '';
    note.textContent = q.retry ? t.retry : q.gold ? t.golden : q.hole ? t.missing : '';
    $('.formula').classList.toggle('gold', q.gold);
    if (q.gold) sound.gold();
    answer.className = 'answer';
    dots[index].classList.add('now');
    renderAnswer();
    (q.hole ? holeChoicesFor(q.b) : choicesFor(q.a, q.b)).forEach((n, i) => {
      cards[i].textContent = String(n);
      cards[i].className = '';
    });
    shownAt = performance.now();
    locked = false;
  };

  const advance = (delay: number) => {
    timer = window.setTimeout(() => {
      index++;
      if (index < round.length) ask();
      else {
        data.log = logGame(data.log, 'quiz', town.size, round.length - town.size, times);
        showResult(town, bestCombo, score);
      }
    }, delay);
  };

  let stopScore = () => {};
  const gain = (points: number, x: number, y: number, big = false) => {
    stopScore();
    stopScore = countUp(scoreLabel, score, score + points, 350);
    score += points;
    scoreLabel.animate([{ transform: 'translateX(-50%) scale(1.35)' }, { transform: 'translateX(-50%)' }], { duration: 260, easing: 'ease-out' });
    const float = document.createElement('span');
    float.className = big ? 'float big' : 'float';
    float.textContent = `+${points.toLocaleString()}`;
    float.style.left = `${x}px`;
    float.style.top = `${y}px`;
    app.append(float);
    float.animate(
      [
        { transform: 'translate(-50%, -20%) scale(.4)', opacity: 0 },
        { transform: 'translate(-50%, -60%) scale(1.25)', opacity: 1, offset: 0.2 },
        { transform: 'translate(-50%, -90%) scale(1)', opacity: 1, offset: 0.7 },
        { transform: 'translate(-50%, -170%) scale(1)', opacity: 0 },
      ],
      { duration: big ? 1100 : 750, easing: 'ease-out' },
    ).onfinish = () => float.remove();
  };

  const shake = (el: HTMLElement, px: number, duration: number) => {
    if (calmMotion.matches) return;
    const frames = Array.from({ length: 8 }, (_, i) => {
      const s = px * (1 - i / 8) * (i % 2 ? -1 : 1);
      return { transform: `translate(${s}px, ${-s * 0.6}px)` };
    });
    el.animate([...frames, { transform: 'none' }], { duration });
  };

  const praise = (text: string, big = false, duration = big ? 1000 : 620) => {
    const el = $('.praise');
    el.textContent = text;
    el.classList.toggle('big', big);
    el.animate(
      [
        { transform: 'translate(-50%, -50%) scale(.2) rotate(-14deg)', opacity: 0 },
        { transform: 'translate(-50%, -50%) scale(1.3) rotate(-5deg)', opacity: 1, offset: 0.2 },
        { transform: 'translate(-50%, -50%) scale(1) rotate(-5deg)', opacity: 1, offset: 0.75 },
        { transform: 'translate(-50%, -50%) scale(1.1) rotate(-5deg)', opacity: 0 },
      ],
      { duration, easing: 'ease-out' },
    );
  };

  const celebrate = (tier: Tier, q: Question, source: HTMLElement) => {
    const level = { cookie: 0, macaron: 1, cake: 2, special: 3 }[tier] + (q.gold ? 1 : 0);
    const box = source.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    const built = town.build(factKey(q.a, q.b), tier, q.gold);
    front.burst(built.x, built.y, built.colors, 14 + level * 6, 300 + level * 60);
    front.burst(x, y, q.gold ? ['#ffcc4d', '#fff3b0', '#ffb81f'] : built.colors, 26 + level * 26 + Math.min(combo, 15) * 4, 560 + level * 190);
    // Over the new building rather than the card, where it would cover the next formula.
    const margin = q.gold ? 130 : 80;
    gain(pointsFor(tier, combo, q.gold), Math.min(innerWidth - margin, Math.max(margin, built.x)), built.y, q.gold);
    praise(q.gold ? 'GOLDEN!!' : tier === 'special' ? t.retryPraise : PRAISE[tier]);
    shake(stage, 4 + level * 3, 220);
    navigator.vibrate?.(12 + level * 10);
  };

  /** Hold for a moment while rockets climb, then light up the sky and move the day on. */
  const boom = () => {
    filled = 0;
    booms++;
    sound.boom(FUSE / 1000, booms);
    garland.classList.remove('nearly');
    garland.classList.add('fuse');
    const box = scene.getBoundingClientRect();
    const radius = Math.min(innerWidth, innerHeight) * (0.3 + Math.min(booms, 5) * 0.025);
    // The first shell opens over the town with the bang; the others follow around it.
    const shells = [[0.5, 0.35, 1.15], [0.12, 0.1, 0.8], [0.88, 0.05, 0.8], [0.3, -0.1, 0.7], [0.72, 0.5, 0.7]]
      .slice(0, 2 + booms)
      .map(([x, y, size], i) => ({
        x: box.x + box.width * x, y: Math.max(40, box.y + box.height * y),
        radius: radius * size, delay: FUSE + i * 130, colors: SHELLS[(i + booms) % SHELLS.length],
      }));
    for (const s of shells) front.rocket(box.x + box.width / 2, box.bottom, s.x, s.y, s.delay / 1000);
    blasts = shells.map((s) => window.setTimeout(() => front.firework(s.x, s.y, s.colors, s.radius), s.delay));
    blasts.push(window.setTimeout(() => {
      garland.classList.remove('fuse');
      renderGarland();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      front.burst(x, y, PARTY, 90 + booms * 20, Math.max(innerWidth, innerHeight) * 1.3);
      town.setSky(skyAfter(booms));
      town.hop();
      praise('SWEETS BOOM!!', true);
      gain(boomPoints(booms), x, box.y + box.height * 0.85, true);
      shake($('.play'), 20, 480);
      if (!calmMotion.matches) {
        // A single soft flash; never strobe.
        const flash = document.createElement('div');
        flash.className = 'flash';
        app.append(flash);
        flash.animate([{ opacity: 0.6 }, { opacity: 0 }], { duration: 380 }).onfinish = () => flash.remove();
      }
      navigator.vibrate?.([40, 30, 90]);
    }, FUSE));
  };

  /** The town is complete without a single miss: shells from both sides while the buildings jump in turn. */
  const finale = () => {
    const box = scene.getBoundingClientRect();
    const radius = Math.min(innerWidth, innerHeight) * 0.3;
    sound.fanfare();
    praise(t.perfect, true, FINALE);
    town.parade(FINALE - 200);
    [0.12, 0.88, 0.3, 0.7, 0.1, 0.9].forEach((at, i) => {
      const x = box.x + box.width * at;
      const y = Math.max(60, box.y + box.height * (i % 4 < 2 ? 0.3 : 0.05));
      const delay = i * 200;
      front.rocket(at < 0.5 ? 0 : innerWidth, box.bottom, x, y, (FUSE + delay) / 1000);
      blasts.push(window.setTimeout(() => front.firework(x, y, SHELLS[i % SHELLS.length], radius), FUSE + delay));
    });
  };

  const judge = (value: number, source: HTMLElement) => {
    locked = true;
    const q = current();
    const correct = value === answerOf(q);
    const ms = interrupted ? null : reactionTime(shownAt, firstKeyAt, performance.now());
    typed = String(value);
    renderAnswer();
    for (const card of cards) {
      const n = Number(card.textContent);
      card.classList.add(n === answerOf(q) ? 'right' : n === value ? 'wrong' : 'rest');
    }
    recordAnswer(data.stats, q, correct, ms);
    if (correct && ms !== null && !q.retry && !q.hole) times.push(ms);
    save();
    combo = nextCombo(combo, correct);
    bestCombo = Math.max(bestCombo, combo);
    dots[index].classList.remove('now');

    if (correct) {
      const tier = tierFor(ms ?? pace, q.hole ? pace * HOLE_ALLOWANCE : pace, q.retry);
      dots[index].className = tier;
      answer.classList.add('ok');
      if (q.retry) note.textContent = t.retryDone;
      sound.correct(tier, combo);
      celebrate(tier, q, source);
      renderCombo();
      filled += lightsFor(tier, q.gold);
      renderGarland();
      // The round always ends with a blast, even if some lights are still off.
      if (filled >= GARLAND_LENGTH || index === round.length - 1) {
        boom();
        if (isPerfect(town.size)) {
          blasts.push(window.setTimeout(finale, FINALE_DELAY));
          advance(FINALE_DELAY + FINALE);
        } else advance(BOOM_DELAY);
      } else {
        advance(q.retry ? 800 : NEXT_DELAY);
      }
    } else {
      dots[index].className = 'done';
      const again = scheduleRetry(round, index);
      town.sprout(factKey(q.a, q.b));
      typed = String(answerOf(q));
      renderAnswer();
      answer.classList.add('reveal');
      note.textContent = again ? t.closeRetry : t.close;
      sound.miss();
      renderCombo();
      if (index === round.length - 1 && filled > 0) {
        boom();
      }
      advance(MISS_DELAY);
    }
  };

  /** Typing the whole answer on a physical keyboard also works. */
  const press = (key: string) => {
    if (locked) return;
    if (key === 'Backspace') {
      typed = typed.slice(0, -1);
      renderAnswer();
      return;
    }
    if (!/^[0-9]$/.test(key)) return;
    firstKeyAt ||= performance.now();
    typed += key;
    sound.key();
    renderAnswer();
    if (typed.length >= digits()) judge(Number(typed), answer);
  };

  const choose = (card: HTMLButtonElement) => {
    const now = performance.now();
    if (locked || now - shownAt < TAP_GUARD) return;
    firstKeyAt = now;
    judge(Number(card.textContent), card);
  };

  for (const card of cards) {
    // React on press, not release: it feels faster.
    card.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      choose(card);
    });
    // detail is 0 for keyboard and assistive-technology activation.
    card.addEventListener('click', (e) => {
      if (e.detail === 0) choose(card);
    });
  }
  $('.quit').onclick = showTitle;
  screen.onKey = press;

  const onHide = () => {
    if (document.hidden) interrupted = true;
  };
  document.addEventListener('visibilitychange', onHide);
  screen.leave = () => {
    clearTimeout(timer);
    blasts.forEach(clearTimeout);
    stopScore();
    town.leave();
    sound.stopMusic();
    document.removeEventListener('visibilitychange', onHide);
  };
  sound.startMusic();
  ask();
}

function showResult(town: Town, bestCombo: number, score: number): void {
  renewGround();
  const { record, ranked, heading, goal, podium } = rankResult('quiz', score);
  const perfect = isPerfect(town.size);
  const earned = QUIZ_COINS + (record ? RECORD_COINS : 0);
  data.coins += earned;
  save();
  show(`
    <main class="result">
      <h2>${heading}</h2>
      <p class="total">0</p>
      <div class="showcase" aria-hidden="true">${perfect ? `<p class="ribbon">${CROWN}${t.perfect}</p>` : ''}</div>
      <p class="best">${t.quizBest(town.size, ROUND_LENGTH, bestCombo, goal)}</p>
      ${podium}
      <p class="purse earned"><i class="coin" aria-hidden="true"></i>${t.earned(earned, record, data.coins)}</p>
      <div class="actions">
        <button class="primary" type="button">${t.again}</button>
        <button class="secondary" type="button">${t.exit}</button>
      </div>
    </main>`);
  $('.showcase').append(town.el);
  sound.finish();
  const stopCount = countUp($('.total'), 0, score, 450 + town.size * 55);
  const timers = Array.from({ length: town.size }, (_, i) => window.setTimeout(() => sound.place(i), 450 + i * 55));
  timers.push(
    window.setTimeout(() => {
      front.burst(innerWidth / 2, innerHeight * 0.4, PARTY, record ? 260 : ranked ? 200 : 140, record ? 1700 : ranked ? 1450 : 1200);
      if (record) sound.fever();
    }, 450 + town.size * 55),
  );
  screen.leave = () => {
    timers.forEach(clearTimeout);
    stopCount();
  };
  $('.primary').onclick = play;
  $('.secondary').onclick = showTitle;
  // Ignore keys briefly so a leftover keystroke cannot skip the showcase.
  const openedAt = performance.now();
  screen.onKey = (key) => {
    if (performance.now() - openedAt > 500 && (key === 'Enter' || key === ' ')) play();
  };
}

screen.home = showTitle;
showTitle();
installOffline();
