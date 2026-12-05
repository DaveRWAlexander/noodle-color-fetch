import { describe, it, expect } from 'vitest';
import { existsSync } from 'node:fs';
import { foodsMode, FOODS, foodArt, allLines } from '../../app/js/modes/foods.js';
import { createGame } from '../../app/js/game.js';
import { clipName } from '../../app/js/voice.js';

describe('kitchen foods', () => {
  it('has a painted sticker for every food, and nothing bad for dogs', () => {
    for (const food of FOODS) expect(existsSync(`${process.cwd()}/app/${foodArt(food)}`), food.id).toBe(true);
    expect(FOODS.map((f) => f.id)).not.toContain('grapes');
    expect(FOODS.map((f) => f.id)).not.toContain('chocolate');
    expect(foodsMode.render(FOODS[0])).toContain(foodArt(FOODS[0]));
    expect(foodsMode.label(FOODS[1])).toBe('banana');
    expect(foodsMode.carryColor(FOODS[0])).toBe(FOODS[0].hex);
  });

  it('asks, cheers and helps in words a 5-year-old knows', () => {
    const [apple, banana] = FOODS;
    expect(foodsMode.prompt(apple)).toBe('Bring me the apple!');
    expect(foodsMode.prompt(apple, 1)).toBe('Can you find the apple?');
    expect(foodsMode.promptHtml(banana)).toContain('Banana');
    expect(foodsMode.praise(apple, () => 0)).toBe("Yes! The apple! That's my favorite food!");
    for (const food of FOODS.filter((f) => f.id !== 'apple')) {
      for (const v of [0, 0.5, 0.9999]) expect(foodsMode.praise(food, () => v)).not.toContain('favorite');
    }
    expect(foodsMode.retry(banana, apple)).toBe("That's the banana. Good try! Can you find the apple?");
    expect(foodsMode.milestone()).toContain('foods');
  });

  it('plays a round with four foods', () => {
    const game = createGame(foodsMode, { startChoices: 4, maxChoices: 4 });
    const { choices, target } = game.nextRound();
    expect(choices).toHaveLength(4);
    expect(game.guess(target.id).correct).toBe(true);
  });

  it('has every line ready to record, each with its own clip', () => {
    const lines = allLines();
    expect(lines.length).toBeGreaterThan(40);
    expect(new Set(lines.map(clipName)).size).toBe(lines.length);
  });
});
