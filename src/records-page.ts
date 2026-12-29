import { activity, factSpeeds, speedChange, speedPoints, type Point, type Speed } from './records.ts';
import { factKey } from './game.ts';
import { playerName, t } from './i18n.ts';
import { addPlayer, emptySave, NAME_LENGTH, removePlayer, saveRoster } from './storage.ts';
import { SWEETS } from './sweets.ts';
import { $, app, currentPlayer, data, escapeHtml, playerLabel, roster, save, screen, show, switchPlayer } from './ui.ts';

const SHOWN_ROUNDS = 30;
const seconds = (ms: number) => (ms / 1000).toFixed(1);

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
    <svg width="${w}" height="${h}" role="img" aria-label="${t.chartLabel}">
      ${ticks.map((s) => `<line x1="${pad.left}" x2="${w - pad.right}" y1="${y(s)}" y2="${y(s)}" class="grid"/><text x="${pad.left - 8}" y="${y(s) + 4}" text-anchor="end">${s}</text>`).join('')}
      <text x="${x(0)}" y="${h - 6}" text-anchor="${last ? 'start' : 'middle'}">${t.date(points[0].t)}</text>
      ${last ? `<text x="${x(last)}" y="${h - 6}" text-anchor="end">${t.date(end.t)}</text>` : ''}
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
    tip.textContent = `${t.date(points[i].t)}　${t.seconds(seconds(points[i].ms))}`;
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
    return `<p class="lead">${points.length ? t.firstRecord : t.noRecord}</p>
      <p>${t.speedLater}</p>`;
  }
  const { before, after, tentative } = change;
  // Ordinary round-to-round variation is not worth calling progress or decline.
  const verdict = after < before * 0.9 ? t.faster : after > before * 1.1 ? t.slower : t.steady;
  return `<p class="lead">${t.change(seconds(before), seconds(after))}</p>
    <p>${verdict} ${tentative ? t.tentative : t.compared}</p>`;
}

function grid(speeds: Record<string, Speed>): string {
  const n = [2, 3, 4, 5, 6, 7, 8, 9];
  return `<table class="facts">
    <tr><th></th>${n.map((b) => `<th scope="col">${b}</th>`).join('')}</tr>
    ${n.map((a) => `<tr><th scope="row">${a}</th>${n.map((b) => {
      const speed = speeds[factKey(a, b)];
      return `<td class="${speed}" title="${a}×${b}=${a * b}　${t.speed[speed]}">${a * b}</td>`;
    }).join('')}</tr>`).join('')}
  </table>`;
}

/** Add, rename and remove players. `reload` redraws the page when the current player is gone. */
function editPlayers(host: HTMLElement, reload: () => void): void {
  const draw = () => {
    host.innerHTML = `
      <ul>${roster.players.map((p) => `<li>
        <button class="icon" type="button" aria-label="${t.changeIcon(escapeHtml(playerName(p)))}"><img src="${SWEETS[p.icon % SWEETS.length].src}" alt=""></button>
        <input type="text" value="${escapeHtml(playerName(p))}" maxlength="${NAME_LENGTH}" aria-label="${t.name}" autocomplete="off">
        ${roster.players.length > 1 ? `<button class="remove" type="button" aria-label="${t.removePlayer(escapeHtml(playerName(p)))}">${t.remove}</button>` : ''}
      </li>`).join('')}</ul>
      <button class="add" type="button">${t.addPlayer}</button>`;
    host.querySelectorAll('li').forEach((row, i) => {
      const player = roster.players[i];
      const input = row.querySelector('input')!;
      input.onchange = () => {
        player.name = input.value.trim() || player.name;
        input.value = playerName(player);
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
        row.innerHTML = `<p><strong>${t.removeWarning(escapeHtml(playerName(player)))}</strong></p>
          <button class="do-erase" type="button">${t.remove}</button> <button class="keep" type="button">${t.quit}</button>`;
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
      <header><button class="back" type="button">${t.back}</button><h1>${t.parents}</h1></header>
      <p class="whose">${playerLabel(currentPlayer())}</p>
      <section>
        <h2>${t.recallSpeed}</h2>
        ${headline(all)}
        ${points.length ? `<p class="caption">${t.chartCaption}${all.length > SHOWN_ROUNDS ? t.latestRounds(SHOWN_ROUNDS) : ''}</p>
        <div class="chart"></div>
        <details><summary>${t.asNumbers}</summary><table class="rounds"><tr><th>${t.dateColumn}</th><th>${t.perQuestion}</th></tr>
          ${[...points].reverse().map((p) => `<tr><td>${t.date(p.t)}</td><td>${t.seconds(seconds(p.ms))}</td></tr>`).join('')}</table></details>` : ''}
      </section>
      <section>
        <h2>${t.factSpeed}</h2>
        <p>${slow.length ? t.slowFacts(slow) : t.noSlowFacts}</p>
        <p class="legend">${(['fast', 'usual', 'slow', 'unknown'] as Speed[]).map((s) => `<span><i class="${s}"></i>${t.speed[s]}</span>`).join('')}</p>
        ${grid(speeds)}
        <p class="caption">${t.factCaption}</p>
      </section>
      <section>
        <h2>${t.twoWeeks}</h2>
        <dl><div><dt>${t.daysPlayed}</dt><dd>${t.days(recent.days)}</dd></div><div><dt>${t.gamesPlayed}</dt><dd>${t.games(recent.games)}</dd></div><div><dt>${t.correctAnswers}</dt><dd>${t.answers(recent.answers.toLocaleString())}</dd></div></dl>
      </section>
      <section>
        <h2>${t.players}</h2>
        <p>${t.playersHelp}</p>
        <div class="roster"></div>
      </section>
      <section>
        <h2>${t.erase}</h2>
        <p>${t.eraseHelp}</p>
        <div class="erase"><button class="ask-erase" type="button">${t.erase}</button></div>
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
    $('.erase').innerHTML = `<p><strong>${t.eraseWarning}</strong></p>
      <button class="do-erase" type="button">${t.eraseAll}</button> <button class="keep" type="button">${t.quit}</button>`;
    $('.erase .do-erase').onclick = () => {
      Object.assign(data, emptySave(), { muted: data.muted });
      save();
      showRecords(exit);
    };
    $('.erase .keep').onclick = () => {
      $('.erase').innerHTML = `<button class="ask-erase" type="button">${t.erase}</button>`;
      $('.ask-erase').onclick = askErase;
    };
  };
  $('.ask-erase').onclick = askErase;
}
