/**
 * The grown-up corner's screens, built as HTML strings from the stats and the
 * save. No DOM here, so every number and chart is unit tested; grownup.js
 * puts the strings on the page and wires up the buttons.
 *
 * Charts are drawn in code (SVG and plain bars): one calm teal for data,
 * gray for the grid, and text in the page's ink colors.
 */
import { GIFTS } from './gifts.js';
import { giftPicture } from './sprites.js';
import { PLACES, STOPS_PER_PLACE } from './places.js';
import { MAX_CHOICES, MIN_CHOICES } from './game.js';
import { jarSize, placeLevel, stopsDone } from './trunk.js';
import { GAMES, gameStats, overview, insights, keyLabel, keyColor, placeName } from './stats.js';

const esc = (s) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/** 0.784 → "78%"; nothing to show → an en dash. */
export const pct = (rate) => (rate === null || rate === undefined ? '–' : `${Math.round(rate * 100)}%`);

/** Play time in words: "under a minute", "12 min", "1 h 5 min". */
export function duration(ms) {
  const min = Math.round(ms / 60000);
  if (min < 1) return ms > 0 ? 'under a minute' : '0 min';
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  return min % 60 ? `${h} h ${min % 60} min` : `${h} h`;
}

const DAY = 24 * 60 * 60 * 1000;
const startOfDay = (t) => new Date(new Date(t).toDateString()).getTime();

/** "today", "yesterday", "3 days ago", or a date. */
export function ago(t, now = Date.now()) {
  if (!t) return 'never';
  const days = Math.round((startOfDay(now) - startOfDay(t)) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return shortDate(t);
}

export const shortDate = (t) => new Date(t).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });

/** A sum a grown-up works out in their head and a 5-year-old can't: 6 × 7. */
export function mathGate(rng = Math.random) {
  const a = 3 + Math.floor(rng() * 7);
  const b = 4 + Math.floor(rng() * 6);
  return { a, b, answer: a * b, text: `${a} × ${b}` };
}

export const checkGate = (gate, typed) => String(typed).trim() !== '' && Number(typed) === gate.answer;

// ---------- Tiles ----------
function tile(label, value, note = '') {
  return `<div class="gu-tile"><span class="gu-tile-value">${esc(value)}</span><span class="gu-tile-label">${esc(label)}</span>${
    note ? `<span class="gu-tile-note">${esc(note)}</span>` : ''
  }</div>`;
}

export function tilesHtml(ov) {
  return `<div class="gu-tiles">${[
    tile('First-try finds', pct(ov.rate), ov.rounds ? `of ${ov.rounds} rounds` : 'no rounds yet'),
    tile('Time played', duration(ov.ms), ov.weekMs ? `${duration(ov.weekMs)} this week` : ''),
    tile('Sessions', ov.sessions, ov.lastPlayed ? `last ${ago(ov.lastPlayed)}` : ''),
    tile('Days in a row', ov.current, `best ${ov.best} · ${ov.days} day${ov.days === 1 ? '' : 's'} played`),
    tile('Treats earned', ov.rounds, `${ov.bonesNow} in the jar now`),
    tile('Presents opened', ov.presents, `${ov.gifts} of ${GIFTS.length} gifts owned`),
  ].join('')}</div>`;
}

// ---------- Charts ----------
/**
 * First-try accuracy per session, oldest on the left. Each bar's tooltip
 * gives the date, rounds and accuracy; the axis marks 0, 50 and 100%.
 */
