/**
 * Toy room: find one of Noodle's own toys by its name. "Bring me Piggy!"
 * Each toy is a painted sticker of her real toy, drawn at its real size next
 * to the others (`size`, 1 = the biggest), measured from a photo of them all
 * side by side. Piggy and Chaton are names, so Noodle says them without "the".
 *
 * Noodle carries each one in her mouth in a painted sprite
 * (noodle-sit-happy-toy-<id>, the ball has its own). `hold` is where the toy
 * is in that sprite, as fractions of it, so she can drop it from there.
 */
import { CHEERS } from './colors.js';

export const TOYS = [
  { id: 'piggy', name: 'Piggy', proper: true, size: 1, hex: '#e0607e', hold: { x: 0.53, y: 0.31, w: 0.44, h: 0.46 } },
  { id: 'lizard', name: 'lizard', size: 0.95, hex: '#3d8fd1', hold: { x: 0.49, y: 0.3, w: 0.48, h: 0.41 } },
  { id: 'chaton', name: 'Chaton', proper: true, size: 0.68, hex: '#6d7280', hold: { x: 0.46, y: 0.3, w: 0.5, h: 0.48 } },
  { id: 'puppy', name: 'puppy', size: 0.62, hex: '#8a7f73', hold: { x: 0.54, y: 0.33, w: 0.4, h: 0.46 } },
  { id: 'squirrel', name: 'squirrel', size: 0.52, hex: '#a1673a', hold: { x: 0.53, y: 0.32, w: 0.41, h: 0.5 } },
  { id: 'antler', name: 'antler', size: 0.48, hex: '#a8814f', hold: { x: 0.51, y: 0.28, w: 0.45, h: 0.15 } },
  // Her favorite ball is always the purple one.
  { id: 'ball', name: 'purple ball', size: 0.42, hex: '#8e24aa', art: 'balls-purple', sprite: 'noodle-sit-happy-ball-purple', hold: { x: 0.76, y: 0.3, w: 0.18, h: 0.12 } },
];

export const TOY_PROMPTS = [
  ['Bring me ', '!'],
  ['Can you find ', '?'],
  ["Where's ", '? Fetch it for me!'],
];

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const capitalize = (word) => word[0].toUpperCase() + word.slice(1);
/** "Piggy", "the puppy". */
const called = (toy) => (toy.proper ? toy.name : `the ${toy.name}`);

export const toyArt = (item) => `assets/scenes/items/${item.art ?? `toys-${item.id}`}.webp`;

export const toysMode = {
  id: 'toys',
  title: 'Toy Room',
  noun: 'toys',
  items: TOYS,
  label: (item) => item.name,
  promptCount: TOY_PROMPTS.length,
  prompt: (target, variant = 0) => {
    const [before, after] = TOY_PROMPTS[variant % TOY_PROMPTS.length];
    return `${before}${called(target)}${after}`;
  },
  promptHtml: (target, variant = 0) => {
    const [before, after] = TOY_PROMPTS[variant % TOY_PROMPTS.length];
    const the = target.proper ? '' : 'the ';
    return `${before}${the}<span class="word" style="--word:${target.hex}">${capitalize(target.name)}</span>${after}`;
  },
  praise: (target, rng = Math.random) => `Yes! ${capitalize(called(target))}! ${pick(CHEERS, rng)}`,
  retry: (guessed, target) => `That's ${called(guessed)}. Good try! Can you find ${called(target)}?`,
  milestone: () => 'Wow! You found so many toys! Noodle is so happy!',
  art: toyArt,
  render: (item) =>
    `<span class="sized" style="--size:${item.size ?? 1}"><img src="${toyArt(item)}" alt="" draggable="false"></span>`,
  fetchSprite: (item) => item.sprite ?? `noodle-sit-happy-toy-${item.id}`,
  // She keeps the toy in her mouth through her cheer, then drops it.
  carries: true,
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
