import '@fontsource-variable/fredoka';
import './style.css';
import { calmMotion } from './fx.ts';
import {
  answerOf, boomPoints, choicesFor, createRound, factKey, FEVER_COMBO, holeChoicesFor, JAR_CAPACITY, multiplier, nextCombo, personalPace,
  pointsFor, reactionTime, recordAnswer, scheduleRetry, sweetsFor, tierFor, type Question,
} from './game.ts';
import { Jar } from './jar.ts';
import { playPop } from './pop-mode.ts';
import { rankResult, showRanking } from './ranking-page.ts';
import { logGame } from './records.ts';
import { showPlayers } from './players-page.ts';
import { showRecords } from './records-page.ts';
import { pickSweet, SWEETS, type Sweet } from './sweets.ts';
import { $, app, back, coins, countUp, currentPlayer, data, front, HOLE_ALLOWANCE, PARTY, playerLabel, roster, save, screen, show, sound, TAP_GUARD } from './ui.ts';

/** Coins for finishing a round, however many answers were wrong. */
const QUIZ_COINS = 3;
const RECORD_COINS = 1;
const NEXT_DELAY = 260;
const MISS_DELAY = 1700;
const FUSE = 380;
const BOOM_DELAY = 1250;
const PRAISE = { cookie: 'NICE!', macaron: 'GREAT!', cake: 'EXCELLENT!', special: 'REVENGE!!' };

/** Opens the 20 questions instead when there is no coin left. */
const startPop = () => playPop(showTitle, play);

function showTitle(): void {
  show(`
    <main class="title">
      <div class="title-sweets">
        ${[4, 7, 9, 6, 3].map((i) => `<img src="${SWEETS[i].src}" alt="">`).join('')}
      </div>
      <h1>Pop Pâtisserie</h1>
      <div class="actions">
        ${data.coins > 0
          ? '<button class="primary" type="button">はじけるパティスリー</button><button class="secondary quiz-start" type="button">20問アタック</button>'
          : '<button class="primary quiz-start" type="button">20問アタック</button>'}
        <button class="secondary to-ranking" type="button">🏆 ランキング</button>
      </div>
      <p class="purse">${data.coins > 0 ? coins(data.coins) : `20問でコイン${QUIZ_COINS}枚！<br>はじけるパティスリーで遊べるよ`}</p>
      <button class="parents" type="button">おうちの人へ（長押し）</button>
      ${roster.players.length > 1 ? `<button class="player" type="button">${playerLabel(currentPlayer())}<b>かえる</b></button>` : ''}
    </main>`);
  // A long press keeps children from landing on a page about their speed by accident.
  let hold = 0;
  const parents = $('.parents');
  const open = () => showRecords(showTitle);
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
  screen.leave = () => clearTimeout(hold);
  if (roster.players.length > 1) $('.player').onclick = () => showPlayers(showTitle);
  $('.primary').onclick = startPop;
  $('.quiz-start').onclick = play;
  $('.to-ranking').onclick = () => showRanking(showTitle);
  screen.onKey = (key) => {
    if (key === 'Enter' || key === ' ') startPop();
  };
}

