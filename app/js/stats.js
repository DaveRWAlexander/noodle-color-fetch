/**
 * Play history for the grown-up corner. Pure logic with no DOM: the game
 * records one small entry per round, and these functions turn the entries
 * into the numbers a grown-up wants to see (first-try accuracy, mix-ups,
 * time played, streaks). The child never sees any of it.
 *
 * Kept apart from the save (its own localStorage key), so a full history
 * never gets in the way of the game's own progress.
 */
import { PLACES } from './places.js';
import { COLORS } from './modes/colors.js';
import { SHAPES } from './modes/shapes.js';
import { FOODS } from './modes/foods.js';
import { TOYS } from './modes/toys.js';
import { NUMBER_WORDS } from './modes/counting.js';

export const STATS_KEY = 'noodle-walk-stats';
export const STATS_VERSION = 1;
/** The oldest rounds are dropped past this, so storage stays small (~250 KB). */
export const MAX_ROUNDS = 3000;
export const MAX_GIFT_EVENTS = 300;
/** A pause longer than this starts a new play session. */
export const SESSION_GAP_MS = 15 * 60 * 1000;
/** A round that took longer than this was mostly a break, not play. */
export const MAX_ROUND_MS = 2 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

/** The games, in map order, with the place each one is played in. */
export const GAMES = [
  { mode: 'colors', name: 'Colors', place: 'backyard', what: 'colored balls' },
  { mode: 'shapes', name: 'Shapes', place: 'bedroom', what: 'shapes' },
  { mode: 'combo', name: 'Colors + shapes', place: 'bedroom', what: 'a color and a shape together' },
  { mode: 'foods', name: 'Foods', place: 'kitchen', what: 'foods by name' },
  { mode: 'sizes', name: 'Big and small', place: 'bathroom', what: 'the biggest or smallest duck' },
  { mode: 'toys', name: "Noodle's toys", place: 'livingroom', what: 'toys by name' },
  { mode: 'counting', name: 'Counting', place: 'park', what: 'piles of 1 to 5' },
];

export const gameByMode = (mode) => GAMES.find((g) => g.mode === mode) ?? null;
export const placeName = (id) => {
  const name = PLACES.find((p) => p.id === id)?.name ?? id;
  return name[0].toUpperCase() + name.slice(1);
};

export function newStats(now = Date.now()) {
  return { v: STATS_VERSION, since: now, rounds: [], gifts: [] };
}

const isNum = (n) => typeof n === 'number' && Number.isFinite(n);
const isStr = (s) => typeof s === 'string' && s.length > 0 && s.length < 40;

/** Keeps only well-formed entries from whatever was stored. */
export function migrateStats(raw, now = Date.now()) {
  if (!raw || typeof raw !== 'object') return newStats(now);
  const rounds = (Array.isArray(raw.rounds) ? raw.rounds : [])
    .filter((r) => r && isNum(r.t) && isStr(r.m) && isStr(r.k))
    .map((r) => ({
      t: r.t,
      d: isNum(r.d) && r.d >= 0 ? Math.round(r.d) : 0,
      p: isStr(r.p) ? r.p : gameByMode(r.m)?.place ?? '',
      m: r.m,
      k: r.k,
      w: (Array.isArray(r.w) ? r.w : []).filter(isStr).slice(0, 20),
      n: isNum(r.n) ? r.n : 2,
    }))
    .slice(-MAX_ROUNDS);
  const gifts = (Array.isArray(raw.gifts) ? raw.gifts : [])
    .filter((g) => g && isNum(g.t) && isStr(g.id))
    .map((g) => ({ t: g.t, id: g.id, how: isStr(g.how) ? g.how : 'picked' }))
    .slice(-MAX_GIFT_EVENTS);
  const since = isNum(raw.since) ? raw.since : rounds[0]?.t ?? now;
  return { v: STATS_VERSION, since, rounds, gifts };
}

export function loadStats(storage = globalThis.localStorage, now = Date.now()) {
  try {
    const text = storage?.getItem(STATS_KEY);
    return migrateStats(text ? JSON.parse(text) : null, now);
  } catch {
    return newStats(now);
  }
}

export function storeStats(stats, storage = globalThis.localStorage) {
  try {
    storage?.setItem(STATS_KEY, JSON.stringify(stats));
    return true;
  } catch {
    return false;
  }
}

/**
 * What a round was really testing, so different-looking rounds that test the
 * same thing add up: the number in the park, big or small in the bath, and
 * the item itself everywhere else.
 */
export function statKey(mode, item) {
  if (mode === 'counting') return String(item.count);
  if (mode === 'sizes') return item.want ?? 'other';
  return item.id;
}

