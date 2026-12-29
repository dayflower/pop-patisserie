import { calmMotion } from './fx.ts';
import {
  answerOf, choicesFor, createRound, factKey, holeChoicesFor, personalPace,
  recordAnswer, scheduleRetry, tierFor, type Question,
} from './game.ts';
import {
  DROP_Y, JAR_HEIGHT, mergePoints, radiusOf, randomLevel, TOP_LEVEL, WILD, World, type Merge,
} from './merge.ts';
import { STEP } from './physics.ts';
import { logGame } from './records.ts';
import { save } from './storage.ts';
import { LADDER, STAR } from './sweets.ts';
import { $, app, back, countUp, data, floatText, front, HOLE_ALLOWANCE, PARTY, praise, screen, show, sound, TAP_GUARD } from './ui.ts';

/** Two sweets per answer and a deep stock let the player solve and drop in bursts. */
const PRIZES = 2;
const STOCK_LIMIT = 6;
const DROP_COOLDOWN = 130;
const NEXT_DELAY = 90;
const MISS_DELAY = 1000;
/** Star charge per answer. Faster recall earns stars sooner. */
const CHARGE = { cookie: 1, macaron: 2, cake: 3, special: 1 };
const STAR_COST = 14;
/** Slower than this, the player was busy with the puzzle, not recalling. */
const LONGEST_RECALL = 8000;
/** Part of the world shown on the canvas, in jar widths. */
const VIEW = { left: -0.03, top: -0.3, width: 1.06, height: JAR_HEIGHT + 0.34 };

const lookOf = (level: number) => (level === WILD ? STAR : LADDER[level]);

const ladderHtml = (top: number): string =>
  `<div class="ladder" aria-hidden="true">${LADDER.map(({ sweet }, i) => `<img src="${sweet.src}" alt="" class="${i <= top ? '' : 'unknown'}">`).join('')}</div>`;

