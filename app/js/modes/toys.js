/**
 * Toy room: find one of Noodle's own toys by its name. "Bring me Piggy!"
 * Each toy is a painted sticker of her real toy, drawn at its real size next
 * to the others (`size`, 1 = the biggest), measured from a photo of them all
 * side by side. Piggy and Chaton are names, so Noodle says them without "the".
 */
import { CHEERS } from './colors.js';

export const TOYS = [
  { id: 'piggy', name: 'Piggy', proper: true, size: 1, hex: '#e0607e' },
  { id: 'lizard', name: 'lizard', size: 0.95, hex: '#3d8fd1' },
  { id: 'chaton', name: 'Chaton', proper: true, size: 0.68, hex: '#6d7280' },
  { id: 'puppy', name: 'puppy', size: 0.62, hex: '#8a7f73' },
  { id: 'squirrel', name: 'squirrel', size: 0.52, hex: '#a1673a' },
  { id: 'antler', name: 'antler', size: 0.48, hex: '#a8814f' },
  // Her favorite ball is always the purple one.
  { id: 'ball', name: 'purple ball', size: 0.42, hex: '#8e24aa', art: 'balls-purple', sprite: 'noodle-sit-happy-ball-purple' },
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
  fetchSprite: (item) => item.sprite ?? null,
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
