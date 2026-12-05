/**
 * Noodle the Poodle on screen: her painted sprite, a layer that repaints her
 * collar when she wears a collar gift, and the toy she keeps beside her.
 * Also the small UI drawings: hint hand and Next arrow.
 */
import { POSE, spriteUrl, collarUrl } from './sprites.js';

/**
 * One Noodle. `id` names the picture (so the game can swap poses); extra
 * copies (map, closet) get their own ids so ids stay unique.
 */
export function noodleHtml({ id = 'noodle-img', pose = POSE.sit } = {}) {
  return `<div class="figure" style="--collar:url('${collarUrl(pose)}')">
      <img class="noodle-img" id="${id}" src="${spriteUrl(pose)}" alt="Noodle the black poodle"
        draggable="false" decoding="async" data-pose="${pose}">
      <span class="collar-tint"></span>
      <img class="worn-hat" alt="" draggable="false" hidden>
    </div>
    <img class="worn-toy" alt="" draggable="false" hidden>`;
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

export function nextArrowSvg(label = 'Next') {
  return `<svg viewBox="0 0 220 116" aria-hidden="true">
    <defs>
      <linearGradient id="next-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#a8ece6"/><stop offset=".5" stop-color="#6fcfc8"/><stop offset="1" stop-color="#47aaa3"/></linearGradient>
    </defs>
    <path d="M12 38 h120 v-24 l78 49 -78 49 v-24 h-120 z" fill="#2f4c50" opacity=".35" transform="translate(0 6)"/>
    <path d="M10 30 h120 v-24 l80 49 -80 49 v-24 h-120 z" fill="url(#next-g)" stroke="#2f4c50" stroke-width="6" stroke-linejoin="round"/>
    <path d="M18 38 h118 M138 20 l52 32" stroke="#e2fffb" stroke-width="5" stroke-linecap="round" opacity=".8"/>
    <text x="86" y="70" text-anchor="middle" font-size="38" font-weight="700" fill="#fff" stroke="#2f4c50" stroke-width="7" paint-order="stroke" font-family="Fredoka, system-ui, sans-serif" letter-spacing="1">${label}</text>
  </svg>`;
}
