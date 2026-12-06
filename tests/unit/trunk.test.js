import { describe, it, expect } from 'vitest';
import {
  JAR_SIZE,
  FIRST_JAR_SIZE,
  jarSize,
  newSave,
  migrate,
  addBone,
  currentStop,
  stopsDone,
  placeLevel,
  setPlaceLevel,
  suggestedPlace,
  offerGifts,
  openPresent,
  takeGift,
  toggleWear,
  resetSave,
} from '../../app/js/trunk.js';
import { GIFTS, giftById, readyGifts, withHatsReady, giftLines } from '../../app/js/gifts.js';
import { PLACES, STOPS_PER_PLACE, MAP_LINES, placeById, prizeLine, placeLines } from '../../app/js/places.js';
import { loadSave, storeSave, keepSafe, SAVE_KEY } from '../../app/js/save.js';
import { TRUNK_LINES, NUMBERS, MORE_TO_GO, moreToGo, allLines as trunkLines } from '../../app/js/modes/trunk.js';
import { MODES } from '../../app/js/modes/index.js';
import { clipName } from '../../app/js/voice.js';

const seq = (...values) => {
  let i = 0;
  return () => values[i++ % values.length];
};
const fullJar = (save = newSave()) => ({ ...save, bones: JAR_SIZE });

describe('treat jar', () => {
  it('starts empty, with nothing owned and nothing worn', () => {
    const save = newSave();
    expect(save.bones).toBe(0);
    expect(save.gifts).toEqual([]);
    expect(save.wearing).toEqual({ collar: null, hat: null, toy: null });
    for (const p of PLACES) expect(save.stops[p.id]).toBe(0);
  });

  it('fills the first jar with 5 bones, then every jar after with 10', () => {
    let save = newSave();
    expect(jarSize(save)).toBe(FIRST_JAR_SIZE);
    for (let i = 1; i < FIRST_JAR_SIZE; i++) save = addBone(save).save;
    expect(addBone(save).full).toBe(true);
    const { save: after } = openPresent({ ...save, bones: FIRST_JAR_SIZE }, 'backyard');
    expect(jarSize(after)).toBe(JAR_SIZE);
    expect(addBone(after).full).toBe(false);
  });

  it('adds one bone per find and says when the jar is full', () => {
    let save = { ...newSave(), presents: 1 };
    for (let i = 1; i < JAR_SIZE; i++) {
      const r = addBone(save);
      expect(r.save.bones).toBe(i);
      expect(r.full).toBe(false);
      save = r.save;
    }
    const last = addBone(save);
    expect(last.full).toBe(true);
    expect(addBone(last.save).save.bones).toBe(JAR_SIZE);
  });

  it('never changes the save it was given', () => {
    const save = newSave();
    addBone(save);
    takeGift(save, 'collar-red');
    openPresent(fullJar(save), 'backyard');
    expect(save).toEqual(newSave());
  });
});

