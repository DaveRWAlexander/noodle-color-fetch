import { describe, it, expect } from 'vitest';
import {
  pct, duration, ago, shortDate, mathGate, checkGate, tilesHtml, sessionChartHtml, levelChartHtml, itemBarsHtml, mixupsHtml,
  gameCardHtml, insightsHtml, placesHtml, progressHtml, rewardsHtml,
} from '../../app/js/grownup-view.js';
import { newStats, recordRound, gameStats, overview, insights, GAMES, sessions } from '../../app/js/stats.js';
import { newSave, unlockGift, takeGift } from '../../app/js/trunk.js';
import { GIFTS } from '../../app/js/gifts.js';

const T0 = new Date(2026, 11, 1, 10).getTime();
const MIN = 60000;
const DAY = 24 * 60 * MIN;
const r = (over) => ({ t: T0, d: 3000, place: 'backyard', mode: 'colors', key: 'red', wrong: [], n: 2, ...over });
const played = () => {
  let s = newStats(T0);
  for (let i = 0; i < 8; i++) s = recordRound(s, r({ t: T0 + i * MIN, key: i < 6 ? 'red' : 'blue', wrong: i === 7 ? ['red', 'green'] : [], n: 2 + (i > 4) }));
  s = recordRound(s, r({ t: T0 + DAY, mode: 'combo', place: 'bedroom', key: 'red-star', wrong: ['blue-star', 'red-circle'] }));
  s = recordRound(s, r({ t: T0 + DAY + MIN, mode: 'counting', place: 'park', key: '3', wrong: ['4'] }));
  return s;
};

describe('formatting', () => {
  it('percent', () => {
    expect(pct(0.784)).toBe('78%');
    expect(pct(null)).toBe('–');
    expect(pct(undefined)).toBe('–');
  });
  it('durations', () => {
    expect(duration(0)).toBe('0 min');
    expect(duration(20000)).toBe('under a minute');
    expect(duration(12 * MIN)).toBe('12 min');
    expect(duration(65 * MIN)).toBe('1 h 5 min');
    expect(duration(120 * MIN)).toBe('2 h');
  });
  it('relative days', () => {
    expect(ago(null)).toBe('never');
    expect(ago(T0, T0 + 3 * MIN)).toBe('today');
    expect(ago(T0, T0 + DAY)).toBe('yesterday');
    expect(ago(T0, T0 + 3 * DAY)).toBe('3 days ago');
    expect(ago(T0, T0 + 30 * DAY)).toBe(shortDate(T0));
  });
});

describe('the gate', () => {
  it('asks a sum with two-digit answers', () => {
    for (const x of [0, 0.5, 0.99]) {
      const g = mathGate(() => x);
      expect(g.answer).toBe(g.a * g.b);
      expect(g.answer).toBeGreaterThanOrEqual(12);
      expect(g.text).toBe(`${g.a} × ${g.b}`);
    }
  });
  it('accepts only the right answer', () => {
    const g = mathGate(() => 0);
    expect(checkGate(g, String(g.answer))).toBe(true);
    expect(checkGate(g, ` ${g.answer} `)).toBe(true);
    expect(checkGate(g, '')).toBe(false);
    expect(checkGate(g, '  ')).toBe(false);
    expect(checkGate(g, String(g.answer + 1))).toBe(false);
    expect(checkGate(g, 'abc')).toBe(false);
  });
});

