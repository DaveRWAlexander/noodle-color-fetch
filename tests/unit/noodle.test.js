// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { noodleHtml, handSvg, nextArrowSvg } from '../../app/js/noodle.js';
import {
  POSE,
  TAP_POSES,
  nextTapPose,
  nextPose,
  CHEER_POSES,
  idleTimes,
  MOUTH,
  spriteUrl,
  collarUrl,
  baseSprite,
  fetchSprite,
  spritesFor,
  collarPaint,
  collarSvg,
  giftPicture,
  HAT_FIT,
  hatPlacement,
} from '../../app/js/sprites.js';
import { readFileSync } from 'node:fs';
import { jarSvg, jarShineSvg, presentSvg, closetSvg, pawSvg, boneLayout, JAR_INSIDE } from '../../app/js/drawings.js';
import { COLORS } from '../../app/js/modes/colors.js';
import { SHAPES } from '../../app/js/modes/shapes.js';
import { COMBOS } from '../../app/js/modes/combo.js';
import { FOODS, foodsMode } from '../../app/js/modes/foods.js';
import { GIFTS } from '../../app/js/gifts.js';
import { JAR_SIZE, FIRST_JAR_SIZE } from '../../app/js/trunk.js';

const parse = (markup) => {
  const host = document.createElement('div');
  host.innerHTML = markup;
  return host;
};
const onDisk = (url) => existsSync(`${process.cwd()}/app/${url}`);

