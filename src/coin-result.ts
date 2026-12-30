import { t } from './i18n.ts';
import { showPainting } from './picture-pages.ts';
import { dotsFor, paint, type Play } from './pictures.ts';
import { rankResult } from './ranking-page.ts';
import type { Table } from './ranking.ts';
import { $, countUp, data, front, PARTY, renewGround, save, screen, show, sound } from './ui.ts';

/** What a game of two people ends with: nothing to compare, so only a heading. */
const plainResult = (heading: string) => ({ record: false, ranked: true, heading, goal: '', podium: '' });

/**
 * Result of a game that costs coins, followed by its dots. `table` is where the score goes, or a heading if there is none.
 * `again` leads to where coins are won when fewer than `cost` are left.
 */
export function showCoinResult(table: Table | { heading: string }, score: number, best: string, play: Play, cost: number, again: () => void, exit: () => void): void {
  renewGround();
  // Saved together with the score, before any button can be missed.
  const painting = paint(data.album, dotsFor(play));
  const { record, ranked, heading, goal, podium } = typeof table === 'string' ? rankResult(table, score) : plainResult(table.heading);
  save();
  show(`
    <main class="result">
      <h2>${heading}</h2>
      ${podium ? '<p class="total">0</p>' : ''}
      ${best ? `<p class="best">${best}</p>` : ''}
      ${goal ? `<p class="best">${goal}</p>` : ''}
      ${podium}
      <div class="actions">
        <button class="primary" type="button">${t.toDots}</button>
      </div>
    </main>`);
  sound.finish();
  const stopCount = podium ? countUp($('.total'), 0, score, 900) : () => {};
  const party = window.setTimeout(() => {
    front.burst(innerWidth / 2, innerHeight * 0.4, PARTY, record ? 260 : ranked ? 190 : 120, record ? 1700 : ranked ? 1400 : 1100);
    if (record) sound.fever();
  }, 900);
  screen.leave = () => {
    stopCount();
    clearTimeout(party);
  };
  const next = () => showPainting(painting, cost, again, exit);
  $('.primary').onclick = next;
  const openedAt = performance.now();
  screen.onKey = (key) => {
    if (performance.now() - openedAt > 500 && (key === 'Enter' || key === ' ')) next();
  };
}
