import { calmMotion } from './fx.ts';
import { FEVER_COMBO, multiplier, nextCombo, personalPace, recordAnswer, tierFor } from './game.ts';
import { STEP } from './physics.ts';
import { blastPoints, Board, REFUND_BLAST, STAR_BLAST, START_MOVES, TALL, WIDE, WIDE_BONUS, type Sphere } from './pop.ts';
import { logGame } from './records.ts';
import { save } from './storage.ts';
import { STAR, SWEETS } from './sweets.ts';
import { $, app, coins, countUp, data, floatText, front, PARTY, praise, screen, show, sound } from './ui.ts';

/** Colour groups, each with its own sweet so that colour is never the only cue. */
const LOOKS = [
  { sweet: SWEETS[3], disc: '#ff9dbb' },
  { sweet: SWEETS[4], disc: '#b9e07f' },
  { sweet: SWEETS[5], disc: '#c9abf5' },
  { sweet: SWEETS[2], disc: '#ffd35c' },
];
/** Delay between rings of a blast, so it visibly ripples outwards. */
const RIPPLE = 45;
/** Show the way after this much hesitation or this many misses. */
const HINT_AFTER = 9000;
const HINT_MISSES = 2;
/** Wait after the latest miss, so that thinking beats tapping at random. */
const HINT_DELAY = 3000;
/** Answers that were pointed out earn less than recalled ones. */
const HINT_FACTOR = 0.5;
/** Announce the end from this many moves on. */
const LAST_MOVES = 5;
const LONGEST_RECALL = 15000;
/** Guidance for the very first moves, one line per move. */
const LESSONS = [
  '光っているお菓子が答え。タップ！',
  'つながった同じ色は、いっしょにはじけるよ',
  '式は2つ。好きなほうから解いてOK',
  '残した式は、得点がどんどんアップ！',
  `${START_MOVES}回はじけたら、おしまい。下の数字を見てね`,
  `${REFUND_BLAST}個以上まとめて消すと、回数が減らないよ`,
];

