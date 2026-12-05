/**
 * Noodle the Poodle, from David's own illustration (assets/noodle-sit.webp,
 * cut out of its background), plus the small UI drawings: star, hint hand
 * and Next arrow.
 */

export const POSES = {
  sit: 'assets/noodle-sit.webp',
  happy: 'assets/noodle-happy.webp',
  tilt: 'assets/noodle-tilt.webp',
  fetch: (color) => `assets/noodle-fetch-${color}.webp`,
};

export const NOODLE = { src: POSES.sit, width: 570, height: 867 };

// Where the ball is in the fetch pose, as fractions of the picture. The
// thrown ball flies here, then the picture swaps to the fetch pose.
export const MOUTH = { x: 0.869, y: 0.366, size: 0.24 };

// Where Noodle holds a toy that has no painted fetch picture (shapes), in
// the happy pose, as fractions of the picture.
export const HOLD = { x: 0.81, y: 0.35, size: 0.24 };

/** Every picture the game may show, so they can be loaded up front. */
export function allPoseUrls(colorIds) {
  return [POSES.sit, POSES.happy, POSES.tilt, ...colorIds.map((c) => POSES.fetch(c))];
}

export function poseUrl(pose, color) {
  if (pose === 'fetch') return POSES.fetch(color);
  return POSES[pose] ?? POSES.sit;
}

/** withIds: false for extra copies (like the start screen), so ids stay unique. */
export function noodleHtml({ withIds = true } = {}) {
  return `<img class="noodle-img"${withIds ? ' id="noodle-img"' : ''} src="${NOODLE.src}" width="${NOODLE.width}" height="${NOODLE.height}"
      alt="Noodle the black poodle" draggable="false" decoding="async" data-pose="sit">`;
}

export function starSvg() {
  return `<svg viewBox="0 0 60 60" aria-hidden="true">
    <defs><radialGradient id="star-g" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#fff3a8"/><stop offset=".55" stop-color="#ffcf3f"/><stop offset="1" stop-color="#eaa21b"/></radialGradient></defs>
    <path d="M30 4l7.6 15.5 17 2.5-12.3 12 2.9 17L30 43l-15.2 8 2.9-17L5.4 22l17-2.5z" fill="url(#star-g)" stroke="#5e4036" stroke-width="3.5" stroke-linejoin="round"/>
    <path d="M19 23l9-1.5M24 15l3-5" stroke="#fffbe0" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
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
    <path d="M44 12 v20" stroke="#e9e2dc" stroke-width="4" stroke-linecap="round"/>
  </svg>`;
}

export function nextArrowSvg() {
  return `<svg viewBox="0 0 220 116" aria-hidden="true">
    <defs>
      <linearGradient id="next-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8ece6"/><stop offset=".5" stop-color="#6fcfc8"/><stop offset="1" stop-color="#47aaa3"/></linearGradient>
    </defs>
    <path d="M12 38 h120 v-24 l78 49 -78 49 v-24 h-120 z" fill="#2f4c50" opacity=".35" transform="translate(0 6)"/>
    <path d="M10 30 h120 v-24 l80 49 -80 49 v-24 h-120 z" fill="url(#next-g)" stroke="#2f4c50" stroke-width="6" stroke-linejoin="round"/>
    <path d="M18 38 h118 M138 20 l52 32" stroke="#e2fffb" stroke-width="5" stroke-linecap="round" opacity=".8"/>
    <text x="86" y="70" text-anchor="middle" font-size="38" font-weight="700" fill="#fff" stroke="#2f4c50" stroke-width="7" paint-order="stroke" font-family="Fredoka, system-ui, sans-serif" letter-spacing="1">Next</text>
  </svg>`;
}
