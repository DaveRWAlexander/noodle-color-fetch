/**
 * Park: counting. "Bring me three acorns!" Each pile on the grass holds a
 * different number of the same thing, so the number is the only clue. After
 * a find, Noodle counts the pile out loud, one at a time.
 */
import { CHEERS, MAX_COUNTED } from './colors.js';
import { shuffle } from '../game.js';

export const THINGS = [
  { id: 'acorn', one: 'acorn', many: 'acorns', hex: '#a1673a' },
  { id: 'pinecone', one: 'pinecone', many: 'pinecones', hex: '#8d5a34' },
  { id: 'leaf', one: 'leaf', many: 'leaves', hex: '#fb8c00' },
  { id: 'flower', one: 'flower', many: 'flowers', hex: '#f06292' },
  { id: 'butterfly', one: 'butterfly', many: 'butterflies', hex: '#8e24aa' },
];

export const NUMBER_WORDS = ['zero', 'one', 'two', 'three', 'four', 'five'];
export const MAX_COUNT = 5;

export const PILES = THINGS.flatMap((thing) =>
  Array.from({ length: MAX_COUNT }, (_, i) => ({ id: `${thing.id}-${i + 1}`, thing, count: i + 1 })),
);

export const thingArt = (thing) => `assets/scenes/items/park-${thing.id}.webp`;
export const pileName = (pile) => `${NUMBER_WORDS[pile.count]} ${pile.count === 1 ? pile.thing.one : pile.thing.many}`;

/**
 * Other piles of the same thing with different numbers. Numbers next to the
 * target come first, so a careful count matters more than a quick look.
 */
export function pickOtherPiles(target, count, rng = Math.random) {
  const others = PILES.filter((p) => p.thing === target.thing && p.count !== target.count);
  const near = shuffle(others, rng).sort((a, b) => Math.abs(a.count - target.count) - Math.abs(b.count - target.count));
  return near.slice(0, count);
}

// Where each thing sits in its pile, like the dots on a die (percent of the button).
const SPOTS = {
  1: [[50, 50]],
  2: [[30, 32], [70, 68]],
  3: [[26, 28], [50, 52], [74, 76]],
  4: [[30, 30], [70, 30], [30, 70], [70, 70]],
  5: [[27, 27], [73, 27], [50, 50], [27, 73], [73, 73]],
};
const SPOT_SIZE = { 1: 70, 2: 50, 3: 42, 4: 42, 5: 38 };

export function pileHtml(pile) {
  const spots = SPOTS[pile.count];
  const size = SPOT_SIZE[pile.count];
  return `<span class="pile" data-count="${pile.count}">${spots
    .map(
      ([x, y], i) =>
        `<img class="thing" data-n="${i + 1}" src="${thingArt(pile.thing)}" alt="" draggable="false" style="left:${x}%;top:${y}%;width:${size}%;--r:${((i * 37) % 30) - 15}deg">`,
    )
    .join('')}${spots
    .map(([x, y], i) => `<span class="thing-num" style="left:${x}%;top:${y}%">${i + 1}</span>`)
    .join('')}</span>`;
}

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

export const COUNT_PROMPTS = [
  ['Bring me ', '!'],
  ['Can you find ', '?'],
];

export const countingMode = {
  id: 'counting',
  title: 'Park Counting',
  noun: 'piles',
  items: PILES,
  pickOthers: pickOtherPiles,
  label: (item) => pileName(item),
  promptCount: COUNT_PROMPTS.length,
  prompt: (target, variant = 0) => {
    const [before, after] = COUNT_PROMPTS[variant % COUNT_PROMPTS.length];
    return `${before}${pileName(target)}${after}`;
  },
  // On screen the number is a big digit, so the child sees "3" as Noodle says "three".
  promptHtml: (target, variant = 0) => {
    const [before, after] = COUNT_PROMPTS[variant % COUNT_PROMPTS.length];
    const word = target.count === 1 ? target.thing.one : target.thing.many;
    return `${before}<span class="word number-word" style="--word:${target.thing.hex}">${target.count}</span> ${word}${after}`;
  },
  // Praise and retries are two recorded lines in a row, so there are far fewer to record.
  praise: (target, rng = Math.random) => [`Yes! ${capitalize(pileName(target))}!`, pick(CHEERS, rng)],
  retry: (guessed, target) => [`That's ${pileName(guessed)}.`, `Let's count again! Can you find ${pileName(target)}?`],
  milestone: (score) =>
    score <= MAX_COUNTED
      ? `Wow! You counted ${score} times! You're so smart!`
      : "Wow! You counted so many times! You're so smart!",
  render: pileHtml,
  carryColor: (item) => item.thing.hex,
  /** After a find, Noodle counts the pile: "One! Two! Three!" */
  countOnFind: true,
};

function capitalize(text) {
  return text[0].toUpperCase() + text.slice(1);
}

/** Every line Noodle can say in the park, so each can be recorded. */
export function allLines({ perMilestone = 5 } = {}) {
  const lines = new Set(CHEERS);
  for (const pile of PILES) {
    for (let v = 0; v < COUNT_PROMPTS.length; v++) lines.add(countingMode.prompt(pile, v));
    lines.add(countingMode.praise(pile, () => 0)[0]);
    countingMode.retry(pile, pile).forEach((line) => lines.add(line));
  }
  for (let score = perMilestone; score <= MAX_COUNTED + perMilestone; score += perMilestone) {
    lines.add(countingMode.milestone(score));
  }
  return [...lines];
}