function play(): void {
  const round = createRound(data.stats, data.lastRound);
  data.lastRound = round.map((q) => factKey(q.a, q.b));
  save();
  const pace = personalPace(data.stats);
  const made: Sweet[] = [];
  let index = 0;
  let combo = 0;
  let bestCombo = 0;
  let typed = '';
  let locked = true;
  let shownAt = 0;
  let firstKeyAt = 0;
  let interrupted = false;
  let timer = 0;
  let fuse = 0;
  let score = 0;
  let filled = 0;
  let booms = 0;
  /** Recall times of plain questions, for the page for parents. */
  const times: number[] = [];

  show(`
    <main class="play">
      <section class="stage">
        <div class="progress" aria-hidden="true">${round.map(() => '<i></i>').join('')}</div>
        <div class="jar"><canvas></canvas><p class="praise" aria-hidden="true"></p></div>
        <p class="combo" aria-live="polite"></p>
        <p class="formula"><span class="expr"></span><span class="answer"></span><span class="tail"></span></p>
        <p class="note" aria-live="polite"></p>
      </section>
      <div class="choices">${'<button type="button"></button>'.repeat(4)}</div>
      <p class="score">0</p>
      <button class="quit" type="button">やめる</button>
    </main>`);

  const stage = $('.stage');
  const jarBox = $('.jar');
  const jar = new Jar($<HTMLCanvasElement>('.jar canvas'));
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

  const renderCombo = () => {
    comboLabel.textContent = combo >= 2 ? `${combo} COMBO  ×${multiplier(combo)}` : '';
    sound.intensity = combo;
    if (combo >= 2) {
      comboLabel.animate([{ transform: 'scale(1.5)' }, { transform: 'scale(1)' }], { duration: 220, easing: 'ease-out' });
    }
    const fever = combo >= FEVER_COMBO;
    if (fever !== document.body.classList.contains('fever')) {
      document.body.classList.toggle('fever', fever);
      back.rain(fever ? SWEETS : null);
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
    note.textContent = q.retry ? 'リベンジ！' : q.gold ? 'ゴールデン！ ごほうび5倍' : q.hole ? '？に入るのは？' : '';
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
        data.log = logGame(data.log, 'quiz', made.length, round.length - made.length, times);
        showResult(made, bestCombo, score);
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

  const praise = (text: string, big = false) => {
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
      { duration: big ? 1000 : 620, easing: 'ease-out' },
    );
  };

  const celebrate = (sweet: Sweet, q: Question, source: HTMLElement) => {
    const level = { cookie: 0, macaron: 1, cake: 2, special: 3 }[sweet.tier] + (q.gold ? 1 : 0);
    const box = source.getBoundingClientRect();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    front.burst(x, y, q.gold ? ['#ffcc4d', '#fff3b0', '#ffb81f'] : sweet.colors, 26 + level * 26 + Math.min(combo, 15) * 4, 560 + level * 190);
    gain(pointsFor(sweet.tier, combo, q.gold), x, box.y, q.gold);
    praise(q.gold ? 'GOLDEN!!' : PRAISE[sweet.tier]);
    jar.add(sweet, sweetsFor(sweet.tier, q.gold));
    shake(stage, 4 + level * 3, 220);
    navigator.vibrate?.(12 + level * 10);
  };

  /** Hold for a moment, then blow every collected sweet across the screen. */
  const boom = () => {
    filled = 0;
    booms++;
    sound.boom(FUSE / 1000, booms);
    jarBox.classList.remove('nearly');
    jarBox.classList.add('fuse');
    fuse = window.setTimeout(() => {
      jarBox.classList.remove('fuse');
      const box = jarBox.getBoundingClientRect();
      const x = box.x + box.width / 2;
      const y = box.y + box.height / 2;
      front.explode(jar.release());
      front.burst(x, y, PARTY, 170 + booms * 30, Math.max(innerWidth, innerHeight) * 1.3);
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
    }, FUSE);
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
      const sweet = pickSweet(tierFor(ms ?? pace, q.hole ? pace * HOLE_ALLOWANCE : pace, q.retry), made.at(-1));
      made.push(sweet);
      dots[index].className = sweet.tier;
      answer.classList.add('ok');
      if (q.retry) note.textContent = 'リベンジ成功！ 限定スイーツ！';
      sound.correct(sweet.tier, combo);
      celebrate(sweet, q, source);
      renderCombo();
      filled += sweetsFor(sweet.tier, q.gold);
      // The round always ends with a blast, even if the jar is not full.
      if (filled >= JAR_CAPACITY || index === round.length - 1) {
        boom();
        advance(BOOM_DELAY);
      } else {
        jarBox.classList.toggle('nearly', filled >= JAR_CAPACITY - 4);
        advance(q.retry ? 800 : NEXT_DELAY);
      }
    } else {
      dots[index].className = 'done';
      const again = scheduleRetry(round, index);
      typed = String(answerOf(q));
      renderAnswer();
      answer.classList.add('reveal');
      note.textContent = again ? 'おしい！ あとでリベンジできるよ' : 'おしい！';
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
    clearTimeout(fuse);
    stopScore();
    jar.stop();
    sound.stopMusic();
    document.removeEventListener('visibilitychange', onHide);
  };
  sound.startMusic();
  ask();
}

function showResult(made: Sweet[], bestCombo: number, score: number): void {
  const { record, ranked, heading, goal, podium } = rankResult('quiz', score);
  const earned = QUIZ_COINS + (record ? RECORD_COINS : 0);
  data.coins += earned;
  save();
  const order = { special: 0, cake: 1, macaron: 2, cookie: 3 };
  const shelf = [...made].sort((a, b) => order[a.tier] - order[b.tier]);
  show(`
    <main class="result">
      <h2>${heading}</h2>
      <p class="total">0</p>
      <ul class="showcase">
        ${shelf.map((s, i) => `<li style="--i:${i}"><img src="${s.src}" alt="${s.name}"></li>`).join('')}
      </ul>
      <p class="best">最高 ${bestCombo} COMBO${goal ? ` ・ ${goal}` : ''}</p>
      ${podium}
      <p class="purse earned"><i class="coin" aria-hidden="true"></i>+${earned}枚 ゲット！${record ? '（ベスト +1）' : ''} いま ${data.coins}枚</p>
      <div class="actions">
        <button class="primary" type="button">はじけるパティスリーへ</button>
        <button class="secondary again" type="button">もう1回</button>
        <button class="secondary exit" type="button">おわる</button>
      </div>
    </main>`);
  sound.finish();
  const stopCount = countUp($('.total'), 0, score, 450 + shelf.length * 55);
  const timers = shelf.map((_, i) => window.setTimeout(() => sound.place(i), 450 + i * 55));
  timers.push(
    window.setTimeout(() => {
      front.burst(innerWidth / 2, innerHeight * 0.4, PARTY, record ? 260 : ranked ? 200 : 140, record ? 1700 : ranked ? 1450 : 1200);
      if (record) sound.fever();
    }, 450 + shelf.length * 55),
  );
  screen.leave = () => {
    timers.forEach(clearTimeout);
    stopCount();
  };
  $('.primary').onclick = startPop;
  $('.again').onclick = play;
  $('.exit').onclick = showTitle;
  // Ignore keys briefly so a leftover keystroke cannot skip the showcase.
  const openedAt = performance.now();
  screen.onKey = (key) => {
    if (performance.now() - openedAt > 500 && (key === 'Enter' || key === ' ')) startPop();
  };
}

showTitle();
