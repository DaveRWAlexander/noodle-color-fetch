/**
 * Bath time: big and small. "Bring me the biggest duck!" Every duck on the
 * water is a different size and a different color, so the size is the only
 * thing that matters. The one Noodle wants is always the biggest or the
 * tiniest, never one in the middle.
 */
import { COLORS, CHEERS, MAX_COUNTED } from './colors.js';
import { pickDistinct } from '../game.js';

export const duckArt = (color) => `assets/scenes/items/bath-${color.id}.webp`;

// The two words. Each has two entries so Noodle can ask for the same one
// twice in a row now and then (the game never repeats an item id back to
// back), instead of a strict biggest, tiniest, biggest pattern.
export const SIZE_WORDS = {
  biggest: { word: 'biggest', hex: '#1e88e5', other: 'smaller' },
  tiniest: { word: 'tiniest', hex: '#f06292', other: 'bigger' },
};
export const SIZE_ITEMS = ['biggest', 'biggest', 'tiniest', 'tiniest'].map((want, i) => ({
  id: `${want}-${i % 2}`,
  want,
  name: `${SIZE_WORDS[want].word} duck`,
}));

/** How big each duck is (1 = the whole button), smallest first. */
export function sizeSteps(count) {
  if (count <= 1) return [1];
  const smallest = 0.42;
  return Array.from({ length: count }, (_, i) => +(smallest + ((1 - smallest) * i) / (count - 1)).toFixed(3));
}

/**
 * The other ducks for this round: all smaller than the biggest one, or all
 * bigger than the tiniest one. Each gets a size step and an id of its own.
 */
export function pickOtherDucks(target, count) {
  const steps = sizeSteps(count + 1);
  const big = target.want === 'biggest';
  target.size = big ? steps[steps.length - 1] : steps[0];
  const rest = big ? steps.slice(0, -1) : steps.slice(1);
  return rest.map((size, i) => ({ id: `duck-${i}`, want: null, size, name: 'duck' }));
}

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

export const SIZE_PROMPTS = [
  ['Bring me the ', ' duck!'],
  ['Can you find the ', ' duck?'],
];

export function duckHtml(item, color = COLORS[0]) {
  const size = item.size ?? 1;
  return `<span class="duck" style="--size:${size}"><img src="${duckArt(color)}" alt="" draggable="false"></span>`;
}

export const sizesMode = {
  id: 'sizes',
  title: 'Bath Time',
  noun: 'ducks',
  items: SIZE_ITEMS,
  pickOthers: pickOtherDucks,
  label: (item) => (item.want ? `${SIZE_WORDS[item.want].word} duck` : item.size < 0.7 ? 'little duck' : 'big duck'),
  promptCount: SIZE_PROMPTS.length,
  prompt: (target, variant = 0) => {
    const [before, after] = SIZE_PROMPTS[variant % SIZE_PROMPTS.length];
    return `${before}${SIZE_WORDS[target.want].word}${after}`;
  },
  promptHtml: (target, variant = 0) => {
    const [before, after] = SIZE_PROMPTS[variant % SIZE_PROMPTS.length];
    const w = SIZE_WORDS[target.want];
    return `${before}<span class="word size-${target.want}" style="--word:${w.hex}">${capitalize(w.word)}</span>${after}`;
  },
  praise: (target, rng = Math.random) => `Yes! The ${SIZE_WORDS[target.want].word} duck! ${pick(CHEERS, rng)}`,
  // The child picked a duck in the middle: say which way to look.
  retry: (guessed, target) =>
    `That one is ${SIZE_WORDS[target.want].other}. Good try! Can you find the ${SIZE_WORDS[target.want].word} duck?`,
  milestone: (score) =>
    score <= MAX_COUNTED
      ? `Wow! You found ${score} ducks! Noodle is so happy!`
      : 'Wow! You found so many ducks! Noodle is so happy!',
  /** Every duck gets its own color, so color is never a clue. */
  paint: (choices, rng = Math.random) => pickDistinct(COLORS, choices.length, rng),
  render: duckHtml,
  carryColor: (item, color = COLORS[0]) => color.hex,
};

/** Every line Noodle can say in the bath, so each can be recorded. */
export function allLines({ perMilestone = 5 } = {}) {
  const lines = new Set();
  for (const want of Object.keys(SIZE_WORDS)) {
    const target = { want };
    for (let v = 0; v < SIZE_PROMPTS.length; v++) lines.add(sizesMode.prompt(target, v));
    CHEERS.forEach((_, i) => lines.add(sizesMode.praise(target, () => i / CHEERS.length)));
    lines.add(sizesMode.retry({}, target));
  }
  for (let score = perMilestone; score <= MAX_COUNTED + perMilestone; score += perMilestone) {
    lines.add(sizesMode.milestone(score));
  }
  return [...lines];
}
