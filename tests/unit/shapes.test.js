import { describe, it, expect } from 'vitest';
import { shapesMode, SHAPES, shapeSvg, allLines as shapeLines } from '../../app/js/modes/shapes.js';
import { comboMode, COMBOS, pickLookAlikes, allLines as comboLines } from '../../app/js/modes/combo.js';
import { MODES, MENU_LINES, LINES_BY_MODE, modeById, modeIcon, allLines as menuLines } from '../../app/js/modes/index.js';
import { COLORS, PRAISE, MAX_COUNTED } from '../../app/js/modes/colors.js';
import { createGame } from '../../app/js/game.js';
import { clipName } from '../../app/js/voice.js';

function seeded(seed = 1) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const [red, blue] = COLORS;
const byId = (id) => SHAPES.find((s) => s.id === id);

describe('shapes mode', () => {
  it('has the five shapes a five-year-old knows', () => {
    expect(SHAPES.map((s) => s.id)).toEqual(['circle', 'square', 'triangle', 'star', 'heart']);
  });

  it('speaks short, simple lines', () => {
    const tri = byId('triangle');
    expect(shapesMode.prompt(tri)).toBe('Bring me the triangle!');
    expect(shapesMode.retry(byId('star'), tri)).toBe("That's the star. Good try! Can you find the triangle?");
    expect(shapesMode.praise(tri, () => 0)).toBe(`Yes! The triangle! ${PRAISE[0]}`);
    expect(shapesMode.milestone(5)).toBe('Wow! You found 5 shapes! Noodle is so happy!');
    expect(shapesMode.milestone(MAX_COUNTED + 5)).toMatch(/so many shapes/);
  });

  it('shows the same words as it says', () => {
    const html = shapesMode.promptHtml(byId('heart'));
    expect(html.replace(/<[^>]+>/g, '').toLowerCase()).toBe('bring me the heart!');
  });

  it('paints every toy on screen a different color', () => {
    const paints = shapesMode.paint(SHAPES.slice(0, 4), seeded(3));
    expect(new Set(paints.map((p) => p.id)).size).toBe(4);
  });

  it('draws each shape in the color it is given', () => {
    for (const shape of SHAPES) {
      const svg = shapeSvg(shape, blue);
      expect(svg).toContain(`stop-color="${blue.hex}"`);
      expect(svg).toContain(shape.path);
      expect(svg).toContain('aria-hidden="true"');
    }
    expect(shapesMode.render(byId('star'))).toContain(red.hex);
    expect(shapesMode.carryColor(byId('star'), blue)).toBe(blue.hex);
    expect(shapesMode.carryColor(byId('star'))).toBe(red.hex);
  });

  it('lists every line it can say', () => {
    const lines = shapeLines();
    const n = SHAPES.length;
    expect(lines).toHaveLength(n + n * PRAISE.length + n * (n - 1) + MAX_COUNTED / 5 + 1);
    expect(lines).toContain('Bring me the star!');
  });
});

describe('colors and shapes together', () => {
  it('has every color in every shape', () => {
    expect(COMBOS).toHaveLength(COLORS.length * SHAPES.length);
    expect(new Set(COMBOS.map((c) => c.id)).size).toBe(COMBOS.length);
    expect(COMBOS.find((c) => c.id === 'green-triangle').name).toBe('green triangle');
  });

  it('asks for both words, and shows each in its own style', () => {
    const item = COMBOS.find((c) => c.id === 'green-triangle');
    expect(comboMode.prompt(item)).toBe('Bring me the green triangle!');
    const html = comboMode.promptHtml(item);
    expect(html).toContain(item.color.hex);
    expect(html.replace(/<[^>]+>/g, '')).toBe('Bring me the Green Triangle!');
    expect(comboMode.render(item)).toContain(item.color.hex);
    expect(comboMode.carryColor(item)).toBe(item.color.hex);
  });

  it('offers look-alikes that share the color or the shape', () => {
    const rng = seeded(7);
    for (const target of COMBOS) {
      for (const count of [2, 3]) {
        const others = pickLookAlikes(target, count, rng);
        expect(others).toHaveLength(count);
        expect(new Set(others.map((o) => o.id)).size).toBe(count);
        for (const o of others) {
          expect(o.id).not.toBe(target.id);
          expect(o.color === target.color || o.shape === target.shape).toBe(true);
        }
        // Both kinds, so the child needs both words
        expect(others.some((o) => o.color === target.color)).toBe(true);
        expect(others.some((o) => o.shape === target.shape)).toBe(true);
      }
    }
  });

  it('stops when it runs out of look-alikes', () => {
    expect(pickLookAlikes(COMBOS[0], 50, seeded(2))).toHaveLength(COLORS.length - 1 + SHAPES.length - 1);
  });

  it('says praise and retries as two recorded lines', () => {
    const [a, b] = COMBOS;
    expect(comboMode.praise(a, () => 0)).toEqual(['Yes! The red circle!', PRAISE[0]]);
    expect(comboMode.retry(b, a)).toEqual(["That's the red square.", 'Good try! Can you find the red circle?']);
    expect(comboMode.milestone(10)).toBe('Wow! You found 10 toys! Noodle is so happy!');
    expect(comboMode.milestone(MAX_COUNTED + 5)).toMatch(/so many toys/);
  });

  it('lists every line it can say, as few as possible', () => {
    const lines = comboLines();
    const n = COMBOS.length;
    expect(lines).toHaveLength(PRAISE.length + n * 4 + MAX_COUNTED / 5 + 1);
    const rng = seeded(4);
    for (let i = 0; i < 100; i++) {
      const [x, y] = [COMBOS[Math.floor(rng() * n)], COMBOS[Math.floor(rng() * n)]];
      for (const line of [comboMode.prompt(x), ...comboMode.praise(x, rng), ...comboMode.retry(y, x)]) {
        expect(lines).toContain(line);
      }
    }
  });

  it('plays a whole game through the engine', () => {
    const game = createGame(comboMode, { rng: seeded(11) });
    for (let i = 0; i < 30; i++) {
      const { choices, target } = game.nextRound();
      expect(choices).toContain(target);
      for (const c of choices) {
        expect(c.color === target.color || c.shape === target.shape).toBe(true);
      }
      expect(game.guess(target.id).correct).toBe(true);
    }
    expect(game.getState().choiceCount).toBe(4);
  });
});

describe('start menu', () => {
  it('offers colors, shapes, then both', () => {
    expect(MODES.map((m) => m.id)).toEqual(['colors', 'shapes', 'combo']);
    expect(modeById('shapes')).toBe(shapesMode);
    expect(modeById('nope').id).toBe('colors');
    expect(modeById(null).id).toBe('colors');
  });

  it('names every game out loud', () => {
    for (const m of MODES) expect(MENU_LINES[m.id]).toBeTruthy();
    expect(menuLines()).toContain(MENU_LINES.question);
  });

  it('shows three toys on each card', () => {
    for (const m of MODES) {
      expect(modeIcon(m.id).match(/<svg/g)).toHaveLength(3);
    }
  });

  it('knows the lines of each game, for loading ahead', () => {
    for (const m of MODES) expect(LINES_BY_MODE[m.id]().length).toBeGreaterThan(10);
  });

  it('never gives two lines the same recording file', () => {
    const all = [...new Set(MODES.flatMap((m) => LINES_BY_MODE[m.id]()).concat(menuLines()))];
    expect(new Set(all.map(clipName)).size).toBe(all.length);
  });
});
