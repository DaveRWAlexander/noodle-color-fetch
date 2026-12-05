/**
 * Colors and shapes together: "Bring me the green triangle!" The other toys
 * share either the color or the shape with the one Noodle wants, so the
 * child has to listen for both words.
 */
import { COLORS, CHEERS, MAX_COUNTED } from './colors.js';
import { SHAPES, shapeSvg } from './shapes.js';
import { shuffle } from '../game.js';

export const COMBOS = COLORS.flatMap((color) =>
  SHAPES.map((shape) => ({
    id: `${color.id}-${shape.id}`,
    name: `${color.name} ${shape.name}`,
    color,
    shape,
  })),
);

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

/**
 * Look-alikes for the target: some with the same color, some with the same
 * shape, never two toys that look the same.
 */
export function pickLookAlikes(target, count, rng = Math.random) {
  const sameColor = shuffle(
    COMBOS.filter((c) => c.color === target.color && c.shape !== target.shape),
    rng,
  );
  const sameShape = shuffle(
    COMBOS.filter((c) => c.shape === target.shape && c.color !== target.color),
    rng,
  );
  // Alternate the two kinds, starting with a random one.
  const [first, second] = rng() < 0.5 ? [sameColor, sameShape] : [sameShape, sameColor];
  const out = [];
  for (let i = 0; out.length < count; i++) {
    const list = i % 2 === 0 ? first : second;
    const next = list.shift() ?? (i % 2 === 0 ? second : first).shift();
    if (!next) break;
    out.push(next);
  }
  return out;
}

export const comboMode = {
  id: 'combo',
  title: 'Color and Shape Fetch',
  noun: 'toys',
  items: COMBOS,
  pickOthers: pickLookAlikes,
  label: (item) => item.name,
  prompt: (target) => `Bring me the ${target.name}!`,
  promptHtml: (target) =>
    `Bring me the <span class="word" style="--word:${target.color.hex}">${capitalize(target.color.name)}</span> ` +
    `<span class="word shape-word">${capitalize(target.shape.name)}</span>!`,
  // Praise and retries are said as two recorded lines in a row. Whole
  // sentences would need over a thousand recordings for 35 toys.
  praise: (target, rng = Math.random) => [`Yes! The ${target.name}!`, pick(CHEERS, rng)],
  retry: (guessed, target) => [`That's the ${guessed.name}.`, `Good try! Can you find the ${target.name}?`],
  milestone: (score) =>
    score <= MAX_COUNTED
      ? `Wow! You found ${score} toys! Noodle is so happy!`
      : 'Wow! You found so many toys! Noodle is so happy!',
  render: (item) => shapeSvg(item.shape, item.color),
  carryColor: (item) => item.color.hex,
};

/** Every line Noodle can say in this mode, so each can be recorded. */
export function allLines({ perMilestone = 5 } = {}) {
  const lines = new Set(CHEERS);
  for (const item of COMBOS) {
    lines.add(comboMode.prompt(item));
    lines.add(comboMode.praise(item, () => 0)[0]);
    comboMode.retry(item, item).forEach((line) => lines.add(line));
  }
  for (let score = perMilestone; score <= MAX_COUNTED + perMilestone; score += perMilestone) {
    lines.add(comboMode.milestone(score));
  }
  return [...lines];
}
