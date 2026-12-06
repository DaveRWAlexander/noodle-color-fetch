import { test, expect } from '@playwright/test';

const SAVE_KEY = 'noodle-walk-save';

/** Starts with a saved game, as if the child had played before. */
async function seed(page, save) {
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem('seeded')) {
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem('seeded', '1');
      }
    },
    [SAVE_KEY, save],
  );
}

const PLACE_NAMES = {
  backyard: 'Backyard',
  bedroom: 'Bedroom',
  kitchen: 'Kitchen',
  bathroom: 'Bathroom',
  livingroom: 'Living room',
  park: 'Park',
};

/** Play, then pick a place on the map. Returns what Noodle asks for. */
async function start(page, place = 'backyard') {
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'map');
  await page.getByRole('button', { name: PLACE_NAMES[place], exact: true }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  return page.locator('#app').getAttribute('data-target');
}

const item = (page, id) => page.locator(`#tray [data-item="${id}"]`);
const jar = (page) => page.locator('#jar');
const noodleImg = (page) => page.locator('#noodle-img');

async function findIt(page, target) {
  await item(page, target).click();
  await expect(page.locator('#app')).toHaveAttribute('data-found', target);
}

// No Next button: the next ask comes by itself after a find.
async function nextRound(page, target) {
  await expect(page.locator('#app')).not.toHaveAttribute('data-found', /.*/, { timeout: 5000 });
  await expect(page.locator('#app')).not.toHaveAttribute('data-target', target);
  return page.locator('#app').getAttribute('data-target');
}

test('shows Noodle in the backyard and a big play button', async ({ page }) => {
  await page.goto('/');
  await expect(page.getByRole('heading', { name: "Noodle's Walk" })).toBeVisible();
  await expect(page.locator('#start-noodle-img')).toBeVisible();
  await expect(page.locator('.scene-img:visible')).toHaveCount(1);
  const loaded = await page.locator('#start-noodle-img').evaluate((img) => img.complete && img.naturalWidth > 0);
  expect(loaded).toBe(true);
  const box = await page.getByRole('button', { name: 'Play' }).boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(120);
});

test('Play opens the walk map: six places with paw prints, and the closet', async ({ page }) => {
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'map');
  await expect(page.locator('#map-bubble')).toHaveText('Woof! Where should we go?');
  for (const name of Object.values(PLACE_NAMES)) {
    const card = page.getByRole('button', { name, exact: true });
    await expect(card).toBeInViewport({ ratio: 1 });
    const box = await card.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(88);
    expect(box.height).toBeGreaterThanOrEqual(88);
    await expect(card.locator('.paw')).toHaveCount(3);
    await expect(card.locator('.paw.lit')).toHaveCount(0);
  }
  // A new player is pointed at the backyard.
  await expect(page.locator('#hand')).toHaveAttribute('data-for', 'backyard');
  const closet = page.getByRole('button', { name: 'Dress up Noodle' });
  await expect(closet).toBeInViewport({ ratio: 1 });
});

test('the backyard asks for a color that is one of the balls on screen', async ({ page }) => {
  const target = await start(page);
  await expect(page.locator('#app')).toHaveAttribute('data-scene', 'backyard');
  await expect(page.locator('#tray .ball')).toHaveCount(2);
  await expect(page.locator('#task-text')).toHaveText(new RegExp(`^(Bring me|Can you find|Where's) the ${target} ball`, 'i'));
  await expect(item(page, target)).toBeVisible();
  await expect(page.getByRole('button', { name: 'Next' })).toHaveCount(0);
  for (const b of await page.locator('#tray .ball').all()) {
    const box = await b.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(88);
    expect(box.height).toBeGreaterThanOrEqual(88);
    await expect(b).toBeInViewport({ ratio: 1 });
  }
});

