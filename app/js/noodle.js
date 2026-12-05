/**
 * Noodle the Poodle: a black standard poodle, original SVG art.
 * Faces right. The tail and the ball in his mouth have ids so the UI can
 * animate them.
 */
const FUR = '#1d1d24';
const CURL = '#2e2e38';
const EDGE = '#454552';

const puff = (cx, cy, r, fill = FUR) =>
  `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}" stroke="${EDGE}" stroke-width="1.5"/>`;

const curls = (points) =>
  points.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${CURL}"/>`).join('');

export function noodleSvg() {
  return `<svg class="noodle-svg" viewBox="0 0 240 200" role="img" aria-label="Noodle the black poodle">
  <g class="tail" id="noodle-tail">
    <path d="M52 104 Q40 86 34 66" stroke="${FUR}" stroke-width="9" stroke-linecap="round" fill="none"/>
    ${puff(32, 58, 15)}
    ${curls([[27, 54, 4], [37, 61, 3.5]])}
  </g>
  <g class="legs">
    <rect x="58" y="120" width="13" height="52" rx="6" fill="${FUR}"/>
    <rect x="80" y="122" width="13" height="50" rx="6" fill="${FUR}"/>
    <rect x="132" y="122" width="13" height="50" rx="6" fill="${FUR}"/>
    <rect x="152" y="120" width="13" height="52" rx="6" fill="${FUR}"/>
    ${puff(64, 174, 12)}${puff(86, 174, 12)}${puff(138, 174, 12)}${puff(158, 174, 12)}
  </g>
  <g class="body">
    <ellipse cx="108" cy="110" rx="60" ry="30" fill="${FUR}" stroke="${EDGE}" stroke-width="1.5"/>
    ${puff(62, 104, 22)}${puff(150, 104, 27)}
    ${curls([[60, 98, 5], [70, 110, 4], [100, 100, 4], [118, 116, 4], [148, 96, 5], [158, 112, 4]])}
  </g>
  <path d="M150 96 L166 58 L188 64 L176 110 Z" fill="${FUR}"/>
  <path d="M158 82 Q170 90 182 84" stroke="#e53935" stroke-width="8" stroke-linecap="round" fill="none"/>
  <circle cx="171" cy="94" r="5" fill="#ffc107" stroke="#c79100" stroke-width="1.5"/>
  <g class="head" id="noodle-head">
    ${puff(180, 56, 22)}
    ${puff(170, 32, 15)}${puff(186, 28, 14)}${puff(160, 42, 12)}
    ${curls([[168, 28, 4], [184, 24, 4], [176, 36, 3]])}
    <ellipse cx="204" cy="64" rx="20" ry="10" fill="${FUR}" stroke="${EDGE}" stroke-width="1.5"/>
    <circle cx="222" cy="60" r="6" fill="#050507"/>
    <circle cx="220" cy="58" r="2" fill="#fff" opacity=".7"/>
    <ellipse cx="208" cy="76" rx="5" ry="7" fill="#ff7aa2"/>
    <circle cx="189" cy="50" r="6" fill="#fff"/>
    <circle cx="190.5" cy="50.5" r="4" fill="#050507"/>
    <circle cx="192" cy="48.5" r="1.5" fill="#fff"/>
    <ellipse cx="166" cy="70" rx="12" ry="22" fill="${FUR}" stroke="${EDGE}" stroke-width="1.5"/>
    ${curls([[163, 62, 4], [169, 74, 4], [164, 84, 3.5]])}
    <circle id="noodle-mouth-ball" cx="214" cy="80" r="14" fill="#e53935" stroke="rgba(0,0,0,.25)" stroke-width="3" visibility="hidden"/>
  </g>
</svg>`;
}

export function boneSvg() {
  return `<svg viewBox="0 0 60 30" aria-hidden="true"><path d="M12 6a6 6 0 0 1 10 3h16a6 6 0 1 1 10 6 6 6 0 1 1-10 6H22a6 6 0 1 1-10-6 6 6 0 1 1 0-9z" fill="#fff6dc" stroke="#c9a96b" stroke-width="2.5"/></svg>`;
}