const named = (list, key) => list.find((i) => i.id === key)?.name;
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** Words for a key, for a grown-up to read. */
export function keyLabel(mode, key) {
  switch (mode) {
    case 'colors':
      return cap(named(COLORS, key) ?? key);
    case 'shapes':
      return cap(named(SHAPES, key) ?? key);
    case 'foods':
      return cap(named(FOODS, key) ?? key);
    case 'toys':
      return cap(named(TOYS, key) ?? key);
    case 'combo': {
      const [c, s] = key.split('-');
      return cap(`${named(COLORS, c) ?? c} ${named(SHAPES, s) ?? s}`);
    }
    case 'counting':
      return NUMBER_WORDS[Number(key)] ? `${key} (${NUMBER_WORDS[Number(key)]})` : key;
    case 'sizes':
      return key === 'big' ? 'Biggest' : key === 'small' ? 'Smallest' : 'Another duck';
    default:
      return key;
  }
}

/** A swatch color for a key, where the item has one (colors, combo). */
export function keyColor(mode, key) {
  if (mode === 'colors') return COLORS.find((c) => c.id === key)?.hex ?? null;
  if (mode === 'combo') return COLORS.find((c) => c.id === key.split('-')[0])?.hex ?? null;
  return null;
}

/** Adds one finished round. The child tapped `wrong` (keys) before the find. */
export function recordRound(stats, { t, d, place, mode, key, wrong = [], n }) {
  const round = { t, d: Math.max(0, Math.round(d)), p: place, m: mode, k: key, w: [...wrong], n };
  return { ...stats, rounds: [...stats.rounds, round].slice(-MAX_ROUNDS) };
}

/** Adds a gift: picked from a present, a place prize, or unlocked/locked by a grown-up. */
export function recordGift(stats, { t, id, how }) {
  return { ...stats, gifts: [...stats.gifts, { t, id, how }].slice(-MAX_GIFT_EVENTS) };
}

const firstTry = (r) => r.w.length === 0;
const rate = (part, whole) => (whole ? part / whole : null);

/** The middle value, or null for none. */
export function median(values) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/** Splits rounds into play sessions: a pause of 15 minutes or more starts a new one. */
export function sessions(rounds, gap = SESSION_GAP_MS) {
  const out = [];
  let cur = null;
  for (const r of [...rounds].sort((a, b) => a.t - b.t)) {
    const end = r.t + Math.min(r.d, MAX_ROUND_MS);
    if (!cur || r.t - cur.end >= gap) {
      cur = { start: r.t, end, rounds: 0, firstTry: 0, ms: 0, games: new Set() };
      out.push(cur);
    }
    cur.end = Math.max(cur.end, end);
    cur.rounds += 1;
    cur.firstTry += firstTry(r) ? 1 : 0;
    cur.games.add(r.m);
  }
  return out.map((s) => ({ ...s, games: [...s.games], ms: s.end - s.start, rate: rate(s.firstTry, s.rounds) }));
}

/** A local calendar day, as a number that counts up by one each day. */
export const dayNumber = (t) => {
  const d = new Date(t);
  return Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / DAY_MS);
};

