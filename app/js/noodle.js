/**
 * Noodle the Poodle: a black standard poodle in a full curly coat with a
 * topknot, long curly ears, a pompom tail and a purple collar. Sits facing
 * the player. Original SVG art.
 *
 * Ids the game animates: #noodle-tail, #noodle-head, #noodle-mouth-ball.
 */
import { fluff, seededRandom } from './art/fluff.js';

export const MOUTH = { x: 200 / 400, y: 238 / 480 }; // mouth position as a fraction of the art

const FUR = '#22222b';
const OUTLINE = '#09090d';
const CURL = '#3d3d4c';
const SHEEN = '#5a5a6e';

/** withIds: false for extra copies (like the start screen), so ids stay unique. */
export function noodleSvg({ withIds = true } = {}) {
  const svg = drawNoodle();
  return withIds ? svg : svg.replaceAll(' id="noodle-', ' data-part="noodle-');
}

function drawNoodle() {
  const rng = seededRandom(42);
  const coat = { fill: FUR, outline: OUTLINE, width: 4.5, curl: CURL, sheen: SHEEN };
  const part = (shape, curls = 6) => fluff(shape, { ...coat, curls }, rng);

  const paw = (cx, cy, rx) => `
    <ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="19" fill="${FUR}" stroke="${OUTLINE}" stroke-width="4.5"/>
    <path d="M${cx - rx / 3} ${cy - 2} v12 M${cx} ${cy - 4} v14 M${cx + rx / 3} ${cy - 2} v12" stroke="${CURL}" stroke-width="3" stroke-linecap="round"/>`;

  const eye = (cx, cy) => `
    <ellipse cx="${cx}" cy="${cy}" rx="12" ry="13" fill="#5a3420" stroke="${OUTLINE}" stroke-width="3"/>
    <circle cx="${cx + 1}" cy="${cy + 1.5}" r="7.5" fill="#120806"/>
    <circle cx="${cx + 4}" cy="${cy - 4}" r="4" fill="#fff"/>
    <circle cx="${cx - 3.5}" cy="${cy + 5}" r="1.8" fill="#fff" opacity=".8"/>
    <path d="M${cx - 13} ${cy - 15} q13 -9 26 -1" stroke="${CURL}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`;

  return `<svg class="noodle-svg" viewBox="0 0 400 480" role="img" aria-label="Noodle the black poodle">
  <ellipse cx="200" cy="462" rx="165" ry="18" fill="#6b3f2a" opacity=".22"/>
  <g class="tail" id="noodle-tail">
    ${part({ cx: 56, cy: 336, rx: 42, ry: 46, bump: 12 }, 7)}
  </g>
  ${part({ cx: 130, cy: 400, rx: 66, ry: 58, bump: 13 }, 8)}
  ${part({ cx: 270, cy: 400, rx: 66, ry: 58, bump: 13 }, 8)}
  ${paw(96, 448, 36)}${paw(304, 448, 36)}
  ${part({ cx: 200, cy: 316, rx: 84, ry: 120, bump: 12 }, 14)}
  ${part({ cx: 163, cy: 372, rx: 30, ry: 86, bump: 10 }, 5)}
  ${part({ cx: 237, cy: 372, rx: 30, ry: 86, bump: 10 }, 5)}
  ${paw(160, 452, 34)}${paw(240, 452, 34)}
  <g class="head" id="noodle-head">
    <path d="M138 254 Q200 296 262 254" stroke="${OUTLINE}" stroke-width="26" fill="none" stroke-linecap="round"/>
    <path d="M138 254 Q200 296 262 254" stroke="#9b7be0" stroke-width="17" fill="none" stroke-linecap="round"/>
    <path d="M144 252 Q200 288 256 252" stroke="#b9a2f2" stroke-width="4" fill="none" stroke-linecap="round"/>
    <rect x="188" y="266" width="24" height="16" rx="5" fill="#cbb7ff" stroke="${OUTLINE}" stroke-width="3"/>
    ${part({ cx: 122, cy: 196, rx: 40, ry: 74, bump: 12 }, 7)}
    ${part({ cx: 278, cy: 196, rx: 40, ry: 74, bump: 12 }, 7)}
    ${part({ cx: 200, cy: 158, rx: 66, ry: 66, bump: 11 }, 4)}
    ${part({ cx: 200, cy: 92, rx: 80, ry: 56, bump: 14 }, 12)}
    <path d="M152 150 Q150 112 200 110 Q250 112 248 150 Q252 196 236 214 Q220 236 200 236 Q180 236 164 214 Q148 196 152 150Z" fill="${FUR}"/>
    ${eye(178, 164)}${eye(222, 164)}
    <ellipse cx="200" cy="208" rx="36" ry="27" fill="#2a2a35" stroke="${OUTLINE}" stroke-width="3"/>
    <path d="M186 196 Q200 186 214 196 Q216 206 200 212 Q184 206 186 196Z" fill="#15151a" stroke="${OUTLINE}" stroke-width="2.5"/>
    <ellipse cx="195" cy="195" rx="5" ry="2.8" fill="#fff" opacity=".45"/>
    <path d="M200 212 v6 M178 216 Q200 238 222 216" stroke="${OUTLINE}" stroke-width="3.5" fill="none" stroke-linecap="round"/>
    <path d="M184 220 Q200 236 216 220 Q214 232 200 236 Q186 232 184 220Z" fill="#5b1f2a"/>
    <path d="M190 228 Q200 222 210 228 Q212 242 200 244 Q188 242 190 228Z" fill="#f48aa0" stroke="${OUTLINE}" stroke-width="2.5"/>
    <circle id="noodle-mouth-ball" cx="200" cy="238" r="24" fill="#e53935" stroke="#fff" stroke-width="5" visibility="hidden"/>
  </g>
</svg>`;
}

