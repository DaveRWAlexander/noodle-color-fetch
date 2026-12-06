/**
 * Kitchen: foods by name. "Bring me the banana!" Each food is a painted
 * sticker from the kitchen scene set.
 */
import { PRAISE, CHEERS } from './colors.js';

// Noodle's favorite food is always the apple. She only says so about the apple.
export const FAVORITE_FOOD = 'apple';
export const FAVORITE_FOOD_LINE = "That's my favorite food!";

// No grapes or chocolate here: they are bad for real dogs. The "cookie" is a
// bone-shaped dog biscuit, not a chocolate chip cookie.
export const FOODS = [
  { id: 'apple', name: 'apple', hex: '#e53935' },
  { id: 'banana', name: 'banana', hex: '#fdd835' },
  { id: 'carrot', name: 'carrot', hex: '#fb8c00' },
  { id: 'cheese', name: 'cheese', hex: '#ffca28' },
  { id: 'cookie', name: 'cookie', hex: '#a1673a' },
  { id: 'strawberry', name: 'strawberry', hex: '#e53958' },
];

// Noodle has a painted picture holding these; the rest she holds as a sticker.
const PAINTED = new Set(['apple', 'banana', 'carrot', 'cheese', 'cookie', 'strawberry']);

export const FOOD_PROMPTS = [
  ['Bring me the ', '!'],
  ['Can you find the ', '?'],
];

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

export const foodArt = (item) => `assets/scenes/items/food-${item.id}.webp`;

export const foodsMode = {
  id: 'foods',
  title: 'Kitchen Fetch',
  noun: 'foods',
  items: FOODS,
  label: (item) => item.name,
  promptCount: FOOD_PROMPTS.length,
  prompt: (target, variant = 0) => {
    const [before, after] = FOOD_PROMPTS[variant % FOOD_PROMPTS.length];
    return `${before}${target.name}${after}`;
  },
  promptHtml: (target, variant = 0) => {
    const [before, after] = FOOD_PROMPTS[variant % FOOD_PROMPTS.length];
    return `${before}<span class="word" style="--word:${target.hex}">${capitalize(target.name)}</span>${after}`;
  },
  praise: (target, rng = Math.random) =>
    `Yes! The ${target.name}! ${target.id === FAVORITE_FOOD ? FAVORITE_FOOD_LINE : pick(CHEERS, rng)}`,
  retry: (guessed, target) => `That's the ${guessed.name}. Good try! Can you find the ${target.name}?`,
  milestone: () => 'Wow! You found so many foods! Noodle is so happy!',
  art: foodArt,
  render: (item) => `<img src="${foodArt(item)}" alt="" draggable="false">`,
  fetchSprite: (item) => (PAINTED.has(item.id) ? `noodle-sit-happy-${item.id}` : null),
  carryColor: (item) => item.hex,
};

/** Every line Noodle can say in the kitchen, so each can be recorded. */
export function allLines() {
  const lines = new Set();
  for (const target of FOODS) {
    for (let v = 0; v < FOOD_PROMPTS.length; v++) lines.add(foodsMode.prompt(target, v));
    PRAISE.forEach((_, i) => lines.add(foodsMode.praise(target, () => i / PRAISE.length)));
    for (const guessed of FOODS) if (guessed !== target) lines.add(foodsMode.retry(guessed, target));
  }
  lines.add(foodsMode.milestone());
  return [...lines];
}
