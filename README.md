# Pop Pâtisserie

A browser game for building multiplication-table fluency. Answer 20 questions and
each correct answer adds a building to a town of sweets. Prototype.

## Run

```sh
npm install
npm run dev      # Also reachable from a tablet on the same network
npm test
npm run build    # Static files in dist/
```

Or serve the production build with Docker at http://localhost:8080:

```sh
docker compose up -d --build
```

Pick one of four cards by touch or mouse, or type the answer on a keyboard.

## Install and play offline

The game is a web app that can be added to the home screen: `Share` → `Add to Home Screen` in Safari on iOS, or the install
command in the menu of Chrome. Once opened, it also starts without a network. This needs the production build over HTTPS;
only `localhost` works without. Over plain HTTP the game is playable, but only online.

A new version is downloaded in the background while the game is open, and appears the next time it starts.

Progress belongs to the address of the site, and on iOS the app on the home screen does not share it with Safari either.
Export it before moving and import it afterwards, on the page for parents.

The build uses relative paths, so `dist/` can be served from any folder. The icons in `public/` come from `scripts/icons.mjs`.

## Modes

- **Pop puzzle** (`はじけるパティスリー` / `Pop Puzzle`): sweets in the jar carry numbers. Tap the answer to either
  formula to blow it up with every touching sweet of the same colour. Fast answers widen the blast,
  and big blasts add star bombs. A formula gains value while it is avoided, so hard facts become the
  tempting ones. The game lasts a number of moves, never a time.
  A miss only lowers the combo. After two misses and a pause the answers light up, for half the points.
  Each game costs one coin.
- **Sweet merge** (`くっつきスイーツ` / `Sweet Merge`): sweets fall into a jar where the player aims them. Each carries a number or one of
  its formulas (`3×4`), and two with the same answer merge into the next number, showing `2×6 = 3×4 = 12`. A merge scores its
  answer; the last numbers vanish for ten times theirs. The game ends when a sweet stays above the line, and there is
  no time limit for dropping. Merges in a row build a combo with ever bigger effects; two drops without a merge end it, and it
  never changes the score. As the pile nears the line a heartbeat speeds up, and sinking back is met with relief. Three stages (mix, 5s, 7s) and two levels: on the easy one every number has its own colour and size, on the
  hard one three numbers share them, so only the answer tells them apart. Each game costs two coins.
- **Cake cutting** (`ケーキカット` / `Cake Cutter`): each number on a cake tells how many squares its piece has. Drag from corner to corner
  to cut the cake into rectangles with one number each. Knowing that 12 is 3×4 or 2×6 shows at once which pieces can fit. While
  dragging, the sides are shown (`3×4`) but never the answer. Every cake can be cut in one way only, and no piece is
  a single row. A game is three cakes, in one of three sizes. Right cuts in a row and cuts faster than usual in the same game score more; a wrong
  size only ends the combo. A hint cuts one piece for few points, and a cake without hints and wrong sizes is perfect. Each game costs one coin.
- **Chocolate box** (`チョコじんとり` / `Choco Four`): the 36 answers of the tables fill a box. In turn, two sides change just one of
  two factors and take the square with the product; four in a row win. The factor that stays decides what the rival can take next, so knowing
  the tables means seeing ahead. There are three computer rivals, or two people share the device. Choosing a taken square costs nothing. A
  hint names a good square but not its formula. A win scores more the sooner it comes, and half the bonus after a hint or taking a move back. Games of
  two people keep no score. Each game costs one coin.
- **20 questions** (`20問アタック` / `20 Questions`): a fixed-length round played in front of a growing town. Each correct answer
  adds a building and lights a garland; when the garland is full, fireworks go off and the time of day moves
  on, from morning to a festival night. A miss leaves a sprout, which the comeback turns into a landmark. Finishing it always earns three coins, whatever the
  number of mistakes, plus one for a personal best. New players start with three coins.

The title screen shows the five modes, each with the coins it costs or earns. The four that cost coins have equal
weight, two by two or in a row on wide screens; one that the player cannot afford stays in place but cannot be pressed. 20 questions can always be played. The arrow keys choose, and Enter starts.
Every few seconds one of the sweets at the top jiggles, or all of them in a wave, unless the device asks for reduced motion.
Its stripes take one of six colours, a different one each time the page is loaded or a game is finished. All other screens are mint.

Every mode has a ranking. Sweet merge has one for each stage and level, cake cutting one for each size, and the chocolate
box one for each computer rival. The result screen shows the player's own top three; the ranking page on the title
screen shows the top five, either the player's own or those of everyone who plays on this device.

