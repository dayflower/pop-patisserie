import { backupName, readBackup, writeBackup, type Backup } from './backup.ts';
import { t } from './i18n.ts';
import { loadLang, type Save } from './storage.ts';
import { playerLabel, restoreProgress, roster } from './ui.ts';

/** Far more than `localStorage` can hold. A video picked by mistake must not be read into memory. */
const MAX_BYTES = 20_000_000;

function download(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  // Safari may still be asking whether to download.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Returns false if the player closed the share sheet. */
async function deliver(file: File): Promise<boolean> {
  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return false;
      // Some browsers claim to share any file, then refuse JSON.
    }
  }
  download(file);
  return true;
}

/** Export and import of all progress. `redraw` shows the page again with the imported progress. */
export function editBackup(host: HTMLElement, progressOf: (id: number) => Save, redraw: () => void, imported: boolean): void {
  const draw = (message = '', role: 'status' | 'alert' = 'status') => {
    host.innerHTML = `
      <p>${t.backupLead}</p>
      <div class="actions">
        <button class="export" type="button">${t.exportAll}</button>
        <button class="import" type="button">${t.importAll}</button>
        <input type="file" accept="application/json,.json" hidden>
      </div>
      ${message ? `<p role="${role}">${message}</p>` : ''}`;
    host.querySelector<HTMLButtonElement>('.export')!.onclick = async () => {
      try {
        const saves = Object.fromEntries(roster.players.map((p) => [p.id, progressOf(p.id)]));
        const now = Date.now();
        const text = writeBackup({ lang: loadLang(), roster, saves }, now);
        if (await deliver(new File([text], backupName(now), { type: 'application/json' }))) draw(t.exported);
      } catch {
        draw(t.exportFailed, 'alert');
      }
    };
    const input = host.querySelector('input')!;
    host.querySelector<HTMLButtonElement>('.import')!.onclick = () => input.click();
    input.onchange = async () => {
      const file = input.files?.[0];
      if (!file) return;
      const backup = file.size > MAX_BYTES ? 'other' : await file.text().then(readBackup, () => 'broken' as const);
      // The page may have been left meanwhile.
      if (!input.isConnected) return;
      if (typeof backup === 'string') draw(`${t.importProblem[backup]}<br>${t.unchanged}`, 'alert');
      else confirm(backup);
    };
  };

  const confirm = (backup: Backup) => {
    host.innerHTML = `
      <p><strong>${t.importWarning}</strong></p>
      <dl>
        <dt>${t.exportedAt}</dt><dd>${t.moment(backup.exportedAt)}</dd>
        <dt>${t.players}</dt><dd><ul>${backup.roster.players.map((p) => `<li>${playerLabel(p)}</li>`).join('')}</ul></dd>
      </dl>
      <div class="actions">
        <button class="do-erase" type="button">${t.replace}</button>
        <button class="keep" type="button">${t.quit}</button>
      </div>`;
    host.querySelector<HTMLButtonElement>('.keep')!.onclick = () => draw();
    host.querySelector<HTMLButtonElement>('.do-erase')!.onclick = () => {
      if (restoreProgress(backup)) redraw();
      else draw(`${t.importFailed}<br>${t.unchanged}`, 'alert');
    };
    host.scrollIntoView({ block: 'nearest' });
  };

  draw(imported ? t.imported : '');
  // The page starts at its top, and the message is at its bottom.
  if (imported) host.scrollIntoView({ block: 'center' });
}