export function playMerge(exit: () => void): void {
  const world = new World();
  const stock: number[] = Array.from({ length: 4 }, () => randomLevel());
  let deck: Question[] = [];
  let index = -1;
  let prizes: number[] = [];
  let charge = 0;
  let streak = 0;
  let correctCount = 0;
  let missCount = 0;
  let score = 0;
  let top = -1;
  let typed = '';
  let locked = true;
  let shownAt = 0;
  /** The player did something else since the question appeared. */
  let distracted = false;
  let aim = 0.5;
  let aiming = false;
  let droppedAt = -Infinity;
  let ended = false;
  let stopScore = () => {};
  const timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

  show(`
    <main class="merge">
      <section class="field"><canvas></canvas><p class="praise" aria-hidden="true"></p></section>
      <section class="ask">
        ${ladderHtml(data.mergeTop)}
        <div class="supply">
          <div class="stock" aria-label="ストック">${'<span></span>'.repeat(STOCK_LIMIT)}</div>
          <div class="charge" aria-label="スター"><img src="${STAR.sweet.src}" alt=""><i><b></b></i></div>
        </div>
        <div class="order">
          <p class="formula"><span class="expr"></span><span class="answer"></span><span class="tail"></span></p>
          <span class="prizes">${'<img alt="">'.repeat(PRIZES)}</span>
        </div>
        <p class="note" aria-live="polite"></p>
        <div class="choices">${'<button type="button"></button>'.repeat(4)}</div>
      </section>
      <p class="score">0</p>
      <button class="quit" type="button">やめる</button>
    </main>`);

  const canvas = $<HTMLCanvasElement>('.field canvas');
  const ctx = canvas.getContext('2d')!;
  const note = $('.note');
  const answer = $('.answer');
  const cards = app.querySelectorAll<HTMLButtonElement>('.choices button');
  const slots = app.querySelectorAll<HTMLElement>('.stock span');
  const rungs = app.querySelectorAll<HTMLElement>('.ladder img');
  const scoreLabel = $('.score');

  /** Where the world sits inside the canvas, in CSS pixels. */
  const layout = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const scale = Math.max(1, Math.min(w / VIEW.width, h / VIEW.height));
    return { scale, x: (w - VIEW.width * scale) / 2 - VIEW.left * scale, y: (h - VIEW.height * scale) / 2 - VIEW.top * scale };
  };
  const toPage = (x: number, y: number) => {
    const box = canvas.getBoundingClientRect();
    const v = layout();
    return { x: box.x + v.x + x * v.scale, y: box.y + v.y + y * v.scale, scale: v.scale };
  };

  // ---- Questions ----

  const current = (): Question => deck[index];

  const renderAnswer = () => {
    answer.innerHTML = `<b>${typed || '?'}</b>`;
  };

  const renderSupply = () => {
    slots.forEach((slot, i) => {
      slot.innerHTML = i < stock.length ? `<img src="${lookOf(stock[i]).sweet.src}" alt="">` : '';
    });
    $('.charge b').style.width = `${Math.min(100, (charge / STAR_COST) * 100)}%`;
  };

  const ask = () => {
    index++;
    if (index >= deck.length) {
      deck = createRound(data.stats, data.lastRound);
      data.lastRound = deck.map((q) => factKey(q.a, q.b));
      index = 0;
    }
    const q = current();
    typed = '';
    prizes = Array.from({ length: PRIZES }, () => randomLevel());
    distracted = document.hidden;
    $('.expr').textContent = q.hole ? `${q.a} ×` : `${q.a} × ${q.b} =`;
    $('.tail').textContent = q.hole ? `= ${q.a * q.b}` : '';
    app.querySelectorAll<HTMLImageElement>('.prizes img').forEach((el, i) => {
      el.src = lookOf(prizes[i]).sweet.src;
    });
    note.textContent = '';
    answer.className = 'answer';
    renderAnswer();
    (q.hole ? holeChoicesFor(q.b) : choicesFor(q.a, q.b)).forEach((n, i) => {
      cards[i].textContent = String(n);
      cards[i].className = '';
    });
    shownAt = performance.now();
    locked = false;
  };

  const judge = (value: number, source: HTMLElement) => {
    if (stock.length + PRIZES > STOCK_LIMIT) {
      typed = '';
      renderAnswer();
      note.textContent = '先にお菓子を瓶に落としてね';
      $('.stock').animate([{ transform: 'scale(1.2)' }, { transform: 'none' }], { duration: 250 });
      return;
    }
    locked = true;
    const q = current();
    const correct = value === answerOf(q);
    const now = performance.now();
    const ms = now - shownAt;
    recordAnswer(data.stats, q, correct, distracted || ms > LONGEST_RECALL ? null : ms);
    typed = String(answerOf(q));
    renderAnswer();
    for (const card of cards) {
      const n = Number(card.textContent);
      card.classList.add(n === answerOf(q) ? 'right' : n === value ? 'wrong' : 'rest');
    }
    if (correct) {
      const pace = personalPace(data.stats) * (q.hole ? HOLE_ALLOWANCE : 1);
      // Placing a sweet pauses recall, so count from the latest drop.
      const tier = tierFor(now - Math.max(shownAt, droppedAt), pace, q.retry);
      streak++;
      correctCount++;
      stock.push(...prizes);
      charge += CHARGE[tier];
      if (charge >= STAR_COST) {
        charge -= STAR_COST;
        // Goes to the front, so it can be used at once. It may exceed the limit by one.
        stock.unshift(WILD);
        praise('STAR!!');
        sound.gold();
      }
      answer.classList.add('ok');
      sound.correct('cookie', streak);
      const box = source.getBoundingClientRect();
      // Behind the cards, so the next numbers stay readable.
      back.burst(box.x + box.width / 2, box.y + box.height / 2, prizes.flatMap((level) => lookOf(level).sweet.colors), 30, 700);
      renderSupply();
      slots[Math.min(stock.length, STOCK_LIMIT) - 1].animate([{ transform: 'scale(1.6)' }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
    } else {
      streak = 0;
      missCount++;
      scheduleRetry(deck, index);
      answer.classList.add('reveal');
      note.textContent = 'おしい！';
      sound.miss();
    }
    save(data);
    later(ask, correct ? NEXT_DELAY : MISS_DELAY);
  };

  const choose = (card: HTMLButtonElement) => {
    if (locked || ended || performance.now() - shownAt < TAP_GUARD) return;
    judge(Number(card.textContent), card);
  };

  // ---- Puzzle ----

  const drop = () => {
    const now = performance.now();
    if (ended || now - droppedAt < DROP_COOLDOWN) return;
    const level = stock.shift();
    if (level === undefined) {
      note.textContent = '正解するとお菓子がもらえるよ';
      $('.order').animate([{ transform: 'scale(1.08)' }, { transform: 'none' }], { duration: 250 });
      return;
    }
    world.drop(aim, level);
    droppedAt = now;
    distracted = true;
    note.textContent = '';
    sound.key();
    renderSupply();
  };

  const onMerge = (m: Merge) => {
    const vanished = m.level > TOP_LEVEL;
    const level = Math.min(m.level, TOP_LEVEL);
    const at = toPage(m.x, m.y);
    const points = mergePoints(m.level, m.chain);
    stopScore();
    stopScore = countUp(scoreLabel, score, score + points, 300);
    score += points;
    front.burst(at.x, at.y, vanished ? PARTY : LADDER[level].sweet.colors, 14 + level * 9 + m.chain * 6 + (vanished ? 200 : 0), at.scale * (0.9 + level * 0.22));
    sound.merge(level, m.chain);
    navigator.vibrate?.(10 + level * 6);

    floatText(`+${points.toLocaleString()}`, at.x, at.y, level >= 6 || m.chain >= 3);

    if (!calmMotion.matches && (level >= 4 || m.chain >= 2)) {
      const s = Math.min(16, level + m.chain * 2);
      $('.field').animate(
        [`${s}px, ${-s}px`, `${-s}px, ${s / 2}px`, `${s / 2}px, ${s / 3}px`, '0, 0'].map((t) => ({ transform: `translate(${t})` })),
        { duration: 240 },
      );
    }
    const isNew = level > data.mergeTop;
    if (level > top) {
      top = level;
      if (isNew) {
        data.mergeTop = level;
        save(data);
      }
      rungs.forEach((el, i) => {
        if (i <= data.mergeTop) el.classList.remove('unknown');
      });
      rungs[level].animate([{ transform: 'scale(2)' }, { transform: 'none' }], { duration: 400, easing: 'ease-out' });
    }
    if (vanished) praise('PERFECT!!', true);
    else if (isNew && level >= 5) praise(`${LADDER[level].sweet.name}！`);
    else if (m.chain >= 2) praise(`${m.chain} CHAIN!`, m.chain >= 4);
  };

  const finish = () => {
    ended = locked = true;
    sound.stopMusic();
    praise('できあがり！', true);
    sound.boom(0.6, 1);
    later(() => {
      const items = world.bodies.map((b) => {
        const at = toPage(b.x, b.y);
        return { x: at.x, y: at.y, size: b.r * 2 * at.scale, sweet: lookOf(b.level).sweet };
      });
      world.bodies = [];
      front.explode(items, 2);
      const mid = toPage(0.5, JAR_HEIGHT / 2);
      front.burst(mid.x, mid.y, PARTY, 160, mid.scale * 3);
    }, 600);
    data.log = logGame(data.log, 'merge', correctCount, missCount);
    save(data);
    later(() => showMergeResult(score, top, exit), 1800);
  };

  // ---- Drawing ----

  const drawSweet = (level: number, x: number, y: number, r: number, rot: number) => {
    const { sweet, disc } = lookOf(level);
    ctx.save();
    ctx.translate(x, y);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = disc;
    ctx.fill();
    ctx.lineWidth = r * 0.08;
    ctx.strokeStyle = 'rgb(255 255 255 / .7)';
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.94, 0, Math.PI * 2);
    ctx.stroke();
    ctx.rotate(rot);
    ctx.drawImage(sweet.image, -r * 0.76, -r * 0.76, r * 1.52, r * 1.52);
    ctx.restore();
  };

  const draw = (now: number) => {
    const dpr = Math.min(devicePixelRatio, 2);
    const w = Math.round(canvas.clientWidth * dpr);
    const h = Math.round(canvas.clientHeight * dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    const v = layout();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.setTransform(v.scale * dpr, 0, 0, v.scale * dpr, v.x * dpr, v.y * dpr);

    const wall = 0.012;
    ctx.beginPath();
    ctx.moveTo(-wall, 0);
    ctx.lineTo(-wall, JAR_HEIGHT - 0.03);
    ctx.quadraticCurveTo(-wall, JAR_HEIGHT + wall, 0.03, JAR_HEIGHT + wall);
    ctx.lineTo(0.97, JAR_HEIGHT + wall);
    ctx.quadraticCurveTo(1 + wall, JAR_HEIGHT + wall, 1 + wall, JAR_HEIGHT - 0.03);
    ctx.lineTo(1 + wall, 0);
    ctx.fillStyle = 'rgb(255 255 255 / .4)';
    ctx.fill();
    ctx.lineWidth = 0.02;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#fffdf8';
    ctx.stroke();

    const overflow = world.overflow();
    ctx.setLineDash([0.03, 0.03]);
    ctx.lineWidth = overflow > 0 ? 0.014 : 0.007;
    ctx.strokeStyle = overflow > 0 ? '#d92b57' : 'rgb(74 34 56 / .35)';
    ctx.beginPath();
    ctx.moveTo(0.02, 0);
    ctx.lineTo(0.98, 0);
    ctx.stroke();
    ctx.setLineDash([]);

    if (!ended && stock.length && now - droppedAt > DROP_COOLDOWN) {
      const r = radiusOf(stock[0]);
      const x = Math.min(1 - r, Math.max(r, aim));
      ctx.strokeStyle = 'rgb(74 34 56 / .22)';
      ctx.lineWidth = 0.008;
      ctx.beginPath();
      ctx.moveTo(x, DROP_Y + r);
      ctx.lineTo(x, JAR_HEIGHT);
      ctx.stroke();
      drawSweet(stock[0], x, DROP_Y, r, 0);
    }
    for (const b of world.bodies) drawSweet(b.level, b.x, b.y, b.r, b.rot);
  };

  let raf = 0;
  let last = performance.now();
  let debt = 0;
  const frame = (now: number) => {
    debt += Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    for (; debt >= STEP; debt -= STEP) world.step().forEach(onMerge);
    // The music builds up as the jar fills.
    sound.intensity = Math.round(world.danger() * 8);
    draw(now);
    if (world.over && !ended) finish();
    raf = requestAnimationFrame(frame);
  };

  // ---- Input ----

  const point = (e: PointerEvent) => {
    const v = layout();
    aim = Math.min(1, Math.max(0, (e.clientX - canvas.getBoundingClientRect().x - v.x) / v.scale));
    distracted = true;
  };
  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    canvas.setPointerCapture(e.pointerId);
    aiming = true;
    point(e);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (aiming || e.pointerType === 'mouse') point(e);
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!aiming) return;
    aiming = false;
    point(e);
    drop();
  });
  canvas.addEventListener('pointercancel', () => {
    aiming = false;
  });
  for (const card of cards) {
    card.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      choose(card);
    });
    card.addEventListener('click', (e) => {
      if (e.detail === 0) choose(card);
    });
  }
  $('.quit').onclick = exit;
  screen.onKey = (key) => {
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      aim = Math.min(1, Math.max(0, aim + (key === 'ArrowLeft' ? -0.05 : 0.05)));
      distracted = true;
    } else if (key === ' ' || key === 'ArrowDown' || key === 'Enter') {
      drop();
    } else if (key === 'Backspace' && !locked) {
      typed = typed.slice(0, -1);
      renderAnswer();
    } else if (/^[0-9]$/.test(key) && !locked) {
      typed += key;
      renderAnswer();
      if (typed.length >= String(answerOf(current())).length) judge(Number(typed), answer);
    }
  };

  const onHide = () => {
    if (document.hidden) distracted = true;
  };
  document.addEventListener('visibilitychange', onHide);
  screen.leave = () => {
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    stopScore();
    sound.stopMusic();
    document.removeEventListener('visibilitychange', onHide);
  };

  renderSupply();
  ask();
  note.textContent = '瓶をタップして、お菓子を落とそう';
  sound.startMusic();
  raf = requestAnimationFrame(frame);
}

