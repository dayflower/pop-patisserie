import { t } from './i18n.ts';
import { addRank, everyone, PODIUM, RANKS, type Rank, type Table } from './ranking.ts';
import { load } from './storage.ts';
import { LEVELS, STAGE_KEYS, suikaTable, type Level, type Stage } from './suika.ts';
import { $, app, currentPlayer, data, playerLabel, roster, save, show } from './ui.ts';

const MEDALS = ['🥇', '🥈', '🥉'];

function when(time: number | null): string {
  if (time === null) return '';
  return new Date(time).toDateString() === new Date().toDateString() ? t.today : t.date(time);
}

/** Save a finished game's score and describe it for the result screen. */
export function rankResult(table: Table, score: number): { record: boolean; ranked: boolean; heading: string; goal: string; podium: string } {
  const before = data.tops[table];
  const { list, place } = addRank(before, score);
  data.tops[table] = list;
  save();
  const record = place === 0 && before.length > 0;
  const ranked = place >= 0 && place < PODIUM;
  // Never tell the player that a score missed the list, only how close the next place is.
  const gap = !ranked && before.length >= PODIUM ? before[PODIUM - 1].score - score : null;
  const goal = gap === null ? '' : gap === 0 ? t.samePlace(PODIUM) : t.toPlace(PODIUM, gap.toLocaleString());
  return {
    record,
    ranked,
    heading: record ? t.newBest : ranked ? t.ranked(place + 1) : t.finished,
    goal,
    podium: `
      <ol class="podium">
        ${MEDALS.map((medal, i) => {
          const rank: Rank | undefined = list[i];
          return `<li${i === place ? ' class="now"' : ''}><span>${medal}</span><b>${rank ? rank.score.toLocaleString() : '—'}</b><small>${i === place ? t.now : rank ? when(rank.t) : ''}</small></li>`;
        }).join('')}
      </ol>`,
  };
}

export function showRanking(exit: () => void): void {
  const me = { ...currentPlayer(), tops: data.tops };
  const players = roster.players.map((p) => (p.id === me.id ? me : { ...p, tops: load(p.id).tops }));
  let mode: 'pop' | 'quiz' | 'suika' = 'pop';
  let stage = data.suikaStage;
  let level = data.suikaLevel;
  let all = false;
  const tab = (key: string, label: string) => `<button data-tab="${key}" type="button">${label}</button>`;
  show(`
    <main class="ranking">
      <button class="quit" type="button">${t.back}</button>
      <h1>${t.ranking}</h1>
      <div class="tabs">${tab('pop', t.tabs.pop)}${tab('suika', t.tabs.suika)}${tab('quiz', t.tabs.quiz)}</div>
      <div class="tables">
        <div class="tabs">${STAGE_KEYS.map((s) => tab(s, t.stages[s])).join('')}</div>
        <div class="tabs">${LEVELS.map((l) => tab(l, t.levels[l])).join('')}</div>
      </div>
      ${players.length > 1 ? `<div class="tabs">${tab('mine', t.mine)}${tab('all', t.everyone)}</div>` : ''}
      <ol class="ranks"></ol>
    </main>`);
  const render = () => {
    const table = mode === 'suika' ? suikaTable(stage, level) : mode;
    $('.tables').hidden = mode !== 'suika';
    const rows = all ? everyone(players, table) : me.tops[table].map((r) => ({ ...r, player: me }));
    $('.ranks').innerHTML = Array.from({ length: RANKS }, (_, i) => {
      const row = rows[i];
      return `<li${all && row?.player === me ? ' class="mine"' : ''}>
        <span class="place">${MEDALS[i] ?? i + 1}</span>
        ${all ? `<span class="who">${row ? playerLabel(row.player) : ''}</span>` : ''}
        <b>${row ? row.score.toLocaleString() : '—'}</b>
        <small>${row ? when(row.t) : ''}</small>
      </li>`;
    }).join('');
    for (const button of app.querySelectorAll<HTMLElement>('[data-tab]')) {
      const key = button.dataset.tab;
      button.setAttribute('aria-pressed', String([mode, stage, level, all ? 'all' : 'mine'].includes(key!)));
    }
  };
  for (const button of app.querySelectorAll<HTMLElement>('[data-tab]')) {
    button.onclick = () => {
      const key = button.dataset.tab;
      if (key === 'pop' || key === 'quiz' || key === 'suika') mode = key;
      else if (STAGE_KEYS.includes(key as Stage)) stage = key as Stage;
      else if (LEVELS.includes(key as Level)) level = key as Level;
      else all = key === 'all';
      render();
    };
  }
  $('.quit').onclick = exit;
  render();
}
