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

export function ballSvg(item) {
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <circle cx="50" cy="50" r="44" fill="${item.hex}" stroke="${item.shade}" stroke-width="5"/>
  <path d="M14 50 a36 36 0 0 0 72 0" fill="none" stroke="${item.shade}" stroke-width="4" opacity=".35"/>
  <ellipse cx="34" cy="32" rx="13" ry="8" fill="#fff" opacity=".55" transform="rotate(-30 34 32)"/>
</svg>`;
}

export const colorsMode = {
  id: 'colors',
  title: 'Color Ball Fetch',
  items: COLORS,
  label: (item) => `${item.name} ball`,
  prompt: (target) => `Bring me the ${target.name} ball!`,
  praise: (target, rng = Math.random) =>
    `Yes! The ${target.name} ball! ${pick(PRAISE, rng)}`,
  retry: (guessed, target) =>
    `That's the ${guessed.name} ball. Good try! Can you find the ${target.name} ball?`,
  milestone: (score) => `Wow! You found ${score} balls! Noodle is so happy!`,
  render: ballSvg,
  carryColor: (item) => item.hex,
};
