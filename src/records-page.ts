import { editBackup } from './backup-panel.ts';
import { activity, factSpeeds, speedChange, speedPoints, type Point, type Speed } from './records.ts';
import { factKey } from './game.ts';
import { showLandSeries } from './land-mode.ts';
import { playerName, t } from './i18n.ts';
import { editPasscode } from './passcode-page.ts';
import { addPlayer, emptySave, load, NAME_LENGTH, removePlayer, save as store, saveRoster, type Player, type Save } from './storage.ts';
import { SWEETS } from './sweets.ts';
import { $, data, escapeHtml, roster, save, screen, show, switchPlayer } from './ui.ts';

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

/** Progress of any player. The current one's is kept in memory, so that nothing overwrites it. */
const progressOf = (id: number): Save => (id === roster.current ? data : load(id));

/** Choose whose records to see, and add, rename, reset and remove players. `view` shows the records of a player. */
function editPlayers(host: HTMLElement, view: (player: Player) => void): void {
  /** Only looked at here: who is playing stays the same. */
  let viewed = roster.current;
  const showViewed = () => view(roster.players.find((p) => p.id === viewed)!);
  /** `erased` is the player whose records have just been erased. */
  const draw = (erased?: number) => {
    const several = roster.players.length > 1;
    host.innerHTML = `
      <ul>${roster.players.map((p) => `<li${several && p.id === viewed ? ' class="viewed"' : ''}>
        ${several ? `<input type="radio" name="viewed" aria-label="${t.recordsOf(escapeHtml(playerName(p)))}"${p.id === viewed ? ' checked' : ''}>` : ''}
        <button class="portrait" type="button" aria-label="${t.changeIcon(escapeHtml(playerName(p)))}"><img src="${SWEETS[p.icon % SWEETS.length].src}" alt=""></button>
        <input type="text" value="${escapeHtml(playerName(p))}" maxlength="${NAME_LENGTH}" aria-label="${t.name}" autocomplete="off">
        <span class="erasers">
          ${several ? `<button class="remove" type="button" aria-label="${t.removePlayer(escapeHtml(playerName(p)))}">${t.remove}</button>` : ''}
          <button class="reset" type="button" aria-label="${t.eraseOf(escapeHtml(playerName(p)))}">${t.erase}</button>
        </span>
        ${p.id === erased ? `<strong role="status">${t.erased}</strong>` : ''}
      </li>`).join('')}</ul>
      <button class="add" type="button">${t.addPlayer}</button>`;
    host.querySelectorAll('li').forEach((row, i) => {
      const player = roster.players[i];
      const radio = row.querySelector<HTMLInputElement>('[type=radio]');
      if (radio) radio.onchange = () => {
        viewed = player.id;
        host.querySelectorAll('li').forEach((el) => el.classList.toggle('viewed', el === row));
        showViewed();
      };
      const input = row.querySelector<HTMLInputElement>('[type=text]')!;
      input.onchange = () => {
        player.name = input.value.trim() || player.name;
        input.value = playerName(player);
        saveRoster(roster);
        if (player.id === viewed) showViewed();
      };
      row.querySelector<HTMLButtonElement>('.portrait')!.onclick = () => {
        player.icon = (player.icon + 1) % SWEETS.length;
        row.querySelector('img')!.src = SWEETS[player.icon].src;
        input.onchange!(new Event('change'));
      };
      const confirm = (warning: string, label: string, act: () => void) => {
        row.innerHTML = `<p><strong>${warning}</strong></p>
          <button class="do-erase" type="button">${label}</button> <button class="keep" type="button">${t.quit}</button>`;
        row.querySelector<HTMLButtonElement>('.do-erase')!.onclick = act;
        row.querySelector<HTMLButtonElement>('.keep')!.onclick = () => draw();
      };
      row.querySelector<HTMLButtonElement>('.reset')!.onclick = () => confirm(t.eraseWarning(escapeHtml(playerName(player))), t.erase, () => {
        if (player.id === roster.current) {
          Object.assign(data, emptySave(), { muted: data.muted });
          save();
        } else store(player.id, emptySave());
        draw(player.id);
        if (player.id === viewed) showViewed();
      });
      const remove = row.querySelector<HTMLButtonElement>('.remove');
      if (remove) remove.onclick = () => confirm(t.removeWarning(escapeHtml(playerName(player))), t.remove, () => {
        const wasCurrent = player.id === roster.current;
        removePlayer(roster, player.id);
        if (wasCurrent) switchPlayer(roster.current);
        if (player.id === viewed) {
          viewed = roster.current;
          showViewed();
        }
        draw();
      });
    });
    host.querySelector<HTMLButtonElement>('.add')!.onclick = () => {
      addPlayer(roster, SWEETS.length);
      draw();
      host.querySelector<HTMLInputElement>('li:last-child [type=text]')!.select();
    };
  };
  draw();
  showViewed();
}

/** Fill `host` with the records of one player. Returns a function that fits the chart to a new width. */
function drawReport(host: HTMLElement, player: Player): () => void {
  const { log, stats, popStats } = progressOf(player.id);
  const all = speedPoints(log);
  const points = all.slice(-SHOWN_ROUNDS);
  const speeds = factSpeeds(stats, popStats);
  const slow = Object.keys(speeds).filter((k) => speeds[k] === 'slow').map((k) => k.replace('x', '×'));
  const recent = activity(log);
  host.innerHTML = `
      <h2 class="whose"><img src="${SWEETS[player.icon % SWEETS.length].src}" alt=""><span>${t.recordsOf(escapeHtml(playerName(player)))}</span></h2>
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
      </section>`;
  const chart = host.querySelector<HTMLElement>('.chart');
  const redraw = () => {
    if (chart) drawChart(chart, points);
  };
  redraw();
  return redraw;
}

/**
 * `imported` when the progress on this page has just come from a file. `passcodeMessage` is set, maybe empty, when
 * coming back from choosing a passcode.
 */
export function showRecords(exit: () => void, imported = false, passcodeMessage?: string): void {
  show(`
    <main class="records">
      <header><button class="back" type="button">${t.back}</button><h1>${t.parents}</h1></header>
      <section>
        <h2>${t.series}</h2>
        <p>${t.seriesHelp}</p>
        <button class="to-series" type="button">${t.startSeries}</button>
      </section>
      <section>
        <h2>${t.players}</h2>
        <div class="roster"></div>
        <details><summary>${t.help}</summary><p class="caption">${t.playersHelp}</p><p class="caption">${t.eraseHelp}</p></details>
      </section>
      <div class="report"></div>
      <section>
        <h2>${t.passcode}</h2>
        <div class="lock"></div>
      </section>
      <section>
        <h2>${t.backup}</h2>
        <div class="backup"></div>
        <details><summary>${t.help}</summary><p class="caption">${t.backupHelp}</p></details>
      </section>
    </main>`);
  let fitChart = () => {};
  const onResize = () => fitChart();
  addEventListener('resize', onResize);
  screen.leave = () => removeEventListener('resize', onResize);
  $('.back').onclick = exit;
  $('.to-series').onclick = () => showLandSeries(() => showRecords(exit));
  editPlayers($('.roster'), (player) => {
    fitChart = drawReport($('.report'), player);
  });
  editPasscode($('.lock'), (message) => showRecords(exit, false, message), passcodeMessage);
  editBackup($('.backup'), progressOf, () => showRecords(exit, true), imported);
}