export function starSvg() {
  return `<svg viewBox="0 0 60 60" aria-hidden="true"><path d="M30 4l7.6 15.5 17 2.5-12.3 12 2.9 17L30 43l-15.2 8 2.9-17L5.4 22l17-2.5z" fill="#ffcf3f" stroke="#6b4a3f" stroke-width="4" stroke-linejoin="round"/><path d="M20 22l8-2" stroke="#fff6c8" stroke-width="3.5" stroke-linecap="round"/></svg>`;
}

/** Dashed-outline pointing hand, like a "tap here" hint. Points up. */
export function handSvg() {
  const shapes = [
    '<rect x="38" y="4" width="20" height="56" rx="10"/>',
    '<rect x="26" y="44" width="62" height="54" rx="20"/>',
    '<rect x="57" y="40" width="17" height="30" rx="8.5"/>',
    '<rect x="71" y="46" width="16" height="28" rx="8"/>',
    '<rect x="10" y="58" width="30" height="16" rx="8" transform="rotate(35 25 66)"/>',
  ].join('');
  return `<svg viewBox="0 0 100 104" aria-hidden="true">
    <g stroke="#5b4038" stroke-width="7" stroke-dasharray="7 6" fill="#fff">${shapes}</g>
    <g fill="#fff">${shapes}</g>
  </svg>`;
}

export function nextArrowSvg() {
  return `<svg viewBox="0 0 220 110" aria-hidden="true">
    <path d="M10 30 h120 v-24 l80 49 -80 49 v-24 h-120 z" fill="#7ad3cf" stroke="#3d5f63" stroke-width="7" stroke-linejoin="round"/>
    <path d="M18 38 h120" stroke="#b6f0ec" stroke-width="5" stroke-linecap="round"/>
    <text x="88" y="70" text-anchor="middle" font-size="40" font-weight="700" fill="#fff" stroke="#3d5f63" stroke-width="6" paint-order="stroke" font-family="Fredoka, system-ui, sans-serif">Next</text>
  </svg>`;
}