describe('progress screen', () => {
  it('shows a friendly empty state', () => {
    const html = progressHtml(newStats(), newSave());
    expect(html).toContain('No rounds recorded yet');
    expect(html).toContain('not played yet');
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('undefined');
    expect(html.match(/class="gu-card"/g)).toHaveLength(GAMES.length);
  });
  it('shows real numbers once there is history', () => {
    const html = progressHtml(played(), { ...newSave(), presents: 1 });
    expect(html).toContain('Recording since');
    expect(html).not.toContain('NaN');
    expect(html).not.toContain('undefined');
    expect(html).toContain('Presents opened');
    expect(html).toContain('<svg');
    expect(html).toContain('Asked for <b>Blue</b>, tapped <b>Red</b>');
  });
  it('tiles', () => {
    const html = tilesHtml(overview(played(), newSave(), T0 + DAY));
    expect(html).toContain('10');
    expect(html).toContain('Days in a row');
    expect(tilesHtml(overview(newStats(), newSave()))).toContain('no rounds yet');
  });
  it('session chart has a bar and tooltip per session', () => {
    const list = sessions(played().rounds);
    const html = sessionChartHtml(list);
    expect(html.match(/class="gu-bar"/g)).toHaveLength(list.length);
    expect(html).toContain('<title>');
    expect(sessionChartHtml([])).toBe('');
    expect(sessionChartHtml([{ start: T0, rounds: 1, ms: 0, rate: null }])).toContain('0%');
  });
  it('level chart needs two rounds', () => {
    expect(levelChartHtml([2])).toBe('');
    expect(levelChartHtml([2, 3, 3, 4, 2])).toContain('gu-line');
  });
  it('item bars and mix-ups', () => {
    const gs = gameStats(played(), 'colors');
    const bars = itemBarsHtml('colors', gs.items);
    expect(bars).toContain('gu-swatch');
    expect(itemBarsHtml('colors', [])).toBe('');
    expect(mixupsHtml('colors', gs)).toContain('gu-mixups');
    expect(mixupsHtml('colors', gameStats(newStats(), 'colors'))).toBe('');
    const combo = mixupsHtml('combo', gameStats(played(), 'combo'));
    expect(combo).toContain('wrong <b>color</b> 1 time and');
    expect(mixupsHtml('counting', gameStats(played(), 'counting'))).toContain('picked');
  });
  it('game cards show level, trend and fall back when empty', () => {
    const save = newSave();
    const empty = gameCardHtml(GAMES[0], gameStats(newStats(), 'colors'), save);
    expect(empty).toContain('Current level: 2 of 4 choices');
    const full = gameCardHtml(GAMES[0], gameStats(played(), 'colors'), save, T0 + DAY);
    expect(full).toContain('Level now');
    expect(full).toContain('Last played');
  });
  it('trend arrows', () => {
    let s = newStats();
    for (let i = 0; i < 20; i++) s = recordRound(s, r({ t: i, wrong: i % 2 ? ['x'] : [] }));
    const html = (more) => {
      let t = s;
      for (let i = 0; i < 20; i++) t = recordRound(t, r({ t: 100 + i, wrong: more(i) }));
      return gameCardHtml(GAMES[0], gameStats(t, 'colors'), newSave());
    };
    expect(html(() => [])).toContain('↑ 50 pts');
    expect(html((i) => (i % 2 ? ['x'] : []))).toContain('steady');
    expect(html(() => ['x'])).toContain('↓ 50 pts');
  });
  it('at a glance lists strong and weak items', () => {
    let s = newStats();
    for (let i = 0; i < 6; i++) s = recordRound(s, r({ t: i }));
    for (let i = 0; i < 6; i++) s = recordRound(s, r({ t: 10 + i, key: 'pink', wrong: ['red'] }));
    const html = insightsHtml(insights(s));
    expect(html).toContain('Knows well');
    expect(html).toContain('Worth practicing');
    expect(insightsHtml({ good: [], practice: [] })).toBe('');
  });
  it('places', () => {
    const save = { ...newSave(), stops: { ...newSave().stops, kitchen: 2 } };
    const html = placesHtml(save);
    expect(html).toContain('Kitchen');
    expect(html).toContain('aria-label="2 of 3 stops"');
  });
});

describe('rewards screen', () => {
  it('has a switch for every gift and marks the ones owned', () => {
    const save = takeGift(unlockGift(newSave(), 'collar-red'), 'hat-bow');
    const html = rewardsHtml(save);
    expect(html.match(/role="switch"/g)).toHaveLength(GIFTS.length);
    expect(html).toContain('data-gift="collar-red"');
    expect(html.match(/aria-checked="true"/g)).toHaveLength(2);
    expect(html).toContain('Wearing');
    expect(html).toContain('Living room prize');
    expect(html).toContain('2 of ' + GIFTS.length + ' unlocked');
  });
});
