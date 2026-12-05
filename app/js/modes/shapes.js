/**
 * Shapes mode: "Bring me the triangle!" Each toy is a glossy shape in a
 * different color, so the shape is the only thing that matters.
 */
import { COLORS, CHEERS, MAX_COUNTED, allLines as linesFor } from './colors.js';
import { pickDistinct } from '../game.js';

const star = (() => {
  const points = [];
  for (let i = 0; i < 10; i++) {
    const r = i % 2 === 0 ? 44 : 20;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    points.push(`${(50 + r * Math.cos(a)).toFixed(1)} ${(53 + r * Math.sin(a)).toFixed(1)}`);
  }
  return `M${points.join(' L')}Z`;
})();

export const SHAPES = [
  { id: 'circle', name: 'circle', path: 'M12 48a38 38 0 1 0 76 0a38 38 0 1 0 -76 0z' },
  {
    id: 'square',
    name: 'square',
    path: 'M24 13h52a10 10 0 0 1 10 10v52a10 10 0 0 1 -10 10h-52a10 10 0 0 1 -10 -10v-52a10 10 0 0 1 10 -10z',
  },
  { id: 'triangle', name: 'triangle', path: 'M50 9 L92 84 L8 84 Z' },
  { id: 'star', name: 'star', path: star },
  {
    id: 'heart',
    name: 'heart',
    path: 'M50 88 C22 68 7 52 7 33 C7 18 18 8 31 8 C40 8 47 13 50 21 C53 13 60 8 69 8 C82 8 93 18 93 33 C93 52 78 68 50 88Z',
  },
];

const pick = (list, rng) => list[Math.floor(rng() * list.length)];
const capitalize = (word) => word[0].toUpperCase() + word.slice(1);

/** A glossy painted toy in the same style as the balls. */
export function shapeSvg(shape, color) {
  const g = `toy-${shape.id}-${color.id}`;
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
  <defs>
    <radialGradient id="${g}" cx=".36" cy=".3" r=".8">
      <stop offset="0" stop-color="#fff" stop-opacity=".9"/>
      <stop offset=".14" stop-color="${color.hex}"/>
      <stop offset=".72" stop-color="${color.hex}"/>
      <stop offset="1" stop-color="${color.shade}"/>
    </radialGradient>
    <clipPath id="${g}-clip"><path d="${shape.path}"/></clipPath>
  </defs>
  <ellipse cx="50" cy="95" rx="32" ry="5" fill="#4a2a18" opacity=".25"/>
  <path d="${shape.path}" fill="none" stroke="#5e4036" stroke-width="15" stroke-linejoin="round"/>
  <path d="${shape.path}" fill="url(#${g})" stroke="#fffaf2" stroke-width="8" stroke-linejoin="round"/>
  <g clip-path="url(#${g}-clip)">
    <ellipse cx="62" cy="86" rx="46" ry="24" fill="${color.shade}" opacity=".32"/>
    <ellipse cx="36" cy="32" rx="11" ry="6" fill="#fff" opacity=".75" transform="rotate(-35 36 32)"/>
  </g>
</svg>`;
}

export const shapesMode = {
  id: 'shapes',
  title: 'Shape Fetch',
  noun: 'shapes',
  items: SHAPES,
  label: (item) => item.name,
  prompt: (target) => `Bring me the ${target.name}!`,
  promptHtml: (target) => `Bring me the <span class="word shape-word">${capitalize(target.name)}</span>!`,
  praise: (target, rng = Math.random) => `Yes! The ${target.name}! ${pick(CHEERS, rng)}`,
  retry: (guessed, target) => `That's the ${guessed.name}. Good try! Can you find the ${target.name}?`,
  milestone: (score) =>
    score <= MAX_COUNTED
      ? `Wow! You found ${score} shapes! Noodle is so happy!`
      : 'Wow! You found so many shapes! Noodle is so happy!',
  /** Every toy on screen gets its own color, so color is never a clue. */
  paint: (choices, rng = Math.random) => pickDistinct(COLORS, choices.length, rng),
  render: (item, color = COLORS[0]) => shapeSvg(item, color),
  carryColor: (item, color = COLORS[0]) => color.hex,
};

/** Every line Noodle can say in this mode, so each can be recorded. */
export const allLines = () => linesFor(shapesMode);
