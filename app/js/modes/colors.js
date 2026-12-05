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
  'Woof woof! Thank you!',
  'Hooray! You did it!',
  "You're amazing!",
  'High five!',
  "That's my favorite ball!",
];

// Noodle's favorite ball is always the purple one. She only says so about
// the purple ball; every other find gets one of the other cheers.
export const FAVORITE_COLOR = 'purple';
export const FAVORITE_LINE = "That's my favorite ball!";
export const CHEERS = PRAISE.filter((line) => line !== FAVORITE_LINE);

// Ways Noodle asks for a ball. [before, after] the color word.
export const PROMPTS = [
  ['Bring me the ', ' ball!'],
  ['Can you find the ', ' ball?'],
  ["Where's the ", ' ball? Fetch it for me!'],
];

// Milestones come every 5 balls; counts above this get a general cheer, so
// the set of spoken lines stays fixed and can be recorded ahead of time.
export const MAX_COUNTED = 50;

const pick = (list, rng) => list[Math.floor(rng() * list.length)];

const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

export function ballSvg(item) {
  const g = `ball-${item.id}`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="${g}" cx=".36" cy=".3" r=".78">
      <stop offset="0" stop-color="#fff" stop-opacity=".9"/>
      <stop offset=".12" stop-color="${item.hex}"/>
      <stop offset=".75" stop-color="${item.hex}"/>
      <stop offset="1" stop-color="${item.shade}"/>
    </radialGradient>
    <linearGradient id="${g}-rim" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff"/><stop offset="1" stop-color="#efe6da"/></linearGradient>
  </defs>
  <ellipse cx="50" cy="95" rx="32" ry="5" fill="#4a2a18" opacity=".25"/>
  <circle cx="50" cy="48" r="45" fill="url(#${g}-rim)" stroke="#5e4036" stroke-width="3.5"/>
  <circle cx="50" cy="48" r="37.5" fill="url(#${g})" stroke="${item.shade}" stroke-width="2"/>
  <path d="M18 56 a33 33 0 0 0 64 0 a38 28 0 0 1 -64 0z" fill="${item.shade}" opacity=".3"/>
  <ellipse cx="38" cy="32" rx="11" ry="6.5" fill="#fff" opacity=".75" transform="rotate(-35 38 32)"/>
  <circle cx="64" cy="66" r="3" fill="#fff" opacity=".35"/>
</svg>`;
}

export const colorsMode = {
  id: 'colors',
  title: 'Color Ball Fetch',
  noun: 'balls',
  // Noodle has a painted picture holding each color of ball.
  fetchArt: true,
  items: COLORS,
  label: (item) => `${item.name} ball`,
  promptCount: PROMPTS.length,
  prompt: (target, variant = 0) => {
    const [before, after] = PROMPTS[variant % PROMPTS.length];
    return `${before}${target.name}${after}`;
  },
  // The same words for the screen, with the color word drawn in its color.
  promptHtml: (target, variant = 0) => {
    const [before, after] = PROMPTS[variant % PROMPTS.length];
    return `${before}<span class="word" style="--word:${target.hex}">${capitalize(target.name)}</span>${after}`;
  },
  praise: (target, rng = Math.random) =>
    `Yes! You brought me the ${target.name} ball! ${target.id === FAVORITE_COLOR ? FAVORITE_LINE : pick(CHEERS, rng)}`,
  retry: (guessed, target) =>
    `Oops! That's the ${guessed.name} ball. Let's try again! Can you find the ${target.name} ball?`,
  milestone: (score) =>
    score <= MAX_COUNTED
      ? `Wow! You found ${score} balls! You're a super fetcher!`
      : "Wow! You found so many balls! You're a super fetcher!",
  render: ballSvg,
  carryColor: (item) => item.hex,
};

/** Every line Noodle can say in this mode, so each can be recorded. */
export function allLines(mode = colorsMode, { perMilestone = 5 } = {}) {
  const lines = new Set();
  for (const target of mode.items) {
    for (let v = 0; v < (mode.promptCount ?? 1); v++) lines.add(mode.prompt(target, v));
    PRAISE.forEach((_, i) => lines.add(mode.praise(target, () => i / PRAISE.length)));
    for (const guessed of mode.items) {
      if (guessed.id !== target.id) lines.add(mode.retry(guessed, target));
    }
  }
  for (let score = perMilestone; score <= MAX_COUNTED + perMilestone; score += perMilestone) {
    lines.add(mode.milestone(score));
  }
  return [...lines];
}
