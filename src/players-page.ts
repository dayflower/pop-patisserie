import { emptyPlayer, MAX_PLAYERS, NAME_LENGTH, type Player } from './storage.ts';
import { SWEETS } from './sweets.ts';
import { $, app, data, persist, playerLabel, selectPlayer, show, store } from './ui.ts';

/** Choose who is playing. */
export function showPlayers(exit: () => void): void {
  const again = () => showPlayers(exit);
  show(`
    <main class="players">
      <button class="quit" type="button">もどる</button>
      <h1>だれが あそぶ？</h1>
      <div class="people">
        ${store.players.map((p) => `<button class="person" type="button" aria-pressed="${p === data}">${playerLabel(p)}</button>`).join('')}
        ${store.players.length < MAX_PLAYERS ? '<button class="add" type="button">＋ ふやす</button>' : ''}
      </div>
      <button class="secondary rename" type="button">${data.name ? 'なまえを かえる' : 'なまえを つける'}</button>
    </main>`);
  app.querySelectorAll<HTMLElement>('.person').forEach((button, i) => {
    button.onclick = () => {
      selectPlayer(i);
      exit();
    };
  });
  const add = app.querySelector<HTMLElement>('.add');
  if (add) add.onclick = () => editPlayer(null, again, exit);
  $('.rename').onclick = () => editPlayer(data, again, again);
  $('.quit').onclick = exit;
}

/** Edit a player, or register a new one when `player` is null. */
function editPlayer(player: Player | null, cancel: () => void, done: () => void): void {
  const taken = new Set(store.players.filter((p) => p !== player).map((p) => p.icon));
  let icon = player?.icon ?? SWEETS.findIndex((_, i) => !taken.has(i));
  show(`
    <main class="players">
      <button class="quit" type="button">もどる</button>
      <form>
        <input type="text" aria-label="なまえ" placeholder="なまえ" maxlength="${NAME_LENGTH}" autocomplete="off" enterkeyhint="done">
        <div class="icons">
          ${SWEETS.map((s, i) => `<button type="button" aria-label="${s.name}"${taken.has(i) ? ' disabled' : ''}><img src="${s.src}" alt=""></button>`).join('')}
        </div>
        <button class="primary" type="submit">OK</button>
      </form>
    </main>`);
  const input = $<HTMLInputElement>('input');
  input.value = player?.name ?? '';
  const icons = [...app.querySelectorAll<HTMLElement>('.icons button')];
  const mark = () => icons.forEach((b, i) => b.setAttribute('aria-pressed', String(i === icon)));
  icons.forEach((button, i) => {
    button.onclick = () => {
      icon = i;
      mark();
    };
  });
  mark();
  $('form').onsubmit = (e) => {
    e.preventDefault();
    // An IME can go past maxlength while composing.
    const name = [...input.value.trim()].slice(0, NAME_LENGTH).join('');
    if (!name) {
      input.focus();
      return;
    }
    if (player) {
      Object.assign(player, { name, icon });
      persist();
    } else {
      store.players.push(emptyPlayer(name, icon));
      selectPlayer(store.players.length - 1);
    }
    done();
  };
  $('.quit').onclick = cancel;
}
