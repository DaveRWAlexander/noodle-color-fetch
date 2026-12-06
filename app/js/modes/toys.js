/**
 * Toy room: find the toy by its name. "Bring me the teddy bear!" Each toy is
 * a painted sticker from the toy room set.
 */
import { CHEERS } from './colors.js';

export const TOYS = [
  { id: 'teddy', name: 'teddy bear', hex: '#a1673a' },
  { id: 'car', name: 'race car', hex: '#e53935' },
  { id: 'drum', name: 'drum', hex: '#26a69a' },
  { id: 'kite', name: 'kite', hex: '#1e88e5' },
  { id: 'boat', name: 'boat', hex: '#43a047' },
  { id: 'top', name: 'spinning top', hex: '#fb8c00' },
  { id: 'block', name: 'block', hex: '#c9a400' },
  { id: 'duck', name: 'duck', hex: '#fdd835' },
];

// Noodle has a painted picture holding these; the rest she holds as a sticker.
const PAINTED = new Set(['teddy', 'duck']);

export const TOY_PROMPTS = [
  ['Bring me the ', '!'],
  ['Can you find the ', '?'],
  ["Where's the ", '? Fetch it for me!'],
];

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

export const toyArt = (item) => `assets/scenes/items/toys-${item.id}.webp`;

export const toysMode = {
  id: 'toys',
  title: 'Toy Room',
  noun: 'toys',
  items: TOYS,
  label: (item) => item.name,
  promptCount: TOY_PROMPTS.length,
  prompt: (target, variant = 0) => {
    const [before, after] = TOY_PROMPTS[variant % TOY_PROMPTS.length];
    return `${before}${target.name}${after}`;
  },
  promptHtml: (target, variant = 0) => {
    const [before, after] = TOY_PROMPTS[variant % TOY_PROMPTS.length];
    return `${before}<span class="word" style="--word:${target.hex}">${capitalize(target.name)}</span>${after}`;
  },
  praise: (target, rng = Math.random) => `Yes! The ${target.name}! ${pick(CHEERS, rng)}`,
  retry: (guessed, target) => `That's the ${guessed.name}. Good try! Can you find the ${target.name}?`,
  milestone: () => 'Wow! You found so many toys! Noodle is so happy!',
  art: toyArt,
  render: (item) => `<img src="${toyArt(item)}" alt="" draggable="false">`,
  fetchSprite: (item) => (PAINTED.has(item.id) ? `noodle-sit-happy-${item.id}` : null),
  carryColor: (item) => item.hex,
};

/** Every line Noodle can say in the toy room, so each can be recorded. */
export function allLines() {
  const lines = new Set();
  for (const target of TOYS) {
    for (let v = 0; v < TOY_PROMPTS.length; v++) lines.add(toysMode.prompt(target, v));
    CHEERS.forEach((_, i) => lines.add(toysMode.praise(target, () => i / CHEERS.length)));
    for (const guessed of TOYS) if (guessed !== target) lines.add(toysMode.retry(guessed, target));
  }
  lines.add(toysMode.milestone());
  return [...lines];
}