describe('Noodle', () => {
  it('starts sitting, with her collar layer ready to repaint', () => {
    const host = parse(noodleHtml());
    const img = host.querySelector('img.noodle-img');
    expect(img.id).toBe('noodle-img');
    expect(img.getAttribute('src')).toBe(spriteUrl(POSE.sit));
    expect(img.getAttribute('alt')).toMatch(/poodle/i);
    expect(img.dataset.pose).toBe(POSE.sit);
    expect(host.querySelector('.figure').getAttribute('style')).toContain(collarUrl(POSE.sit));
    expect(host.querySelector('.collar-tint')).not.toBeNull();
    expect(host.querySelector('.worn-toy').hidden).toBe(true);
  });

  it('can be drawn again under another id and pose', () => {
    const img = parse(noodleHtml({ id: 'map-noodle-img', pose: POSE.map })).querySelector('img');
    expect(img.id).toBe('map-noodle-img');
    expect(img.dataset.pose).toBe(POSE.map);
  });

  it('has a picture and a collar layer for every moment of the game', () => {
    for (const id of Object.values(POSE)) {
      expect(onDisk(spriteUrl(id)), id).toBe(true);
      expect(onDisk(collarUrl(id)), id).toBe(true);
    }
  });

  it('never repeats a tap pose twice in a row, and never shows a ball that is not purple', () => {
    let last = null;
    for (const v of [0, 0.3, 0.6, 0.99, 0, 0.5]) {
      const next = nextTapPose(last, () => v);
      expect(TAP_POSES).toContain(next);
      expect(next).not.toBe(last);
      last = next;
    }
    // Her favorite ball is purple, so the painted poses with a red ball stay unused.
    for (const id of Object.values(POSE)) expect(id).not.toMatch(/happy-ball$/);
  });

  it('celebrates each find with a different move than last time', () => {
    let last = null;
    for (const v of [0, 0.4, 0.99, 0.2]) {
      const next = nextPose(CHEER_POSES, last, () => v);
      expect(CHEER_POSES).toContain(next);
      expect(next).not.toBe(last);
      last = next;
    }
    expect(CHEER_POSES).toContain(POSE.celebrate);
  });

  it('waits a while before she gets playful, then sleepy, then naps', () => {
    const t = idleTimes();
    expect(t.bow).toBeGreaterThanOrEqual(8000);
    expect(t.sleepy).toBeGreaterThan(t.bow);
    expect(t.sleep).toBeGreaterThan(t.sleepy);
    expect(idleTimes(0.5).bow).toBe(t.bow / 2);
  });

  it('holds every ball, shape and combo toy in a painted picture', () => {
    const urls = [
      ...COLORS.map((c) => fetchSprite('colors', c)),
      ...SHAPES.flatMap((s) => COLORS.map((c) => fetchSprite('shapes', s, c))),
      ...COMBOS.map((c) => fetchSprite('combo', c)),
    ];
    for (const id of urls) {
      expect(onDisk(spriteUrl(id)), id).toBe(true);
      expect(onDisk(collarUrl(id)), id).toBe(true);
    }
    expect(fetchSprite('colors', COLORS[1])).toBe('noodle-sit-happy-ball-blue');
    expect(fetchSprite('shapes', SHAPES[0])).toBeNull();
    expect(fetchSprite('foods', FOODS[0])).toBeNull();
  });

  it('holds every food in a painted picture, with its collar layer', () => {
    for (const food of FOODS) {
      const id = foodsMode.fetchSprite(food);
      expect(id, food.id).toBeTruthy();
      expect(onDisk(spriteUrl(id)), id).toBe(true);
      expect(onDisk(collarUrl(id)), id).toBe(true);
    }
  });

  it('holds the big or the little bath duck, in every duck color', () => {
    for (const want of ['big', 'small']) {
      for (const color of COLORS) {
        const id = fetchSprite('sizes', { id: `${want}-0`, want }, color);
        expect(id).toBe(`noodle-sit-happy-duck-${want}-${color.id}`);
        expect(onDisk(spriteUrl(id)), id).toBe(true);
        expect(onDisk(collarUrl(id)), id).toBe(true);
      }
    }
    // Only the duck Noodle asked for is ever fetched; an other duck has no picture.
    expect(fetchSprite('sizes', { id: 'duck-0', want: null, size: 0.5 }, COLORS[0])).toBeNull();
  });

  it('shares one collar layer between the colors of a pose', () => {
    expect(baseSprite('noodle-sit-happy-ball-red')).toBe('noodle-sit-happy-ball');
    expect(baseSprite('noodle-sit-happy-star-pink')).toBe('noodle-sit-happy-star');
    expect(baseSprite('noodle-sit-happy')).toBe('noodle-sit-happy');
  });

  it('lists the pictures a game needs, so they can load ahead', () => {
    const urls = spritesFor('colors', COLORS);
    expect(urls).toContain(spriteUrl('noodle-sit-happy-ball-green'));
    expect(urls).toContain(spriteUrl(POSE.present));
    expect(spritesFor('combo', COMBOS.slice(0, 2))).toContain(spriteUrl(fetchSprite('combo', COMBOS[0])));
    expect(spritesFor('shapes')).toHaveLength(new Set(Object.values(POSE)).size);
  });

  it('keeps the mouth inside the picture', () => {
    for (const v of [MOUTH.x, MOUTH.y, MOUTH.size]) {
      expect(v).toBeGreaterThan(0);
      expect(v).toBeLessThan(1);
    }
  });

  it('draws the hint hand and the Next arrow', () => {
    expect(parse(handSvg()).querySelectorAll('rect').length).toBeGreaterThan(4);
    expect(parse(nextArrowSvg()).querySelector('text').textContent).toBe('Next');
    expect(parse(nextArrowSvg('Go')).querySelector('text').textContent).toBe('Go');
  });
});