export function sessionChartHtml(list, { title = 'First-try finds, recent sessions' } = {}) {
  if (!list.length) return '';
  const W = 600;
  const H = 170;
  const top = 12;
  const bottom = 26;
  const left = 36;
  const plotH = H - top - bottom;
  const slot = (W - left) / Math.max(list.length, 6);
  const barW = Math.min(36, slot - 8);
  const y = (r) => top + plotH * (1 - r);
  const grid = [0, 0.5, 1]
    .map(
      (r) =>
        `<line x1="${left}" x2="${W}" y1="${y(r)}" y2="${y(r)}" class="gu-grid"/><text x="${left - 6}" y="${y(r) + 4}" class="gu-axis" text-anchor="end">${r * 100}%</text>`,
    )
    .join('');
  const bars = list
    .map((s, i) => {
      const x = left + slot * i + (slot - barW) / 2;
      const h = Math.max(2, plotH * (s.rate ?? 0));
      const tip = `${shortDate(s.start)}: ${pct(s.rate)} first try, ${s.rounds} round${s.rounds === 1 ? '' : 's'}, ${duration(s.ms)}`;
      return `<g class="gu-bar"><title>${esc(tip)}</title><rect x="${x - 4}" y="${top}" width="${barW + 8}" height="${plotH}" class="gu-hit"/><path d="${roundedTop(x, y(0) - h, barW, h)}" class="gu-fill"/><text x="${x + barW / 2}" y="${H - 8}" class="gu-axis" text-anchor="middle">${esc(shortDate(s.start).replace(/^\w+ /, ''))}</text></g>`;
    })
    .join('');
  return `<figure class="gu-chart"><figcaption>${esc(title)}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${grid}${bars}</svg></figure>`;
}

/** A bar with 4px rounded top corners, square at the baseline. */
function roundedTop(x, yTop, w, h) {
  const r = Math.min(4, w / 2, h);
  return `M${x} ${yTop + h}V${yTop + r}Q${x} ${yTop} ${x + r} ${yTop}H${x + w - r}Q${x + w} ${yTop} ${x + w} ${yTop + r}V${yTop + h}Z`;
}

/** How many choices were on screen, round by round: the difficulty over time. */
export function levelChartHtml(levels, last = 80) {
  const pts = levels.slice(-last);
  if (pts.length < 2) return '';
  const W = 600;
  const H = 90;
  const top = 10;
  const left = 36;
  const plotH = H - top - 14;
  const span = MAX_CHOICES - MIN_CHOICES;
  const y = (n) => top + plotH * (1 - (n - MIN_CHOICES) / span);
  const x = (i) => left + ((W - left - 6) * i) / (pts.length - 1);
  let d = `M${x(0)} ${y(pts[0])}`;
  for (let i = 1; i < pts.length; i++) d += `H${x(i)}V${y(pts[i])}`;
  const grid = [MIN_CHOICES, MAX_CHOICES]
    .map((n) => `<line x1="${left}" x2="${W}" y1="${y(n)}" y2="${y(n)}" class="gu-grid"/><text x="${left - 6}" y="${y(n) + 4}" class="gu-axis" text-anchor="end">${n}</text>`)
    .join('');
  const title = `Choices on screen, last ${pts.length} rounds`;
  return `<figure class="gu-chart small"><figcaption>${esc(title)}</figcaption><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(title)}">${grid}<path d="${d}" class="gu-line"/></svg></figure>`;
}

/** One row per item: a horizontal bar of first-try accuracy, with the counts beside it. */
export function itemBarsHtml(mode, items) {
  if (!items.length) return '';
  const rows = items
    .map((it) => {
      const color = keyColor(mode, it.key);
      const sw = color ? `<span class="gu-swatch" style="background:${color}"></span>` : '';
      const tip = `${keyLabel(mode, it.key)}: ${it.firstTry} of ${it.attempts} on the first try`;
      return `<li title="${esc(tip)}"><span class="gu-item-name">${sw}${esc(keyLabel(mode, it.key))}</span><span class="gu-track"><span class="gu-meter" style="width:${Math.round((it.rate ?? 0) * 100)}%"></span></span><span class="gu-item-num">${pct(it.rate)} <small>${it.firstTry}/${it.attempts}</small></span></li>`;
    })
    .join('');
  return `<div class="gu-block"><h4>First try, by item</h4><ul class="gu-items">${rows}</ul></div>`;
}

