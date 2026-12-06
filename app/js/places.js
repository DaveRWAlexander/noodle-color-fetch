/**
 * Noodle's Walk: the places on the map. Each place is a painted scene with
 * three stops (paw prints), and a special prize for
 * finishing all three. How many things to choose from grows with play
 * (see createGame and placeLevel), not per stop. DOM-free.
 */

export const PLACES = [
  {
    id: 'backyard',
    name: 'backyard',
    scene: 'backyard',
    stops: [
      { mode: 'colors' },
      { mode: 'colors' },
      { mode: 'colors' },
    ],
    prize: 'hat-flowers',
    backupPrize: 'collar-gold',
  },
  {
    id: 'bedroom',
    name: 'bedroom',
    scene: 'bedroom',
    stops: [
      { mode: 'shapes' },
      { mode: 'shapes' },
      { mode: 'combo' },
    ],
    prize: 'hat-crown',
    backupPrize: 'collar-rainbow',
  },
  {
    id: 'kitchen',
    name: 'kitchen',
    scene: 'kitchen',
    stops: [
      { mode: 'foods' },
      { mode: 'foods' },
      { mode: 'foods' },
    ],
    prize: 'hat-chef',
    backupPrize: 'collar-dots',
  },
  {
    id: 'bathroom',
    name: 'bathroom',
    scene: 'bathtime',
    stops: [
      { mode: 'sizes' },
      { mode: 'sizes' },
      { mode: 'sizes' },
    ],
    prize: 'toy-duck',
    backupPrize: 'hat-bow',
  },
  {
    id: 'toyroom',
    name: 'toy room',
    scene: 'toyroom',
    // Greyed out on the map for now (David, 2026-12-05). Delete this line to open it again.
    closed: true,
    stops: [
      { mode: 'toys' },
      { mode: 'toys' },
      { mode: 'toys' },
    ],
    prize: 'toy-teddy',
    backupPrize: 'hat-party',
  },
  {
    id: 'park',
    name: 'park',
    scene: 'park',
    stops: [
      { mode: 'counting' },
      { mode: 'counting' },
      { mode: 'counting' },
    ],
    prize: 'toy-kite',
    backupPrize: 'collar-pink',
  },
];

export const STOPS_PER_PLACE = 3;

export const placeById = (id) => PLACES.find((p) => p.id === id) ?? PLACES[0];

/** What Noodle says on the map. */
export const MAP_LINES = {
  question: 'Woof! Where should we go?',
  backyard: "Let's go to the backyard!",
  bedroom: "Let's go to the bedroom!",
  kitchen: "Let's go to the kitchen!",
  bathroom: "Let's go to the bathroom! Bath time!",
  toyroom: "Let's go to the toy room!",
  park: "Let's go to the park!",
};

export const prizeLine = (place) => `You finished the whole ${place.name}! Here's a special prize!`;

export function placeLines() {
  return [...Object.values(MAP_LINES), ...PLACES.map(prizeLine)];
}
