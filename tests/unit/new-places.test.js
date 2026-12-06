import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { createGame } from '../../app/js/game.js';
import { clipName } from '../../app/js/voice.js';
import { COLORS } from '../../app/js/modes/colors.js';
import { sizesMode, sizeSteps, duckArt, allLines as sizeLines } from '../../app/js/modes/sizes.js';
import { toysMode, TOYS, toyArt, allLines as toyLines } from '../../app/js/modes/toys.js';
import { countingMode, PILES, THINGS, thingArt, pileName, pileHtml, allLines as countLines } from '../../app/js/modes/counting.js';

const seq = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};

describe('bath time: big and small', () => {
  it('has a duck sticker in every color', () => {
    for (const color of COLORS) expect(existsSync(`${process.cwd()}/app/${duckArt(color)}`), color.id).toBe(true);
  });

  it('spreads the sizes out, from small to the whole button', () => {
    expect(sizeSteps(2)).toEqual([0.42, 1]);
    const four = sizeSteps(4);
    expect(four).toHaveLength(4);
    expect(four[0]).toBe(0.42);
    expect(four[3]).toBe(1);
    for (let i = 1; i < four.length; i++) expect(four[i] - four[i - 1]).toBeGreaterThan(0.15);
  });

  it('always wants the biggest or the smallest duck on the water', () => {
    for (const count of [2, 3, 4]) {
      const game = createGame(sizesMode, { startChoices: count, maxChoices: count });
      for (let r = 0; r < 20; r++) {
        const { choices, target } = game.nextRound();
        expect(choices).toHaveLength(count);
        const sizes = choices.map((c) => c.size);
        expect(new Set(sizes).size).toBe(count);
        expect(new Set(choices.map((c) => c.id)).size).toBe(count);
        expect(target.size).toBe(target.want === 'big' ? Math.max(...sizes) : Math.min(...sizes));
        expect(target.ducks).toBe(count);
        expect(game.guess(target.id).correct).toBe(true);
      }
    }
  });

  it('says bigger or smaller for two ducks, biggest or smallest for more', () => {
    for (const [count, words] of [
      [2, /^(Bring me|Can you find) the (bigger|smaller) duck[!?]$/],
      [3, /^(Bring me|Can you find) the (biggest|smallest) duck[!?]$/],
      [4, /^(Bring me|Can you find) the (biggest|smallest) duck[!?]$/],
    ]) {
      const game = createGame(sizesMode, { startChoices: count, maxChoices: count });
      for (let r = 0; r < 10; r++) {
        const { target } = game.nextRound();
        expect(sizesMode.prompt(target, r % 2)).toMatch(words);
        game.guess(target.id);
      }
    }
  });

  it('asks for both words, sometimes the same one twice in a row', () => {
    const game = createGame(sizesMode, { startChoices: 3, maxChoices: 3 });
    const wants = Array.from({ length: 60 }, () => {
      const { target } = game.nextRound();
      game.guess(target.id);
      return target.want;
    });
    expect(new Set(wants)).toEqual(new Set(['big', 'small']));
    expect(wants.some((w, i) => i > 0 && w === wants[i - 1])).toBe(true);
  });

  it('says which way to look after a miss', () => {
    const big = { want: 'big', ducks: 3, size: 1 };
    const small = { want: 'small', ducks: 4, size: 0.42 };
    const bigger = { want: 'big', ducks: 2, size: 1 };
    const smaller = { want: 'small', ducks: 2, size: 0.42 };
    expect(sizesMode.prompt(big)).toBe('Bring me the biggest duck!');
    expect(sizesMode.prompt(small, 1)).toBe('Can you find the smallest duck?');
    expect(sizesMode.prompt(bigger)).toBe('Bring me the bigger duck!');
    expect(sizesMode.prompt(smaller, 1)).toBe('Can you find the smaller duck?');
    expect(sizesMode.promptHtml(small)).toContain('Smallest');
    expect(sizesMode.promptHtml(smaller)).toContain('Smaller');
    expect(sizesMode.retry({ size: 0.7 }, big)).toBe('That one is smaller. Good try! Can you find the biggest duck?');
    expect(sizesMode.retry({ size: 0.7 }, small)).toBe('That one is bigger. Good try! Can you find the smallest duck?');
    expect(sizesMode.retry({ size: 1 }, smaller)).toBe('That one is bigger. Good try! Can you find the smaller duck?');
    expect(sizesMode.praise(big, () => 0)).toMatch(/^Yes! The biggest duck! /);
    expect(sizesMode.praise(bigger, () => 0)).toMatch(/^Yes! The bigger duck! /);
    expect(sizesMode.label(big)).toBe('biggest duck');
    expect(sizesMode.label(smaller)).toBe('smaller duck');
    expect(sizesMode.label({ size: 0.42 })).toBe('little duck');
  });

  it('paints every duck a different color and draws it at its size', () => {
    const paints = sizesMode.paint([1, 2, 3, 4], seq(0.1, 0.5, 0.9));
    expect(new Set(paints.map((c) => c.id)).size).toBe(4);
    const html = sizesMode.render({ size: 0.42 }, COLORS[1]);
    expect(html).toContain('--size:0.42');
    expect(html).toContain('bath-blue.webp');
    expect(sizesMode.carryColor({}, COLORS[1])).toBe(COLORS[1].hex);
  });

  it('has every line ready to record, for two ducks and for more', () => {
    const lines = sizeLines();
    for (const word of ['bigger', 'smaller', 'biggest', 'smallest']) {
      expect(lines).toContain(`Bring me the ${word} duck!`);
      expect(lines).toContain(`Can you find the ${word} duck?`);
    }
    expect(lines.join(' ')).not.toContain('tiniest');
    expect(new Set(lines.map(clipName)).size).toBe(lines.length);
  });
});