export function mixupsHtml(mode, gs) {
  const parts = [];
  if (gs.combo && (gs.combo.color || gs.combo.shape)) {
    parts.push(
      `<p class="gu-note">Wrong taps had the wrong <b>color</b> ${gs.combo.color} time${gs.combo.color === 1 ? '' : 's'} and the wrong <b>shape</b> ${gs.combo.shape} time${gs.combo.shape === 1 ? '' : 's'}.</p>`,
    );
  }
  if (gs.confusions.length) {
    const what = mode === 'counting' ? 'picked' : 'tapped';
    parts.push(
      `<ol class="gu-mixups">${gs.confusions
        .map(
          (c) =>
            `<li><span>Asked for <b>${esc(keyLabel(mode, c.asked))}</b>, ${what} <b>${esc(keyLabel(mode, c.picked))}</b></span><span class="gu-count">${c.count}×</span></li>`,
        )
        .join('')}</ol>`,
    );
  }
  if (!parts.length) return '';
  return `<div class="gu-block"><h4>Most mixed up</h4>${parts.join('')}</div>`;
}

function trendText(gs) {
  if (gs.change === null) return '';
  const pts = Math.round(gs.change * 100);
  if (Math.abs(pts) < 5) return '<span class="gu-trend flat">→ steady</span>';
  return pts > 0
    ? `<span class="gu-trend up">↑ ${pts} pts</span>`
    : `<span class="gu-trend down">↓ ${-pts} pts</span>`;
}

/** One game, folded up to a summary row; open it for the details. */
export function gameCardHtml(game, gs, save, now = Date.now()) {
  const level = placeLevel(save, game.place);
  const levelText = `${level} of ${MAX_CHOICES} choices`;
  const empty = gs.attempts === 0;
  const head = `<summary><span class="gu-game"><b>${esc(game.name)}</b><small>${esc(placeName(game.place))} · ${esc(game.what)}</small></span><span class="gu-game-nums">${
    empty ? '<span class="gu-muted">not played yet</span>' : `<span><b>${pct(gs.rate)}</b> first try</span><span>${gs.attempts} rounds</span>`
  }</span></summary>`;
  if (empty) {
    return `<details class="gu-card" data-mode="${game.mode}">${head}<div class="gu-card-body"><p class="gu-muted">No rounds recorded here yet. Current level: ${levelText}.</p></div></details>`;
  }
  const facts = [
    ['Level now', levelText],
    ['Last 20 rounds', `${pct(gs.recentRate)} ${trendText(gs)}`],
    ['Needed the hint', pct(gs.hintRate)],
    ['Typical time to find', gs.medianSeconds === null ? '–' : `${gs.medianSeconds.toFixed(1)} s`],
    ['Last played', ago(gs.lastPlayed, now)],
  ];
  return `<details class="gu-card" data-mode="${game.mode}">${head}<div class="gu-card-body"><dl class="gu-facts">${facts
    .map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`)
    .join('')}</dl>${itemBarsHtml(game.mode, gs.items)}${mixupsHtml(game.mode, gs)}${sessionChartHtml(gs.sessions.slice(-12), {
    title: 'First-try finds by session',
  })}${levelChartHtml(gs.levels)}</div></details>`;
}

export function insightsHtml(ins) {
  if (!ins.good.length && !ins.practice.length) return '';
  const list = (items, cls, icon) =>
    items
      .slice(0, 6)
      .map((i) => `<li class="${cls}"><span class="gu-icon" aria-hidden="true">${icon}</span>${esc(i.label)} <small>${esc(i.game)} · ${pct(i.rate)} of ${i.attempts}</small></li>`)
      .join('');
  return `<section class="gu-section"><h3>At a glance</h3><div class="gu-insights">${
    ins.good.length ? `<div><h4>Knows well</h4><ul>${list(ins.good, 'good', '✓')}</ul></div>` : ''
  }${ins.practice.length ? `<div><h4>Worth practicing</h4><ul>${list(ins.practice, 'practice', '●')}</ul></div>` : ''}</div><p class="gu-note">Based on items tried at least 5 times. Practice off-screen helps too: name colors and shapes on a walk, count stairs, sort big and small socks.</p></section>`;
}

/** Paw prints and level for every place on the map. */
export function placesHtml(save) {
  const rows = PLACES.map((p) => {
    const done = stopsDone(save, p.id);
    const paws = Array.from({ length: STOPS_PER_PLACE }, (_, i) => `<span class="gu-paw${i < done ? ' lit' : ''}"></span>`).join('');
    return `<tr><th scope="row">${esc(placeName(p.id))}</th><td><span class="gu-paws" aria-label="${done} of ${STOPS_PER_PLACE} stops">${paws}</span></td><td>${placeLevel(save, p.id)} of ${MAX_CHOICES}</td></tr>`;
  }).join('');
  return `<table class="gu-table"><thead><tr><th>Place</th><th>Stops</th><th>Choices</th></tr></thead><tbody>${rows}</tbody></table>`;
}

/** The whole Progress tab. */
export function progressHtml(stats, save, now = Date.now()) {
  const ov = overview(stats, save, now);
  const notice = ov.rounds
    ? `<p class="gu-note">Recording since ${esc(shortDate(ov.since))}. Rounds from before then aren't counted, but presents and gifts are.</p>`
    : `<div class="gu-empty"><b>No rounds recorded yet.</b><p>Stats start from this version of the game. Play a place and come back: every find, wrong tap and level change will show up here. Presents and gifts earned earlier are already counted.</p></div>`;
  const jar = `<p class="gu-note">Treat jar: ${save.bones} of ${jarSize(save)} bones toward the next present.</p>`;
  return `${notice}${tilesHtml(ov)}${jar}${sessionChartHtml(ov.recent)}${insightsHtml(insights(stats))}<section class="gu-section"><h3>Games</h3>${GAMES.map((g) =>
    gameCardHtml(g, gameStats(stats, g.mode), save, now),
  ).join('')}</section><section class="gu-section"><h3>Places</h3>${placesHtml(save)}</section>`;
}