describe('presents', () => {
  it('empties the jar, lights a paw print and offers three different kinds when it can', () => {
    const { save, offer, prize } = openPresent(fullJar(), 'backyard', { rng: seq(0.1, 0.7, 0.3) });
    expect(save.bones).toBe(0);
    expect(save.presents).toBe(1);
    expect(save.stops.backyard).toBe(1);
    expect(prize).toBeNull();
    expect(offer).toHaveLength(3);
    // One of each kind: a collar, a hat and a toy.
    expect(new Set(offer.map((g) => g.kind))).toEqual(new Set(['collar', 'hat', 'toy']));
  });

  it('offers three when hats are ready, one of each kind', () => {
    const { offer } = openPresent(fullJar(), 'bedroom', { gifts: withHatsReady() });
    expect(offer.map((g) => g.kind).sort()).toEqual(['collar', 'hat', 'toy']);
  });

  it('never offers something already owned, or a place prize', () => {
    let save = newSave();
    for (const g of GIFTS.slice(0, 4)) save = takeGift(save, g.id);
    for (let i = 0; i < 20; i++) {
      const { offer } = openPresent(fullJar(save), 'backyard');
      for (const g of offer) {
        expect(save.gifts).not.toContain(g.id);
        expect(PLACES.map((p) => p.prize)).not.toContain(g.id);
      }
    }
  });

  it('fills up to three with the same kind when only one kind is left', () => {
    let save = newSave();
    for (const g of readyGifts().filter((g) => g.kind !== 'toy')) save = takeGift(save, g.id);
    const offer = offerGifts(save, { rng: () => 0.5 });
    expect(offer).toHaveLength(3);
    expect(offer.every((g) => g.kind === 'toy')).toBe(true);
  });

  it('offers the prizes when nothing else is left', () => {
    let save = newSave();
    const keep = ['collar-gold'];
    for (const g of readyGifts().filter((g) => g.id !== 'collar-gold')) save = takeGift(save, g.id);
    expect(offerGifts(save, { keep }).map((g) => g.id)).toEqual(['collar-gold']);
  });

  it('offers nothing once every gift is owned, so the game gives a surprise instead', () => {
    let save = newSave();
    for (const g of readyGifts()) save = takeGift(save, g.id);
    expect(offerGifts(save)).toEqual([]);
    const { offer, prize } = openPresent(fullJar(save), 'kitchen');
    expect(offer).toEqual([]);
    expect(prize).toBeNull();
  });

  it('gives the place prize for finishing the third stop, once', () => {
    let save = { ...fullJar(), stops: { ...newSave().stops, kitchen: 2 } };
    const first = openPresent(save, 'kitchen');
    expect(first.save.stops.kitchen).toBe(STOPS_PER_PLACE);
    expect(first.prize.id).toBe('hat-chef');
    expect(first.offer.map((g) => g.id)).not.toContain('hat-chef');

    save = fullJar(takeGift(first.save, first.prize.id));
    const again = openPresent(save, 'kitchen');
    expect(again.prize).toBeNull();
    expect(again.save.stops.kitchen).toBe(STOPS_PER_PLACE);
  });

  it('gives the backup prize when the prize has no art', () => {
    const save = { ...fullJar(), stops: { ...newSave().stops, backyard: 2 } };
    expect(openPresent(save, 'backyard').prize.id).toBe('hat-flowers');
    const noHats = GIFTS.filter((g) => g.kind !== 'hat');
    expect(openPresent(save, 'backyard', { gifts: noHats }).prize.id).toBe('collar-gold');
  });

  it('treats an unknown place as the first one', () => {
    expect(openPresent(fullJar(), 'moon').save.stops[PLACES[0].id]).toBe(1);
  });
});

describe('gifts and the closet', () => {
  it('puts a picked gift on Noodle and keeps it forever', () => {
    let save = takeGift(newSave(), 'collar-red');
    expect(save.gifts).toEqual(['collar-red']);
    expect(save.wearing.collar).toBe('collar-red');
    save = takeGift(save, 'collar-pink');
    expect(save.wearing.collar).toBe('collar-pink');
    expect(save.gifts).toEqual(['collar-red', 'collar-pink']);
    expect(takeGift(save, 'collar-red').gifts).toHaveLength(2);
    expect(takeGift(save, 'nope')).toBe(save);
  });

  it('tap to put on, tap again to take off, only for owned gifts', () => {
    let save = takeGift(newSave(), 'toy-duck');
    save = toggleWear(save, 'toy-duck');
    expect(save.wearing.toy).toBeNull();
    save = toggleWear(save, 'toy-duck');
    expect(save.wearing.toy).toBe('toy-duck');
    expect(toggleWear(save, 'toy-kite')).toBe(save);
    expect(toggleWear(save, 'nope')).toBe(save);
  });

  it('has a name, a hello and a happy line for every gift', () => {
    for (const g of GIFTS) {
      expect(g.name && g.intro && g.happy).toBeTruthy();
      expect(['collar', 'hat', 'toy']).toContain(g.kind);
    }
    expect(giftById('toy-kite').name).toBe('kite');
    expect(giftById('nope')).toBeNull();
    expect(giftLines()).toHaveLength(GIFTS.length * 2);
    expect(readyGifts()).toHaveLength(GIFTS.length);
    expect(readyGifts([{ id: 'x', ready: false }])).toEqual([]);
  });

  it('starts over from the grown-up corner', () => {
    expect(resetSave()).toEqual(newSave());
  });
});

