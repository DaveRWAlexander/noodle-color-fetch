/**
 * Noodle's Treasure Trunk: every gift a present can hold. DOM-free.
 *
 * kind: collar (tints Noodle's own collar), hat (sits on her head) or toy
 * (sits on the floor next to her). `ready: false` gifts have no art yet and
 * are never offered.
 */

const collar = (id, name, look) => ({
  id: `collar-${id}`,
  kind: 'collar',
  name: `${name} collar`,
  look,
  intro: `A ${name} collar!`,
  happy: `Ooh, a ${name} collar! I look so pretty!`,
});

const toy = (id, name, a = 'A') => ({
  id: `toy-${id}`,
  kind: 'toy',
  name,
  art: `assets/scenes/items/toys-${id}.webp`,
  intro: `${a} ${name}!`,
  happy: `${a} ${name}! I love it! Let's play!`,
});

const hat = (id, name, a = 'A') => ({
  id: `hat-${id}`,
  kind: 'hat',
  name,
  art: `assets/gifts/hat-${id}.webp`,
  ready: false, // painted hats are waiting on art
  intro: `${a} ${name}!`,
  happy: `Ooh, ${a.toLowerCase()} ${name}! Do I look fancy?`,
});

export const GIFTS = [
  collar('red', 'red', { color: '#e53935' }),
  collar('blue', 'blue', { color: '#1e88e5' }),
  collar('pink', 'pink', { color: '#f06292' }),
  collar('rainbow', 'rainbow', { pattern: 'rainbow' }),
  collar('dots', 'polka dot', { color: '#e53935', pattern: 'dots' }),
  collar('gold', 'sparkly gold', { pattern: 'gold' }),
  toy('duck', 'squeaky duck'),
  toy('teddy', 'teddy bear'),
  toy('kite', 'kite'),
  toy('boat', 'toy boat'),
  toy('car', 'race car'),
  toy('drum', 'drum'),
  toy('top', 'spinning top'),
  toy('block', 'toy block'),
  hat('party', 'party hat'),
  hat('bow', 'pink bow'),
  hat('flowers', 'flower crown'),
  hat('sunglasses', 'pair of sunglasses'),
  hat('crown', 'crown'),
  hat('chef', 'chef hat'),
];

export const giftById = (id) => GIFTS.find((g) => g.id === id) ?? null;

/** Gifts that can be offered now, so a missing picture never shows up. */
export const readyGifts = (gifts = GIFTS) => gifts.filter((g) => g.ready !== false);

/** Turns on the hats once their art exists. */
export function withHatsReady(gifts = GIFTS) {
  return gifts.map((g) => (g.kind === 'hat' ? { ...g, ready: true } : g));
}

/** Every gift line, so each can be recorded. */
export function giftLines(gifts = GIFTS) {
  return gifts.flatMap((g) => [g.intro, g.happy]);
}
