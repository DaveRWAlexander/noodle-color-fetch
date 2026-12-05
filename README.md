# Color Ball Fetch 🐩

A color-learning game for kids around 5, starring **Noodle the Poodle**, a black standard poodle with a purple collar, in a cozy cartoon playroom.

Noodle says *"Bring me the red ball!"*, the child taps the matching ball, and it bounces into Noodle's mouth while he hops and wags his tail. Every try is cheered, there is no way to lose, and no reading is needed: every line is spoken aloud and also shown in Noodle's speech bubble for grown-ups.

- Plays in Chrome on phones and desktops. Balls are at least 88 px, and the whole screen fits without scrolling.
- Starts with 3 balls and adds a 4th after 5 correct answers.
- After two wrong tries, a pointing hand shows the right ball.
- Every 5 balls fill the star bar and earn a star.
- Noodle always finishes his sentence. The big **Next** arrow starts the next round (or it starts by itself after 6 seconds).
- The 🔊 button repeats the request.
- Honors "reduce motion" settings.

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
| `npm test` | Unit tests (Vitest) for the game engine, the colors mode, speech and Noodle's art |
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
  js/noodle.js        picks Noodle's pose; draws the star, hint hand and Next arrow
  js/room.js          the playroom background in SVG (a tall layout for phones, a wide one for desktops)
  fonts/              Fredoka (SIL Open Font License), served with the game
  js/main.js          wires the engine to the page and animates Noodle
scripts/build.mjs     copies app/ to dist/ and stamps the version
tests/unit/           Vitest
tests/e2e/            Playwright
```

### Adding a new mode (shapes, numbers…)

A mode is a plain object, like `app/js/modes/colors.js`: a list of `items` with an `id`, plus `prompt`, `praise`, `retry`, `milestone`, `label`, `render` (returns SVG) and `carryColor` (what Noodle carries back). The engine in `game.js` works with any mode that has at least two items. Add the mode file, its unit tests, and choose it in `main.js`.