describe('toy room', () => {
  it('has a sticker for every toy', () => {
    for (const toy of TOYS) expect(existsSync(`${process.cwd()}/app/${toyArt(toy)}`), toy.id).toBe(true);
    expect(toysMode.render(TOYS[0])).toContain(toyArt(TOYS[0]));
  });

  it('has a painted Noodle carrying every toy in her mouth, and knows where it hangs', () => {
    expect(toysMode.carries).toBe(true);
    for (const toy of TOYS) {
      const id = toysMode.fetchSprite(toy);
      expect(id).toBe(toy.id === 'ball' ? 'noodle-sit-happy-ball-purple' : `noodle-sit-happy-toy-${toy.id}`);
      expect(existsSync(`${process.cwd()}/app/assets/noodle/${id}.webp`), id).toBe(true);
      expect(existsSync(`${process.cwd()}/app/assets/noodle/collar/${id.replace(/-purple$/, '')}.webp`), id).toBe(true);
      const { x, y, w, h } = toy.hold;
      for (const v of [x, y, w, h]) expect(v).toBeGreaterThan(0);
      expect(x + w).toBeLessThanOrEqual(1);
      expect(y + h).toBeLessThanOrEqual(1);
    }
  });

  it("draws Noodle's toys at their real sizes, biggest first", () => {
    const byId = Object.fromEntries(TOYS.map((t) => [t.id, t]));
    expect(Object.keys(byId)).toEqual(['piggy', 'lizard', 'chaton', 'puppy', 'squirrel', 'antler', 'ball']);
    const sizes = TOYS.map((t) => t.size);
    expect(sizes).toEqual([...sizes].sort((a, b) => b - a));
    expect(toysMode.render(byId.squirrel)).toContain('--size:0.52');
    expect(toyArt(byId.ball)).toBe('assets/scenes/items/balls-purple.webp');
  });

  it('asks for toys by name and cheers', () => {
    const byId = Object.fromEntries(TOYS.map((t) => [t.id, t]));
    const { piggy, puppy, ball } = byId;
    expect(toysMode.prompt(piggy)).toBe('Bring me Piggy!');
    expect(toysMode.prompt(puppy)).toBe('Bring me the puppy!');
    expect(toysMode.prompt(puppy, 2)).toBe("Where's the puppy? Fetch it for me!");
    expect(toysMode.promptHtml(piggy)).toContain('Bring me <span');
    expect(toysMode.promptHtml(puppy)).toContain('Bring me the <span');
    expect(toysMode.retry(byId.chaton, puppy)).toBe("That's Chaton. Good try! Can you find the puppy?");
    expect(toysMode.praise(puppy, () => 0)).toMatch(/^Yes! The puppy! /);
    expect(toysMode.praise(piggy, () => 0)).toMatch(/^Yes! Piggy! /);
    expect(toysMode.fetchSprite(ball)).toBe('noodle-sit-happy-ball-purple');
    expect(toysMode.fetchSprite(piggy)).toBe('noodle-sit-happy-toy-piggy');
    expect(toysMode.carryColor(puppy)).toBe(puppy.hex);
  });

  it('has every line ready to record', () => {
    const lines = toyLines();
    expect(lines.length).toBeGreaterThan(40);
    expect(new Set(lines.map(clipName)).size).toBe(lines.length);
  });
});

describe('park counting', () => {
  it('has a sticker for every thing to count', () => {
    for (const thing of THINGS) expect(existsSync(`${process.cwd()}/app/${thingArt(thing)}`), thing.id).toBe(true);
  });

  it('says the number and the thing the way a child would', () => {
    const [acorn] = THINGS;
    const leaf = THINGS.find((t) => t.id === 'leaf');
    expect(pileName({ thing: acorn, count: 1 })).toBe('one acorn');
    expect(pileName({ thing: leaf, count: 3 })).toBe('three leaves');
    const three = PILES.find((p) => p.id === 'butterfly-3');
    expect(countingMode.prompt(three)).toBe('Bring me three butterflies!');
    expect(countingMode.prompt(three, 1)).toBe('Can you find three butterflies?');
    expect(countingMode.promptHtml(three)).toContain('>3</span> butterflies');
    expect(countingMode.praise(three, () => 0)[0]).toBe('Yes! Three butterflies!');
    const two = PILES.find((p) => p.id === 'butterfly-2');
    expect(countingMode.retry(two, three)).toEqual(["That's two butterflies.", "Let's count again! Can you find three butterflies?"]);
  });

  it('offers piles of the same thing, each with a different number', () => {
    for (const count of [2, 3, 4]) {
      const game = createGame(countingMode, { startChoices: count, maxChoices: count });
      for (let r = 0; r < 30; r++) {
        const { choices, target } = game.nextRound();
        expect(choices).toHaveLength(count);
        expect(new Set(choices.map((c) => c.thing.id))).toEqual(new Set([target.thing.id]));
        expect(new Set(choices.map((c) => c.count)).size).toBe(count);
        game.guess(target.id);
      }
    }
  });

  it('draws as many things as the number, each with its count', () => {
    for (const pile of PILES) {
      const html = pileHtml(pile);
      expect(html.match(/class="thing"/g)).toHaveLength(pile.count);
      expect(html.match(/class="thing-num"/g)).toHaveLength(pile.count);
    }
  });

  it('has every line ready to record', () => {
    const lines = countLines();
    expect(lines).toContain('Bring me five acorns!');
    expect(new Set(lines.map(clipName)).size).toBe(lines.length);
  });
});