function showMergeResult(score: number, top: number, exit: () => void): void {
  const record = data.mergeBest > 0 && score > data.mergeBest;
  data.mergeBest = Math.max(data.mergeBest, score);
  save(data);
  const goal = top < TOP_LEVEL ? `あと1段で「${LADDER[top + 1].sweet.name}」！` : '最高のお菓子ができた！';
  show(`
    <main class="result">
      <h2>${record ? '自己ベスト更新！' : 'できあがり！'}</h2>
      <p class="total">0</p>
      ${top >= 0 ? `<img class="biggest" src="${LADDER[top].sweet.src}" alt="${LADDER[top].sweet.name}">` : ''}
      <p class="best">${goal}</p>
      ${ladderHtml(data.mergeTop)}
      <p class="best">自己ベスト ${data.mergeBest.toLocaleString()}</p>
      <div class="actions">
        <button class="primary" type="button">もう1回</button>
        <button class="secondary" type="button">おわる</button>
      </div>
    </main>`);
  sound.finish();
  const stopCount = countUp($('.total'), 0, score, 900);
  const party = window.setTimeout(() => {
    front.burst(innerWidth / 2, innerHeight * 0.4, PARTY, record ? 260 : 120, record ? 1700 : 1100);
    if (record) sound.fever();
  }, 900);
  screen.leave = () => {
    stopCount();
    clearTimeout(party);
  };
  const again = () => playMerge(exit);
  $('.primary').onclick = again;
  $('.secondary').onclick = exit;
  const openedAt = performance.now();
  screen.onKey = (key) => {
    if (performance.now() - openedAt > 500 && (key === 'Enter' || key === ' ')) again();
  };
}