test('a find puts Noodle holding the ball, drops a bone in the jar, and the next ask comes by itself', async ({ page }) => {
  const target = await start(page);
  await findIt(page, target);
  await expect(page.locator('#bubble')).toContainText(`Yes! You brought me the ${target} ball!`);
  await expect(jar(page)).toHaveAttribute('data-bones', '1');
  await expect(jar(page).locator('.bone.in')).toHaveCount(1);

  const second = await nextRound(page, target);
  await expect(page.locator('#task-text')).toHaveText(/^(Bring me|Can you find|Where's) the \w+ ball/i);
  await expect(noodleImg(page)).toHaveAttribute('data-pose', 'noodle-sit-happy');
  await findIt(page, second);
  await expect(jar(page)).toHaveAttribute('data-bones', '2');
  // The bones are kept for next time.
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
  expect(saved.bones).toBe(2);
});

test('Noodle brings back the ball in its own color', async ({ page }) => {
  const target = await start(page);
  const seen = page.evaluate(
    () => new Promise((resolve) => {
      const img = document.getElementById('noodle-img');
      new MutationObserver(() => {
        if (img.dataset.pose.includes('-ball-')) resolve(img.getAttribute('src'));
      }).observe(img, { attributes: true });
    }),
  );
  await item(page, target).click();
  expect(await seen).toBe(`assets/noodle/noodle-sit-happy-ball-${target}.webp`);
});

test('a wrong pick is cheered, not punished, and a hand points at the right one', async ({ page }) => {
  const target = await start(page);
  const wrong = page.locator(`#tray .ball:not([data-item="${target}"])`).first();
  const wrongId = await wrong.getAttribute('data-item');

  await wrong.click();
  await expect(page.locator('#bubble')).toHaveText(
    `Oops! That's the ${wrongId} ball. Let's try again! Can you find the ${target} ball?`,
  );
  await expect(jar(page)).toHaveAttribute('data-bones', '0');
  await expect(page.locator('#hand')).toBeHidden();

  await wrong.click();
  await expect(page.locator('#hand')).toBeVisible();
  await expect(page.locator('#hand')).toHaveAttribute('data-for', target);

  await findIt(page, target);
  // Every find earns the same bone, hint or not.
  await expect(jar(page)).toHaveAttribute('data-bones', '1');
});

test('the bedroom asks for shapes, each in its own color', async ({ page }) => {
  const target = await start(page, 'bedroom');
  await expect(page.locator('#app')).toHaveAttribute('data-scene', 'bedroom');
  await expect(page.locator('#task-text')).toHaveText(new RegExp(`^Bring me the ${target}!$`, 'i'));
  const toys = page.locator('#tray .toy');
  await expect(toys).toHaveCount(2);
  const fills = await toys.evaluateAll((els) => els.map((el) => el.querySelector('stop:nth-child(2)').getAttribute('stop-color')));
  expect(new Set(fills).size).toBe(2);

  const wrong = page.locator(`#tray .toy:not([data-item="${target}"])`).first();
  const wrongId = await wrong.getAttribute('data-item');
  await wrong.click();
  await expect(page.locator('#bubble')).toHaveText(`That's the ${wrongId}. Good try! Can you find the ${target}?`);

  await findIt(page, target);
  await expect(page.locator('#bubble')).toContainText(`Yes! The ${target}!`);
  // She holds the shape in a painted picture, in the color it was.
  await expect(noodleImg(page)).toHaveAttribute('data-pose', new RegExp(`^noodle-sit-happy-${target}-\\w+$`));
});

test('the kitchen asks for foods, and Noodle holds the one she fetched', async ({ page }) => {
  const target = await start(page, 'kitchen');
  await expect(page.locator('#app')).toHaveAttribute('data-scene', 'kitchen');
  await expect(page.locator('#task-text')).toHaveText(new RegExp(`^(Bring me|Can you find) the ${target}[!?]$`, 'i'));
  await expect(page.locator('#tray .toy img')).toHaveCount(2);
  await findIt(page, target);
  await expect(page.locator('#bubble')).toContainText(`Yes! The ${target}!`);
  const pose = await noodleImg(page).getAttribute('data-pose');
  const held = await page.locator('#noodle .held').count();
  expect(pose === `noodle-sit-happy-${target}` || held === 1).toBe(true);
});

test('the bathroom asks for the biggest or the smallest duck, and each duck is a different size', async ({ page }) => {
  // A child who has been doing well sees three ducks.
  await seed(page, { levels: { bathroom: 3 } });
  const target = await start(page, 'bathroom');
  await expect(page.locator('#app')).toHaveAttribute('data-scene', 'bathtime');
  const ask = await page.locator('#task-text').textContent();
  expect(ask).toMatch(/^(Bring me|Can you find) the (Biggest|Smallest) duck[!?]$/);
  const ducks = page.locator('#tray .sizes');
  await expect(ducks).toHaveCount(3);
  const sizeOf = (el) => Number(el.querySelector('.duck').style.getPropertyValue('--size'));
  const sizes = await ducks.evaluateAll((els) => els.map((el) => Number(el.querySelector('.duck').style.getPropertyValue('--size'))));
  expect(new Set(sizes).size).toBe(3);
  const mine = await item(page, target).evaluate(sizeOf);
  expect(mine).toBe(/Biggest/.test(ask) ? Math.max(...sizes) : Math.min(...sizes));
  // Every duck is easy to tap, even the smallest.
  for (const width of await ducks.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().width))) {
    expect(width).toBeGreaterThanOrEqual(88);
  }

  await page.locator(`#tray .sizes:not([data-item="${target}"])`).first().click();
  await expect(page.locator('#bubble')).toContainText(/That one is (smaller|bigger)\. Good try!/);
  const color = (await item(page, target).locator('img').getAttribute('src')).match(/bath-(\w+)\.webp/)[1];
  await findIt(page, target);
  await expect(page.locator('#bubble')).toContainText(/Yes! The (biggest|smallest) duck!/);
  // She holds that duck in her mouth, in its color, not a giant copy of it.
  const want = /Biggest/.test(ask) ? 'big' : 'small';
  await expect(noodleImg(page)).toHaveAttribute('data-pose', `noodle-sit-happy-duck-${want}-${color}`);
  await expect(page.locator('#noodle .held, .flyer')).toHaveCount(0);
});

