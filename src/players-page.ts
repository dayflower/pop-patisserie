import { t } from './i18n.ts';
import { app, playerLabel, roster, show, switchPlayer } from './ui.ts';

/** Choose who is playing. Players are added and removed on the page for parents. */
export function showPlayers(exit: () => void): void {
  show(`
    <main class="players">
      <h1>${t.whoPlays}</h1>
      <div class="cards">
        ${roster.players.map((p) => `<button type="button" aria-pressed="${p.id === roster.current}">${playerLabel(p)}</button>`).join('')}
      </div>
    </main>`);
  app.querySelectorAll<HTMLButtonElement>('.players .cards button').forEach((card, i) => {
    card.onclick = () => {
      switchPlayer(roster.players[i].id);
      exit();
    };
  });
}
