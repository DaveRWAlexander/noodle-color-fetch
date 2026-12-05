import { test, expect } from '@playwright/test';

async function start(page) {
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  return page.locator('#app').getAttribute('data-target');
}

const ball = (page, id) => page.locator(`#tray [data-item="${id}"]`);

test('shows the start screen with Noodle and a big play button', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: 'Color Ball Fetch' })).toBeVisible();
  await expect(page.getByRole('img', { name: /poodle/i }).first()).toBeVisible();
  const box = await page.getByRole('button', { name: 'Play' }).boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(120);
});

test('asks for a color that is one of the balls on screen', async ({ page }) => {
  const target = await start(page);
  await expect(page.locator('#tray .ball')).toHaveCount(3);
  await expect(page.locator('#bubble')).toHaveText(`Bring me the ${target} ball!`);
  await expect(ball(page, target)).toBeVisible();
});

test('every ball is a big touch target', async ({ page }) => {
  await start(page);
  for (const b of await page.locator('#tray .ball').all()) {
    const box = await b.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(88);
    expect(box.height).toBeGreaterThanOrEqual(88);
  }
});

test('the right ball earns a bone and starts a new round', async ({ page }) => {
  const target = await start(page);
  await ball(page, target).click();
  await expect(page.locator('#bubble')).toContainText(`Yes! The ${target} ball!`);
  await expect(page.locator('#bones')).toHaveAttribute('data-score', '1');
  await expect(page.locator('#bones .bone')).toHaveCount(1);
  // Next round asks for a different color.
  await expect(page.locator('#app')).not.toHaveAttribute('data-target', target);
  await expect(page.locator('#bubble')).toHaveText(/^Bring me the \w+ ball!$/);
});

test('a wrong ball is cheered, not punished, and the right one gets a hint', async ({ page }) => {
  const target = await start(page);
  const wrong = page.locator(`#tray .ball:not([data-item="${target}"])`).first();
  const wrongId = await wrong.getAttribute('data-item');

  await wrong.click();
  await expect(page.locator('#bubble')).toHaveText(
    `That's the ${wrongId} ball. Good try! Can you find the ${target} ball?`,
  );
  await expect(page.locator('#bones')).toHaveAttribute('data-score', '0');
  await expect(ball(page, target)).not.toHaveClass(/hint/);

  await wrong.click();
  await expect(ball(page, target)).toHaveClass(/hint/);
  await expect(page.locator('#app')).toHaveAttribute('data-target', target);

  await ball(page, target).click();
  await expect(page.locator('#bones')).toHaveAttribute('data-score', '1');
});

test('after five balls there are four to choose from', async ({ page }) => {
  for (let i = 0, target = await start(page); i < 5; i++) {
    await ball(page, target).click();
    await expect(page.locator('#bones')).toHaveAttribute('data-score', String(i + 1));
    await expect(page.locator('#app')).not.toHaveAttribute('data-target', target);
    target = await page.locator('#app').getAttribute('data-target');
  }
  await expect(page.locator('#tray .ball')).toHaveCount(4);
  for (const b of await page.locator('#tray .ball').all()) {
    await expect(b).toBeInViewport();
  }
});

test('the replay button says the prompt again', async ({ page }) => {
  const target = await start(page);
  const wrong = page.locator(`#tray .ball:not([data-item="${target}"])`).first();
  await wrong.click();
  await page.getByRole('button', { name: 'Say it again' }).click();
  await expect(page.locator('#bubble')).toHaveText(`Bring me the ${target} ball!`);
});

test('shows the deployed version and has no console errors', async ({ page }) => {
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto('/');
  const res = await page.request.get('/version.json');
  const info = await res.json();
  await expect(page.locator('#version')).toHaveText(info.version);
  expect(errors).toEqual([]);
});