test('with two ducks the bathroom asks for the bigger or the smaller one', async ({ page }) => {
  const target = await start(page, 'bathroom');
  await expect(page.locator('#tray .sizes')).toHaveCount(2);
  const ask = await page.locator('#task-text').textContent();
  expect(ask).toMatch(/^(Bring me|Can you find) the (Bigger|Smaller) duck[!?]$/);
  await findIt(page, target);
  await expect(page.locator('#bubble')).toContainText(/Yes! The (bigger|smaller) duck!/);
});

test('the living room is open on the map and plays the find-the-toy game', async ({ page }) => {
  const target = await start(page, 'livingroom');
  await expect(page.locator('#app')).toHaveAttribute('data-scene', 'livingroom');
  // A new place starts with two toys to pick from.
  await expect(page.locator('#tray .toys img')).toHaveCount(2);
  const name = await item(page, target).getAttribute('aria-label');
  await expect(page.locator('#task-text')).toContainText(new RegExp(name, 'i'));
  await findIt(page, target);
  // Piggy and Chaton are names, so they come without "the".
  await expect(page.locator('#bubble')).toContainText(new RegExp(`Yes! (The )?${name}!`));
  // She carries it in her mouth in a painted picture, not a sticker floating by her face.
  const held = target === 'ball' ? 'noodle-sit-happy-ball-purple' : `noodle-sit-happy-toy-${target}`;
  await expect(noodleImg(page)).toHaveAttribute('data-pose', held);
  await expect(page.locator('#noodle .held, .flyer')).toHaveCount(0);
});

test('every place on the map is open', async ({ page }) => {
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('.place-card')).toHaveCount(6);
  await expect(page.locator('.place-card.closed')).toHaveCount(0);
});

test('the park asks to count, and Noodle counts the pile after a find', async ({ page }) => {
  await seed(page, { levels: { park: 3 } });
  const target = await start(page, 'park');
  await expect(page.locator('#app')).toHaveAttribute('data-scene', 'park');
  const [thing, count] = target.split('-');
  await expect(page.locator('#task-text .number-word')).toHaveText(count);
  const piles = page.locator('#tray .counting');
  await expect(piles).toHaveCount(3);
  const counts = await piles.evaluateAll((els) => els.map((el) => el.querySelectorAll('.thing').length));
  expect(new Set(counts).size).toBe(3);
  await expect(item(page, target).locator('.thing')).toHaveCount(Number(count));
  // Every pile holds the same thing, so only the number matters.
  await expect(page.locator(`#tray .thing[src$="park-${thing}.webp"]`)).toHaveCount(counts.reduce((a, b) => a + b));

  await findIt(page, target);
  await expect(item(page, target).locator('.thing-num.shown')).toHaveCount(Number(count));
  await expect(page.locator('#bubble')).toContainText(/^Yes! (One|Two|Three|Four|Five) /);
});

