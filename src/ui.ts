// Pieces shared by every screen.
import { Sound } from './audio.ts';
import { calmMotion, Fx } from './fx.ts';
import { detectLang, lang, playerName, setLang, t, type Lang } from './i18n.ts';
import { load, loadLang, loadRoster, save as store, saveLang, saveRoster, type Player } from './storage.ts';
import { SWEETS } from './sweets.ts';

/** Ignore taps this soon after a question appears: they are double taps, not answers. */
export const TAP_GUARD = 150;
/** Missing-factor questions get more time for the same reward. */
export const HOLE_ALLOWANCE = 1.5;
export const PARTY = ['#ffcc4d', '#ff7fa6', '#9ccc72', '#a57be0', '#ffffff'];

export const app = document.querySelector<HTMLDivElement>('#app')!;
export const back = new Fx(document.querySelector<HTMLCanvasElement>('#fx-back')!);
export const front = new Fx(document.querySelector<HTMLCanvasElement>('#fx-front')!);

function applyLang(next: Lang): void {
  setLang(next);
  // Also selects the right fonts and the voice of screen readers.
  document.documentElement.lang = next;
}
applyLang(loadLang() ?? detectLang(navigator.languages));

/** The caller redraws its screen afterwards. */
export function toggleLang(): void {
  applyLang(lang === 'ja' ? 'en' : 'ja');
  saveLang(lang);
}

export const roster = loadRoster();
/** Progress of the current player. Always this same object, refilled when the player changes. */
export const data = load(roster.current);
export const save = (): void => store(roster.current, data);
export const sound = new Sound();
sound.muted = data.muted;

export const $ = <T extends HTMLElement = HTMLElement>(sel: string) => app.querySelector<T>(sel)!;

export const screen = {
  /** Physical keyboard handler of the current screen. */
  onKey: (_key: string): void => {},
  /** Tears down the current screen's timers. */
  leave: (): void => {},
};

addEventListener('pointerdown', () => sound.unlock(), true);
addEventListener('keydown', (e) => {
  sound.unlock();
  if ((e.repeat && !e.key.startsWith('Arrow')) || e.ctrlKey || e.metaKey || e.altKey) return;
  // Let a focused button handle its own activation keys.
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement instanceof HTMLButtonElement) return;
  // Accept full-width digits typed while a Japanese IME is on.
  screen.onKey(e.key.normalize('NFKC'));
});

export function show(html: string): void {
  screen.leave();
  screen.leave = () => {};
  screen.onKey = () => {};
  document.body.classList.remove('fever');
  back.clear();
  front.clear();
  app.innerHTML = `${html}<button class="mute" type="button"></button>`;
  const mute = $<HTMLButtonElement>('.mute');
  const label = () => {
    mute.textContent = t.sound(!sound.muted);
    mute.setAttribute('aria-pressed', String(!sound.muted));
  };
  label();
  mute.onclick = () => {
    data.muted = sound.muted = !sound.muted;
    save();
    label();
    mute.blur();
  };
}

export const currentPlayer = (): Player => roster.players.find((p) => p.id === roster.current)!;

/** Call only from screens outside a game. Sound belongs to the device, so it carries over. */
export function switchPlayer(id: number): void {
  roster.current = id;
  saveRoster(roster);
  Object.assign(data, load(id), { muted: sound.muted });
  save();
}

export const escapeHtml = (text: string): string => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** Portrait and name. */
export const playerLabel = (p: Player): string =>
  `<img src="${SWEETS[p.icon % SWEETS.length].src}" alt=""><span>${escapeHtml(playerName(p))}</span>`;

export const coins = (n: number): string => `<i class="coin" aria-hidden="true"></i>${t.coins(n)}`;

/** Roll a number up to its new value. Returns a function that stops the animation. */
export function countUp(el: HTMLElement, from: number, to: number, ms: number): () => void {
  const start = performance.now();
  let raf = 0;
  const tick = (now: number) => {
    const t = Math.min(1, Math.max(0, (now - start) / ms));
    el.textContent = Math.round(from + (to - from) * (1 - (1 - t) ** 2)).toLocaleString();
    if (t < 1) raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => cancelAnimationFrame(raf);
}

export function shake(el: HTMLElement, px: number): void {
  if (calmMotion.matches) return;
  el.animate(
    [`${px}px, ${-px}px`, `${-px}px, ${px / 2}px`, `${px / 2}px, ${px / 3}px`, `${-px / 3}px, 0`, '0, 0'].map((offset) => ({ transform: `translate(${offset})` })),
    { duration: 260 },
  );
}

/** Flash a word over the current screen's `.praise` element. */
export function praise(text: string, big = false): void {
  const el = $('.praise');
  el.textContent = text;
  el.classList.toggle('big', big);
  el.animate(
    [
      { transform: 'translate(-50%, -50%) scale(.2) rotate(-14deg)', opacity: 0 },
      { transform: 'translate(-50%, -50%) scale(1.2) rotate(-5deg)', opacity: 1, offset: 0.2 },
      { transform: 'translate(-50%, -50%) scale(1) rotate(-5deg)', opacity: 1, offset: 0.7 },
      { transform: 'translate(-50%, -50%) scale(1.1) rotate(-5deg)', opacity: 0 },
    ],
    { duration: big ? 1100 : 750, easing: 'ease-out' },
  );
}

/** Show a rising label at a page position. */
export function floatText(text: string, x: number, y: number, big = false): void {
  const el = document.createElement('span');
  el.className = big ? 'float big' : 'float';
  el.textContent = text;
  el.style.left = `${x}px`;
  el.style.top = `${y}px`;
  app.append(el);
  el.animate(
    [
      { transform: 'translate(-50%, -30%) scale(.5)', opacity: 0 },
      { transform: 'translate(-50%, -70%) scale(1.15)', opacity: 1, offset: 0.25 },
      { transform: 'translate(-50%, -100%)', opacity: 1, offset: 0.6 },
      { transform: 'translate(-50%, -160%)', opacity: 0 },
    ],
    { duration: big ? 1100 : 800, easing: 'ease-out' },
  ).onfinish = () => el.remove();
}
