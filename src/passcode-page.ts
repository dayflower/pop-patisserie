import { t } from './i18n.ts';
import { CODE_LENGTH, COLUMNS, newLock, sameCode, settle, shuffled, tryCode } from './passcode.ts';
import { loadLock, removeLock, saveLock } from './storage.ts';
import { $, app, screen, shake, show } from './ui.ts';

/** Show all emoji in a new order. `picked` gets each full code and returns what to say before the next try, if the screen stays. */
function showBoard(title: string, lead: string, quit: () => void, picked: (code: string[]) => string | void, message = ''): void {
  show(`
    <main class="setup passcode">
      <button class="quit" type="button">${t.back}</button>
      <div class="entry">
        <h1>${title}</h1>
        <p>${lead}</p>
        <div class="slots" role="img">${'<span></span>'.repeat(CODE_LENGTH)}</div>
        <p class="message" role="status">${message}</p>
        <button class="undo" type="button">${t.undoOne}</button>
      </div>
      <div class="board">${shuffled().map((emoji, i) =>
        `<button type="button" data-emoji="${emoji}" aria-label="${t.emojiAt(emoji, Math.floor(i / COLUMNS) + 1, (i % COLUMNS) + 1)}">${emoji}</button>`).join('')}</div>
    </main>`);
  const code: string[] = [];
  const slots = $('.slots');
  const undo = $<HTMLButtonElement>('.undo');
  const draw = () => {
    // Only how many, as a child may be watching.
    [...slots.children].forEach((slot, i) => slot.classList.toggle('filled', i < code.length));
    slots.setAttribute('aria-label', t.picked(code.length, CODE_LENGTH));
    undo.disabled = !code.length;
  };
  const removeLast = () => {
    code.pop();
    draw();
  };
  const cells = [...app.querySelectorAll<HTMLButtonElement>('.board button')];
  for (const cell of cells) {
    cell.onclick = () => {
      code.push(cell.dataset.emoji!);
      $('.message').textContent = '';
      draw();
      if (code.length < CODE_LENGTH) return;
      const answer = picked(code.splice(0));
      if (!answer) return;
      draw();
      $('.message').textContent = answer;
      shake(slots, 8);
    };
  }
  undo.onclick = removeLast;
  $('.quit').onclick = quit;
  screen.onKey = (key) => {
    if (key === 'Backspace') removeLast();
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -COLUMNS, ArrowDown: COLUMNS }[key];
    if (!step) return;
    const from = cells.indexOf(document.activeElement as HTMLButtonElement);
    cells[from < 0 ? 0 : (from + step + cells.length) % cells.length].focus();
  };
  draw();
}

/** Ask for the passcode, if there is one, before `open`. */
export function askPasscode(open: () => void, quit: () => void): void {
  const saved = loadLock();
  if (!saved) return open();
  const lock = settle(saved);
  saveLock(lock);
  if (lock.until !== null) {
    show(`
      <main class="setup">
        <button class="quit" type="button">${t.back}</button>
        <h1>${t.parents}</h1>
        <p role="status">${t.passcodePause}</p>
      </main>`);
    $('.quit').onclick = quit;
    const timer = setTimeout(() => askPasscode(open, quit), lock.until - Date.now());
    screen.leave = () => clearTimeout(timer);
    return;
  }
  showBoard(t.parents, t.enterPasscode, quit, (code) => {
    // Saved at once, so that reloading the page does not take back a miss.
    const result = tryCode(loadLock() ?? lock, code);
    saveLock(result.lock);
    if (result.open) open();
    else if (result.lock.until !== null) askPasscode(open, quit);
    else return t.wrongPasscode;
  });
}

/** Choose a new passcode twice. `done` tells whether it was saved. */
function choosePasscode(done: (saved: boolean) => void, quit: () => void, message = ''): void {
  showBoard(t.passcode, t.choosePasscode, quit, (first) => {
    showBoard(t.passcode, t.repeatPasscode, quit, (second) => {
      if (sameCode(first, second)) done(saveLock(newLock(first)));
      else choosePasscode(done, quit, t.passcodesDiffer);
    });
  }, message);
}

/** Set, change or remove the passcode. `redraw` shows the page for parents again, with a message in this place. */
export function editPasscode(host: HTMLElement, redraw: (message: string) => void, message?: string): void {
  const draw = (said = '') => {
    const isSet = loadLock() !== null;
    host.innerHTML = `
      <p>${isSet ? t.passcodeOn : t.passcodeOff}</p>
      <p class="caption">${t.passcodeWarning}</p>
      <div class="actions">
        <button class="set-code" type="button">${isSet ? t.changePasscode : t.setPasscode}</button>
        ${isSet ? `<button class="remove-code" type="button">${t.removePasscode}</button>` : ''}
      </div>
      ${said ? `<p role="status">${said}</p>` : ''}`;
    host.querySelector<HTMLButtonElement>('.set-code')!.onclick = () =>
      choosePasscode((saved) => redraw(saved ? t.passcodeSaved : t.passcodeFailed), () => redraw(''));
    const remove = host.querySelector<HTMLButtonElement>('.remove-code');
    if (remove) remove.onclick = () => {
      removeLock();
      draw(t.passcodeRemoved);
    };
  };
  draw(message);
  // Back from choosing one: the page starts at its top.
  if (message !== undefined) host.scrollIntoView({ block: 'center' });
}
