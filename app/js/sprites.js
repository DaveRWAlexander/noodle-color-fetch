/**
 * Noodle's painted sprites (assets/noodle/, see art/noodle/README.md) and
 * how a gift looks on her. DOM-free, so it is unit tested.
 *
 * Every sprite has a matching collar layer (just her collar, same size), so
 * a collar gift can repaint the collar in any pose without redrawing her.
 */

const DIR = 'assets/noodle/';
const COLOR_IDS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink'];

/** The sprite for each moment of the game. */
export const POSE = {
  sit: 'noodle-sit-happy',
  tilt: 'noodle-sit-curious',
  happy: 'noodle-sit-laugh',
  count: 'noodle-beg-excited',
  present: 'noodle-sit-happy-gift',
  proud: 'noodle-sit-proud',
  prize: 'noodle-sit-happy-trophy',
  spin: 'noodle-spin-happy',
  celebrate: 'noodle-jump-celebrate',
  map: 'noodle-wave-happy',
  wave: 'noodle-wave-happy',
  // Her moods between finds, so she feels alive.
  run: 'noodle-run-happy',
  bow: 'noodle-bow-playful',
  encourage: 'noodle-sit-encourage',
  sleepy: 'noodle-sit-sleepy',
  sleep: 'noodle-sleep-curled',
  surprised: 'noodle-sit-surprised',
  wink: 'noodle-sit-wink',
  roll: 'noodle-roll-laugh',
  listen: 'noodle-sit-listen',
  excited: 'noodle-sit-excited',
  lie: 'noodle-lie-happy',
  dig: 'noodle-dig-excited',
  smile: 'noodle-sit-smile',
};

/** What she does when the child taps her: a wink, a roll, a happy wiggle. */
export const TAP_POSES = [POSE.wink, POSE.roll, POSE.excited, POSE.lie, POSE.dig, POSE.listen];

/** How she celebrates a find before the next ask: a jump, a spin, a roll, a laugh. */
export const CHEER_POSES = [POSE.celebrate, POSE.spin, POSE.roll, POSE.happy, POSE.excited];

/** The next pose from a list, never the same twice in a row. */
export function nextPose(list, last, rng = Math.random) {
  const options = list.filter((p) => p !== last);
  return options[Math.floor(rng() * options.length)];
}

/** The next tap pose, never the same twice in a row. */
export const nextTapPose = (last, rng) => nextPose(TAP_POSES, last, rng);

/**
 * How long she waits before she gets playful, then sleepy, then naps (ms).
 * Tests pass a short scale.
 */
export const idleTimes = (scale = 1) => ({ bow: 9000 * scale, sleepy: 26000 * scale, sleep: 30000 * scale });

export const spriteUrl = (id) => `${DIR}${id}.webp`;

/** Color variants share their pose's collar layer: noodle-sit-happy-ball-red -> noodle-sit-happy-ball. */
export function baseSprite(id) {
  const color = COLOR_IDS.find((c) => id.endsWith(`-${c}`));
  return color ? id.slice(0, -(color.length + 1)) : id;
}

export const collarUrl = (id) => `${DIR}collar/${baseSprite(id)}.webp`;

/** Where the fetched toy flies to, as fractions of the sprite. */
export const MOUTH = { x: 0.83, y: 0.36, size: 0.22 };

/**
 * The painted "Noodle holding it" sprite for a find, or null when she has
 * none and holds a sticker instead.
 */
export function fetchSprite(modeId, item, paint) {
  if (modeId === 'colors') return `noodle-sit-happy-ball-${item.id}`;
  if (modeId === 'shapes' && paint) return `noodle-sit-happy-${item.id}-${paint.id}`;
  if (modeId === 'combo') return `noodle-sit-happy-${item.shape.id}-${item.color.id}`;
  // Bath: she holds the big or the little duck, in the color the child picked.
  if (modeId === 'sizes' && item.want && paint) return `noodle-sit-happy-duck-${item.want}-${paint.id}`;
  return null;
}

/** Every sprite one game can show, to load up front so poses never flicker. */
export function spritesFor(modeId, items = []) {
  const ids = new Set(Object.values(POSE));
  for (const item of items) {
    if (modeId === 'colors') ids.add(fetchSprite('colors', item));
    if (modeId === 'combo') ids.add(fetchSprite('combo', item));
  }
  return [...ids].map(spriteUrl);
}

const RAINBOW = 'linear-gradient(90deg, #e53935, #fb8c00, #fdd835, #43a047, #1e88e5, #8e24aa)';
const GOLD = 'linear-gradient(90deg, #f6c445, #fff1a8 30%, #d99a1e 55%, #ffe680 80%, #c98a12)';

/** The CSS paint for a collar gift: a color, a rainbow, gold, or dots. */
export function collarPaint(look = {}) {
  if (look.pattern === 'rainbow') return RAINBOW;
  if (look.pattern === 'gold') return GOLD;
  if (look.pattern === 'dots') {
    return `radial-gradient(circle, #fff 0 22%, transparent 24%) 0 0 / 14px 14px, ${look.color}`;
  }
  return look.color ?? '#8e6bd6';
}

