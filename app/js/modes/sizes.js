/**
 * Bath time: big and small. "Bring me the biggest duck!" Every duck on the
 * water is a different size and a different color, so the size is the only
 * thing that matters. The one Noodle wants is always the biggest or the
 * smallest, never one in the middle. With only two ducks she says "bigger"
 * or "smaller", since that is how you compare two things.
 */
import { COLORS, CHEERS, MAX_COUNTED } from './colors.js';
import { pickDistinct } from '../game.js';

export const duckArt = (color) => `assets/scenes/items/bath-${color.id}.webp`;

// The words for two ducks, and for three or more.
export const SIZE_WORDS = {
  big: { two: 'bigger', many: 'biggest', hex: '#1e88e5', other: 'smaller' },
  small: { two: 'smaller', many: 'smallest', hex: '#f06292', other: 'bigger' },
};

/** The word for the duck Noodle wants, for this many ducks on the water. */
export const sizeWord = (want, ducks = 3) => (ducks <= 2 ? SIZE_WORDS[want].two : SIZE_WORDS[want].many);

// Each word has two entries so Noodle can ask for the same one twice in a row
// now and then (the game never repeats an item id back to back), instead of a
// strict big, small, big pattern.
export const SIZE_ITEMS = ['big', 'big', 'small', 'small'].map((want, i) => ({
  id: `${want}-${i % 2}`,
  want,
  ducks: 3,
}));

/** How big each duck is (1 = the whole button), smallest first. */
export function sizeSteps(count) {
  if (count <= 1) return [1];
  const smallest = 0.42;
  return Array.from({ length: count }, (_, i) => +(smallest + ((1 - smallest) * i) / (count - 1)).toFixed(3));
}

/**
 * The other ducks for this round: all smaller than the big one, or all
 * bigger than the small one. Each gets a size step and an id of its own.
 * The target remembers how many ducks there are, so Noodle picks the words.
 */
export function pickOtherDucks(target, count) {
  const steps = sizeSteps(count + 1);
  const big = target.want === 'big';
  target.ducks = count + 1;
  target.size = big ? steps[steps.length - 1] : steps[0];
  const rest = big ? steps.slice(0, -1) : steps.slice(1);
  return rest.map((size, i) => ({ id: `duck-${i}`, want: null, size }));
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

const wanted = (target) => sizeWord(target.want, target.ducks);

export const sizesMode = {
  id: 'sizes',
  title: 'Bath Time',
  noun: 'ducks',
  items: SIZE_ITEMS,
  pickOthers: pickOtherDucks,
  label: (item) => (item.want ? `${wanted(item)} duck` : item.size < 0.7 ? 'little duck' : 'big duck'),
  promptCount: SIZE_PROMPTS.length,
  prompt: (target, variant = 0) => {
    const [before, after] = SIZE_PROMPTS[variant % SIZE_PROMPTS.length];
    return `${before}${wanted(target)}${after}`;
  },
  promptHtml: (target, variant = 0) => {
    const [before, after] = SIZE_PROMPTS[variant % SIZE_PROMPTS.length];
    const hex = SIZE_WORDS[target.want].hex;
    return `${before}<span class="word size-${target.want}" style="--word:${hex}">${capitalize(wanted(target))}</span>${after}`;
  },
  praise: (target, rng = Math.random) => `Yes! The ${wanted(target)} duck! ${pick(CHEERS, rng)}`,
  // The child picked the wrong duck: say which way to look.
  retry: (guessed, target) =>
    `That one is ${SIZE_WORDS[target.want].other}. Good try! Can you find the ${wanted(target)} duck?`,
  milestone: (score) =>
    score <= MAX_COUNTED
      ? `Wow! You found ${score} ducks! Noodle is so happy!`
      : 'Wow! You found so many ducks! Noodle is so happy!',
  /** Every duck gets its own color, so color is never a clue. */
  paint: (choices, rng = Math.random) => pickDistinct(COLORS, choices.length, rng),
  render: duckHtml,
  carryColor: (item, color = COLORS[0]) => color.hex,
};

/** Every line Noodle can say in the bath, for two ducks and for more, so each can be recorded. */
export function allLines({ perMilestone = 5 } = {}) {
  const lines = new Set();
  for (const want of Object.keys(SIZE_WORDS)) {
    for (const ducks of [2, 3]) {
      const target = { want, ducks };
      for (let v = 0; v < SIZE_PROMPTS.length; v++) lines.add(sizesMode.prompt(target, v));
      CHEERS.forEach((_, i) => lines.add(sizesMode.praise(target, () => i / CHEERS.length)));
      lines.add(sizesMode.retry({}, target));
    }
  }
  for (let score = perMilestone; score <= MAX_COUNTED + perMilestone; score += perMilestone) {
    lines.add(sizesMode.milestone(score));
  }
  return [...lines];
}