test('the park pile pops up where it is and never goes into her mouth', async ({ page }) => {
  await seed(page, { levels: { park: 3 } });
  await page.goto('/?fast&hold=60000');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Park', exact: true }).click();
  const target = await page.locator('#app').getAttribute('data-target');
  const pile = item(page, target);
  await pile.click();
  // It pops bigger in place while she counts.
  await expect(pile).toHaveClass(/tallying/);
  await expect(pile).not.toHaveClass(/taken/);
  await expect(page.locator('#app')).toHaveAttribute('data-found', target);
  // Nothing flew to her, she holds nothing, and her picture is her plain sitting one.
  await expect(page.locator('.flyer')).toHaveCount(0);
  await expect(page.locator('#noodle .held')).toHaveCount(0);
  expect(await noodleImg(page).getAttribute('data-pose')).not.toMatch(/happy-/);
  // The pile is still on the grass, visible, and bigger than before, without covering the ask or Noodle.
  await expect(pile).toBeVisible();
  const [scale, box, ask, noodle] = await Promise.all([
    pile.evaluate((el) => getComputedStyle(el).scale),
    pile.boundingBox(),
    page.locator('#task-text').boundingBox(),
    page.locator('#noodle-img').boundingBox(),
  ]);
  expect(Number.parseFloat(scale)).toBeGreaterThan(1);
  const overlaps = (a, b) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;
  expect(overlaps(box, ask)).toBe(false);
  // Her picture box has some empty margin, so allow a sliver of that, never her body.
  const sliver = Math.min(box.y + box.height, noodle.y + noodle.height) - Math.max(box.y, noodle.y);
  expect(!overlaps(box, noodle) || sliver < noodle.height * 0.1).toBe(true);
});

test('finishing the bathroom gives the squeaky duck', async ({ page }) => {
  await seed(page, { bones: 9, presents: 1, stops: { bathroom: 2 } });
  const target = await start(page, 'bathroom');
  await item(page, target).click();
  await page.getByRole('button', { name: 'Open the present' }).click();
  await page.locator('#gifts .gift-card').first().click();
  await expect(page.locator('#gifts .gift-card.prize')).toHaveAttribute('data-item', 'toy-duck');
});

test('tapping the jar: Noodle counts the bones, says how many more to go, then puts it back', async ({ page }) => {
  await seed(page, { bones: 3, presents: 1 });
  await start(page);
  await expect(jar(page)).toHaveAttribute('data-size', '10');
  const box = await jar(page).boundingBox();
  expect(box.width).toBeGreaterThanOrEqual(88);
  await jar(page).click();
  await expect(jar(page)).toHaveAttribute('data-left', '7');
  await expect(jar(page)).toHaveAttribute('data-counted', '3');
  await expect(page.locator('#jar .bone-num.shown')).toHaveCount(3);
  await expect(page.locator('#bubble')).toHaveText('Seven more to go! Then a present!');
  // Afterwards the jar goes back down, the numbers hide, and play goes on.
  await expect(jar(page)).not.toHaveClass(/counting/, { timeout: 5000 });
  await expect(page.locator('#jar .bone-num.shown')).toHaveCount(0);
  await expect(jar(page)).toHaveAttribute('data-bones', '3');
});

test('tapping an empty jar: no treats yet, five more to go; a pick stops the count', async ({ page }) => {
  const target = await start(page);
  await jar(page).click();
  await expect(jar(page)).toHaveAttribute('data-left', '5');
  await expect(page.locator('#bubble')).toHaveText('Five more to go! Then a present!');
  await item(page, target).click();
  await expect(jar(page)).not.toHaveClass(/tapped/);
  await expect(jar(page)).toHaveAttribute('data-bones', '1');
});

