import { describe, it, expect } from 'vitest';
import {
  newStats, migrateStats, loadStats, storeStats, STATS_KEY, MAX_ROUNDS, recordRound, recordGift, statKey, keyLabel, keyColor,
  median, sessions, streaks, confusions, comboMixups, gameStats, overview, insights, toCsv, placeName, gameByMode, GAMES,
} from '../../app/js/stats.js';
import { newSave } from '../../app/js/trunk.js';

const T0 = new Date(2026, 11, 1, 10, 0, 0).getTime();
const MIN = 60000;
const DAY = 24 * 60 * MIN;
const round = (over = {}) => ({ t: T0, d: 4000, place: 'backyard', mode: 'colors', key: 'red', wrong: [], n: 2, ...over });
const add = (stats, ...rounds) => rounds.reduce((s, r) => recordRound(s, round(r)), stats);
const memory = () => {
  const data = {};
  return { getItem: (k) => data[k] ?? null, setItem: (k, v) => (data[k] = v), data };
};

describe('storing stats', () => {
  it('starts empty', () => {
    const s = newStats(5);
    expect(s).toEqual({ v: 1, since: 5, rounds: [], gifts: [] });
  });
  it('round-trips through storage', () => {
    const store = memory();
    const s = add(newStats(T0), {}, { key: 'blue', wrong: ['red'] });
    expect(storeStats(s, store)).toBe(true);
    expect(loadStats(store)).toEqual(s);
    expect(store.data[STATS_KEY]).toBeTypeOf('string');
  });
  it('survives missing, broken and full storage', () => {
    expect(loadStats(memory(), 9).rounds).toEqual([]);
    expect(loadStats({ getItem: () => '{nope' }, 9).since).toBe(9);
    expect(loadStats(null, 9).rounds).toEqual([]);
    expect(storeStats(newStats(), { setItem() { throw new Error('full'); } })).toBe(false);
  });
  it('drops malformed entries and fills in the rest', () => {
    const s = migrateStats(
      {
        since: 'x',
        rounds: [null, { t: 'a' }, { t: 5, m: 'foods', k: 'apple', w: ['pear', 7, ''], d: -3, n: 'x' }, { t: 6, m: 'colors', k: 'red', p: 'park' }],
        gifts: [{ t: 1, id: 'hat-bow' }, { t: 'x', id: 'y' }, 3],
      },
      99,
    );
    expect(s.since).toBe(5);
    expect(s.rounds).toEqual([
      { t: 5, d: 0, p: 'kitchen', m: 'foods', k: 'apple', w: ['pear'], n: 2 },
      { t: 6, d: 0, p: 'park', m: 'colors', k: 'red', w: [], n: 2 },
    ]);
    expect(s.gifts).toEqual([{ t: 1, id: 'hat-bow', how: 'picked' }]);
    expect(migrateStats('nope', 7).since).toBe(7);
    expect(migrateStats({}, 7).rounds).toEqual([]);
  });
  it('keeps only the newest rounds', () => {
    let s = newStats();
    for (let i = 0; i < MAX_ROUNDS + 5; i++) s = recordRound(s, round({ t: i }));
    expect(s.rounds).toHaveLength(MAX_ROUNDS);
    expect(s.rounds[0].t).toBe(5);
  });
  it('does not change the stats it was given', () => {
    const s = newStats();
    recordRound(s, round());
    recordGift(s, { t: 1, id: 'hat-bow', how: 'picked' });
    expect(s.rounds).toHaveLength(0);
    expect(s.gifts).toHaveLength(0);
  });
});

