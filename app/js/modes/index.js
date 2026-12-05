/** Every game the start menu offers, in menu order. */
import { colorsMode, COLORS, ballSvg, allLines as colorLines } from './colors.js';
import { shapesMode, SHAPES, shapeSvg, allLines as shapeLines } from './shapes.js';
import { comboMode, allLines as comboLines } from './combo.js';

export const MODES = [colorsMode, shapesMode, comboMode];

/** The recorded lines of each game, so only those get loaded ahead. */
export const LINES_BY_MODE = {
  colors: colorLines,
  shapes: shapeLines,
  combo: comboLines,
};

export const modeById = (id) => MODES.find((mode) => mode.id === id) ?? colorsMode;

/** What Noodle says on the menu. Each card pops while its name is said. */
export const MENU_LINES = {
  question: 'Woof woof! What should we play?',
  colors: 'Colors?',
  shapes: 'Shapes?',
  combo: 'Or colors and shapes?',
};

/** The menu's lines, so they get recorded too. */
export const allLines = () => Object.values(MENU_LINES);

/** The picture on each menu card: three toys from that game. */
export function modeIcon(id) {
  const [red, blue, yellow, green, orange, , pink] = COLORS;
  const [, square, triangle, star, heart] = SHAPES;
  const toys = {
    colors: [ballSvg(red), ballSvg(blue), ballSvg(yellow)],
    // One color for every shape: here only the shape matters.
    shapes: [shapeSvg(triangle, blue), shapeSvg(star, blue), shapeSvg(heart, blue)],
    combo: [shapeSvg(square, orange), shapeSvg(triangle, green), shapeSvg(heart, pink)],
  }[id];
  return toys.map((svg, i) => `<span class="toy-${i}">${svg}</span>`).join('');
}