const KINDS = [
  ['collar', 'Collars'],
  ['hat', 'Hats'],
  ['toy', 'Toys'],
];

/** The Rewards tab: every gift with an unlock switch. */
export function rewardsHtml(save) {
  const prizes = new Map(PLACES.flatMap((p) => [[p.prize, p]]));
  const groups = KINDS.map(([kind, title]) => {
    const cards = GIFTS.filter((g) => g.kind === kind)
      .map((g) => {
        const owned = save.gifts.includes(g.id);
        const worn = save.wearing[kind] === g.id;
        const prize = prizes.get(g.id);
        return `<li class="gu-gift${owned ? ' owned' : ''}"><span class="gu-gift-pic ${kind}">${giftPicture(g)}</span><span class="gu-gift-name">${esc(g.name[0].toUpperCase() + g.name.slice(1))}${
          prize ? `<small>${esc(placeName(prize.id))} prize</small>` : ''
        }${worn ? '<small class="gu-wearing">Wearing</small>' : ''}</span><button type="button" class="gu-switch" role="switch" aria-checked="${owned}" data-gift="${g.id}" aria-label="${esc(g.name)}"><span></span></button></li>`;
      })
      .join('');
    return `<section class="gu-section"><h3>${title}</h3><ul class="gu-gifts">${cards}</ul></section>`;
  }).join('');
  return `<p class="gu-note">${save.gifts.length} of ${GIFTS.length} unlocked. Unlocked gifts show up in Noodle's closet. Locking one takes it back off her. Unlocking a place prize early means that place gives its backup prize instead.</p><div class="gu-row"><button type="button" class="gu-btn" id="gu-unlock-all">Unlock everything</button></div>${groups}`;
}
