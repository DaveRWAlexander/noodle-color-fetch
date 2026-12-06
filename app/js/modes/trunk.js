/**
 * Everything Noodle says on the map, at the treat jar, with presents and in
 * the closet. Lives with the modes so the voice scripts record these too.
 */
import { GIFTS, giftLines } from '../gifts.js';
import { placeLines } from '../places.js';

export const NUMBERS = ['One!', 'Two!', 'Three!', 'Four!', 'Five!', 'Six!', 'Seven!', 'Eight!', 'Nine!', 'Ten!'];

export const TRUNK_LINES = {
  full: "My treat jar is full! Let's count the bones!",
  present: 'A present for you! Tap it to open it!',
  pick: 'Which one do you like?',
  surprise: 'Surprise! A happy spin, just for you!',
  keepGoing: "Let's keep going!",
  closet: "Let's dress up! Tap something to try it on!",
  closetEmpty: "Let's fill my treat jar with bones to get presents!",
  takeOff: 'Okay! Off it comes!',
  // Tapping the jar: she counts what is in it, then says how many are still to come.
  jarCount: "How many treats are there? Let's count!",
  jarEmpty: "No treats yet! Let's find some!",
};

const WORDS = ['one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'];
const cap = (w) => w[0].toUpperCase() + w.slice(1);

/** What she says after counting the jar: how many bones until the next present (1 to 10). */
export function moreToGo(left) {
  if (left <= 1) return 'Just one more to go! Then a present!';
  return `${cap(WORDS[Math.min(left, WORDS.length) - 1])} more to go! Then a present!`;
}
export const MORE_TO_GO = WORDS.map((_, i) => moreToGo(i + 1));

export function allLines() {
  return [...Object.values(TRUNK_LINES), ...NUMBERS, ...MORE_TO_GO, ...placeLines(), ...giftLines(GIFTS)];
}
