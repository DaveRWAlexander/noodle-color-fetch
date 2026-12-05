# Notes for Claude Code

- Noodle is a girl: she/her in lines, docs and code comments.
- Audience is a ~5-year-old: no reading required, every line is spoken, big touch targets (≥ 88 px), no losing, cheer every try.
- Must work in Chrome on phones and desktops. Check both Playwright projects.
- Keep it dependency-free at runtime: plain ES modules in `app/`, no bundler.
- `app/js/game.js` stays DOM-free. Put new content (shapes, numbers) in a new file under `app/js/modes/`.
- Before a PR: `npm run test:coverage && npm run test:e2e`.
- Merging to `main` deploys to production. Rollback is documented in README.md.
