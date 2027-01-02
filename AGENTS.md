# AGENTS.md

Pop Pâtisserie is a browser game that builds recall speed for the multiplication tables.
Vanilla TypeScript and Vite: no UI framework, no backend.

Read [README.md](README.md) and [docs/DEVELOP.md](docs/DEVELOP.md) before changing anything. The **Design rules** in
`docs/DEVELOP.md` are requirements, not background, and its **Code** section maps the source files. Update `README.md`
when modes or rules of play change, and `docs/DEVELOP.md` when files or design rules change.

## Commands

```sh
npm install
npm run dev      # Dev server, exposed to the local network
npm test         # Node's built-in test runner; needs no install
npm run build    # Type check, then bundle into dist/
node --test --test-name-pattern="jar" test/pop.test.ts   # Matching tests in one file
```

Run `npm test` and `npm run build` before finishing. Tests run without type checking, and `tsc` only
covers `src/`, so neither command replaces the other. There is no linter or formatter; match the
surrounding style. Layout, animation and input have no automated tests: check them in a browser, in
both portrait and landscape.

## Constraints

- Node runs the tests by stripping types. Use `.ts` extensions in relative imports, `import type` or
  inline `type` for types, and no enums, namespaces or constructor parameter properties.
- Keep `game.ts`, `physics.ts`, `pop.ts`, `suika.ts`, `cake.ts`, `land.ts`, `daily.ts`, `back-button.ts`, `pictures.ts`, `passcode.ts` and `records.ts` free of DOM and storage access, including
  through their imports. Put new rules there, with tests, and leave screens to render them.
- Randomness in rules goes through an injectable `rng` parameter defaulting to `Math.random`.
- The game must work offline: load nothing from other sites. The build puts every file into the cache of the service
  worker, which only exists in the production build (`npm run build`, then `npm run preview`).
- Refer to files with relative paths, since the game may be served below a path.

## Screens

- Render a screen with `show()` from `ui.ts`. It replaces the contents of `#app` and resets the handlers,
  so set `screen.onKey` and `screen.leave` *after* calling it.
- Only the title screen passes `true` as the second argument of `show()`. It decides where the back button of the device leads.
- `screen.leave` must stop everything the screen started: timers, animation frames, window listeners.
- Support touch, mouse and keyboard in the game modes.
- Respect `calmMotion` (`prefers-reduced-motion`) for shaking and similar effects.
- Never make colour the only cue.
- Draw artwork as inline SVG and synthesize sound in `audio.ts`; there are no image or audio files,
  except the app icons in `public/`, which `scripts/icons.mjs` draws.

## Saved data

- Progress lives in `localStorage` under one key per player, and the list of players under another. Player 1
  keeps the original key. Mutate the shared `data` from `ui.ts`, then call `save()` from `ui.ts`.
- The language has its own key, shared by all players, and so do the last colours of the title screen. Player names left at their default follow it (`playerName()`).
- The passcode of the page for parents has its own key, shared by all players. Keep it out of exported files.
- `data` is refilled in place by `switchPlayer()`. Call that only outside a game.
- Existing saves must keep loading. Give each new `Save` field a default in `emptySave()`; the merge in
  `load()` is shallow, so fields added inside nested objects need their own fallback.
- Exported files are checked field by field in `backup.ts`. Give each new `Save` field a check in `SAVE_CHECKS`, and raise
  `BACKUP_VERSION` when older versions of the game could not read the new files.
- Keep `stats` (20 questions) and `popStats` (pop puzzle) separate, because their times are not comparable.
- `album` refers to pictures by id and only counts their dots: keep the ids in `picture-data.ts` and the order in `scatter()`.
- Facts are keyed with `factKey()`: 7×8 and 8×7 are the same fact.

## Language

- Text shown in the game is in Japanese and English, in short words a child can read. Short English cheers
  (`GREAT!`) may be the same in both.
- Put every text in `i18n.ts`, in both languages, and read it as `t.key` while rendering. Do not copy `t` into
  module-level constants: they would miss a language switch.
- New characters may be missing from the bundled fonts. When `test/fonts.test.ts` says so, run `node scripts/fonts.mjs`.
- Check that both languages fit on a narrow phone, since their lengths differ.
- Code comments and documentation are in English. Comments explain why, not what.

## Commits

Use Conventional Commits without a scope (`feat: add coins`), as a single-line title with no body.
Trailers such as `Co-Authored-By` are allowed.
