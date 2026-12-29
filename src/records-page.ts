import { activity, factSpeeds, speedChange, speedPoints, type Point, type Speed } from './records.ts';
import { factKey } from './game.ts';
import { addPlayer, emptySave, NAME_LENGTH, removePlayer, saveRoster } from './storage.ts';
import { SWEETS } from './sweets.ts';
import { $, app, currentPlayer, data, escapeHtml, playerLabel, roster, save, screen, show, switchPlayer } from './ui.ts';

const SHOWN_ROUNDS = 30;
const SPEED_LABEL: Record<Speed, string> = { fast: 'はやい', usual: 'ふつう', slow: 'ゆっくり', unknown: '記録なし' };
const seconds = (ms: number) => (ms / 1000).toFixed(1);
const day = (t: number) => new Date(t).toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' });

/** Seconds per answer for each 20-question round. */
function drawChart(host: HTMLElement, points: Point[]): void {
  const w = host.clientWidth;
  const h = 220;
  const pad = { left: 34, right: 44, top: 16, bottom: 28 };
  const max = Math.max(...points.map((p) => p.ms)) / 1000;
  const step = [0.5, 1, 2, 5, 10, 20].find((s) => max / s <= 4) ?? 50;
  const top = Math.ceil(max / step) * step;
  const x = (i: number) => pad.left + (points.length === 1 ? 0.5 : i / (points.length - 1)) * (w - pad.left - pad.right);
  const y = (sec: number) => h - pad.bottom - (sec / top) * (h - pad.top - pad.bottom);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);
  const last = points.length - 1;
  const end = points[last];
  host.innerHTML = `
    <svg width="${w}" height="${h}" role="img" aria-label="20問アタックの1問あたりの秒数。値は下の表にあります">
      ${ticks.map((t) => `<line x1="${pad.left}" x2="${w - pad.right}" y1="${y(t)}" y2="${y(t)}" class="grid"/><text x="${pad.left - 8}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
      <text x="${x(0)}" y="${h - 6}" text-anchor="${last ? 'start' : 'middle'}">${day(points[0].t)}</text>
      ${last ? `<text x="${x(last)}" y="${h - 6}" text-anchor="end">${day(end.t)}</text>` : ''}
      <line class="cross" y1="${pad.top}" y2="${h - pad.bottom}" visibility="hidden"/>
      <polyline points="${points.map((p, i) => `${x(i)},${y(p.ms / 1000)}`).join(' ')}"/>
      ${points.map((p, i) => `<circle cx="${x(i)}" cy="${y(p.ms / 1000)}" r="4.5"/>`).join('')}
      <text class="value" x="${x(last) + 9}" y="${y(end.ms / 1000) + 5}">${seconds(end.ms)}</text>
    </svg>
    <div class="tip" hidden></div>`;
  const svg = host.querySelector('svg')!;
  const cross = host.querySelector<SVGLineElement>('.cross')!;
  const tip = host.querySelector<HTMLElement>('.tip')!;
  const inspect = (e: PointerEvent) => {
    const px = e.clientX - svg.getBoundingClientRect().x;
    const i = points.reduce((best, _, k) => (Math.abs(x(k) - px) < Math.abs(x(best) - px) ? k : best), 0);
    cross.setAttribute('x1', String(x(i)));
    cross.setAttribute('x2', String(x(i)));
    cross.setAttribute('visibility', 'visible');
    tip.hidden = false;
    tip.textContent = `${day(points[i].t)}　${seconds(points[i].ms)}秒`;
    tip.style.left = `${Math.min(w - 70, Math.max(70, x(i)))}px`;
  };
  svg.addEventListener('pointermove', inspect);
  svg.addEventListener('pointerdown', inspect);
  svg.addEventListener('pointerleave', () => {
    cross.setAttribute('visibility', 'hidden');
    tip.hidden = true;
  });
}

function headline(points: Point[]): string {
  const change = speedChange(points);
  if (!change) {
    return `<p class="lead">${points.length ? '最初の記録がとれました。' : 'まだ記録がありません。'}</p>
      <p>「20問アタック」を遊ぶたびに、速さの変化がここに出ます。</p>`;
  }
  const { before, after, tentative } = change;
  // Ordinary round-to-round variation is not worth calling progress or decline.
  const verdict = after < before * 0.9 ? '速くなっています' : after > before * 1.1 ? '前よりゆっくりです' : 'ほぼ変わっていません';
  return `<p class="lead">1問 ${seconds(before)}秒 → <strong>${seconds(after)}秒</strong></p>
    <p>${verdict}。${tentative ? '回数が少ないので、まだ目安です（6回以上で、最初と最近の3回ずつを比べます）。' : '最初の3回と最近の3回を比べています。'}</p>`;
}

function grid(speeds: Record<string, Speed>): string {
  const n = [2, 3, 4, 5, 6, 7, 8, 9];
  return `<table class="facts">
    <tr><th></th>${n.map((b) => `<th scope="col">${b}</th>`).join('')}</tr>
    ${n.map((a) => `<tr><th scope="row">${a}</th>${n.map((b) => {
      const speed = speeds[factKey(a, b)];
      return `<td class="${speed}" title="${a}×${b}=${a * b}　${SPEED_LABEL[speed]}">${a * b}</td>`;
    }).join('')}</tr>`).join('')}
  </table>`;
}

/** Add, rename and remove players. `reload` redraws the page when the current player is gone. */
function editPlayers(host: HTMLElement, reload: () => void): void {
  const draw = () => {
    host.innerHTML = `
      <ul>${roster.players.map((p) => `<li>
        <button class="icon" type="button" aria-label="${escapeHtml(p.name)}の絵をかえる"><img src="${SWEETS[p.icon % SWEETS.length].src}" alt=""></button>
        <input type="text" value="${escapeHtml(p.name)}" maxlength="${NAME_LENGTH}" aria-label="名前" autocomplete="off">
        ${roster.players.length > 1 ? `<button class="remove" type="button" aria-label="${escapeHtml(p.name)}を消す">消す</button>` : ''}
      </li>`).join('')}</ul>
      <button class="add" type="button">遊ぶ人をふやす</button>`;
    host.querySelectorAll('li').forEach((row, i) => {
      const player = roster.players[i];
      const input = row.querySelector('input')!;
      input.onchange = () => {
        player.name = input.value.trim() || player.name;
        input.value = player.name;
        saveRoster(roster);
        app.querySelectorAll('.whose').forEach((el) => { el.innerHTML = playerLabel(currentPlayer()); });
      };
      row.querySelector<HTMLButtonElement>('.icon')!.onclick = () => {
        player.icon = (player.icon + 1) % SWEETS.length;
        row.querySelector('img')!.src = SWEETS[player.icon].src;
        input.onchange!(new Event('change'));
      };
      const remove = row.querySelector<HTMLButtonElement>('.remove');
      if (remove) remove.onclick = () => {
        row.innerHTML = `<p><strong>${escapeHtml(player.name)}の記録とコインも消えます。元には戻せません。</strong></p>
          <button class="do-erase" type="button">消す</button> <button class="keep" type="button">やめる</button>`;
        row.querySelector<HTMLButtonElement>('.keep')!.onclick = draw;
        row.querySelector<HTMLButtonElement>('.do-erase')!.onclick = () => {
          const wasCurrent = player.id === roster.current;
          removePlayer(roster, player.id);
          if (wasCurrent) {
            switchPlayer(roster.current);
            reload();
          } else draw();
        };
      };
    });
    host.querySelector<HTMLButtonElement>('.add')!.onclick = () => {
      addPlayer(roster, SWEETS.length);
      draw();
      host.querySelector<HTMLInputElement>('li:last-child input')!.select();
    };
  };
  draw();
}

export function showRecords(exit: () => void): void {
  const all = speedPoints(data.log);
  const points = all.slice(-SHOWN_ROUNDS);
  const speeds = factSpeeds(data.stats, data.popStats);
  const slow = Object.keys(speeds).filter((k) => speeds[k] === 'slow').map((k) => k.replace('x', '×'));
  const recent = activity(data.log);
  show(`
    <main class="records">
      <header><button class="back" type="button">もどる</button><h1>おうちの人へ</h1></header>
      <p class="whose">${playerLabel(currentPlayer())}</p>
      <section>
        <h2>思い出す速さ</h2>
        ${headline(all)}
        ${points.length ? `<p class="caption">20問アタックの、1問あたりの秒数${all.length > SHOWN_ROUNDS ? `（最近${SHOWN_ROUNDS}回）` : ''}</p>
        <div class="chart"></div>
        <details><summary>数字で見る</summary><table class="rounds"><tr><th>日付</th><th>1問あたり</th></tr>
          ${[...points].reverse().map((p) => `<tr><td>${day(p.t)}</td><td>${seconds(p.ms)}秒</td></tr>`).join('')}</table></details>` : ''}
      </section>
      <section>
        <h2>式ごとの速さ</h2>
        <p>${slow.length ? `まだゆっくりな式: <strong>${slow.join('、')}</strong>` : 'ゆっくりな式は、記録がたまるとここに出ます。'}</p>
        <p class="legend">${(['fast', 'usual', 'slow', 'unknown'] as Speed[]).map((s) => `<span><i class="${s}"></i>${SPEED_LABEL[s]}</span>`).join('')}</p>
        ${grid(speeds)}
        <p class="caption">本人のふだんの速さと比べた色です。全体が速くなっても「ゆっくり」は残ります。</p>
      </section>
      <section>
        <h2>最近2週間</h2>
        <dl><div><dt>遊んだ日</dt><dd>${recent.days}日</dd></div><div><dt>遊んだ回数</dt><dd>${recent.games}回</dd></div><div><dt>正解した数</dt><dd>${recent.answers.toLocaleString()}問</dd></div></dl>
      </section>
      <section>
        <h2>遊ぶ人</h2>
        <p>記録、ランキング、コインは一人ずつ別々です。2人以上になると、タイトル画面の左上で切り替えられます。このページに出るのは、いま選んでいる人の記録です。</p>
        <div class="roster"></div>
      </section>
      <section>
        <h2>記録を消す</h2>
        <p>いま選んでいる人の速さの記録、ランキング、コインを全部消して、最初の状態（コイン3枚）に戻します。大人が試したあと、お子さんに渡す前に使ってください。</p>
        <div class="erase"><button class="ask-erase" type="button">記録を消す</button></div>
      </section>
    </main>`);
  const chart = app.querySelector<HTMLElement>('.chart');
  const redraw = () => chart && drawChart(chart, points);
  redraw();
  addEventListener('resize', redraw);
  screen.leave = () => removeEventListener('resize', redraw);
  $('.back').onclick = exit;
  editPlayers($('.roster'), () => showRecords(exit));
  const askErase = () => {
    $('.erase').innerHTML = `<p><strong>本当に消しますか？ 元には戻せません。</strong></p>
      <button class="do-erase" type="button">全部消す</button> <button class="keep" type="button">やめる</button>`;
    $('.erase .do-erase').onclick = () => {
      Object.assign(data, emptySave(), { muted: data.muted });
      save();
      showRecords(exit);
    };
    $('.erase .keep').onclick = () => {
      $('.erase').innerHTML = '<button class="ask-erase" type="button">記録を消す</button>';
      $('.ask-erase').onclick = askErase;
    };
  };
  $('.ask-erase').onclick = askErase;
}