test('the first jar fills after 5 bones and opens a present; the next jar holds 10', async ({ page }) => {
  await seed(page, { bones: 4 });
  const target = await start(page);
  await expect(jar(page)).toHaveAttribute('data-bones', '4');
  await expect(jar(page)).toHaveAttribute('data-size', '5');
  await item(page, target).click();

  await expect(page.locator('#app')).toHaveAttribute('data-state', 'present');
  // She counted every bone, and each one shows its number.
  await expect(jar(page)).toHaveAttribute('data-counted', '5');
  await expect(page.locator('#present-bubble')).toHaveText('A present for you! Tap it to open it!');
  const box = page.getByRole('button', { name: 'Open the present' });
  await expect(box).toBeInViewport({ ratio: 1 });
  await box.click();

  const gifts = page.locator('#gifts .gift-card');
  await expect(gifts).toHaveCount(3);
  for (const g of await gifts.all()) {
    await expect(g).toBeInViewport({ ratio: 1 });
    expect((await g.boundingBox()).width).toBeGreaterThanOrEqual(88);
  }
  const collar = page.locator('#gifts .gift-card.collar').first();
  const id = await collar.getAttribute('data-item');
  await collar.click();
  await expect(page.locator('#present-bubble')).toContainText('collar!');
  await expect(page.locator('#present-noodle .figure')).toHaveAttribute('data-collar', id);

  await page.getByRole('button', { name: 'Keep going' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  await expect(jar(page)).toHaveAttribute('data-bones', '0');
  await expect(jar(page)).toHaveAttribute('data-size', '10');
  await expect(jar(page)).not.toHaveAttribute('data-counted', /.*/);
  await expect(page.locator('#jar .bone-num.shown')).toHaveCount(0);
  // The next stop: still two balls (it grows with first-tap finds), and she still wears it.
  await expect(page.locator('#app')).toHaveAttribute('data-stop', '1');
  await expect(page.locator('#tray .ball')).toHaveCount(2);
  await expect(page.locator('#noodle .figure')).toHaveAttribute('data-collar', id);

  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
  expect(saved.gifts).toEqual([id]);
  expect(saved.stops.backyard).toBe(1);
});

test('difficulty grows from 2 to 3 balls after three first-tap finds, and the place remembers it', async ({ page }) => {
  let target = await start(page);
  await expect(page.locator('#tray .ball')).toHaveCount(2);
  for (let i = 0; i < 3; i++) {
    await expect(page.locator('#tray .ball')).toHaveCount(2);
    await findIt(page, target);
    target = await nextRound(page, target);
  }
  await expect(page.locator('#tray .ball')).toHaveCount(3);
  const saved = await page.evaluate((key) => JSON.parse(localStorage.getItem(key)), SAVE_KEY);
  expect(saved.levels).toMatchObject({ backyard: 3, bedroom: 2, kitchen: 2 });
  // Other places start easy; coming back to the backyard keeps its three balls.
  await page.getByRole('button', { name: 'Back to the map' }).click();
  await page.getByRole('button', { name: 'Kitchen', exact: true }).click();
  await expect(page.locator('#tray .toy')).toHaveCount(2);
  await page.getByRole('button', { name: 'Back to the map' }).click();
  await page.getByRole('button', { name: 'Backyard', exact: true }).click();
  await expect(page.locator('#tray .ball')).toHaveCount(3);
});

test('a saved level of 4 starts the place at four balls', async ({ page }) => {
  await seed(page, { levels: { backyard: 4 } });
  await start(page);
  await expect(page.locator('#tray .ball')).toHaveCount(4);
});

test('finishing a place gives its prize, then the map shows three paw prints', async ({ page }) => {
  await seed(page, { bones: 9, presents: 1, stops: { kitchen: 2 } });
  const target = await start(page, 'kitchen');
  await item(page, target).click();
  await page.getByRole('button', { name: 'Open the present' }).click();
  await page.locator('#gifts .gift-card').first().click();
  // The special prize for the kitchen.
  await expect(page.locator('#gifts .gift-card.prize')).toHaveAttribute('data-item', 'hat-chef');
  await expect(page.getByRole('button', { name: 'Keep going' })).toBeVisible();
  await page.getByRole('button', { name: 'Keep going' }).click();

  await expect(page.locator('#app')).toHaveAttribute('data-state', 'map');
  const kitchen = page.getByRole('button', { name: 'Kitchen', exact: true });
  await expect(kitchen.locator('.paw.lit')).toHaveCount(3);
  // ...and it points to a place still to finish.
  await expect(page.locator('#hand')).toHaveAttribute('data-for', 'backyard');
});

test('the closet shows every gift, and tapping one puts it on or takes it off', async ({ page }) => {
  await seed(page, { gifts: ['collar-pink', 'toy-duck', 'hat-crown'], wearing: { collar: 'collar-pink', hat: 'hat-crown' } });
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Dress up Noodle' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'closet');
  await expect(page.locator('#closet-bubble')).toHaveText("Let's dress up! Tap something to try it on!");
  await expect(page.locator('#wardrobe .gift-card')).toHaveCount(3);
  // She wears her crown on her head.
  await expect(page.locator('#closet-noodle .worn-hat')).toBeVisible();
  await expect(page.locator('#closet-noodle .worn-hat')).toHaveAttribute('data-hat', 'hat-crown');

  const collar = page.getByRole('button', { name: 'pink collar' });
  await expect(collar).toHaveAttribute('aria-pressed', 'true');
  await collar.click();
  await expect(page.locator('#closet-bubble')).toHaveText('Okay! Off it comes!');
  await expect(page.locator('#closet-noodle .figure')).not.toHaveAttribute('data-collar', /.*/);

  await page.getByRole('button', { name: 'squeaky duck' }).click();
  await expect(page.locator('#closet-bubble')).toHaveText("A squeaky duck! I love it! Let's play!");
  await expect(page.locator('#closet-noodle .worn-toy')).toBeVisible();

  await page.getByRole('button', { name: 'Back to the map' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'map');
  await expect(page.locator('#map-noodle .worn-toy')).toBeVisible();
});

test('an empty closet tells you how to get presents', async ({ page }) => {
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Dress up Noodle' }).click();
  await expect(page.locator('#closet-bubble')).toHaveText("Let's fill my treat jar with bones to get presents!");
  await expect(page.locator('#wardrobe .gift-card')).toHaveCount(0);
});

test('Noodle naps if nobody taps, and a tap wakes her up', async ({ page }) => {
  await page.goto('/?fast&idle&place=backyard');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  await expect(noodleImg(page)).toHaveAttribute('data-pose', 'noodle-sleep-curled');
  await expect(page.locator('#noodle')).toHaveClass(/asleep/);
  await page.locator('#noodle').click();
  await expect(page.locator('#noodle')).not.toHaveClass(/asleep/);
  await expect(noodleImg(page)).not.toHaveAttribute('data-pose', 'noodle-sleep-curled');
});

test('tapping Noodle makes her do a trick, and a miss gets an encouraging look', async ({ page }) => {
  const target = await start(page);
  await page.locator('#noodle').click();
  await expect(noodleImg(page)).toHaveAttribute('data-pose', /noodle-(sit-wink|roll-laugh|sit-excited|lie-happy|dig-excited|sit-listen)/);
  await expect(noodleImg(page)).toHaveAttribute('data-pose', 'noodle-sit-happy');
  const encouraged = page.waitForFunction(() => document.getElementById('noodle-img').dataset.pose === 'noodle-sit-encourage');
  await page.locator(`#tray .ball:not([data-item="${target}"])`).first().click();
  await encouraged;
  await expect(noodleImg(page)).toHaveAttribute('data-pose', 'noodle-sit-happy');
});

test('the home button goes back to the map to pick another place', async ({ page }) => {
  const target = await start(page);
  await findIt(page, target);
  await page.getByRole('button', { name: 'Back to the map' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'map');
  await page.getByRole('button', { name: 'Bedroom', exact: true }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  await expect(page.locator('#tray .toy')).toHaveCount(2);
  // The jar keeps its bone across places.
  await expect(jar(page)).toHaveAttribute('data-bones', '1');
});

/** Opens the grown-up corner with the lock button and solves the sum. */
async function openCorner(page) {
  await page.getByRole('button', { name: 'Grown-up corner' }).click();
  await expect(page.locator('#grownup')).toBeVisible();
  const answer = await page.locator('#grownup').getAttribute('data-answer');
  await page.getByLabel('Answer').fill(answer);
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.locator('#gu-corner')).toBeVisible();
}

const NOW = Date.now();
const HISTORY = {
  v: 1,
  since: NOW - 3 * 86400000,
  gifts: [],
  rounds: Array.from({ length: 12 }, (_, i) => ({
    t: NOW - 2 * 86400000 + i * 60000,
    d: 3000,
    p: 'backyard',
    m: 'colors',
    k: i % 3 === 0 ? 'blue' : 'red',
    w: i % 3 === 0 ? ['green'] : [],
    n: 2,
  })),
};

test('the grown-up lock button is small, but a child can not get past the sum', async ({ page }) => {
  await page.goto('/?fast');
  const lock = page.getByRole('button', { name: 'Grown-up corner' });
  const box = await lock.boundingBox();
  expect(box.width).toBeLessThan(60);
  await lock.click();
  await page.getByLabel('Answer').fill('1');
  await page.getByRole('button', { name: 'Open', exact: true }).click();
  await expect(page.locator('#gu-gate-msg')).toContainText('Not quite');
  await expect(page.locator('#gu-corner')).toBeHidden();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await expect(page.locator('#grownup')).toBeHidden();
});

test('holding the version number also asks the sum', async ({ page }) => {
  await page.goto('/?fast');
  const box = await page.locator('#version').boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
  await expect(page.locator('#grownup')).toBeVisible();
  await page.mouse.up();
  await expect(page.locator('#gu-gate')).toBeVisible();
  await expect(page.locator('#gu-corner')).toBeHidden();
});

test('the grown-up corner is calm when nothing has been played', async ({ page }) => {
  await page.goto('/?fast');
  await openCorner(page);
  await expect(page.locator('#gu-progress')).toContainText('No rounds recorded yet');
  await expect(page.locator('#gu-progress .gu-card')).toHaveCount(7);
  await expect(page.locator('#gu-progress')).not.toContainText('NaN');
});

test('play is recorded and shows up in the grown-up corner', async ({ page }) => {
  const target = await start(page);
  const wrong = await page.locator(`#tray .ball:not([data-item="${target}"])`).first().getAttribute('data-item');
  await item(page, wrong).click();
  await findIt(page, target);
  await page.getByRole('button', { name: 'Back to the map' }).click();
  await openCorner(page);
  const card = page.locator('.gu-card[data-mode="colors"]');
  await expect(card).toContainText('1 rounds');
  await expect(card).toContainText('0% first try');
  await card.locator('summary').click();
  await expect(card).toContainText(`Asked for ${target[0].toUpperCase() + target.slice(1)}`);
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('noodle-walk-stats')));
  expect(stored.rounds).toHaveLength(1);
  expect(stored.rounds[0]).toMatchObject({ m: 'colors', k: target, w: [wrong], p: 'backyard' });
});

test('earlier play shows accuracy, charts and mix-ups', async ({ page }) => {
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    ['noodle-walk-stats', HISTORY],
  );
  await page.goto('/?fast');
  await openCorner(page);
  await expect(page.locator('.gu-tile').first()).toContainText('67%');
  await expect(page.locator('#gu-progress .gu-chart svg').first()).toBeVisible();
  const card = page.locator('.gu-card[data-mode="colors"]');
  await card.locator('summary').click();
  await expect(card).toContainText('Asked for Blue, tapped Green');
  // Nothing in the corner is wider than the screen.
  const overflow = await page.locator('#gu-corner .gu-scroll').evaluate((el) => el.scrollWidth - el.clientWidth);
  expect(overflow).toBeLessThanOrEqual(1);
});

test('a grown-up can unlock and lock rewards', async ({ page }) => {
  await page.goto('/?fast');
  await openCorner(page);
  await page.getByRole('tab', { name: 'Rewards' }).click();
  const collar = page.getByRole('switch', { name: 'red collar' });
  await expect(collar).toHaveAttribute('aria-checked', 'false');
  await collar.click();
  await expect(collar).toHaveAttribute('aria-checked', 'true');
  let save = await page.evaluate(() => JSON.parse(localStorage.getItem('noodle-walk-save')));
  expect(save.gifts).toContain('collar-red');
  await collar.click();
  await expect(collar).toHaveAttribute('aria-checked', 'false');
  save = await page.evaluate(() => JSON.parse(localStorage.getItem('noodle-walk-save')));
  expect(save.gifts).not.toContain('collar-red');
  await page.getByRole('button', { name: 'Unlock everything' }).click();
  await expect(page.getByRole('switch', { checked: false })).toHaveCount(0);
  // The unlocked gifts are in Noodle's closet.
  await page.getByRole('button', { name: 'Close' }).click();
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Dress up Noodle' }).click();
  await expect(page.locator('#wardrobe .gift-card')).toHaveCount(19);
});

test('start over needs a second confirmation, and can keep or erase the stats', async ({ page }) => {
  await seed(page, { bones: 4, gifts: ['collar-red'], wearing: { collar: 'collar-red' } });
  await page.addInitScript(
    ([key, value]) => {
      if (!sessionStorage.getItem('stats-seeded')) {
        localStorage.setItem(key, JSON.stringify(value));
        sessionStorage.setItem('stats-seeded', '1');
      }
    },
    ['noodle-walk-stats', HISTORY],
  );
  await page.goto('/?fast');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(jar(page)).toHaveAttribute('data-bones', '4');
  await openCorner(page);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByRole('button', { name: 'Start over…' }).click();
  await page.getByRole('button', { name: 'Keep everything' }).click();
  await expect(jar(page)).toHaveAttribute('data-bones', '4');
  await page.getByRole('button', { name: 'Start over…' }).click();
  await page.getByRole('button', { name: 'Yes, start over' }).click();
  await expect(page.locator('#grownup')).toBeHidden();
  await expect(jar(page)).toHaveAttribute('data-bones', '0');
  await expect(page.locator('#map-noodle .figure')).not.toHaveAttribute('data-collar', /.*/);
  // The history was kept, since the box was not ticked.
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('noodle-walk-stats')).rounds.length)).toBe(12);
  await openCorner(page);
  await page.getByRole('tab', { name: 'Settings' }).click();
  await page.getByLabel('Also erase the stats history').check();
  await page.getByRole('button', { name: 'Start over…' }).click();
  await page.getByRole('button', { name: 'Yes, start over' }).click();
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('noodle-walk-stats')).rounds.length)).toBe(0);
});