/** Days played in a row, up to today (or yesterday, if not played yet today), and the best run. */
export function streaks(rounds, now = Date.now()) {
  const days = [...new Set(rounds.map((r) => dayNumber(r.t)))].sort((a, b) => a - b);
  let best = 0;
  let run = 0;
  for (let i = 0; i < days.length; i++) {
    run = i > 0 && days[i] === days[i - 1] + 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  const today = dayNumber(now);
  const last = days.at(-1);
  const current = last === today || last === today - 1 ? run : 0;
  return { current, best, days: days.length };
}

/** How each item did: tries, first-try rate, and how often it was tapped by mistake. */
function itemTable(rounds) {
  const items = new Map();
  const get = (k) => items.get(k) ?? items.set(k, { key: k, attempts: 0, firstTry: 0, wrongTaps: 0 }).get(k);
  for (const r of rounds) {
    const it = get(r.k);
    it.attempts += 1;
    it.firstTry += firstTry(r) ? 1 : 0;
  }
  return [...items.values()].map((i) => ({ ...i, rate: rate(i.firstTry, i.attempts) }));
}

/** The most common mix-ups: asked for one thing, tapped another. */
export function confusions(rounds, limit = 5) {
  const pairs = new Map();
  for (const r of rounds) {
    for (const k of new Set(r.w)) {
      const id = `${r.k}>${k}`;
      pairs.set(id, { asked: r.k, picked: k, count: (pairs.get(id)?.count ?? 0) + 1 });
    }
  }
  return [...pairs.values()].sort((a, b) => b.count - a.count || a.asked.localeCompare(b.asked)).slice(0, limit);
}

/** In colors + shapes: was a wrong tap the wrong color, or the wrong shape? */
export function comboMixups(rounds) {
  let color = 0;
  let shape = 0;
  for (const r of rounds) {
    const [c, s] = r.k.split('-');
    for (const k of r.w) {
      const [wc, ws] = k.split('-');
      if (wc !== c) color += 1;
      if (ws !== s) shape += 1;
    }
  }
  return { color, shape };
}

/**
 * Everything about one game. `trend` compares the first-try rate of the last
 * 20 rounds with the 20 before them, once there are enough to compare.
 */
export function gameStats(stats, mode, window = 20) {
  const rounds = stats.rounds.filter((r) => r.m === mode);
  const firsts = rounds.filter(firstTry).length;
  const recent = rounds.slice(-window);
  const before = rounds.slice(-2 * window, -window);
  const recentRate = rate(recent.filter(firstTry).length, recent.length);
  const beforeRate = before.length >= window / 2 ? rate(before.filter(firstTry).length, before.length) : null;
  const items = itemTable(rounds);
  for (const r of rounds) for (const k of r.w) {
    const it = items.find((i) => i.key === k);
    if (it) it.wrongTaps += 1;
  }
  return {
    mode,
    attempts: rounds.length,
    firstTry: firsts,
    rate: rate(firsts, rounds.length),
    recentRate,
    beforeRate,
    change: recentRate !== null && beforeRate !== null ? recentRate - beforeRate : null,
    hintRate: rate(rounds.filter((r) => r.w.length >= 2).length, rounds.length),
    wrongTaps: rounds.reduce((sum, r) => sum + r.w.length, 0),
    medianSeconds: rounds.length ? median(rounds.map((r) => Math.min(r.d, MAX_ROUND_MS) / 1000)) : null,
    items: items.sort((a, b) => b.attempts - a.attempts),
    confusions: confusions(rounds),
    combo: mode === 'combo' ? comboMixups(rounds) : null,
    lastPlayed: rounds.at(-1)?.t ?? null,
    // How many choices were on screen, round by round (the difficulty over time).
    levels: rounds.map((r) => r.n),
    sessions: sessions(rounds),
  };
}

/** The headline numbers for the whole game. */
export function overview(stats, save, now = Date.now()) {
  const all = sessions(stats.rounds);
  const firsts = stats.rounds.filter(firstTry).length;
  const week = stats.rounds.filter((r) => r.t >= now - 7 * DAY_MS);
  return {
    rounds: stats.rounds.length,
    rate: rate(firsts, stats.rounds.length),
    sessions: all.length,
    ms: all.reduce((sum, s) => sum + s.ms, 0),
    weekRounds: week.length,
    weekMs: sessions(week).reduce((sum, s) => sum + s.ms, 0),
    ...streaks(stats.rounds, now),
    presents: save.presents,
    gifts: save.gifts.length,
    bonesNow: save.bones,
    lastPlayed: stats.rounds.at(-1)?.t ?? null,
    recent: all.slice(-12),
    since: stats.since,
  };
}

/**
 * Plain-language notes: what the child has down pat and what could use some
 * practice. Only items tried at least `min` times count, so one slip on the
 * first day doesn't brand anything "hard".
 */
export function insights(stats, { min = 5, strong = 0.85, weak = 0.6 } = {}) {
  const good = [];
  const practice = [];
  for (const g of GAMES) {
    const s = gameStats(stats, g.mode);
    for (const it of s.items) {
      if (it.attempts < min) continue;
      const entry = { mode: g.mode, game: g.name, key: it.key, label: keyLabel(g.mode, it.key), rate: it.rate, attempts: it.attempts };
      if (it.rate >= strong) good.push(entry);
      else if (it.rate <= weak) practice.push(entry);
    }
  }
  good.sort((a, b) => b.rate - a.rate || b.attempts - a.attempts);
  practice.sort((a, b) => a.rate - b.rate || b.attempts - a.attempts);
  return { good, practice };
}

const csvCell = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));

/** Every round as a spreadsheet, for a grown-up who wants to dig in. */
export function toCsv(stats) {
  const head = ['time', 'place', 'game', 'asked for', 'first try', 'wrong taps', 'mistaken for', 'choices', 'seconds'];
  const rows = stats.rounds.map((r) => [
    new Date(r.t).toISOString(),
    placeName(r.p),
    gameByMode(r.m)?.name ?? r.m,
    keyLabel(r.m, r.k),
    r.w.length === 0 ? 'yes' : 'no',
    r.w.length,
    r.w.map((k) => keyLabel(r.m, k)).join('; '),
    r.n,
    (r.d / 1000).toFixed(1),
  ]);
  return [head, ...rows].map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}
