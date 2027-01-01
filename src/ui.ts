// Pieces shared by every screen.
import { Sound } from './audio.ts';
import { BackButton } from './back-button.ts';
import type { Progress } from './backup.ts';
import { calmMotion, Fx } from './fx.ts';
import { detectLang, lang, playerName, setLang, t, type Lang } from './i18n.ts';
import { load, loadGround, loadLang, loadRoster, replaceProgress, save as store, saveGround, saveLang, saveRoster, type Player } from './storage.ts';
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
  /** Shows the title screen. Set once, and not reset by show(). */
  home: (): void => {},
};

const backButton = new BackButton(history);
addEventListener('popstate', () => {
  if (backButton.popped()) screen.home();
});

addEventListener('pointerdown', () => sound.unlock(), true);
// Safari on iOS may apply :active only when something listens for touches.
document.addEventListener('touchstart', () => {}, { passive: true });
addEventListener('keydown', (e) => {
  sound.unlock();
  if ((e.repeat && !e.key.startsWith('Arrow')) || e.ctrlKey || e.metaKey || e.altKey) return;
  // Let a focused button handle its own activation keys.
  if ((e.key === 'Enter' || e.key === ' ') && document.activeElement instanceof HTMLButtonElement) return;
  // Accept full-width digits typed while a Japanese IME is on.
  screen.onKey(e.key.normalize('NFKC'));
});

/** Line icon in the colour of the text. The button around it carries the label. */
const icon = (body: string): string => `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${body}</svg>`;
const SPEAKER = '<path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5z" fill="currentColor"/>';
const SPEAKER_ON = `${SPEAKER}<path d="M15.5 9a4.2 4.2 0 0 1 0 6M18.3 6.2a8.2 8.2 0 0 1 0 11.6"/>`;
const SPEAKER_OFF = `${SPEAKER}<path d="M16 9.5l5 5M21 9.5l-5 5"/>`;
export const SWAP_ICON = icon('<path d="M4 8.5h15M15 4.5l4 4-4 4M20 15.5H5M9 11.5l-4 4 4 4"/>');

/** Stripes of the title screen, each with its colours in style.css. */
const GROUNDS = ['mint', 'strawberry', 'soda', 'lemon', 'grape', 'silver'];
let ground = loadGround();
let groundIsOld = true;

/** Give the title screen other colours the next time it is shown. Call when a game is finished. */
export function renewGround(): void {
  groundIsOld = true;
}

/** Stays the same until renewed, then never repeats the colours seen last, even across page loads. */
export function titleGround(): string {
  if (groundIsOld || !ground) {
    const others = GROUNDS.filter((g) => g !== ground);
    ground = others[Math.floor(Math.random() * others.length)];
    groundIsOld = false;
    saveGround(ground);
  }
  return ground;
}

/** Colour the stripes behind the current screen. Without a name they are mint, as in the games. */
export function paintGround(name = 'mint'): void {
  document.body.dataset.ground = name;
  const colour = getComputedStyle(document.body).getPropertyValue('--ground').trim();
  document.querySelector('meta[name="theme-color"]')!.setAttribute('content', colour);
}

/** `title` is only for the title screen: from all others the back button of the device leads there. */
export function show(html: string, title = false): void {
  screen.leave();
  backButton.shown(title);
  screen.leave = () => {};
  screen.onKey = () => {};
  document.body.classList.remove('fever');
  paintGround();
  back.clear();
  front.clear();
  app.innerHTML = `${html}<button class="mute" type="button"></button>`;
  const mute = $<HTMLButtonElement>('.mute');
  const label = () => {
    mute.innerHTML = icon(sound.muted ? SPEAKER_OFF : SPEAKER_ON);
    mute.title = t.sound(!sound.muted);
    mute.setAttribute('aria-label', mute.title);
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

/**
 * Take over the progress of a whole device. Returns false if it could not be saved, with everything as before.
 * Call only from screens outside a game, and redraw afterwards.
 */
export function restoreProgress(progress: Progress): boolean {
  if (!replaceProgress(progress)) return false;
  Object.assign(roster, loadRoster());
  Object.assign(data, load(roster.current));
  sound.muted = data.muted;
  applyLang(loadLang() ?? detectLang(navigator.languages));
  return true;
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
