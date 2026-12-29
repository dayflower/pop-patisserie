import { addRank, everyone, PODIUM, RANKS, type Rank } from './ranking.ts';
import type { Mode } from './records.ts';
import { load } from './storage.ts';
import { $, app, currentPlayer, data, playerLabel, roster, save, show } from './ui.ts';

const MEDALS = ['🥇', '🥈', '🥉'];

function when(t: number | null): string {
  if (t === null) return '';
  const date = new Date(t);
  return date.toDateString() === new Date().toDateString() ? 'きょう' : date.toLocaleDateString('ja-JP', { month: 'numeric', day: 'numeric' });
}

/** Save a finished game's score and describe it for the result screen. */
export function rankResult(mode: Mode, score: number): { record: boolean; ranked: boolean; heading: string; goal: string; podium: string } {
  const before = data.tops[mode];
  const { list, place } = addRank(before, score);
  data.tops[mode] = list;
  save();
  const record = place === 0 && before.length > 0;
  const ranked = place >= 0 && place < PODIUM;
  // Never tell the player that a score missed the list, only how close the next place is.
  const gap = !ranked && before.length >= PODIUM ? before[PODIUM - 1].score - score : null;
  const goal = gap === null ? '' : gap === 0 ? `${PODIUM}位と おなじ！` : `${PODIUM}位まで あと ${gap.toLocaleString()}`;
  return {
    record,
    ranked,
    heading: record ? '自己ベスト更新！' : ranked ? `${place + 1}位に ランクイン！` : 'できあがり！',
    goal,
    podium: `
      <ol class="podium">
        ${MEDALS.map((medal, i) => {
          const rank: Rank | undefined = list[i];
          return `<li${i === place ? ' class="now"' : ''}><span>${medal}</span><b>${rank ? rank.score.toLocaleString() : '—'}</b><small>${i === place ? 'いま' : rank ? when(rank.t) : ''}</small></li>`;
        }).join('')}
      </ol>`,
  };
}

export function showRanking(exit: () => void): void {
  const me = { ...currentPlayer(), tops: data.tops };
  const players = roster.players.map((p) => (p.id === me.id ? me : { ...p, tops: load(p.id).tops }));
  let mode: Mode = 'pop';
  let all = false;
  const tab = (key: string, label: string) => `<button data-tab="${key}" type="button">${label}</button>`;
  show(`
    <main class="ranking">
      <button class="quit" type="button">もどる</button>
      <h1>ランキング</h1>
      <div class="tabs">${tab('pop', 'はじけるパティスリー')}${tab('quiz', '20問アタック')}</div>
      ${players.length > 1 ? `<div class="tabs">${tab('mine', 'じぶん')}${tab('all', 'みんな')}</div>` : ''}
      <ol class="ranks"></ol>
    </main>`);
  const render = () => {
    const rows = all ? everyone(players, mode) : me.tops[mode].map((r) => ({ ...r, player: me }));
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
      button.setAttribute('aria-pressed', String(key === mode || key === (all ? 'all' : 'mine')));
    }
  };
  for (const button of app.querySelectorAll<HTMLElement>('[data-tab]')) {
    button.onclick = () => {
      const key = button.dataset.tab;
      if (key === 'pop' || key === 'quiz') mode = key;
      else all = key === 'all';
      render();
    };
  }
  $('.quit').onclick = exit;
  render();
}