describe('places', () => {
  it('has six places, with three stops each', () => {
    expect(PLACES.map((p) => p.id)).toEqual(['backyard', 'bedroom', 'kitchen', 'bathroom', 'livingroom', 'park']);
    const modes = new Set(MODES.map((m) => m.id));
    for (const p of PLACES) {
      expect(p.stops).toHaveLength(STOPS_PER_PLACE);
      for (const stop of p.stops) {
        expect(modes.has(stop.mode)).toBe(true);
      }
      expect(GIFTS.some((g) => g.id === p.prize)).toBe(true);
      expect(GIFTS.some((g) => g.id === p.backupPrize)).toBe(true);
      expect(MAP_LINES[p.id]).toBeTruthy();
    }
    expect(placeById('kitchen').scene).toBe('kitchen');
    expect(placeById('moon')).toBe(PLACES[0]);
    expect(prizeLine(PLACES[0])).toContain('backyard');
    expect(placeLines()).toContain(MAP_LINES.question);
  });

  it('plays the first unfinished stop, then replays the last one', () => {
    const save = { ...newSave(), stops: { backyard: 1, bedroom: 3, kitchen: 0 } };
    expect(currentStop(save, 'backyard')).toBe(1);
    expect(currentStop(save, 'bedroom')).toBe(2);
    expect(currentStop(save, 'mars')).toBe(0);
    expect(stopsDone(save, 'bedroom')).toBe(3);
    expect(stopsDone(save, 'mars')).toBe(0);
  });

  it('suggests the place with the fewest paw prints, and the first when all are done', () => {
    expect(suggestedPlace(newSave()).id).toBe('backyard');
    expect(suggestedPlace({ ...newSave(), stops: { backyard: 1, bedroom: 0, kitchen: 1 } }).id).toBe('bedroom');
    expect(suggestedPlace({ ...newSave(), stops: { backyard: 3, bedroom: 2, kitchen: 3 } }).id).toBe('bedroom');
    expect(suggestedPlace({ ...newSave(), stops: { backyard: 3, bedroom: 3, kitchen: 3 } }).id).toBe('backyard');
  });

  it('has every place open: the living room took over the toy room', () => {
    expect(PLACES.filter((p) => p.closed)).toEqual([]);
    expect(placeById('livingroom').scene).toBe('livingroom');
    expect(placeById('livingroom').stops.every((stop) => stop.mode === 'toys')).toBe(true);
    expect(MAP_LINES.livingroom).toBe("Let's go to the living room!");
  });
});

describe('saving', () => {
  const memory = () => {
    const data = new Map();
    return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v), data };
  };

  it('saves and loads progress', () => {
    const storage = memory();
    const save = takeGift(addBone(newSave()).save, 'collar-pink');
    expect(storeSave(save, storage)).toBe(true);
    expect(storage.data.has(SAVE_KEY)).toBe(true);
    expect(loadSave(storage)).toEqual(save);
  });

  it('starts fresh when there is nothing saved, the data is broken, or storage is off', () => {
    expect(loadSave(memory())).toEqual(newSave());
    expect(loadSave({ getItem: () => '{not json' })).toEqual(newSave());
    expect(loadSave(null)).toEqual(newSave());
    expect(storeSave(newSave(), { setItem: () => { throw new Error('full'); } })).toBe(false);
  });

  it('repairs odd or old saves without losing what is known', () => {
    const save = migrate({
      bones: 42,
      stops: { backyard: '2', kitchen: -1 },
      gifts: ['collar-red', 'collar-red', 'hat-unknown', 'toy-kite'],
      wearing: { collar: 'collar-red', toy: 'collar-pink', hat: 'hat-crown' },
      presents: 'x',
    });
    expect(save.bones).toBe(JAR_SIZE);
    expect(save.stops).toEqual({ backyard: 2, bedroom: 0, kitchen: 0, bathroom: 0, livingroom: 0, park: 0 });
    // Saves from before growing difficulty start every place at 2 choices.
    expect(save.levels).toEqual({ backyard: 2, bedroom: 2, kitchen: 2, bathroom: 2, livingroom: 2, park: 2 });
    expect(migrate({ levels: { backyard: '3', bedroom: 9, kitchen: 'x' } }).levels).toEqual({
      backyard: 3,
      bedroom: 4,
      kitchen: 2,
      bathroom: 2,
      livingroom: 2,
      park: 2,
    });
    expect(save.gifts).toEqual(['collar-red', 'toy-kite']);
    expect(save.wearing).toEqual({ collar: 'collar-red', hat: null, toy: null });
    expect(save.presents).toBe(0);
    // Gifts taken out of the game (like the sunglasses) just disappear.
    const old = migrate({ gifts: ['collar-plaid', 'hat-sunglasses', 'toy-duck'], wearing: { collar: 'collar-plaid', hat: 'hat-sunglasses' } });
    expect(old.gifts).toEqual(['toy-duck']);
    expect(old.wearing).toEqual({ collar: null, hat: null, toy: null });
    expect(migrate('nonsense')).toEqual(newSave());
    expect(migrate({ gifts: 'nope' }).gifts).toEqual([]);
  });

  it('keeps paw prints from when the bedroom was called the playroom', () => {
    expect(migrate({ stops: { backyard: 1, playroom: 2 } }).stops).toEqual({ backyard: 1, bedroom: 2, kitchen: 0, bathroom: 0, livingroom: 0, park: 0 });
    expect(migrate({ stops: { playroom: 2, bedroom: 3 } }).stops.bedroom).toBe(3);
  });

  it('asks the browser to keep the save, and shrugs if it cannot', async () => {
    await expect(keepSafe({ storage: { persist: () => Promise.resolve(true) } })).resolves.toBe(true);
    await expect(keepSafe({ storage: { persist: () => Promise.reject(new Error('no')) } })).resolves.toBe(false);
    await expect(keepSafe({})).resolves.toBeUndefined();
    await expect(keepSafe({ get storage() { throw new Error('blocked'); } })).resolves.toBe(false);
  });
});

