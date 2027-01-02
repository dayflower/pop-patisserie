# Pop Pâtisserie

A browser game for building multiplication-table fluency, set in a world of sweets. Five modes, from popping sweets in
a jar to cutting cakes, train quick recall of the tables.

![Four scenes from the game: popping sweets, merging sweets, cutting a cake, and a town of sweets at night](docs/screenshot.png)

## Play

**https://dayflower.github.io/pop-patisserie/**

Open this page in the browser of a phone, tablet or computer: the game is free and needs no account or installation. It can also be
[added to the home screen](#install-and-play-offline) and played offline.
All modes can be played by touch, mouse or keyboard.

## Install and play offline

The game is a web app that can be added to the home screen: `Share` → `Add to Home Screen` in Safari on iOS, or the install
command in the menu of Chrome. Once opened, it also starts without a network.

The back button or gesture of the device leads from any screen to the title screen, giving up a game like `Quit` does. On the title
screen it leaves the game.

A new version is downloaded in the background while the game is open, and appears the next time it starts.

Progress belongs to the address of the site, and on iOS the app on the home screen does not share it with Safari either.
Export it before moving and import it afterwards, on the page for parents.

## Modes

- **Pop Puzzle**: sweets in the jar carry numbers. Tap the answer to either
  formula to blow it up with every touching sweet of the same colour. Fast answers widen the blast,
  and big blasts add star bombs. A formula gains value while it is avoided, so hard facts become the
  tempting ones. The game lasts a number of moves, never a time.
  A miss only lowers the combo. After two misses and a pause the answers light up, for half the points.
  Each game costs one coin.
- **Sweet Merge**: sweets fall into a jar where the player aims them. Each carries a number or one of
  its formulas (`3×4`), and two with the same answer merge into the next number, showing `2×6 = 3×4 = 12`. The next sweet is announced by its label alone, without its picture or colour. A merge scores its
  answer; the last numbers vanish for ten times theirs. The game ends when a sweet stays above the line, and there is
  no time limit for dropping. Merges in a row build a combo with ever bigger effects; two drops without a merge end it, and it
  never changes the score. As the pile nears the line a heartbeat speeds up, and sinking back is met with relief. Three stages (mix, 5s, 7s) and two levels: on the easy one every number has its own colour and size, on the
  hard one three numbers share them, so only the answer tells them apart. Each game costs two coins.
- **Cake Cutter**: each number on a cake tells how many squares its piece has. Drag from corner to corner
  to cut the cake into rectangles with one number each. Knowing that 12 is 3×4 or 2×6 shows at once which pieces can fit. While
  dragging, the sides are shown (`3×4`) but never the answer. Every cake can be cut in one way only, and now and
  then one piece of a cake is a single row, such as 1×5. A game is three cakes, in one of three sizes. Right cuts in a row and cuts faster than usual in the same game score more; a wrong
  size only ends the combo. A hint cuts one piece for few points, and a cake without hints and wrong sizes is perfect. Each game costs one coin.
- **Choco Four**: the 36 answers of the tables fill a box. In turn, two sides change just one of
  two factors and take the square with the product; four in a row win, across, down or diagonally. Before the game, a demo plays the last moves of won games. The factor that stays decides what the rival can take next, so knowing
  the tables means seeing ahead. There are three computer rivals, or two people share the device. Choosing a taken square costs nothing. A
  hint names a good square but not its formula. A win scores more the sooner it comes, and half the bonus after a hint or taking a move back. Games of
  two people keep no score. Each game costs one coin. The rules are based on the Product Game, a classic of
  maths lessons.
- **20 Questions**: a fixed-length round played in front of a growing town. Each correct answer
  adds a building and lights a garland; when the garland is full, fireworks go off and the time of day moves
  on, from morning to a festival night. A miss leaves a sprout, which the comeback turns into a landmark. The result shows
  how many answers were right, and a round without a miss ends in a finale of its own, for no extra points. Finishing it always earns three coins, whatever the
  number of mistakes, plus one for a personal best. New players start with three coins.

The first time the title screen appears on a day, the player gets a stamp on a card of seven, and coins that fly into the
purse when tapped: two for the third stamp, four for the seventh, and one for each of the others. The card is for days in a
row: after a missed day it starts again from the first stamp, as it does when it is full. From the second day on, the title screen shows the
days in a row beside the coins.

The title screen shows the five modes, each with the coins it costs or earns. The four that cost coins have equal
weight, two by two or in a row on wide screens; one that the player cannot afford stays in place but cannot be pressed. 20 Questions can always be played. The arrow keys choose, and Enter starts.
Every few seconds one of the sweets at the top jiggles, or all of them in a wave, unless the device asks for reduced motion.
Its stripes take one of six colours, a different one each time the page is loaded or a game is finished. All other screens are mint.

Every mode has a ranking. Sweet Merge has one for each stage and level, Cake Cutter one for each size, and Choco Four
one for each computer rival. The result screen shows the player's own top three; the ranking page on the title
screen shows the top five, either the player's own or those of everyone who plays on this device.

The title screen also has a page for parents (long press `For parents`). At its top, two people can start Choco Four and play
game after game on one screen. These games take no coins, add no dots and are not recorded. The sides take turns at
starting, and the wins of both are counted until they leave. Below are the players, each
of whom can be renamed, reset or removed. Choosing one shows their records below, without changing who is playing:
recall speed over time from 20 Questions, slow facts and recent activity.
Near the bottom, the page can get a [passcode](#passcode), and progress can be exported and imported (see [Moving progress](#moving-progress)).

## Pictures

Every finished game that costs coins adds 16, 20 or 24 dots to a hidden picture, more after a big pop or a big number.
All dots of one game go into one picture, chosen by chance, and those left over when it is finished are lost. One picture
is open at first, two after the first finish and three after the second. Finished pictures go into the album
(`Pictures`) with their names. The first ones are small: the first takes about 7 games, later ones about
12 each. There are 650, and none repeats before all are finished.

## Languages

The game is in Japanese and English. It starts in the browser's language (English if that is neither) and the button
at the bottom of the title screen switches. The choice is kept per device, for all players.

## Players

Siblings can share a device: each player has their own progress, rankings, coins and pictures. Add, rename
and remove players on the page for parents. With two or more, the title screen shows who is playing at
the top left; tap it to switch. Progress from before there were players belongs to the first one.

## Passcode

The page for parents can ask for a passcode: 3 out of 25 emoji, in the right order, where the same one may appear twice.
The emoji are in other places each time, and only the number of those picked is shown. After three wrong tries in a row, it takes no more for one minute. Without a
passcode, a long press is enough.

The passcode belongs to the device, and is neither encrypted nor part of exported files. It keeps children out, but not
someone who knows the developer tools of a browser. If you forget it, delete the data of this site in the settings of the browser
(for a home screen app on iOS, delete the app). This also erases the progress of all players, so export it beforehand.

## Moving progress

Browsers keep progress separately for each address, and iOS also separates Safari from a home screen app. To move it,
use `Export` at the bottom of the page for parents, then `Import` in the new place.

- One JSON file holds all players, their progress and the language. It is not encrypted and contains the players' names.
- Export opens the share sheet where files can be shared, and downloads the file elsewhere. Browsers offer the
  share sheet only over HTTPS or on localhost.
- Import replaces all progress on the device, after showing when the file was exported and who is in it.
- Damaged files, other files and files of a newer format version are refused, and a failed save is rolled back.
  Files with older saves are filled in like older saves on the device.

## Run

Needs Node.js 24, the version that CI and the Docker build use.

```sh
npm install
npm run dev      # Also reachable from a tablet on the same network
npm run build    # Static files in dist/
```

Or serve the production build with Docker at http://localhost:8080:

```sh
docker compose up -d --build
```

The build uses relative paths, so `dist/` can be served from any folder. Installing the game and playing offline need the
production build over HTTPS; only `localhost` works without. Over plain HTTP the game is playable, but only online.

## Development

The design rules, the map of the source files and the scripts are in [docs/DEVELOP.md](docs/DEVELOP.md).

## License

The code is under the [MIT License](LICENSE). The pictures (`src/picture-data.ts`), their names and the fonts
(`src/fonts/`) are derived from other works and keep their own licenses: see [public/licenses.txt](public/licenses.txt).
