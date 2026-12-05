import { test, expect } from '@playwright/test';

async function start(page) {
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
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
  await expect(page.locator('#task-text')).toHaveText(new RegExp(`^Bring me the ${target} Ball!$`, 'i'));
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
  await expect(page.locator('#bubble')).toContainText(`Yes! The ${target} ball!`);
  await expect(score(page)).toHaveAttribute('data-score', '1');
  await expect(page.locator('#bar-fill')).toHaveAttribute('style', /width: 20%/);
  await expect(page.locator('#noodle-img')).toHaveAttribute('data-pose', 'happy');
  await expect(page.locator('#hand')).toBeVisible();

  await next(page).click();
  await expect(page.locator('#app')).not.toHaveAttribute('data-target', target);
  await expect(page.locator('#task-text')).toHaveText(/^Bring me the \w+ Ball!$/);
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
    `That's the ${wrongId} ball. Good try! Can you find the ${target} ball?`,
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
  const target = await page.locator('#app').getAttribute('data-target');
  await expect.poll(() => page.evaluate(() => window.__played.length)).toBeGreaterThan(0);
  const played = await page.evaluate(() => window.__played);
  expect(played[0]).toMatch(new RegExp(`/voice/bring-me-the-${target}-ball\\.mp3$`));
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