/** A big round picture of a collar for the present and closet cards. */
export function collarSvg(gift) {
  const { look } = gift;
  const id = `cg-${gift.id}`;
  let fill = look.color ?? '#8e6bd6';
  let defs = '';
  if (look.pattern === 'rainbow') {
    defs = `<linearGradient id="${id}" x1="0" x2="1"><stop offset="0" stop-color="#e53935"/><stop offset=".2" stop-color="#fb8c00"/><stop offset=".4" stop-color="#fdd835"/><stop offset=".6" stop-color="#43a047"/><stop offset=".8" stop-color="#1e88e5"/><stop offset="1" stop-color="#8e24aa"/></linearGradient>`;
    fill = `url(#${id})`;
  } else if (look.pattern === 'gold') {
    defs = `<linearGradient id="${id}" x1="0" x2="1" y1="0" y2="1"><stop offset="0" stop-color="#fff1a8"/><stop offset=".4" stop-color="#f6c445"/><stop offset=".7" stop-color="#d99a1e"/><stop offset="1" stop-color="#ffe680"/></linearGradient>`;
    fill = `url(#${id})`;
  }
  const dots =
    look.pattern === 'dots'
      ? [0, 45, 90, 135, 180, 225, 270, 315]
          .map((a) => {
            const r = (a * Math.PI) / 180;
            return `<circle cx="${(50 + 34 * Math.cos(r)).toFixed(1)}" cy="${(50 + 26 * Math.sin(r)).toFixed(1)}" r="4.5" fill="#fff"/>`;
          })
          .join('')
      : '';
  const sparkles =
    look.pattern === 'gold'
      ? '<path d="M24 26l2 6 6 2-6 2-2 6-2-6-6-2 6-2z M78 64l1.6 4.4 4.4 1.6-4.4 1.6L78 76l-1.6-4.4-4.4-1.6 4.4-1.6z" fill="#fff"/>'
      : '';
  return `<svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
    <defs>${defs}</defs>
    <ellipse cx="50" cy="92" rx="30" ry="5" fill="#4a2a18" opacity=".2"/>
    <ellipse cx="50" cy="50" rx="34" ry="26" fill="none" stroke="#5e4036" stroke-width="18"/>
    <ellipse cx="50" cy="50" rx="34" ry="26" fill="none" stroke="${fill}" stroke-width="11"/>
    ${dots}
    <path d="M26 36 a30 22 0 0 1 22 -10" stroke="#fff" stroke-width="3.5" fill="none" opacity=".55" stroke-linecap="round"/>
    <circle cx="50" cy="80" r="9" fill="#ffd84d" stroke="#5e4036" stroke-width="3.5"/>
    <path d="M46 77 l3 3" stroke="#fff6c8" stroke-width="2.5" stroke-linecap="round"/>
    ${sparkles}
  </svg>`;
}

/** The picture for a gift card: toys and hats are painted, collars are drawn. */
export function giftPicture(gift) {
  if (gift.kind === 'collar') return collarSvg(gift);
  return `<img src="${gift.art}" alt="" draggable="false">`;
}

/**
 * How each hat sits on Noodle, in fractions of the sprite's height measured
 * from her head top (the manifest's headTop anchor): `w` is the hat's width,
 * `dy`/`dx` move the anchor point, and `anchor` says which point of the hat
 * goes there (the bottom edge for hats, the middle for bows and glasses).
 */
export const HAT_FIT = {
  'hat-party': { w: 0.18, dx: 0.01, dy: 0.09, anchor: 'bottom', tilt: 12 },
  'hat-bow': { w: 0.2, dx: 0, dy: 0.05, anchor: 'center', tilt: 8 },
  'hat-flowers': { w: 0.34, dx: 0.01, dy: 0.12, anchor: 'bottom', tilt: 4 },
  'hat-crown': { w: 0.2, dx: 0, dy: 0.09, anchor: 'bottom', tilt: 6 },
  'hat-chef': { w: 0.25, dx: 0, dy: 0.1, anchor: 'bottom', tilt: 6 },
};

/**
 * Where to put a hat inside Noodle's box (which shows the sprite scaled to
 * fit, feet at the bottom middle). `meta` is the sprite's manifest entry;
 * `box` is the box's width / height. Returns percentages of the box.
 */
export function hatPlacement(meta, fit, box = 2 / 3) {
  const ratio = meta.width / meta.height;
  // The sprite's size and offset in the box, as fractions of the box's width and height.
  const pw = ratio <= box ? ratio / box : 1;
  const ph = ratio <= box ? 1 : box / ratio;
  const pl = (1 - pw) / 2;
  const pt = 1 - ph;
  const head = meta.anchors?.headTop ?? { x: 0.6, y: 0.015 };
  const width = (fit.w * ph) / box;
  const x = pl + (head.x + (fit.dx * meta.height) / meta.width) * pw;
  const y = pt + (head.y + fit.dy) * ph;
  const pct = (v) => `${(v * 100).toFixed(2)}%`;
  return {
    left: pct(x - width / 2),
    top: pct(y),
    width: pct(width),
    shift: fit.anchor === 'center' ? '-50%' : '-100%',
    tilt: `${fit.tilt ?? 0}deg`,
  };
}
