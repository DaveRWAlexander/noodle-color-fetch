# Noodle's Walk 🐩

A learning game for kids around 5, starring **Noodle the Poodle**: a black standard poodle girl with a purple collar.

Noodle goes on a walk to six painted places, and each one teaches something:

| Place | What Noodle asks for |
| --- | --- |
| Backyard | Colored balls: *"Bring me the red ball!"* |
| Bedroom | Shapes, then colors and shapes together: *"Bring me the green star!"* |
| Kitchen | Foods: *"Can you find the banana?"* |
| Bathroom | Big and small: *"Bring me the smallest duck!"* Every duck is a different size and color, and the one Noodle wants is always the biggest or the smallest. With only two ducks she says "bigger" or "smaller". |
| Living room | Toys by name: *"Where's the teddy bear?"* |
| Park | Counting: *"Bring me three acorns!"* Every pile holds the same thing, so only the number matters. After a find Noodle counts the pile out loud. |

The child taps the right thing, it bounces into Noodle's mouth while she hops, and she shows it off in a painted picture. Every try is cheered, there is no way to lose, and no reading is needed: every line is spoken aloud and also shown in Noodle's speech bubble for grown-ups.

## Noodle's Treasure Trunk

- **Treat jar.** Every find drops one bone in Noodle's treat jar, the same bone whether or not the hint was needed. Nothing is ever taken away. Noodle's favorite ball is always the purple one, and her favorite food is the apple.
- **Presents.** The first jar fills after 5 bones, so the first present comes quickly; every jar after that holds 10. The honey level rises with each bone, and a full jar glows. Noodle counts them out loud and each number pops up over its bone, then a present bounces in, and the child opens it and picks one of three gifts. Noodle puts it on straight away.
- **Paw prints.** Each place has three stops (paw prints). One full jar finishes a stop. Finishing all three earns that place's special prize.
- **Growing difficulty.** Every place starts with just 2 things to choose from. Three finds in a row on the first tap add one more, up to 4. Two hard rounds in a row (two or more misses before the find) take one away again, never below 2. Each place remembers its own level in the save, and the grown-up corner's Start over resets it. The rule lives in `createGame` (app/js/game.js), so every game mode gets it.
- **Closet.** The wardrobe button on the map shows every gift. Tap to put one on, tap again to take it off. Noodle wears her collar and toy in every game.
- **Map.** All three places are open from the start, and the hand points to the one with the fewest paw prints. (The proposal also allows opening places in order; open-from-the-start is the gentler default.)
- **Saving.** Progress is kept only in this browser (`localStorage`, key `noodle-walk-save`). No accounts, nothing is sent anywhere. If storage is off, the game plays the same and starts fresh next time.
- **Grown-up corner.** A small lock button in the bottom-left corner of the start screen, map and closet (or press and hold the version number for 3 seconds) asks a times-table sum a 5-year-old can't answer. Inside, three calm tabs:
  - *Progress:* first-try accuracy, time played, sessions, days in a row, treats and presents, a chart by session, "knows well" and "worth practicing" lists, and a folding card per game with accuracy by item, the most common mix-ups (for colors + shapes, wrong color or wrong shape), the last 20 rounds against the 20 before, how often the hint was needed, typical time to find, and the choices on screen over time. Paw prints and level per place too.
  - *Rewards:* a switch for every collar, hat and toy to unlock or lock it (locking takes it off Noodle).
  - *Settings:* download every round as a CSV, and Start over behind a second confirmation (with an option to also erase the stats history).
  Every round is recorded in `localStorage` (key `noodle-walk-stats`, newest 3000 rounds): what was asked, what was tapped by mistake, choices on screen, and how long it took. The logic is in `app/js/stats.js` and the screens in `app/js/grownup-view.js` (both DOM-free and unit tested); `app/js/grownup.js` wires them to the page. Play from before this existed has no history, and the corner says so.
- **Noodle is alive.** She runs in when a place starts, play bows if nobody taps for a while, then gets sleepy and curls up for a nap; any tap wakes her. Tap her for a trick (wink, roll over, wiggle). After a miss she tilts her head, then gives an encouraging look. Her size and footing are tuned per scene (`--dog` and `--dog-wide-drop` in `app/styles.css`). The painted poses holding a red ball are left unused, since her favorite ball is purple.