describe('keys and labels', () => {
  it('counts what a round really tested', () => {
    expect(statKey('counting', { id: 'acorn-3', count: 3 })).toBe('3');
    expect(statKey('sizes', { id: 'big-0', want: 'big' })).toBe('big');
    expect(statKey('sizes', { id: 'duck-1', want: null })).toBe('other');
    expect(statKey('colors', { id: 'red' })).toBe('red');
  });
  it('words for each game', () => {
    expect(keyLabel('colors', 'red')).toBe('Red');
    expect(keyLabel('shapes', 'star')).toBe('Star');
    expect(keyLabel('foods', 'apple')).toBe('Apple');
    expect(keyLabel('toys', 'piggy')).toBe('Piggy');
    expect(keyLabel('combo', 'green-triangle')).toBe('Green triangle');
    expect(keyLabel('counting', '3')).toBe('3 (three)');
    expect(keyLabel('counting', '9')).toBe('9');
    expect(keyLabel('sizes', 'big')).toBe('Biggest');
    expect(keyLabel('sizes', 'small')).toBe('Smallest');
    expect(keyLabel('sizes', 'other')).toBe('Another duck');
    expect(keyLabel('mystery', 'x')).toBe('x');
    expect(keyLabel('colors', 'zzz')).toBe('Zzz');
  });
  it('knows swatches, places and games', () => {
    expect(keyColor('colors', 'red')).toBe('#e53935');
    expect(keyColor('combo', 'red-star')).toBe('#e53935');
    expect(keyColor('foods', 'apple')).toBeNull();
    expect(placeName('livingroom')).toBe('Living room');
    expect(placeName('nowhere')).toBe('Nowhere');
    expect(gameByMode('colors').place).toBe('backyard');
    expect(gameByMode('x')).toBeNull();
    expect(GAMES).toHaveLength(7);
  });
});

describe('numbers', () => {
  it('median', () => {
    expect(median([])).toBeNull();
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 2, 3])).toBe(2.5);
  });
  it('splits sessions on a 15 minute pause', () => {
    const s = add(newStats(), { t: T0 }, { t: T0 + 2 * MIN, wrong: ['b'] }, { t: T0 + 40 * MIN }, { t: T0 + 41 * MIN });
    const list = sessions(s.rounds);
    expect(list).toHaveLength(2);
    expect(list[0]).toMatchObject({ rounds: 2, firstTry: 1, rate: 0.5 });
    expect(list[0].ms).toBe(2 * MIN + 4000);
    expect(list[1].rounds).toBe(2);
    expect(sessions([])).toEqual([]);
  });
  it('a long stall in one round does not count as play time', () => {
    const list = sessions(add(newStats(), { d: 30 * MIN }).rounds);
    expect(list[0].ms).toBe(2 * MIN);
  });
  it('streaks of days', () => {
    const rounds = [0, 1, 2, 5, 6].map((d) => round({ t: T0 + d * DAY }));
    expect(streaks(rounds, T0 + 6 * DAY)).toEqual({ current: 2, best: 3, days: 5 });
    expect(streaks(rounds, T0 + 7 * DAY).current).toBe(2); // not yet today, still alive
    expect(streaks(rounds, T0 + 9 * DAY).current).toBe(0);
    expect(streaks([], T0)).toEqual({ current: 0, best: 0, days: 0 });
  });
  it('ranks mix-ups', () => {
    const rs = add(
      newStats(),
      { key: 'red', wrong: ['blue', 'blue'] },
      { key: 'red', wrong: ['blue'] },
      { key: 'green', wrong: ['red'] },
    ).rounds;
    expect(confusions(rs)).toEqual([
      { asked: 'red', picked: 'blue', count: 2 },
      { asked: 'green', picked: 'red', count: 1 },
    ]);
    expect(confusions(rs, 1)).toHaveLength(1);
  });
  it('tells wrong color from wrong shape in combos', () => {
    const rs = [{ k: 'red-star', w: ['red-circle', 'blue-star', 'blue-circle'] }];
    expect(comboMixups(rs)).toEqual({ color: 2, shape: 2 });
  });
});

