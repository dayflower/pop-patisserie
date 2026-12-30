// The screen where the dots of a game land in a picture, and the album.
import { drawing, looseDots } from './drawing.ts';
import { calmMotion } from './fx.ts';
import { lang, t } from './i18n.ts';
import { pictureOf, refill, sizeOf, type Painting } from './pictures.ts';
import { $, app, coins, data, front, PARTY, praise, save, screen, show, sound } from './ui.ts';

/** The light circles the pictures this many times, then goes on to the chosen one. */
const LAPS = 3;
const DOT_GAP = 75;
const DOT_FLIGHT = 420;

const nameOf = (id: string): string => pictureOf(id)[lang];

/** Small pictures in progress, for the title screen. */
export function openThumbs(): string {
  refill(data.album);
  // Keep new pictures, or they would be others on the next visit.
  save();
  return data.album.open.map((o) => drawing(o.id, o.filled)).join('');
}

/** The dots are already saved: leaving early loses nothing. `again` leads to where coins are won when fewer than `cost` are left. */
export function showPainting({ before, index, filled, finished, grew }: Painting, cost: number, again: () => void, exit: () => void): void {
  const target = before[index];
  const gained = filled - target.filled;
  show(`
    <main class="painting">
      <h2>${t.dotsWon(gained)}</h2>
      <div class="easel"></div>
      <p class="best" aria-live="polite"></p>
      <div class="shelf" aria-hidden="true"></div>
      <div class="foot">
        <p class="purse">${coins(data.coins)}</p>
        <div class="actions">
          <button class="primary" type="button">${data.coins >= cost ? t.again : t.earnCoins}</button>
          <button class="secondary" type="button">${t.exit}</button>
        </div>
      </div>
    </main>`);
  const easel = $('.easel');
  const shelf = $('.shelf');
  const timers: number[] = [];
  const later = (f: () => void, ms: number) => timers.push(window.setTimeout(f, ms));

  shelf.innerHTML = before.length > 1 ? before.map((o) => `<div>${drawing(o.id, o.filled)}</div>`).join('') : '';
  const light = (at: number) => {
    [...shelf.children].forEach((el, i) => el.classList.toggle('on', i === at));
    easel.innerHTML = drawing(before[at].id, before[at].filled);
  };

  const complete = () => {
    const name = nameOf(target.id);
    $('h2').textContent = t.pictureDone;
    easel.innerHTML = drawing(target.id, filled);
    easel.classList.add('finished');
    $('.best').innerHTML = `<b>${name}</b>`;
    const box = easel.getBoundingClientRect();
    front.burst(box.x + box.width / 2, box.y + box.height / 2, PARTY, 220, 1400);
    sound.fever();
    later(() => {
      $('.best').innerHTML = `<b>${name}</b><br>${grew ? t.morePictures(data.album.open.length) : t.nextPicture}`;
      shelf.innerHTML = data.album.open.map((o) => `<div${before.some((b) => b.id === o.id) ? '' : ' class="new"'}>${drawing(o.id, o.filled)}</div>`).join('');
    }, 1300);
  };

  const land = () => {
    easel.innerHTML = drawing(target.id, target.filled, `<g>${looseDots(target.id, target.filled, filled)}</g>`);
    [...easel.querySelectorAll<SVGRectElement>('g rect')].forEach((dot, i) => {
      const dx = Number(dot.getAttribute('x')) - 10;
      dot.animate(
        calmMotion.matches
          ? [{ opacity: 0 }, { opacity: 1 }]
          : [
              { transform: `translate(${-dx * 0.7}px, 24px) scale(2.4)`, opacity: 0 },
              { opacity: 1, offset: 0.2 },
              { transform: 'scale(1.5)', offset: 0.85 },
              { transform: 'none' },
            ],
        { duration: DOT_FLIGHT, delay: i * DOT_GAP, easing: 'ease-out', fill: 'backwards' },
      );
      later(() => sound.place(i), i * DOT_GAP + DOT_FLIGHT * 0.85);
    });
    later(() => {
      if (finished) {
        complete();
        return;
      }
      if (before.length > 1) shelf.children[index].innerHTML = drawing(target.id, filled);
      const left = sizeOf(target.id) - filled;
      $('.best').textContent = t.dotsLeft(left);
      if (filled >= sizeOf(target.id) * 0.8) praise(t.almost);
    }, (gained - 1) * DOT_GAP + DOT_FLIGHT + 100);
  };

  // Which picture gets the dots is a surprise, but only when there is a choice.
  let at = 0;
  if (before.length > 1 && !calmMotion.matches) {
    const steps = LAPS * before.length + index;
    for (let i = 1; i <= steps; i++) {
      // Slow down towards the end.
      at += 70 + 260 * (i / steps) ** 4;
      later(() => {
        light(i % before.length);
        sound.key();
      }, at);
    }
    light(0);
  } else {
    light(index);
  }
  later(land, at + 550);

  screen.leave = () => {
    timers.forEach(clearTimeout);
  };
  $('.primary').onclick = again;
  $('.secondary').onclick = exit;
  const openedAt = performance.now();
  screen.onKey = (key) => {
    if (performance.now() - openedAt > 500 && (key === 'Enter' || key === ' ')) again();
  };
}

export function showAlbum(exit: () => void): void {
  refill(data.album);
  const { open, done } = data.album;
  show(`
    <main class="album">
      <button class="quit" type="button">${t.back}</button>
      <h1>${t.album}</h1>
      <h2>${t.inProgress}</h2>
      <ul>${open.map((o) => `<li>${drawing(o.id, o.filled)}<span>？</span></li>`).join('')}</ul>
      <h2>${done.length ? t.finishedPictures(done.length) : t.noPictures}</h2>
      <ul class="done">${[...done].reverse().map((id) => (sizeOf(id) ? `<li>${drawing(id, sizeOf(id))}<span>${nameOf(id)}</span></li>` : '')).join('')}</ul>
    </main>`);
  app.querySelector('.album')!.scrollTop = 0;
  $('.quit').onclick = exit;
}
