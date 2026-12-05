/**
 * Keeps Noodle's progress in this browser only (localStorage, one key, one
 * child per device). If storage is off or full, the game plays exactly the
 * same and simply starts fresh next time.
 */
import { migrate } from './trunk.js';

export const SAVE_KEY = 'noodle-walk-save';

export function loadSave(storage = globalThis.localStorage) {
  try {
    const text = storage?.getItem(SAVE_KEY);
    return migrate(text ? JSON.parse(text) : null);
  } catch {
    return migrate(null);
  }
}

export function storeSave(save, storage = globalThis.localStorage) {
  try {
    storage?.setItem(SAVE_KEY, JSON.stringify(save));
    return true;
  } catch {
    return false;
  }
}

/** Asks Chrome not to clear the save when the device runs low on space. */
export function keepSafe(nav = globalThis.navigator) {
  try {
    return Promise.resolve(nav?.storage?.persist?.()).catch(() => false);
  } catch {
    return Promise.resolve(false);
  }
}