/** `earn` starts the mode where coins are won. */
export function playPop(exit: () => void, earn: () => void): void {
  if (data.coins <= 0) {
    earn();
    return;
  }
  let paid = false;
  const shape = innerWidth > innerHeight ? WIDE : TALL;
  const board = new Board(shape, data.popStats);
  const view = { left: -0.025, top: -0.01, width: 1.05, height: shape.height + 0.035 };
  let moves = START_MOVES;
  let score = 0;
  let combo = 0;
  let misses = 0;
  let missedAt = 0;
  let correctCount = 0;
  let missCount = 0;
  let biggest = 0;
  let typed = '';
  let typing = 0;
  let ended = false;
  let distracted = false;
  let solvedAt = performance.now();
  const askedAt = [solvedAt, solvedAt];
  const hinted = [false, false];
  /** Index into LESSONS, or -1 once taught. */
  let lesson = data.popTaught ? -1 : 0;
  let wobble: { body: Sphere; until: number } | null = null;
  let stopScore = () => {};
  const timers: number[] = [];
  const later = (fn: () => void, ms: number) => timers.push(window.setTimeout(fn, ms));

  show(`
    <main class="pop ${shape === WIDE ? 'wide' : 'tall'}">
      <div class="orders"><p class="formula"></p><p class="formula"></p></div>
      <section class="field"><canvas></canvas><p class="coach" aria-live="polite"></p><p class="praise" aria-hidden="true"></p></section>
      <p class="status"><span class="moves"></span><span class="combo"></span></p>
      <p class="score">0</p>
      <button class="quit" type="button">やめる</button>
    </main>`);

  const canvas = $<HTMLCanvasElement>('.field canvas');
  const ctx = canvas.getContext('2d')!;
  const orderLabels = app.querySelectorAll<HTMLElement>('.orders .formula');

  const layout = () => {
    const w = canvas.clientWidth;
    const h = canvas.clientHeight;
    const scale = Math.max(1, Math.min(w / view.width, h / view.height));
    return { scale, x: (w - view.width * scale) / 2 - view.left * scale, y: (h - view.height * scale) / 2 - view.top * scale };
  };
  const toPage = (b: { x: number; y: number }) => {
    const box = canvas.getBoundingClientRect();
    const v = layout();
    return { x: box.x + v.x + b.x * v.scale, y: box.y + v.y + b.y * v.scale, scale: v.scale };
  };

  const renderBonus = () => {
    orderLabels.forEach((el, i) => {
      if (board.bonus[i] > 1) el.dataset.bonus = `${board.bonus[i]}倍`;
      else delete el.dataset.bonus;
      el.classList.toggle('hot', board.bonus[i] >= WIDE_BONUS);
    });
  };
  const renderLesson = () => {
    $('.coach').textContent = lesson >= 0 ? LESSONS[lesson] : '';
    orderLabels[1].classList.toggle('dim', lesson === 0);
  };
  const renderOrder = (i: number) => {
    const { a, b } = board.orders[i];
    orderLabels[i].textContent = `${a} × ${b} = ?`;
    renderBonus();
    orderLabels[i].animate([{ transform: 'scale(.5)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 160, easing: 'ease-out' });
  };
  const renderStatus = () => {
    const label = $('.moves');
    label.textContent = `あと ${moves}回`;
    label.style.setProperty('--left', `${(moves / START_MOVES) * 100}%`);
    label.classList.toggle('last', moves <= LAST_MOVES);
    $('.combo').textContent = combo >= 2 ? `${combo} COMBO ×${multiplier(combo)}` : '';
    document.body.classList.toggle('fever', combo >= FEVER_COMBO);
    sound.intensity = combo;
  };
  const gain = (points: number) => {
    stopScore();
    stopScore = countUp($('.score'), score, score + points, 300);
    score += points;
  };
  const shake = (px: number) => {
    if (calmMotion.matches) return;
    $('.field').animate(
      [`${px}px, ${-px}px`, `${-px}px, ${px / 2}px`, `${px / 2}px, ${px / 3}px`, `${-px / 3}px, 0`, '0, 0'].map((t) => ({ transform: `translate(${t})` })),
      { duration: 260 },
    );
  };

  /** Remove one sweet with its effects. */
  const burst = (body: Sphere, order: number, power = 1) => {
    const at = toPage(body);
    const look = body.star ? STAR : LOOKS[body.color];
    front.burst(at.x, at.y, [LOOKS[body.color].disc, ...look.sweet.colors], body.star ? 60 : 16, at.scale * (body.star ? 1.8 : 0.9) * power);
    front.explode([{ x: at.x, y: at.y, size: body.r * 1.3 * at.scale, sweet: look.sweet }], 1);
    sound.place(order);
    board.remove(body);
  };

  const pop = (index: number, body: Sphere) => {
    const now = performance.now();
    const ms = now - Math.max(askedAt[index], solvedAt);
    const { a, b } = board.orders[index];
    const tier = tierFor(ms, personalPace(data.popStats), false);
    const helped = hinted[index];
    // The first answer is given away, so it says nothing about recall.
    if (lesson !== 0) recordAnswer(data.popStats, { a, b, retry: false, gold: false, hole: false }, !helped, distracted || ms > LONGEST_RECALL ? null : ms);
    combo = nextCombo(combo, true);
    const bonus = board.bonus[index];
    const hits = board.solve(index, body, (tier === 'cake' && !helped) || bonus >= WIDE_BONUS);
    const count = hits.length;
    const depth = Math.max(...hits.map((h) => h.depth));
    const stars = hits.filter((h) => h.body.star).length;
    biggest = Math.max(biggest, count);
    // Pay with the first move, so opening the game by accident costs nothing.
    if (!paid) data.coins--;
    paid = true;
    moves--;
    correctCount++;
    if (count >= REFUND_BLAST) moves++;
    solvedAt = askedAt[index] = now;
    distracted = document.hidden;
    hinted[0] = hinted[1] = false;
    misses = 0;

    [...hits].sort((x, y) => x.depth - y.depth).forEach((h, i) => {
      if (h.depth === 0) burst(h.body, i);
      else later(() => burst(h.body, i), h.depth * RIPPLE);
    });
    later(() => board.refill(), depth * RIPPLE + 30);

    const at = toPage(body);
    const points = blastPoints(count, multiplier(combo) * bonus) * (helped ? HINT_FACTOR : 1);
    floatText(`+${points.toLocaleString()}`, at.x, at.y, count >= STAR_BLAST);
    gain(points);
    sound.correct(count >= STAR_BLAST ? 'cake' : count >= 3 ? 'macaron' : 'cookie', combo);
    if (count >= STAR_BLAST) sound.boom(0.05, Math.min(3, count - STAR_BLAST + 1));
    if (count >= REFUND_BLAST) praise(`${count}個！ 回数そのまま`, true);
    else if (moves === LAST_MOVES || moves === 1) praise(moves === 1 ? 'ラスト1回！' : `あと${moves}回！`);
    else if (stars) praise('STAR BOMB!!', true);
    else if (count >= STAR_BLAST) praise(`${count}個！`);
    else if (bonus >= WIDE_BONUS) praise(`${bonus}倍ゲット！`);
    else if (tier === 'cake') praise('はやい！');
    if (lesson >= 0 && ++lesson >= LESSONS.length) {
      lesson = -1;
      data.popTaught = true;
    }
    renderLesson();
    if (combo === FEVER_COMBO) sound.fever();
    shake(Math.min(20, 2 + count * 2));
    navigator.vibrate?.(Math.min(80, 10 + count * 8));
    save(data);
    renderOrder(index);
    renderStatus();
    $('.moves').animate([{ transform: 'scale(1.25)' }, { transform: 'none' }], { duration: 220, easing: 'ease-out' });
    if (moves <= 0) {
      ended = true;
      later(finish, depth * RIPPLE + 900);
    }
  };

  const miss = (body: Sphere | null) => {
    combo = nextCombo(combo, false);
    misses++;
    missedAt = performance.now();
    missCount++;
    if (body) {
      // Teach what this number is, instead of just saying no.
      const at = toPage(body);
      floatText(`${body.fact.a}×${body.fact.b}=${body.value}`, at.x, at.y);
      wobble = { body, until: performance.now() + 350 };
    }
    sound.miss();
    renderStatus();
  };

  const attempt = (value: number, body: Sphere | null) => {
    const index = board.orderFor(value);
    const target = body ?? board.alive().find((b) => b.value === value);
    if (index >= 0 && target) pop(index, target);
    else miss(body);
  };

  /** Everything left goes off as a closing bonus. */
  const finish = () => {
    data.log = logGame(data.log, 'pop', correctCount, missCount);
    save(data);
    sound.stopMusic();
    const rest = [...board.bodies].sort((x, y) => y.y - x.y);
    praise('ラストボーナス！', true);
    rest.forEach((b, i) => later(() => {
      burst(b, i, 1.4);
      gain(100);
    }, 250 + i * 55));
    later(() => {
      sound.boom(0.05, 3);
      shake(20);
      const mid = toPage({ x: 0.5, y: shape.height / 2 });
      front.burst(mid.x, mid.y, PARTY, 200, Math.max(innerWidth, innerHeight));
    }, 250 + rest.length * 55);
    later(() => showPopResult(score, biggest, exit, earn), 1250 + rest.length * 55);
  };

  // ---- Drawing ----

  const drawBody = (b: Sphere, now: number, hint: boolean) => {
    const look = LOOKS[b.color];
    const { r } = b;
    ctx.save();
    ctx.translate(b.x, b.y);
    if (hint) ctx.scale(1 + 0.07 * Math.sin(now / 110), 1 + 0.07 * Math.sin(now / 110));
    if (wobble?.body === b && now < wobble.until) ctx.translate(Math.sin(now / 18) * r * 0.12, 0);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = look.disc;
    ctx.fill();
    ctx.lineWidth = r * (b.star || hint ? 0.14 : 0.07);
    ctx.strokeStyle = hint ? '#d92b57' : b.star ? '#fffdf8' : 'rgb(255 255 255 / .65)';
    ctx.beginPath();
    ctx.arc(0, 0, r - ctx.lineWidth / 2, 0, Math.PI * 2);
    ctx.stroke();
    // Numbers stay upright, whatever way the sweet has rolled.
    const icon = r * (b.star ? 1.05 : 0.8);
    ctx.drawImage((b.star ? STAR : look).sweet.image, -icon / 2, -r * (b.star ? 1.02 : 0.9), icon, icon);
    ctx.fillStyle = '#4a2238';
    // Browsers misplace glyphs at sub-pixel font sizes, so set a normal size and scale down.
    ctx.translate(0, r * 0.38);
    ctx.scale(r / 100, r / 100);
    ctx.font = "700 104px 'Fredoka Variable', sans-serif";
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(b.value), 0, 0);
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
    const wall = 0.01;
    ctx.beginPath();
    ctx.moveTo(-wall, 0);
    ctx.lineTo(-wall, shape.height - 0.03);
    ctx.quadraticCurveTo(-wall, shape.height + wall, 0.03, shape.height + wall);
    ctx.lineTo(0.97, shape.height + wall);
    ctx.quadraticCurveTo(1 + wall, shape.height + wall, 1 + wall, shape.height - 0.03);
    ctx.lineTo(1 + wall, 0);
    ctx.fillStyle = 'rgb(255 255 255 / .4)';
    ctx.fill();
    ctx.lineWidth = 0.014;
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#fffdf8';
    ctx.stroke();

    const stuck = (misses >= HINT_MISSES && now - missedAt > HINT_DELAY) || now - solvedAt > HINT_AFTER;
    // The first lesson already points at the answer, at no cost.
    if (!ended && !hinted[0] && lesson !== 0 && stuck) {
      hinted[0] = hinted[1] = true;
      $('.coach').textContent = '光っているのが答え（得点は半分）';
    }
    // Join sweets that would go off together, so the groups are obvious.
    ctx.lineWidth = shape.radius * 0.95;
    for (const [a, b] of board.links()) {
      ctx.strokeStyle = LOOKS[a.color].disc;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    for (const b of board.bodies) {
      const order = board.orderFor(b.value);
      drawBody(b, now, !ended && !b.dying && order >= 0 && (hinted[order] || (lesson === 0 && order === 0)));
    }
  };

  let raf = 0;
  let last = performance.now();
  let debt = 0;
  const frame = (now: number) => {
    debt += Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    for (; debt >= STEP; debt -= STEP) board.step();
    draw(now);
    raf = requestAnimationFrame(frame);
  };

  // ---- Input ----

  canvas.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || ended) return;
    e.preventDefault();
    let nearest: Sphere | null = null;
    // A little forgiveness around each sweet for small fingers.
    let best = 1.15;
    for (const b of board.alive()) {
      const at = toPage(b);
      const d = Math.hypot(e.clientX - at.x, e.clientY - at.y) / (b.r * at.scale);
      if (d < best) {
        best = d;
        nearest = b;
      }
    }
    if (nearest) attempt(nearest.value, nearest);
  });
  $('.quit').onclick = exit;
  screen.onKey = (key) => {
    if (ended) return;
    if (key === 'Backspace') typed = '';
    if (!/^[0-9]$/.test(key)) return;
    clearTimeout(typing);
    typed += key;
    const value = Number(typed);
    const commit = () => {
      typed = '';
      attempt(value, null);
    };
    if (typed.length >= 2) {
      commit();
    } else if (board.orderFor(value) < 0) {
      // Forget an abandoned first digit, or it would shift everything typed later.
      typing = window.setTimeout(() => (typed = ''), 1500);
    } else if (board.orders.some((o) => o.a * o.b >= 10 && String(o.a * o.b).startsWith(typed))) {
      // "8" might be the start of "81": wait briefly for a second digit.
      typing = window.setTimeout(commit, 400);
    } else {
      commit();
    }
  };

  const onHide = () => {
    if (document.hidden) distracted = true;
    else solvedAt = performance.now();
  };
  document.addEventListener('visibilitychange', onHide);
  screen.leave = () => {
    cancelAnimationFrame(raf);
    timers.forEach(clearTimeout);
    clearTimeout(typing);
    stopScore();
    sound.stopMusic();
    document.removeEventListener('visibilitychange', onHide);
  };

  renderOrder(0);
  renderOrder(1);
  renderStatus();
  renderLesson();
  if (lesson < 0) praise('答えをタップ！');
  sound.startMusic();
  raf = requestAnimationFrame(frame);
}

function showPopResult(score: number, biggest: number, exit: () => void, earn: () => void): void {
  const previous = data.popBest;
  const record = previous > 0 && score > previous;
  data.popBest = Math.max(previous, score);
  save(data);
  const gap = previous - score;
  const goal = record || previous === 0 ? '' : gap === 0 ? '自己ベストとおなじ！' : `自己ベストまで あと ${gap.toLocaleString()}`;
  show(`
    <main class="result">
      <h2>${record ? '自己ベスト更新！' : 'できあがり！'}</h2>
      <p class="total">0</p>
      <p class="best">最大 ${biggest}個 まとめてドカン！</p>
      ${goal ? `<p class="best">${goal}</p>` : ''}
      <p class="purse">${coins(data.coins)}</p>
      <div class="actions">
        <button class="primary" type="button">${data.coins > 0 ? 'もう1回' : '20問でコインをゲット'}</button>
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
  const again = () => playPop(exit, earn);
  $('.primary').onclick = again;
  $('.secondary').onclick = exit;
  const openedAt = performance.now();
  screen.onKey = (key) => {
    if (performance.now() - openedAt > 500 && (key === 'Enter' || key === ' ')) again();
  };
}
