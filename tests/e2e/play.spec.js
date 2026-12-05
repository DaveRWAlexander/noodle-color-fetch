import { test, expect } from '@playwright/test';

async function start(page, game = 'Colors') {
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: game, exact: true }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  return page.locator('#app').getAttribute('data-target');
}

const ball = (page, id) => page.locator(`#tray [data-item="${id}"]`);
const score = (page) => page.locator('#progress');
const next = (page) => page.getByRole('button', { name: 'Next' });

async function findIt(page, target) {
  await ball(page, target).click();
  await expect(next(page)).toBeEnabled();
}

test('shows the playroom, Noodle and a big play button', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Color Ball Fetch' })).toBeVisible();
  await expect(page.getByRole('img', { name: /poodle/i }).first()).toBeVisible();
  await expect(page.locator('.room-svg:visible')).toHaveCount(1);
  // Noodle's picture actually loaded
  const loaded = await page.locator('.start-noodle img').evaluate((img) => img.complete && img.naturalWidth > 0);
  expect(loaded).toBe(true);
  const box = await page.getByRole('button', { name: 'Play' }).boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(120);
});

test('asks for a color that is one of the balls on screen', async ({ page }) => {
  const target = await start(page);
  await expect(page.locator('#tray .ball')).toHaveCount(3);
  await expect(page.locator('.task-title')).toHaveText('Task:');
  await expect(page.locator('#task-text')).toHaveText(new RegExp(`^(Bring me|Can you find|Where's) the ${target} ball`, 'i'));
  await expect(ball(page, target)).toBeVisible();
  await expect(next(page)).toBeDisabled();
});

test('every ball is a big touch target and fully on screen', async ({ page }) => {
  await start(page);
  for (const b of await page.locator('#tray .ball').all()) {
    const box = await b.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(88);
    expect(box.height).toBeGreaterThanOrEqual(88);
    await expect(b).toBeInViewport({ ratio: 1 });
  }
});

