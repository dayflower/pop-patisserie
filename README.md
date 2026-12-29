# Pop Pâtisserie

A browser game for building multiplication-table fluency. Answer 20 questions and
each correct answer pops out a sweet. Prototype.

## Run

```sh
npm install
npm run dev      # Also reachable from a tablet on the same network
npm test
npm run build    # Static files in dist/
```

Pick one of four cards by touch or mouse, or type the answer on a keyboard.

## Modes

- **Pop puzzle** (`はじけるパティスリー`): sweets in the jar carry numbers. Tap the answer to either
  formula to blow it up with every touching sweet of the same colour. Fast answers widen the blast,
  and big blasts add star bombs. A formula gains value while it is avoided, so hard facts become the
  tempting ones. The game lasts a number of moves, never a time.
- **Merge puzzle** (`くっつけパティスリー`): each correct answer earns two sweets to drop into the jar.
  Equal sweets merge into bigger ones, and the game ends when the jar overflows. Fast answers
  charge a star that merges with anything. Losing depends on placement, never on arithmetic.
- **20 questions** (`20問アタック`): the original fixed-length round.

The title screen also has a page for parents (long press `おうちの人へ`): recall speed over time from the
20-question mode, slow facts, recent activity, and a reset.

## Design rules

- The player already knows the facts but recalls them slowly, so the goal is speed of recall.
- Never show the player times, countdowns, scores out of 20, or school vocabulary.
- One tap per answer. Wrong choices are believable mistakes, so guessing is a poor strategy.
- Facts that have become fast are sometimes asked as a missing factor (`7 × ? = 56`), at most five per round.
- A miss costs nothing permanent: show the answer, bring the question back later, and reward the comeback.
- Faster answers earn fancier sweets, relative to the player's own usual pace.
- Build tension, then release it: sweets pile up in a jar that bursts, and every round ends with a burst.
- Scores only go up, and are only ever compared with the player's own best.
- Surprises (golden questions) stay inside a round. No daily streaks, no loss for stopping.
- 20-question rounds have a fixed number of questions, so a slow round still finishes.

## Code

- `src/game.ts`: rules (question selection, retries, combo, rewards), without DOM access
- `src/physics.ts`: circle physics shared by both puzzles
- `src/pop.ts`, `src/pop-mode.ts`: rules and screen of the pop puzzle
- `src/merge.ts`: rules of the merge puzzle, without DOM access
- `src/merge-mode.ts`: merge puzzle screen
- `src/main.ts`: title and 20-question mode
- `src/records.ts`, `src/records-page.ts`: play log and the page for parents
- `src/ui.ts`: pieces shared by all screens
- `src/jar.ts`: the physics of the jar
- `src/fx.ts`, `src/audio.ts`, `src/sweets.ts`: particles, synthesized sound, SVG artwork
- `src/storage.ts`: progress in `localStorage`, on this device only