describe('what Noodle says about the trunk', () => {
  it('counts to ten and has every line ready to record, each with its own clip', () => {
    expect(NUMBERS).toHaveLength(JAR_SIZE);
    const lines = trunkLines();
    for (const line of Object.values(TRUNK_LINES)) expect(lines).toContain(line);
    for (const g of GIFTS) expect(lines).toContain(g.happy);
    expect(new Set(lines.map(clipName)).size).toBe(new Set(lines).size);
  });

  it('says how many more bones to go after counting the jar, for every jar size', () => {
    expect(moreToGo(1)).toBe('Just one more to go! Then a present!');
    expect(moreToGo(3)).toBe('Three more to go! Then a present!');
    expect(moreToGo(JAR_SIZE)).toBe('Ten more to go! Then a present!');
    expect(MORE_TO_GO).toHaveLength(JAR_SIZE);
    const lines = trunkLines();
    for (const line of MORE_TO_GO) expect(lines).toContain(line);
    expect(lines).toContain(TRUNK_LINES.jarCount);
    expect(lines).toContain(TRUNK_LINES.jarEmpty);
  });
});

describe('growing difficulty per place', () => {
  it('starts every place at 2 choices and remembers each one on its own', () => {
    let save = newSave();
    for (const place of PLACES) expect(placeLevel(save, place.id)).toBe(2);
    const before = save;
    save = setPlaceLevel(save, 'kitchen', 4);
    expect(placeLevel(save, 'kitchen')).toBe(4);
    expect(placeLevel(save, 'backyard')).toBe(2);
    expect(placeLevel(before, 'kitchen')).toBe(2); // the old save is untouched
    expect(placeLevel(setPlaceLevel(save, 'kitchen', 7), 'kitchen')).toBe(4);
    expect(placeLevel({}, 'park')).toBe(2);
  });

  it('starts over at 2 choices in the grown-up reset', () => {
    expect(resetSave().levels).toEqual(newSave().levels);
  });
});

describe('grown-up unlocks', () => {
  it('unlocks and locks one gift without touching the rest', async () => {
    const { unlockGift, lockGift, unlockAll, takeGift, newSave } = await import('../../app/js/trunk.js');
    const { GIFTS } = await import('../../app/js/gifts.js');
    const base = newSave();
    const one = unlockGift(base, 'hat-bow');
    expect(one.gifts).toEqual(['hat-bow']);
    expect(base.gifts).toEqual([]);
    expect(unlockGift(one, 'hat-bow')).toBe(one);
    expect(unlockGift(one, 'nope')).toBe(one);
    expect(lockGift(base, 'hat-bow')).toBe(base);
    expect(lockGift(one, 'hat-bow').gifts).toEqual([]);
    const worn = takeGift(takeGift(base, 'hat-bow'), 'collar-red');
    const locked = lockGift(worn, 'hat-bow');
    expect(locked.wearing).toEqual({ collar: 'collar-red', hat: null, toy: null });
    expect(lockGift({ ...worn, gifts: [...worn.gifts], wearing: { ...worn.wearing } }, 'collar-red').wearing.collar).toBeNull();
    expect(unlockAll(base).gifts).toHaveLength(GIFTS.length);
  });
});
