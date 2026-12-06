/**
 * Treasure Trunk rules: bones in the treat jar, presents, gifts and what
 * Noodle wears. Pure logic with no DOM and no storage, so it is unit tested.
 * Every function returns a new save and never changes the one passed in.
 *
 * Rules for a 5-year-old: nothing is ever taken away, every find earns the
 * same bone, and a full jar always means a present.
 */
import { GIFTS, readyGifts } from './gifts.js';
import { PLACES, STOPS_PER_PLACE } from './places.js';
import { MIN_CHOICES, clampChoices } from './game.js';

/** The biggest jar. The very first jar is smaller, so the first present comes quickly. */
export const JAR_SIZE = 10;
export const FIRST_JAR_SIZE = 5;

/** How many bones fill the jar right now: 5 for the first present, then 10. */
export const jarSize = (save) => (save.presents > 0 ? JAR_SIZE : FIRST_JAR_SIZE);
export const SAVE_VERSION = 1;
export const WEAR_SLOTS = ['collar', 'hat', 'toy'];

export function newSave() {
  return {
    v: SAVE_VERSION,
    bones: 0,
    stops: Object.fromEntries(PLACES.map((p) => [p.id, 0])),
    // How many things to choose from in each place, grown by playing.
    levels: Object.fromEntries(PLACES.map((p) => [p.id, MIN_CHOICES])),
    gifts: [],
    wearing: { collar: null, hat: null, toy: null },
    presents: 0,
  };
}

const clampInt = (value, min, max) => {
  const n = Math.floor(Number(value));
  return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
};

/**
 * Turns whatever was stored (old versions, half-written or hand-edited data)
 * into a valid save. Unknown gifts are dropped; nothing known is lost.
 */
export function migrate(raw) {
  const save = newSave();
  if (!raw || typeof raw !== 'object') return save;
  save.bones = clampInt(raw.bones, 0, JAR_SIZE);
  // Renamed places keep their paw prints and level: the bedroom used to be
  // the playroom, and the living room took over the toy room's game.
  const renamed = (old) => ({
    ...(old?.playroom !== undefined && { bedroom: old.playroom }),
    ...(old?.toyroom !== undefined && { livingroom: old.toyroom }),
    ...old,
  });
  const oldStops = renamed(raw.stops);
  for (const place of PLACES) save.stops[place.id] = clampInt(oldStops[place.id], 0, STOPS_PER_PLACE);
  // Saves from before levels start every place at the easiest.
  const oldLevels = renamed(raw.levels);
  for (const place of PLACES) save.levels[place.id] = clampChoices(oldLevels[place.id]);
  const known = new Set(GIFTS.map((g) => g.id));
  save.gifts = [...new Set(Array.isArray(raw.gifts) ? raw.gifts : [])].filter((id) => known.has(id));
  for (const slot of WEAR_SLOTS) {
    const id = raw.wearing?.[slot];
    const gift = GIFTS.find((g) => g.id === id);
    save.wearing[slot] = gift && gift.kind === slot && save.gifts.includes(id) ? id : null;
  }
  save.presents = clampInt(raw.presents, 0, 1e6);
  return save;
}

/** Drops one bone in the jar. The jar never holds more than it can. */
export function addBone(save) {
  const size = jarSize(save);
  const bones = Math.min(size, save.bones + 1);
  return { save: { ...save, bones }, full: bones >= size };
}

/** The stop to play next in a place: the first unfinished one, or the last for replays. */
export function currentStop(save, placeId) {
  return Math.min(save.stops[placeId] ?? 0, STOPS_PER_PLACE - 1);
}

/** How many things to choose from when this place starts (2 to 4). */
export const placeLevel = (save, placeId) => clampChoices(save.levels?.[placeId]);

/** Remembers how far this place has grown. */
export const setPlaceLevel = (save, placeId, choices) => ({
  ...save,
  levels: { ...save.levels, [placeId]: clampChoices(choices) },
});

/** How many paw prints are lit for a place (0 to 3). */
export const stopsDone = (save, placeId) => save.stops[placeId] ?? 0;

/** The next place to suggest: the first with an unfinished stop, fewest stops first. */
export function suggestedPlace(save) {
  let best = null;
  for (const place of PLACES) {
    if (place.closed) continue;
    const done = save.stops[place.id];
    if (done < STOPS_PER_PLACE && (best === null || done < save.stops[best.id])) best = place;
  }
  return best ?? PLACES[0];
}

