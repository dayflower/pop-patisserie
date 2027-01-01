// How the coins of the day are handed over on the title screen.
import { DAILY_COINS } from './daily.ts';
import { calmMotion } from './fx.ts';
import { t } from './i18n.ts';
import { SWEETS } from './sweets.ts';
import { $, app, coins, data, floatText, front, PARTY, sound } from './ui.ts';

/** Until the coin has dropped in. A second tap on the button that led to the title screen must not close the gift unseen. */
const OPEN_GUARD = 1150;
const CALM_GUARD = 400;
const FLIGHT = 650;
/** Between coins that fly one after another. */
const FLIGHT_GAP = 200;
/** When the stamp hits the card, as in style.css. */
const STAMP_AT = 600;

const PRESENT = '<svg class="present" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 7C8 7 6 5.5 6.5 3.5S11 2.5 12 7c1-4.5 5-5.5 5.5-3.5S16 7 12 7z" fill="#ffcc4d" stroke="#4a2238" stroke-width="1.2"/><path d="M4 11h16v10H4zM3 7h18v4H3z" fill="#ff7fa6" stroke="#4a2238" stroke-width="1.2" stroke-linejoin="round"/><path d="M10.5 7h3v14h-3z" fill="#ffcc4d"/></svg>';

const slot = (amount: number, i: number, stamps: number): string => {
  const done = i < stamps;
  const inside = done ? `<img src="${SWEETS[i].src}" alt="">` : amount > 1 ? PRESENT : '<i class="coin"></i>';
  return `<li class="${done ? 'done' : ''}${i === stamps - 1 ? ' today' : ''}" style="--i: ${i}"><span>${inside}</span><b>+${amount}</b></li>`;
};

/**
 * Show the card of stamps and a large coin. Once taken, `amount` coins fly into the purse. They are already saved, so
 * leaving early loses nothing; the purse is expected to show the amount without them. Returns a function that stops it.
 */
export function giveDaily(amount: number, stamps: number): () => void {
  const flights: Animation[] = [];
  const full = stamps === DAILY_COINS.length;
  const gift = document.createElement('dialog');
  gift.className = full ? 'gift full' : 'gift';
  gift.setAttribute('aria-labelledby', 'gift-name');
  gift.innerHTML = `
    <div class="gift-coin" aria-hidden="true"><i class="coin"></i></div>
    <p id="gift-name">${stamps > 1 ? t.daysInARow(stamps) : t.daily} <b>+${amount}</b></p>
    <ol class="stamps" aria-hidden="true">${DAILY_COINS.map((n, i) => slot(n, i, stamps)).join('')}</ol>
    <p class="gift-next">${full ? t.cardFull : t.comeTomorrow(DAILY_COINS[stamps])}</p>
    <button class="primary" type="button">${t.take}</button>`;
  app.append(gift);
  gift.showModal();
  const timers = [window.setTimeout(() => sound.place(stamps + 2), calmMotion.matches ? 0 : STAMP_AT)];

  const purse = $('.purse span');
  /** `missing` coins are still on their way. */
  const land = (missing: number, landed = 1) => {
    purse.innerHTML = coins(data.coins - missing);
    const { left, top, width, height } = purse.querySelector('.coin')!.getBoundingClientRect();
    front.burst(left + width / 2, top + height / 2, PARTY, 40, 420);
    floatText(`+${landed}`, left + width / 2, top);
    if (!calmMotion.matches) {
      purse.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
    }
    if (missing) sound.place(amount - missing + 4);
    else if (full) celebrate();
    else sound.gold();
  };
  const celebrate = () => {
    sound.fanfare();
    const shells: [number, number][] = [[0.25, 0.3], [0.75, 0.25], [0.5, 0.45]];
    shells.forEach(([x, y], i) => timers.push(window.setTimeout(
      () => front.firework(innerWidth * x, innerHeight * y, [PARTY[i], '#ffffff', PARTY[i + 1]], Math.min(innerWidth, innerHeight) * 0.3), i * 260)));
  };

  const openedAt = performance.now();
  const take = () => {
    if (performance.now() - openedAt < (calmMotion.matches ? CALM_GUARD : OPEN_GUARD)) return;
    const start = gift.querySelector('.gift-coin .coin')!.getBoundingClientRect();
    gift.remove();
    clearTimeout(timers[0]);
    if (calmMotion.matches) {
      land(0, amount);
      return;
    }
    sound.place(4);
    const to = purse.querySelector('.coin')!.getBoundingClientRect();
    const x = start.left + start.width / 2 - to.left - to.width / 2;
    const y = start.top + start.height / 2 - to.top - to.height / 2;
    const size = start.height / to.height;
    for (let i = 0; i < amount; i++) {
      const coin = document.createElement('i');
      coin.className = 'coin flying';
      coin.style.cssText = `left: ${to.left}px; top: ${to.top}px; font-size: ${to.width}px`;
      app.append(coin);
      const flight = coin.animate(
        [
          { transform: `translate(${x}px, ${y}px) scale(${size})`, easing: 'ease-out' },
          { transform: `translate(${x}px, ${y - 50}px) scale(${size * 1.08})`, offset: 0.3, easing: 'ease-in' },
          { transform: 'translate(0, 0) scale(1)' },
        ],
        // Coins that wait their turn stay where the large one was.
        { duration: FLIGHT, delay: i * FLIGHT_GAP, fill: 'backwards' },
      );
      flight.onfinish = () => {
        coin.remove();
        land(amount - 1 - i);
      };
      flights.push(flight);
    }
  };
  // Anywhere will do: small children do not always hit the button.
  gift.onclick = take;
  // Escape
  gift.oncancel = (e) => {
    e.preventDefault();
    take();
  };
  // Browsers may let a repeated Escape close it regardless. There is no coin left to fly then.
  gift.onclose = () => {
    gift.remove();
    land(0, amount);
  };
  return () => {
    flights.forEach((flight) => flight.cancel());
    timers.forEach(clearTimeout);
  };
}
