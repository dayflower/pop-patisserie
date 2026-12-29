import { t } from './i18n.ts';
import { rankResult } from './ranking-page.ts';
import type { Table } from './ranking.ts';
import { $, coins, countUp, data, front, PARTY, screen, show, sound } from './ui.ts';

/** Result of a game that costs a coin. `again` leads to where coins are won when there are none left. */
export function showCoinResult(table: Table, score: number, best: string, again: () => void, exit: () => void): void {
  const { record, ranked, heading, goal, podium } = rankResult(table, score);
  show(`
    <main class="result">
      <h2>${heading}</h2>
      <p class="total">0</p>
      ${best ? `<p class="best">${best}</p>` : ''}
      ${goal ? `<p class="best">${goal}</p>` : ''}
      ${podium}
      <p class="purse">${coins(data.coins)}</p>
      <div class="actions">
        <button class="primary" type="button">${data.coins > 0 ? t.again : t.earnCoins}</button>
        <button class="secondary" type="button">${t.exit}</button>
      </div>
    </main>`);
  sound.finish();
  const stopCount = countUp($('.total'), 0, score, 900);
  const party = window.setTimeout(() => {
    front.burst(innerWidth / 2, innerHeight * 0.4, PARTY, record ? 260 : ranked ? 190 : 120, record ? 1700 : ranked ? 1400 : 1100);
    if (record) sound.fever();
  }, 900);
  screen.leave = () => {
    stopCount();
    clearTimeout(party);
  };
  $('.primary').onclick = again;
  $('.secondary').onclick = exit;
  const openedAt = performance.now();
  screen.onKey = (key) => {
    if (performance.now() - openedAt > 500 && (key === 'Enter' || key === ' ')) again();
  };
}
