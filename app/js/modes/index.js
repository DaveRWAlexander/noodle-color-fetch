/** Every game a place can play. Places pick them by id (see ../places.js). */
import { colorsMode, allLines as colorLines } from './colors.js';
import { shapesMode, allLines as shapeLines } from './shapes.js';
import { comboMode, allLines as comboLines } from './combo.js';
import { foodsMode, allLines as foodLines } from './foods.js';

export const MODES = [colorsMode, shapesMode, comboMode, foodsMode];

/** The recorded lines of each game, so only those get loaded ahead. */
export const LINES_BY_MODE = {
  colors: colorLines,
  shapes: shapeLines,
  combo: comboLines,
  foods: foodLines,
};

export const modeById = (id) => MODES.find((mode) => mode.id === id) ?? colorsMode;