const shuffled = (list, rng) => {
  const out = [...list];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/**
 * Up to three gifts the child doesn't own yet, of different kinds when it
 * can (a collar, a toy, a hat), so the choice is a real choice. Prizes are
 * kept out so finishing a place still has a surprise.
 */
export function offerGifts(save, { rng = Math.random, gifts = readyGifts(), count = 3, keep = [] } = {}) {
  const owned = new Set(save.gifts);
  const reserved = new Set(keep);
  const pool = shuffled(gifts.filter((g) => !owned.has(g.id) && !reserved.has(g.id)), rng);
  const offer = [];
  const kinds = new Set();
  for (const g of pool) {
    if (offer.length < count && !kinds.has(g.kind)) {
      offer.push(g);
      kinds.add(g.kind);
    }
  }
  for (const g of pool) if (offer.length < count && !offer.includes(g)) offer.push(g);
  // When only prizes are left, offer those rather than nothing.
  if (offer.length === 0 && reserved.size) {
    return offerGifts(save, { rng, gifts, count });
  }
  return offer;
}

/**
 * The jar is full: empty it, light the next paw print of this place, and
 * say what's inside. `prize` is the place prize when this present finished
 * the place for the first time and the prize isn't owned yet.
 */
export function openPresent(save, placeId, { rng = Math.random, gifts = readyGifts() } = {}) {
  const place = PLACES.find((p) => p.id === placeId) ?? PLACES[0];
  const before = save.stops[place.id] ?? 0;
  const done = Math.min(STOPS_PER_PLACE, before + 1);
  const next = {
    ...save,
    bones: 0,
    presents: save.presents + 1,
    stops: { ...save.stops, [place.id]: done },
  };
  const ready = new Set(gifts.map((g) => g.id));
  // The prize, or the backup when the prize has no art or is already owned.
  const prizeId = [place.prize, place.backupPrize].find((id) => ready.has(id) && !save.gifts.includes(id));
  const prize =
    before < STOPS_PER_PLACE && done === STOPS_PER_PLACE && prizeId ? GIFTS.find((g) => g.id === prizeId) : null;
  // Only the main prizes stay out of presents; backups can turn up any time.
  const prizes = PLACES.map((p) => p.prize);
  const offer = offerGifts(next, { rng, gifts, keep: prize ? [prize.id, ...prizes] : prizes });
  return { save: next, offer: offer.filter((g) => g.id !== prize?.id), prize };
}

/** The child picked a gift: it's theirs forever, and Noodle puts it on. */
export function takeGift(save, giftId) {
  const gift = GIFTS.find((g) => g.id === giftId);
  if (!gift) return save;
  const gifts = save.gifts.includes(giftId) ? save.gifts : [...save.gifts, giftId];
  return { ...save, gifts, wearing: { ...save.wearing, [gift.kind]: giftId } };
}

/** Closet: tap to put a gift on, tap again to take it off. Only owned gifts. */
export function toggleWear(save, giftId) {
  const gift = GIFTS.find((g) => g.id === giftId);
  if (!gift || !save.gifts.includes(giftId)) return save;
  const on = save.wearing[gift.kind] === giftId;
  return { ...save, wearing: { ...save.wearing, [gift.kind]: on ? null : giftId } };
}

/** For the grown-up corner: start over. */
export const resetSave = () => newSave();

/** Grown-up corner: give a gift without a present. */
export function unlockGift(save, giftId) {
  if (!GIFTS.some((g) => g.id === giftId) || save.gifts.includes(giftId)) return save;
  return { ...save, gifts: [...save.gifts, giftId] };
}

/** Grown-up corner: take a gift back (and off Noodle, if she has it on). */
export function lockGift(save, giftId) {
  if (!save.gifts.includes(giftId)) return save;
  const gift = GIFTS.find((g) => g.id === giftId);
  const wearing = { ...save.wearing };
  if (gift && wearing[gift.kind] === giftId) wearing[gift.kind] = null;
  return { ...save, gifts: save.gifts.filter((id) => id !== giftId), wearing };
}

/** Grown-up corner: every gift at once. Nothing is put on. */
export function unlockAll(save) {
  return GIFTS.reduce((s, g) => unlockGift(s, g.id), save);
}
