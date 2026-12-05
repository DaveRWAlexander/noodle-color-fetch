/**
 * Noodle's Walk: the places on the map. Each place is a painted scene with
 * three stops (paw prints) that get a little harder, and a special prize for
 * finishing all three. DOM-free.
 */

export const PLACES = [
  {
    id: 'backyard',
    name: 'backyard',
    scene: 'backyard',
    stops: [
      { mode: 'colors', choices: 3 },
      { mode: 'colors', choices: 4 },
      { mode: 'colors', choices: 4 },
    ],
    prize: 'hat-sunglasses',
    backupPrize: 'collar-gold',
  },
  {
    id: 'playroom',
    name: 'playroom',
    scene: 'playroom',
    stops: [
      { mode: 'shapes', choices: 3 },
      { mode: 'shapes', choices: 4 },
      { mode: 'combo', choices: 3 },
    ],
    prize: 'hat-crown',
    backupPrize: 'collar-rainbow',
  },
  {
    id: 'kitchen',
    name: 'kitchen',
    scene: 'kitchen',
    stops: [
      { mode: 'foods', choices: 3 },
      { mode: 'foods', choices: 4 },
      { mode: 'foods', choices: 4 },
    ],
    prize: 'hat-chef',
    backupPrize: 'collar-dots',
  },
];

export const STOPS_PER_PLACE = 3;

export const placeById = (id) => PLACES.find((p) => p.id === id) ?? PLACES[0];

/** What Noodle says on the map. */
export const MAP_LINES = {
  question: 'Woof! Where should we go?',
  backyard: "Let's go to the backyard!",
  playroom: "Let's go to the playroom!",
  kitchen: "Let's go to the kitchen!",
};

export const prizeLine = (place) => `You finished the whole ${place.name}! Here's a special prize!`;

export function placeLines() {
  return [...Object.values(MAP_LINES), ...PLACES.map(prizeLine)];
}
