/**
 * Small drawings for the Treasure Trunk, in the same outlined style as the
 * rest of the game: the treat jar, a wrapped present, the closet button and
 * paw prints. DOM-free strings, so they are unit tested.
 */
const INK = '#5e4036';

/**
 * Where each bone sits in the jar, bottom row first: [x, y, tilt], x and y in
 * percent of the jar box. The last bone reaches the top, so a full jar looks
 * full. The first jar holds 5 bigger bones; later jars hold 10.
 */
export const BONE_LAYOUTS = {
  5: { width: 34, spots: [[36, 72, -10], [64, 71, 8], [37, 58, 12], [63, 57, -10], [50, 44, -4]] },
  10: {
    width: 28,
    spots: [
      [36, 74, -10], [64, 73, 8],
      [37, 64, 12], [63, 63, -12],
      [36, 54, 6], [64, 53, -8],
      [37, 44, -12], [63, 43, 10],
      [37, 34, 8], [63, 33, -6],
    ],
  },
};
export const boneLayout = (size) => BONE_LAYOUTS[size] ?? BONE_LAYOUTS[10];

/** How high the treats fill the jar's glass, in percent of the jar box. */
export const JAR_INSIDE = { bottom: 10, height: 62 };

/** The glass jar. Bones are separate pictures placed on top (see BONE_LAYOUTS). */
export function jarSvg() {
  return `<svg class="jar-glass" viewBox="0 0 100 110" aria-hidden="true">
    <defs>
      <linearGradient id="jar-g" x1="0" x2="1"><stop offset="0" stop-color="#e8f7f6" stop-opacity=".55"/><stop offset=".5" stop-color="#ffffff" stop-opacity=".2"/><stop offset="1" stop-color="#cdeeea" stop-opacity=".6"/></linearGradient>
      <linearGradient id="jar-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff9fb4"/><stop offset="1" stop-color="#e56f8d"/></linearGradient>
    </defs>
    <ellipse cx="50" cy="104" rx="36" ry="5" fill="#4a2a18" opacity=".25"/>
    <path d="M22 30 q-8 4 -8 16 v40 q0 16 16 16 h40 q16 0 16 -16 v-40 q0 -12 -8 -16 z" fill="url(#jar-g)" stroke="${INK}" stroke-width="4" stroke-linejoin="round"/>
    <rect x="18" y="14" width="64" height="18" rx="7" fill="url(#jar-lid)" stroke="${INK}" stroke-width="4"/>
    <path d="M24 19 h50" stroke="#ffd5df" stroke-width="3" stroke-linecap="round"/>
  </svg>`;
}

/** The jar's glass shine, drawn over the bones so they look inside. */
export function jarShineSvg() {
  return `<svg class="jar-shine" viewBox="0 0 100 110" aria-hidden="true">
    <path d="M22 46 v34" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>
    <path d="M22 88 v4" stroke="#fff" stroke-width="5" stroke-linecap="round" opacity=".7"/>
    <path d="M78 50 v26" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/>
  </svg>`;
}

/** A wrapped present with a big bow. The lid is its own group so it can fly off. */
export function presentSvg() {
  return `<svg viewBox="0 0 200 200" aria-hidden="true">
    <defs>
      <linearGradient id="pr-box" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#7fd3f0"/><stop offset="1" stop-color="#3fa2d6"/></linearGradient>
      <linearGradient id="pr-lid" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#9fe2f7"/><stop offset="1" stop-color="#5bb8e2"/></linearGradient>
      <linearGradient id="pr-rib" x1="0" x2="1"><stop offset="0" stop-color="#ff7a8f"/><stop offset=".5" stop-color="#ff9fb0"/><stop offset="1" stop-color="#e0506c"/></linearGradient>
    </defs>
    <ellipse cx="100" cy="188" rx="74" ry="9" fill="#4a2a18" opacity=".25"/>
    <rect x="32" y="86" width="136" height="98" rx="10" fill="url(#pr-box)" stroke="${INK}" stroke-width="6"/>
    <g fill="#fff" opacity=".55"><circle cx="54" cy="112" r="5"/><circle cx="146" cy="128" r="5"/><circle cx="62" cy="160" r="5"/><circle cx="138" cy="166" r="5"/></g>
    <rect x="88" y="86" width="24" height="98" fill="url(#pr-rib)" stroke="${INK}" stroke-width="5"/>
    <g class="present-lid">
      <rect x="22" y="60" width="156" height="32" rx="9" fill="url(#pr-lid)" stroke="${INK}" stroke-width="6"/>
      <rect x="86" y="60" width="28" height="32" fill="url(#pr-rib)" stroke="${INK}" stroke-width="5"/>
      <path d="M100 60 c-18 -34 -58 -30 -48 -8 c6 12 30 10 48 8z" fill="url(#pr-rib)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <path d="M100 60 c18 -34 58 -30 48 -8 c-6 12 -30 10 -48 8z" fill="url(#pr-rib)" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/>
      <circle cx="100" cy="58" r="10" fill="#ff7a8f" stroke="${INK}" stroke-width="5"/>
      <path d="M32 68 h48" stroke="#e2f7ff" stroke-width="4" stroke-linecap="round"/>
    </g>
  </svg>`;
}

/** The closet button: a little wardrobe with a heart. */
export function closetSvg() {
  return `<svg viewBox="0 0 100 110" aria-hidden="true">
    <defs><linearGradient id="cl-g" x1="0" x2="1"><stop offset="0" stop-color="#f7b77a"/><stop offset="1" stop-color="#df8c4c"/></linearGradient></defs>
    <ellipse cx="50" cy="104" rx="38" ry="5" fill="#4a2a18" opacity=".25"/>
    <rect x="14" y="8" width="72" height="90" rx="10" fill="url(#cl-g)" stroke="${INK}" stroke-width="5"/>
    <path d="M50 12 v82" stroke="${INK}" stroke-width="4"/>
    <circle cx="43" cy="56" r="4" fill="#ffd84d" stroke="${INK}" stroke-width="2.5"/>
    <circle cx="57" cy="56" r="4" fill="#ffd84d" stroke="${INK}" stroke-width="2.5"/>
    <path d="M50 34 c-4 -8 -16 -6 -14 3 c1 6 14 13 14 13 s13 -7 14 -13 c2 -9 -10 -11 -14 -3z" fill="#f06292" stroke="${INK}" stroke-width="3" stroke-linejoin="round"/>
    <rect x="20" y="98" width="12" height="8" rx="3" fill="${INK}"/><rect x="68" y="98" width="12" height="8" rx="3" fill="${INK}"/>
  </svg>`;
}

/** One paw print; lit ones are golden. */
export function pawSvg(lit) {
  const fill = lit ? '#ffcf3f' : '#fffaf0';
  const op = lit ? 1 : 0.75;
  return `<svg viewBox="0 0 40 40" aria-hidden="true" opacity="${op}">
    <g fill="${fill}" stroke="${INK}" stroke-width="2.5">
      <ellipse cx="20" cy="27" rx="9" ry="8"/>
      <ellipse cx="9" cy="17" rx="4" ry="5"/><ellipse cx="16" cy="10" rx="4" ry="5"/>
      <ellipse cx="24" cy="10" rx="4" ry="5"/><ellipse cx="31" cy="17" rx="4" ry="5"/>
    </g>
  </svg>`;
}
