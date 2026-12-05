/**
 * Colors mode. A mode is a plain object, so shapes or numbers can be added
 * later as new files with the same fields.
 */

export const COLORS = [
  { id: 'red', name: 'red', hex: '#e53935', shade: '#a31f1c' },
  { id: 'blue', name: 'blue', hex: '#1e88e5', shade: '#0f5aa0' },
  { id: 'yellow', name: 'yellow', hex: '#fdd835', shade: '#c9a400' },
  { id: 'green', name: 'green', hex: '#43a047', shade: '#246b28' },
  { id: 'orange', name: 'orange', hex: '#fb8c00', shade: '#b86500' },
  { id: 'purple', name: 'purple', hex: '#8e24aa', shade: '#5c1370' },
  { id: 'pink', name: 'pink', hex: '#f06292', shade: '#b8345f' },
];

export const PRAISE = [
  'Good job!',
  'You did it!',
  'Woof woof! Thank you!',
  'Hooray!',
  'Great finding!',
  'Super!',
];

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

export function ballSvg(item) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <ellipse cx="50" cy="94" rx="30" ry="5" fill="#6b3f2a" opacity=".2"/>
  <circle cx="50" cy="48" r="45" fill="#fff" stroke="#6b4a3f" stroke-width="4"/>
  <circle cx="50" cy="48" r="37" fill="${item.hex}" stroke="${item.shade}" stroke-width="3"/>
  <path d="M17 52 a34 34 0 0 0 66 0 a40 30 0 0 1 -66 0z" fill="${item.shade}" opacity=".35"/>
  <path d="M28 40 a24 24 0 0 1 20 -18" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" opacity=".7"/>
</svg>`;
}

export const colorsMode = {
  id: 'colors',
  title: 'Color Ball Fetch',
  items: COLORS,
  label: (item) => `${item.name} ball`,
  prompt: (target) => `Bring me the ${target.name} ball!`,
  // The same words for the screen, with the color word drawn in its color.
  promptHtml: (target) =>
    `Bring me the <span class="word" style="--word:${target.hex}">${capitalize(target.name)}</span> Ball!`,
  praise: (target, rng = Math.random) =>
    `Yes! The ${target.name} ball! ${pick(PRAISE, rng)}`,
  retry: (guessed, target) =>
    `That's the ${guessed.name} ball. Good try! Can you find the ${target.name} ball?`,
  milestone: (score) => `Wow! You found ${score} balls! Noodle is so happy!`,
  render: ballSvg,
  carryColor: (item) => item.hex,
};