The title screen also has a page for parents (long press `おうちの人へ` / `For parents`). It starts with the players, each
of whom can be renamed, reset or removed. Choosing one shows their records below, without changing who is playing:
recall speed over time from the 20-question mode, slow facts and recent activity.
At the bottom, progress can be exported and imported (see [Moving progress](#moving-progress)).

## Pictures

Every finished game that costs coins adds 16, 20 or 24 dots to a hidden picture, more after a big pop or a big number.
All dots of one game go into one picture, chosen by chance, and those left over when it is finished are lost. One picture
is open at first, two after the first finish and three after the second. Finished pictures go into the album
(`絵の図かん` / `Pictures`) with their names. The first ones are small: the first takes about 7 games, later ones about
12 each. There are 650, and none repeats before all are finished.

Pictures are 20×20 dots made from Noto Emoji. To add one, make its line for `src/picture-data.ts` with
`scripts/emoji-dots.mjs`; the comment at its top says how. The licenses are in `public/licenses.txt`.

## Languages

The game is in Japanese and English. It starts in the browser's language (English if that is neither) and the button
at the bottom of the title screen switches. The choice is kept per device, for all players.

## Fonts

Fredoka and Zen Maru Gothic are bundled in `src/fonts/`, reduced to the characters that appear in the game. A test fails
when new text needs more of them: run `node scripts/fonts.mjs`, which downloads from Google Fonts, and commit the result.
Other characters in player names use a font of the device.

## Players

Siblings can share a device: each player has their own progress, rankings, coins and pictures. Add, rename
and remove players on the page for parents. With two or more, the title screen shows who is playing at
the top left; tap it to switch. Progress from before there were players belongs to the first one.

## Moving progress

Browsers keep progress separately for each address, and iOS also separates Safari from a home screen app. To move it,
use `書き出す` / `Export` at the bottom of the page for parents, then `読み込む` / `Import` in the new place.

- One JSON file holds all players, their progress and the language. It is not encrypted and contains the players' names.
- Export opens the share sheet where files can be shared, and downloads the file elsewhere. Browsers offer the
  share sheet only over HTTPS or on localhost.
- Import replaces all progress on the device, after showing when the file was exported and who is in it.
- Damaged files, other files and files of a newer format version are refused, and a failed save is rolled back.
  Files with older saves are filled in like older saves on the device.

## Design rules

- The player already knows the facts but recalls them slowly, so the goal is speed of recall.
- Never show the player times, countdowns, scores out of 20, or school vocabulary.
- One tap per answer, or one drag where the answer is a shape. Wrong choices are believable mistakes, so guessing is a poor strategy.
- Facts that have become fast are sometimes asked as a missing factor (`7 × ? = 56`), at most five per round.
- A miss costs nothing permanent: show the answer, bring the question back later, and reward the comeback.
- Faster answers earn fancier sweets or buildings, relative to the player's own usual pace.
- Build tension, then release it, several times a round: a garland lights up until the fireworks go off, and
  every 20-question round ends with them.
- Scenery reacts to answers and stays calm behind the question and the choices.
- Scores only go up. The result screen compares them only with the player's own; other players' scores appear
  only when the player opens the ranking page and asks for everyone's.
- Surprises (golden questions) stay inside a round. No daily streaks, no loss for stopping.
- Every finished game brings a picture closer, however it went. Its shape stays hidden until the dots reveal it.
- 20-question rounds have a fixed number of questions, so a slow round still finishes.

## Code

- `src/game.ts`: rules (question selection, retries, combo, rewards), without DOM access
- `src/physics.ts`: circle physics of the pop puzzle
- `src/pop.ts`, `src/pop-mode.ts`: rules and screen of the pop puzzle
- `src/suika.ts`, `src/suika-mode.ts`: rules (with physics of its own) and screens of sweet merge
- `src/cake.ts`, `src/cake-mode.ts`: rules and screens of cake cutting
- `src/land.ts`, `src/land-mode.ts`: rules (with the computer rivals) and screens of the chocolate box
- `src/jar.ts`: jar shared by the two games with falling sweets
- `src/coin-setup.ts`, `src/coin-result.ts`: screens before and after the games that cost coins
- `src/pictures.ts`, `src/picture-data.ts`: rules and data of the dot pictures
- `src/drawing.ts`, `src/picture-pages.ts`: their SVG, the screen where dots land, and the album
- `src/main.ts`: title and 20-question mode
- `src/records.ts`, `src/records-page.ts`: play log and the page for parents
- `src/backup.ts`, `src/backup-panel.ts`: file format with its checks, and exporting and importing it
- `src/ranking.ts`, `src/ranking-page.ts`: high scores
- `src/players-page.ts`: choosing who is playing
- `src/i18n.ts`: all texts in Japanese and English
- `src/ui.ts`: pieces shared by all screens
- `src/town.ts`: scenery of the 20-question mode, with its SVG buildings
- `src/fx.ts`, `src/audio.ts`, `src/sweets.ts`: particles, synthesized sound, SVG artwork
- `src/fonts.css`, `src/fonts/`: generated by `scripts/fonts.mjs`
- `src/pwa.ts`, `src/sw.js`: starting offline. `vite.config.ts` adds the list of files to the service worker
- `src/storage.ts`: players and their progress in `localStorage`, on this device only

## License

The code is under the [MIT License](LICENSE). The pictures (`src/picture-data.ts`), their names and the fonts
(`src/fonts/`) are derived from other works and keep their own licenses: see [public/licenses.txt](public/licenses.txt).