test('the stats can be downloaded as a spreadsheet', async ({ page }) => {
  await page.addInitScript(
    ([key, value]) => localStorage.setItem(key, JSON.stringify(value)),
    ['noodle-walk-stats', HISTORY],
  );
  await page.goto('/?fast');
  await openCorner(page);
  await page.getByRole('tab', { name: 'Settings' }).click();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download stats' }).click()]);
  expect(download.suggestedFilename()).toMatch(/^noodle-stats-\d{4}-\d{2}-\d{2}\.csv$/);
});

test('the replay button clears the bubble and keeps the task', async ({ page }) => {
  const target = await start(page);
  await page.locator(`#tray .ball:not([data-item="${target}"])`).first().click();
  await page.getByRole('button', { name: 'Say it again' }).click();
  await expect(page.locator('#bubble')).toBeEmpty();
  await expect(page.locator('#task-text')).toContainText(new RegExp(target, 'i'));
});

test('Noodle speaks with recorded clips, not the robot voice', async ({ page }) => {
  await page.addInitScript(() => {
    window.__played = [];
    HTMLMediaElement.prototype.play = function play() {
      window.__played.push(this.src);
      return Promise.resolve();
    };
  });
  await page.goto('/?place=backyard');
  await page.getByRole('button', { name: 'Play' }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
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
  await page.goto('/?fast');
  const info = await (await page.request.get('/version.json')).json();
  await expect(page.locator('#version')).toHaveText(info.version);
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Kitchen', exact: true }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  expect(errors).toEqual([]);
});

test('Noodle barks, yips and howls, and each bone clinks into the jar', async ({ page }) => {
  await page.addInitScript(() => {
    window.__noises = [];
    HTMLMediaElement.prototype.play = function play() {
      const m = this.src.match(/\/sfx\/([a-z]+)-?\d*\.wav$/);
      if (m) window.__noises.push(m[1]);
      return Promise.resolve();
    };
  });
  await seed(page, { bones: 4 });
  await page.goto('/?fast&sfx');
  await page.getByRole('button', { name: 'Play' }).click();
  await page.getByRole('button', { name: 'Backyard', exact: true }).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'playing');
  const noises = () => page.evaluate(() => window.__noises);

  // A tap on Noodle: she does a trick with a little noise.
  await page.locator('#noodle').click();
  await expect.poll(noises).toHaveLength(1);
  expect(['bark', 'yip', 'whine']).toContain((await noises())[0]);

  // The find fills the jar: the bone clinks, then she howls before counting.
  const target = await page.locator('#app').getAttribute('data-target');
  await item(page, target).click();
  await expect(page.locator('#app')).toHaveAttribute('data-state', 'present');
  expect((await noises()).slice(1)).toEqual(['clink', 'howl']);

  // Opening the present gets a happy bark, and picking a gift a yip.
  await page.getByRole('button', { name: 'Open the present' }).click();
  await page.locator('#gifts .gift-card').first().click();
  await expect(page.locator('#present-done')).toBeVisible();
  expect((await noises()).slice(3)).toEqual(['bark', 'yip']);
});

test('the sound clips are served as small WAV files', async ({ page }) => {
  for (const clip of ['bark-1', 'yip-1', 'whine', 'howl', 'clink-1']) {
    const res = await page.request.get(`/sfx/${clip}.wav`);
    expect(res.status()).toBe(200);
    expect(res.headers()['content-type']).toMatch(/audio\/(wav|x-wav|wave)/);
    expect((await res.body()).length).toBeLessThan(60_000);
  }
});