describe('gameStats', () => {
  it('is calm with no data', () => {
    const g = gameStats(newStats(), 'colors');
    expect(g).toMatchObject({ attempts: 0, rate: null, recentRate: null, change: null, medianSeconds: null, lastPlayed: null });
    expect(g.items).toEqual([]);
  });
  it('first-try accuracy, hints, items and timing', () => {
    const s = add(
      newStats(),
      { t: T0, key: 'red', d: 2000 },
      { t: T0 + 1, key: 'red', d: 4000, wrong: ['blue'] },
      { t: T0 + 2, key: 'blue', d: 6000, wrong: ['red', 'green'] },
      { t: T0 + 3, mode: 'foods', key: 'apple' },
    );
    const g = gameStats(s, 'colors');
    expect(g.attempts).toBe(3);
    expect(g.firstTry).toBe(1);
    expect(g.rate).toBeCloseTo(1 / 3);
    expect(g.hintRate).toBeCloseTo(1 / 3);
    expect(g.wrongTaps).toBe(3);
    expect(g.medianSeconds).toBe(4);
    expect(g.items.find((i) => i.key === 'red')).toMatchObject({ attempts: 2, firstTry: 1, wrongTaps: 1 });
    expect(g.items.find((i) => i.key === 'blue')).toMatchObject({ attempts: 1, wrongTaps: 1 });
    expect(g.levels).toEqual([2, 2, 2]);
  });
  it('compares the last 20 rounds with the 20 before', () => {
    let s = newStats();
    for (let i = 0; i < 20; i++) s = add(s, { t: T0 + i, wrong: i % 2 ? ['x'] : [] });
    for (let i = 20; i < 40; i++) s = add(s, { t: T0 + i });
    const g = gameStats(s, 'colors');
    expect(g.recentRate).toBe(1);
    expect(g.beforeRate).toBe(0.5);
    expect(g.change).toBe(0.5);
    // Too little history to compare.
    expect(gameStats(add(newStats(), {}), 'colors').change).toBeNull();
  });
});

describe('overview and insights', () => {
  it('summarizes everything', () => {
    const s = add(newStats(T0), { t: T0 }, { t: T0 + MIN, wrong: ['x'] }, { t: T0 + 2 * DAY, mode: 'foods', key: 'apple' });
    const save = { ...newSave(), presents: 2, gifts: ['collar-red'], bones: 3 };
    const ov = overview(s, save, T0 + 2 * DAY);
    expect(ov).toMatchObject({ rounds: 3, sessions: 2, presents: 2, gifts: 1, bonesNow: 3, days: 2, current: 1, best: 1, weekRounds: 3 });
    expect(ov.rate).toBeCloseTo(2 / 3);
    expect(ov.recent).toHaveLength(2);
  });
  it('is calm with no rounds', () => {
    const ov = overview(newStats(), newSave());
    expect(ov).toMatchObject({ rounds: 0, rate: null, sessions: 0, ms: 0, lastPlayed: null });
  });
  it('names what is known and what needs practice, only after enough tries', () => {
    let s = newStats();
    for (let i = 0; i < 6; i++) s = add(s, { t: i, key: 'red' });
    for (let i = 0; i < 6; i++) s = add(s, { t: 10 + i, key: 'blue', wrong: i < 4 ? ['red'] : [] });
    for (let i = 0; i < 3; i++) s = add(s, { t: 20 + i, key: 'pink', wrong: ['red'] }); // too few tries
    const ins = insights(s);
    expect(ins.good.map((i) => i.label)).toEqual(['Red']);
    expect(ins.practice.map((i) => i.label)).toEqual(['Blue']);
    expect(insights(newStats())).toEqual({ good: [], practice: [] });
  });
});

describe('csv', () => {
  it('has a header and one row per round, quoting commas', () => {
    const s = add(newStats(), { key: 'red', wrong: ['blue', 'green'], d: 2500 }, { mode: 'toys', key: 'piggy' });
    const lines = toCsv(s).trim().split('\n');
    expect(lines[0]).toBe('time,place,game,asked for,first try,wrong taps,mistaken for,choices,seconds');
    expect(lines).toHaveLength(3);
    expect(lines[1]).toContain(',Backyard,Colors,Red,no,2,Blue; Green,2,2.5');
    expect(toCsv(newStats()).trim().split('\n')).toHaveLength(1);
    const odd = { ...newStats(), rounds: [{ t: T0, d: 0, p: 'x', m: 'zz', k: 'a,"b"', w: [], n: 2 }] };
    expect(toCsv(odd)).toContain('"a,""b"""');
  });
});
