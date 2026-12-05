/**
 * Everything Noodle says on the map, at the treat jar, with presents and in
 * the closet. Lives with the modes so the voice scripts record these too.
 */
import { GIFTS, giftLines } from '../gifts.js';
import { placeLines } from '../places.js';

export const NUMBERS = ['One!', 'Two!', 'Three!', 'Four!', 'Five!', 'Six!', 'Seven!', 'Eight!', 'Nine!', 'Ten!'];

export const TRUNK_LINES = {
  full: "My treat jar is full! Let's count the bones!",
  present: 'Ten bones! A present for you! Tap it to open it!',
  pick: 'Which one do you like?',
  surprise: 'Surprise! A happy spin, just for you!',
  keepGoing: "Let's keep going!",
  closet: "Let's dress up! Tap something to try it on!",
  closetEmpty: "Let's fill my treat jar with bones to get presents!",
  takeOff: 'Okay! Off it comes!',
};

export function allLines() {
  return [...Object.values(TRUNK_LINES), ...NUMBERS, ...placeLines(), ...giftLines(GIFTS)];
}