Gifts are 6 collars (painted onto her collar layer in code; `scripts/art/collar-rings.mjs` added the buckle ring to every collar layer so the whole collar changes color), 5 painted hats (party hat, pink bow, flower crown, crown, chef hat; placed on her head with each sprite's headTop anchor, see `HAT_FIT` in `app/js/sprites.js`) and 8 toys. The place prizes are the flower crown, the crown and the chef hat. (The sunglasses were dropped: they never sat right over her eyes. A save that owned them just loses them quietly.)

## How it plays

- Plays in Chrome on phones and desktops. Everything to tap is at least 88 px, and the whole screen fits without scrolling.
- After two wrong tries, a pointing hand shows the right one.
- Noodle always finishes her sentence. There is no Next button: after a find she shows it off, celebrates (a jump, spin, roll or laugh), takes a breath, then asks for the next one by herself.
- The 🔊 button repeats the request, and the 🏠 button goes back to the map.
- Noodle barks, yips, whines and howls as she celebrates, does tricks and wakes up, and each bone clinks into the jar. Her noises never play over her voice lines. The clips are tiny CC0 recordings, credited in `app/sfx/CREDITS.md` and rebuilt with `node scripts/sfx/cut.mjs`.
- Honors "reduce motion" settings.
- Lines without a recorded clip yet (new Treasure Trunk and kitchen lines) use the browser's voice until they are recorded.

## Run it locally

Requires Node 22 or newer.

```sh
npm ci
npm start            # builds to dist/ and opens http://localhost:4173
```

There is no bundler. The game is plain HTML, CSS and JavaScript modules in `app/`, and `npm run build` copies it to `dist/` and writes `dist/version.json`.

## Tests

| Command | What it runs |
| --- | --- |
| `npm test` | Unit tests (Vitest) for the game engine, every game, the Treasure Trunk rules, saving, speech and Noodle's art |
| `npm run test:coverage` | The same, failing below 90% line coverage |
| `npm run test:e2e` | Playwright browser tests in desktop Chrome and a Pixel 7 phone profile |

The first time you run the browser tests, install Chromium with `npx playwright install chromium`. To use an installed Chrome instead, set `PW_CHROME_PATH=/path/to/chrome`.

## How code reaches players

```
pull request ──► CI (unit + browser tests) ──► merge to main
                                                   │
                                                   ▼
                                Deploy workflow: tests again ─► build ─► GitHub Pages
                                                   │
                                                   ▼
                                     GitHub Release v1.0.<run number>
```

- **CI** (`.github/workflows/ci.yml`) runs on every pull request.
- **Deploy** (`.github/workflows/deploy.yml`) runs on every push to `main`. It reruns the tests, builds, deploys to GitHub Pages, then tags that commit as a release such as `v1.0.7`.
- The live version is shown in small text in the bottom-right corner of the game, and at `/version.json`.

To bump the version series (for example to `v1.1.x` when shapes arrive), change `version` in `package.json`.

### Roll back

1. Open **Actions → Deploy → Run workflow**.
2. Enter the release tag to go back to, such as `v1.0.4` (see **Releases** for the list).
3. Press **Run workflow**.

That rebuilds and redeploys the exact code of that release, and the version in the corner changes to the tag you chose. Rollbacks don't create a new release. The next merge to `main` deploys the latest code again, so fix forward or revert the bad change with a pull request.

From a terminal: `gh workflow run deploy.yml -f tag=v1.0.4`

### One-time setup

- **Settings → Pages → Source:** GitHub Actions.
- **Settings → Branches:** protect `main` and require the *Unit tests* and *Browser tests* checks.

## Project layout

```
app/
  index.html, styles.css
  js/game.js          game engine: rounds, scoring, hints (no DOM, fully unit tested)
  js/modes/colors.js  the colors: names, words Noodle says, how a ball is drawn
  js/speech.js        spoken prompts via the Web Speech API
  assets/noodle-*.webp  Noodle's poses from David's illustrations (sit, happy, head tilt, and fetching a ball in each color)
  js/noodle.js        picks Noodle's pose; draws the star, hint hand and arrow
  js/room.js          the playroom background in SVG (a tall layout for phones, a wide one for desktops)
  fonts/              Fredoka (SIL Open Font License), served with the game
  js/main.js          wires the engine to the page and animates Noodle
scripts/build.mjs     copies app/ to dist/ and stamps the version
tests/unit/           Vitest
tests/e2e/            Playwright
```

### Adding a new mode (shapes, numbers…)

A mode is a plain object, like `app/js/modes/colors.js`: a list of `items` with an `id`, plus `prompt`, `praise`, `retry`, `milestone`, `label`, `render` (returns SVG) and `carryColor` (what Noodle carries back). The engine in `game.js` works with any mode that has at least two items. Add the mode file, its unit tests, and choose it in `main.js`.