describe('what Noodle wears', () => {
  it('paints every collar gift', () => {
    for (const gift of GIFTS.filter((g) => g.kind === 'collar')) {
      expect(collarPaint(gift.look)).toBeTruthy();
      const svg = parse(collarSvg(gift)).querySelector('svg');
      expect(svg.getAttribute('aria-hidden')).toBe('true');
    }
    expect(collarPaint({ color: '#e53935' })).toBe('#e53935');
    expect(collarPaint({ pattern: 'rainbow' })).toContain('linear-gradient');
    expect(collarPaint({ pattern: 'gold' })).toContain('linear-gradient');
    expect(collarPaint({ pattern: 'dots', color: '#e53935' })).toContain('#e53935');
    expect(collarPaint()).toMatch(/^#/);
  });

  it('draws the rainbow and gold collars with gradients and the polka dots with dots', () => {
    const byId = (id) => GIFTS.find((g) => g.id === id);
    expect(parse(collarSvg(byId('collar-rainbow'))).querySelector('linearGradient')).not.toBeNull();
    expect(parse(collarSvg(byId('collar-gold'))).querySelector('linearGradient')).not.toBeNull();
    expect(parse(collarSvg(byId('collar-dots'))).querySelectorAll('circle').length).toBeGreaterThan(8);
  });

  it('shows painted toys as pictures that exist', () => {
    for (const gift of GIFTS.filter((g) => g.kind === 'toy')) {
      const img = parse(giftPicture(gift)).querySelector('img');
      expect(onDisk(img.getAttribute('src')), gift.id).toBe(true);
    }
    expect(parse(giftPicture(GIFTS[0])).querySelector('svg')).not.toBeNull();
  });
});

describe('hats', () => {
  const manifest = JSON.parse(readFileSync(`${process.cwd()}/app/assets/noodle/manifest.json`, 'utf8'));
  const meta = (id) => manifest.assets.find((a) => a.id === id);

  it('has painted art and a fit for every hat', () => {
    for (const gift of GIFTS.filter((g) => g.kind === 'hat')) {
      expect(onDisk(gift.art), gift.id).toBe(true);
      expect(HAT_FIT[gift.id], gift.id).toBeTruthy();
    }
  });

  it('sits a hat on her head top, inside the picture', () => {
    const at = hatPlacement(meta('noodle-sit-happy'), HAT_FIT['hat-crown']);
    const [left, top, width] = [at.left, at.top, at.width].map(parseFloat);
    expect(left).toBeGreaterThan(30);
    expect(left + width).toBeLessThan(100);
    expect(top).toBeGreaterThan(5);
    expect(top).toBeLessThan(20);
    expect(at.shift).toBe('-100%');
    expect(hatPlacement(meta('noodle-sit-happy'), { ...HAT_FIT['hat-flowers'], anchor: 'center' }).shift).toBe('-50%');
  });

  it('handles wide poses that fill the box sideways, and missing anchors', () => {
    const wide = hatPlacement(meta('noodle-sit-happy-trophy'), HAT_FIT['hat-party']);
    expect(parseFloat(wide.top)).toBeGreaterThan(parseFloat(hatPlacement(meta('noodle-sit-happy'), HAT_FIT['hat-party']).top));
    const bare = hatPlacement({ width: 600, height: 900 }, { w: 0.2, dy: 0.1 });
    expect(bare.tilt).toBe('0deg');
  });
});

describe('treasure trunk drawings', () => {
  it('has a spot inside the jar for every bone', () => {
    for (const size of [FIRST_JAR_SIZE, JAR_SIZE]) {
      const { spots, width } = boneLayout(size);
      expect(spots).toHaveLength(size);
      expect(width).toBeGreaterThan(20);
      expect(width).toBeLessThan(40);
      for (const [x, y] of spots) {
        expect(x).toBeGreaterThan(15);
        expect(x).toBeLessThan(85);
        expect(y).toBeGreaterThan(30);
        expect(y).toBeLessThan(95);
      }
      // The top bone reaches near the top of the glass, so a full jar looks full.
      expect(Math.min(...spots.map(([, y]) => y))).toBeLessThan(50);
    }
    expect(boneLayout(7)).toBe(boneLayout(JAR_SIZE));
    expect(JAR_INSIDE.bottom + JAR_INSIDE.height).toBeLessThan(80);
  });

  it('draws the jar, the present with a lid that comes off, the closet and paw prints', () => {
    expect(parse(jarSvg()).querySelector('svg.jar-glass')).not.toBeNull();
    expect(parse(jarShineSvg()).querySelector('svg.jar-shine')).not.toBeNull();
    expect(parse(presentSvg()).querySelector('.present-lid')).not.toBeNull();
    expect(parse(closetSvg()).querySelector('svg')).not.toBeNull();
    expect(pawSvg(true)).toContain('#ffcf3f');
    expect(pawSvg(false)).not.toContain('#ffcf3f');
  });
});
