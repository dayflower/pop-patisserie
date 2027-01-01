// How the coin of the day is handed over on the title screen.
import { calmMotion } from './fx.ts';
import { t } from './i18n.ts';
import { $, app, coins, data, floatText, front, PARTY, sound } from './ui.ts';

/** A second tap on the button that led to the title screen must not close the gift unseen. */
const OPEN_GUARD = 400;
const FLIGHT = 650;

/**
 * Show a large coin that flies into the purse once it is taken. The coins are already saved, so leaving early
 * loses nothing; the purse is expected to show the amount without them. Returns a function that stops it.
 */
export function giveDaily(amount: number): () => void {
  let flight: Animation | undefined;
  const gift = document.createElement('dialog');
  gift.className = 'gift';
  gift.setAttribute('aria-labelledby', 'gift-name');
  gift.innerHTML = `
    <div class="gift-coin" aria-hidden="true"><i class="coin"></i></div>
    <p id="gift-name">${t.daily} <b>+${amount}</b></p>
    <button class="primary" type="button">${t.take}</button>`;
  app.append(gift);
  gift.showModal();

  const purse = $('.purse');
  const land = () => {
    purse.innerHTML = coins(data.coins);
    const { left, top, width, height } = purse.querySelector('.coin')!.getBoundingClientRect();
    front.burst(left + width / 2, top + height / 2, PARTY, 40, 420);
    floatText(`+${amount}`, left + width / 2, top);
    sound.gold();
    if (!calmMotion.matches) {
      purse.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(.94)' }, { transform: 'scale(1)' }], { duration: 420, easing: 'ease-out' });
    }
  };

  const openedAt = performance.now();
  const take = () => {
    if (performance.now() - openedAt < OPEN_GUARD) return;
    const start = gift.querySelector('.coin')!.getBoundingClientRect();
    gift.remove();
    if (calmMotion.matches) {
      land();
      return;
    }
    sound.place(4);
    const to = purse.querySelector('.coin')!.getBoundingClientRect();
    const coin = document.createElement('i');
    coin.className = 'coin flying';
    coin.style.cssText = `left: ${to.left}px; top: ${to.top}px; font-size: ${to.width}px`;
    app.append(coin);
    const x = start.left + start.width / 2 - to.left - to.width / 2;
    const y = start.top + start.height / 2 - to.top - to.height / 2;
    const size = start.height / to.height;
    flight = coin.animate(
      [
        { transform: `translate(${x}px, ${y}px) scale(${size})`, easing: 'ease-out' },
        { transform: `translate(${x}px, ${y - 50}px) scale(${size * 1.08})`, offset: 0.3, easing: 'ease-in' },
        { transform: 'translate(0, 0) scale(1)' },
      ],
      { duration: FLIGHT },
    );
    flight.onfinish = () => {
      coin.remove();
      land();
    };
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
    land();
  };
  return () => flight?.cancel();
}
