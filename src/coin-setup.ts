// Screen before the games that cost coins and come in several kinds.
import { t } from './i18n.ts';
import { $, app, coins, data, save, screen, show } from './ui.ts';

export interface Choice {
  keys: readonly string[];
  labels: Record<string, string>;
  current: () => string;
  choose: (key: string) => void;
}

export interface Setup {
  title: string;
  /** Left out when a demo shows the rules. */
  rule?: string;
  choices: Choice[];
  /** One line about the current choice. */
  help: () => string;
  /** Picture of the current choice. */
  preview?: () => string;
  /** Plays in the element, above the choices, and returns how to stop it. */
  demo?: (el: HTMLElement) => () => void;
  cost: number;
  start: () => void;
  exit: () => void;
}

export function showSetup({ title, rule, choices, help, preview, demo, cost, start, exit }: Setup): void {
  show(`
    <main class="setup${demo ? ' with-demo' : ''}">
      <button class="quit" type="button">${t.back}</button>
      <h1>${title}</h1>
      ${rule ? `<p>${rule}</p>` : ''}
      ${demo ? '<div class="demo"></div>' : ''}
      <div class="tables">
        ${choices.map(({ keys, labels }) => `<div class="tabs">${keys.map((key) => `<button type="button">${labels[key]}</button>`).join('')}</div>`).join('')}
      </div>
      <p class="level-help" aria-live="polite"></p>
      ${preview ? '<div class="preview"></div>' : ''}
      <button class="primary" type="button">${t.start}</button>
      <p class="purse">${coins(data.coins)}<small>${t.startCost(cost)}</small></p>
    </main>`);
  const groups = [...app.querySelectorAll('.tabs')].map((el) => [...el.querySelectorAll('button')]);
  const render = () => {
    if (preview) $('.preview').innerHTML = preview();
    $('.level-help').textContent = help();
    choices.forEach(({ keys, current }, g) => keys.forEach((key, i) => groups[g][i].setAttribute('aria-pressed', String(key === current()))));
  };
  choices.forEach(({ keys, choose }, g) => keys.forEach((key, i) => {
    groups[g][i].onclick = () => {
      choose(key);
      save();
      render();
    };
  }));
  $('.quit').onclick = exit;
  $('.primary').onclick = start;
  screen.onKey = (key) => {
    if (key === 'Enter' || key === ' ') start();
  };
  render();
  if (demo) screen.leave = demo($('.demo'));
}