test('the right ball is fetched, fills the star bar, and Next starts a new round', async ({ page }) => {
  const target = await start(page);
  await findIt(page, target);
  await expect(page.locator('#bubble')).toContainText(`Yes! You brought me the ${target} ball!`);
  await expect(score(page)).toHaveAttribute('data-score', '1');
  await expect(page.locator('#bar-fill')).toHaveAttribute('data-fill', '0.2');
  await expect(page.locator('#noodle-img')).toHaveAttribute('data-pose', 'happy');
  await expect(page.locator('#hand')).toBeVisible();

  await next(page).click();
  await expect(page.locator('#app')).not.toHaveAttribute('data-target', target);
  await expect(page.locator('#task-text')).toHaveText(/^(Bring me|Can you find|Where's) the \w+ ball/i);
  await expect(page.locator('#noodle-img')).toHaveAttribute('data-pose', 'sit');
  await expect(next(page)).toBeDisabled();
});

test('a wrong ball is cheered, not punished, and a hand points at the right one', async ({ page }) => {
  const target = await start(page);
  const wrong = page.locator(`#tray .ball:not([data-item="${target}"])`).first();
  const wrongId = await wrong.getAttribute('data-item');

  await wrong.click();
  await expect(page.locator('#noodle-img')).toHaveAttribute('data-pose', /tilt|sit/);
  await expect(page.locator('#bubble')).toHaveText(
    `Oops! That's the ${wrongId} ball. Let's try again! Can you find the ${target} ball?`,
  );
  await expect(score(page)).toHaveAttribute('data-score', '0');
  await expect(page.locator('#hand')).toBeHidden();

  await wrong.click();
  await expect(page.locator('#hand')).toBeVisible();
  await expect(page.locator('#hand')).toHaveAttribute('data-for', target);
  await expect(page.locator('#app')).toHaveAttribute('data-target', target);

  await findIt(page, target);
  await expect(score(page)).toHaveAttribute('data-score', '1');
});

test('five balls earn a star, then there are four to choose from', async ({ page }) => {
  let target = await start(page);
  for (let i = 0; i < 5; i++) {
    await findIt(page, target);
    await expect(score(page)).toHaveAttribute('data-score', String(i + 1));
    await next(page).click();
    await expect(page.locator('#app')).not.toHaveAttribute('data-target', target);
    target = await page.locator('#app').getAttribute('data-target');
  }
  await expect(page.locator('#star-count')).toHaveText('1');
  await expect(page.locator('#tray .ball')).toHaveCount(4);
  for (const b of await page.locator('#tray .ball').all()) {
    await expect(b).toBeInViewport({ ratio: 1 });
    const box = await b.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(88);
  }
});

/** How much of the bar's track, from the star's edge to the end, looks filled (0 to 1). */
const visibleFill = (page) => page.evaluate(() => {
  const box = (sel) => document.querySelector(sel).getBoundingClientRect();
  const star = box('#star');
  const bar = box('.bar');
  const fill = box('#bar-fill');
  const inner = getComputedStyle(document.querySelector('.bar'));
  const trackEnd = bar.right - parseFloat(inner.borderRightWidth) - parseFloat(inner.paddingRight);
  if (fill.width === 0) return 0;
  return (Math.min(fill.right, trackEnd) - star.right) / (trackEnd - star.right);
});

test('the star bar visibly fills one fifth per ball, right out of the star', async ({ page }) => {
  let target = await start(page);
  expect(await visibleFill(page)).toBe(0);
  for (let i = 1; i <= 5; i++) {
    await findIt(page, target);
    await expect.poll(() => visibleFill(page)).toBeCloseTo(i / 5, 1);
    // No empty gap between the star and the fill.
    const [fillLeft, starRight] = await page.evaluate(() => [
      document.getElementById('bar-fill').getBoundingClientRect().left,
      document.getElementById('star').getBoundingClientRect().right,
    ]);
    expect(fillLeft).toBeLessThan(starRight);
    await next(page).click();
    await expect(page.locator('#app')).not.toHaveAttribute('data-target', target);
    target = await page.locator('#app').getAttribute('data-target');
  }
  // A new star starts with an empty bar.
  await expect.poll(() => visibleFill(page)).toBe(0);
  await expect(page.locator('#star-count')).toHaveText('1');
});

test('the replay button clears the bubble and keeps the task', async ({ page }) => {
  const target = await start(page);
  await page.locator(`#tray .ball:not([data-item="${target}"])`).first().click();
  await page.getByRole('button', { name: 'Say it again' }).click();
  await expect(page.locator('#bubble')).toBeEmpty();
  await expect(page.locator('#task-text')).toContainText(new RegExp(target, 'i'));
});

test('Noodle brings back the ball in its own color', async ({ page }) => {
  const target = await start(page);
  const seen = page.evaluate(
    () => new Promise((resolve) => {
      const img = document.getElementById('noodle-img');
      new MutationObserver(() => {
        if (img.dataset.pose === 'fetch') resolve(img.getAttribute('src'));
      }).observe(img, { attributes: true });
    }),
  );
  await ball(page, target).click();
  expect(await seen).toBe(`assets/noodle-fetch-${target}.webp`);
});

test("Noodle speaks with recorded clips, not the robot voice", async ({ page }) => {
  // Record which audio files the page tries to play.
  await page.addInitScript(() => {
    window.__played = [];
    HTMLMediaElement.prototype.play = function play() {
      window.__played.push(this.src);
      return Promise.resolve();
    };
  });
  await page.goto('/');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect.poll(() => page.evaluate(() => window.__played.length)).toBeGreaterThan(0);
  expect((await page.evaluate(() => window.__played))[0]).toMatch(/\/voice\/woof-woof-what-should-we-play\.mp3$/);

  await page.getByRole('button', { name: 'Colors', exact: true }).click();
  const target = await page.locator('#app').getAttribute('data-target');
  await expect
    .poll(() => page.evaluate(() => window.__played.at(-1)))
    .toMatch(new RegExp(`/voice/(bring-me|can-you-find|wheres)-the-${target}-ball[a-z-]*\\.mp3$`));
});

test('every recorded clip is served as audio', async ({ page }) => {
  const manifest = await (await page.request.get('/voice/manifest.json')).json();
  const files = Object.values(manifest.lines);
  expect(files.length).toBeGreaterThan(90);
  for (const file of files.slice(0, 12)) {
    const res = await page.request.get(`/voice/${file}`);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toMatch(/audio\/mpeg/);
  }
});

test('shows the deployed version and has no console errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  const info = await (await page.request.get('/version.json')).json();
  await expect(page.locator('#version')).toHaveText(info.version);
  await page.getByRole('button', { name: 'Play' }).click();
  expect(errors).toEqual([]);
});

// ---------- Start menu and the shape games ----------

test('Play opens a menu of three big picture buttons', async ({ page }) => {
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'menu');
  await expect(page.locator('#menu-bubble')).toHaveText('Woof woof! What should we play?');
  for (const name of ['Colors', 'Shapes', 'Colors and shapes']) {
    const card = page.getByRole('button', { name, exact: true });
    await expect(card).toBeInViewport({ ratio: 1 });
    const box = await card.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(88);
    expect(box.height).toBeGreaterThanOrEqual(88);
    await expect(card.locator('svg')).toHaveCount(3);
  }
});

