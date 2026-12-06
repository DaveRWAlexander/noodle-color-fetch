/** Every game a place can play. Places pick them by id (see ../places.js). */
import { colorsMode, allLines as colorLines } from './colors.js';
import { shapesMode, allLines as shapeLines } from './shapes.js';
import { comboMode, allLines as comboLines } from './combo.js';
import { foodsMode, allLines as foodLines } from './foods.js';
import { sizesMode, allLines as sizeLines } from './sizes.js';
import { toysMode, allLines as toyLines } from './toys.js';
import { countingMode, allLines as countLines } from './counting.js';

export const MODES = [colorsMode, shapesMode, comboMode, foodsMode, sizesMode, toysMode, countingMode];

/** The recorded lines of each game, so only those get loaded ahead. */
export const LINES_BY_MODE = {
  colors: colorLines,
  shapes: shapeLines,
  combo: comboLines,
  foods: foodLines,
  sizes: sizeLines,
  toys: toyLines,
  counting: countLines,
};

export const modeById = (id) => MODES.find((mode) => mode.id === id) ?? colorsMode;