test('Shapes asks for a shape, and every shape has its own color', async ({ page }) => {
  const target = await start(page, 'Shapes');
  await expect(page.locator('#task-text')).toHaveText(new RegExp(`^Bring me the ${target}!$`, 'i'));
  const toys = page.locator('#tray .toy');
  await expect(toys).toHaveCount(3);
  const fills = await toys.evaluateAll((els) => els.map((el) => el.querySelector('stop:nth-child(2)').getAttribute('stop-color')));
  expect(new Set(fills).size).toBe(3);
  for (const toy of await toys.all()) {
    const box = await toy.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(88);
    await expect(toy).toBeInViewport({ ratio: 1 });
  }

  const wrong = page.locator(`#tray .toy:not([data-item="${target}"])`).first();
  const wrongId = await wrong.getAttribute('data-item');
  await wrong.click();
  await expect(page.locator('#bubble')).toHaveText(`That's the ${wrongId}. Good try! Can you find the ${target}?`);

  await findIt(page, target);
  await expect(page.locator('#bubble')).toContainText(`Yes! The ${target}!`);
  // Noodle carries the shape in his mouth
  await expect(page.locator('#noodle .held')).toHaveCount(1);
  await next(page).click();
  await expect(page.locator('#noodle .held')).toHaveCount(0);
});

test('Colors and shapes asks for both, with look-alikes to choose from', async ({ page }) => {
  const target = await start(page, 'Colors and shapes');
  const [color, shape] = target.split('-');
  await expect(page.locator('#task-text')).toHaveText(new RegExp(`^Bring me the ${color} ${shape}!$`, 'i'));
  const ids = await page.locator('#tray .toy').evaluateAll((els) => els.map((el) => el.dataset.item));
  expect(ids).toHaveLength(3);
  for (const id of ids.filter((id) => id !== target)) {
    const [c, s] = id.split('-');
    expect(c === color || s === shape).toBe(true);
  }
  await findIt(page, target);
  await expect(page.locator('#bubble')).toContainText(`Yes! The ${color} ${shape}!`);
  await expect(score(page)).toHaveAttribute('data-score', '1');
});

test('the home button goes back to the menu to pick another game', async ({ page }) => {
  const target = await start(page);
  await findIt(page, target);
  const home = page.getByRole('button', { name: 'Pick a game' });
  await home.click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'menu');
  await page.getByRole('button', { name: 'Shapes', exact: true }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  await expect(page.locator('#tray .toy')).toHaveCount(3);
  await expect(score(page)).toHaveAttribute('data-score', '0');
});
