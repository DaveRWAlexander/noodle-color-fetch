/**
 * The cozy playroom behind the game, as SVG with painted-style shading:
 * gradients, soft shadows, warm window light and a paper-grain texture.
 * Two layouts share the same furniture: tall for phones, wide for desktops.
 */
const INK = '#5e4036';

function defs(p) {
  return `<defs>
    <linearGradient id="${p}wall" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#f4f6df"/><stop offset=".7" stop-color="#e8efcc"/><stop offset="1" stop-color="#dfe6bf"/>
    </linearGradient>
    <linearGradient id="${p}panel" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#9fcfc4"/><stop offset="1" stop-color="#bfe3da"/>
    </linearGradient>
    <linearGradient id="${p}floor" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d9a477"/><stop offset="1" stop-color="#c4875a"/>
    </linearGradient>
    <linearGradient id="${p}sky" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#8fd0f2"/><stop offset="1" stop-color="#d4f0fb"/>
    </linearGradient>
    <radialGradient id="${p}sun"><stop offset="0" stop-color="#fff7c2"/><stop offset=".45" stop-color="#ffe37a" stop-opacity=".8"/><stop offset="1" stop-color="#ffe37a" stop-opacity="0"/></radialGradient>
    <radialGradient id="${p}light" cx="0" cy="0" r="1" gradientUnits="objectBoundingBox">
      <stop offset="0" stop-color="#fffbe6" stop-opacity=".75"/><stop offset="1" stop-color="#fffbe6" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="${p}vignette" cx=".5" cy=".45" r=".75">
      <stop offset=".55" stop-color="#4a2c1c" stop-opacity="0"/><stop offset="1" stop-color="#4a2c1c" stop-opacity=".28"/>
    </radialGradient>
    <linearGradient id="${p}wood" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#d49563"/><stop offset="1" stop-color="#b8784a"/>
    </linearGradient>
    <linearGradient id="${p}box" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f7b77a"/><stop offset="1" stop-color="#df8c4c"/>
    </linearGradient>
    <linearGradient id="${p}boxIn" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#9a5a2e"/><stop offset="1" stop-color="#c47a42"/>
    </linearGradient>
    <linearGradient id="${p}chair" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fbc9d7"/><stop offset="1" stop-color="#e99ab2"/>
    </linearGradient>
    <linearGradient id="${p}chairDark" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#f3a9bf"/><stop offset="1" stop-color="#d57f9b"/>
    </linearGradient>
    <linearGradient id="${p}curtain" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="#f3d9a4"/><stop offset=".25" stop-color="#fbeac4"/><stop offset=".5" stop-color="#eccd90"/><stop offset=".75" stop-color="#fbeac4"/><stop offset="1" stop-color="#e6c283"/>
    </linearGradient>
    <linearGradient id="${p}frame" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#fffdf7"/><stop offset="1" stop-color="#ece3d2"/>
    </linearGradient>
    <linearGradient id="${p}glass" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".5" stop-color="#fff" stop-opacity=".35"/><stop offset=".58" stop-color="#fff" stop-opacity="0"/>
      <stop offset=".64" stop-color="#fff" stop-opacity=".22"/><stop offset=".68" stop-color="#fff" stop-opacity="0"/>
    </linearGradient>
    ${ballGrad(p, 'red', '#ff7a6e', '#e2453a', '#a92a22')}
    ${ballGrad(p, 'blue', '#9cc8ff', '#4f93e6', '#2c62ad')}
    ${ballGrad(p, 'yel', '#fff3a3', '#f6cf3c', '#c99a12')}
    <filter id="${p}soft" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="9"/></filter>
    <filter id="${p}blur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="1.1"/></filter>
    <filter id="${p}grain" x="0" y="0" width="100%" height="100%">
      <feTurbulence type="fractalNoise" baseFrequency=".9" numOctaves="2" seed="4" result="n"/>
      <feColorMatrix in="n" type="matrix" values="0 0 0 0 .35  0 0 0 0 .25  0 0 0 0 .18  0 0 0 .9 -.35"/>
    </filter>
  </defs>`;
}

function ballGrad(p, id, light, mid, dark) {
  return `<radialGradient id="${p}b-${id}" cx=".35" cy=".3" r=".75"><stop offset="0" stop-color="${light}"/><stop offset=".55" stop-color="${mid}"/><stop offset="1" stop-color="${dark}"/></radialGradient>`;
}

const line = (w = 4) => `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round" stroke-linecap="round"`;
const shadow = (p, cx, cy, rx, ry, o = 0.3) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="#4a2a18" opacity="${o}" filter="url(#${p}soft)"/>`;

function windowArt(p, x, y) {
  return `<g transform="translate(${x} ${y})">
    <ellipse cx="180" cy="230" rx="330" ry="360" fill="url(#${p}light)" transform="translate(180 230) scale(1 1) translate(-180 -230)"/>
    <rect x="0" y="0" width="360" height="430" rx="12" fill="url(#${p}frame)" ${line()}/>
    <g>
      <rect x="24" y="24" width="312" height="176" rx="5" fill="url(#${p}sky)"/>
      <rect x="24" y="222" width="312" height="176" rx="5" fill="url(#${p}sky)"/>
      <circle cx="262" cy="96" r="110" fill="url(#${p}sun)"/>
      <circle cx="262" cy="96" r="34" fill="#ffe36e"/>
      <circle cx="252" cy="86" r="16" fill="#fff6b8" opacity=".8"/>
      <g fill="#fff">
        <ellipse cx="96" cy="76" rx="48" ry="17" opacity=".95"/><ellipse cx="124" cy="62" rx="30" ry="21" opacity=".95"/>
        <ellipse cx="78" cy="66" rx="22" ry="14" opacity=".95"/>
        <ellipse cx="250" cy="262" rx="48" ry="15" opacity=".9"/><ellipse cx="280" cy="252" rx="26" ry="15" opacity=".9"/>
      </g>
      <path d="M24 398 V334 q26 -40 60 -16 q24 -42 66 -16 q32 -36 68 -4 q36 -28 64 6 q28 -14 54 12 V398 Z" fill="#88c86a"/>
      <path d="M24 398 V360 q40 -26 84 -2 q44 -26 92 0 q50 -22 92 2 q26 -10 44 2 V398Z" fill="#62a84c"/>
      <path d="M60 340 q14 -10 26 -4 M150 320 q16 -12 30 -2 M250 334 q14 -8 26 0" stroke="#b5e39c" stroke-width="5" fill="none" stroke-linecap="round"/>
      <rect x="24" y="24" width="312" height="374" fill="url(#${p}glass)"/>
    </g>
    <rect x="24" y="24" width="312" height="176" rx="5" fill="none" ${line(3)}/>
    <rect x="24" y="222" width="312" height="176" rx="5" fill="none" ${line(3)}/>
    <rect x="6" y="6" width="348" height="10" rx="5" fill="#fff" opacity=".7"/>
    <rect x="-18" y="416" width="396" height="28" rx="9" fill="url(#${p}frame)" ${line()}/>
    <rect x="-10" y="440" width="380" height="10" fill="#6b4a3f" opacity=".15" filter="url(#${p}soft)"/>
    <path d="M-50 -40 Q-70 160 -40 300 Q-30 380 -60 470 L30 470 Q16 380 20 300 Q30 150 24 -40 Z" fill="url(#${p}curtain)" ${line(3.5)}/>
    <path d="M-28 -30 Q-44 160 -20 300 Q-10 380 -30 460 M2 -30 Q-8 160 6 300 Q10 380 0 460" stroke="#d9b679" stroke-width="3" fill="none" opacity=".8"/>
    <path d="M410 -40 Q430 160 400 300 Q390 380 420 470 L330 470 Q344 380 340 300 Q330 150 336 -40 Z" fill="url(#${p}curtain)" ${line(3.5)}/>
    <path d="M388 -30 Q404 160 380 300 Q370 380 390 460 M358 -30 Q368 160 354 300 Q350 380 360 460" stroke="#d9b679" stroke-width="3" fill="none" opacity=".8"/>
    <rect x="-70" y="-54" width="500" height="18" rx="9" fill="url(#${p}wood)" ${line()}/>
    <circle cx="-74" cy="-45" r="16" fill="url(#${p}wood)" ${line()}/><circle cx="434" cy="-45" r="16" fill="url(#${p}wood)" ${line()}/>
  </g>`;
}

function shelf(p, x, y) {
  return `<g transform="translate(${x} ${y})">
    ${shadow(p, 90, 40, 90, 16, 0.25)}
    <rect x="22" y="-64" width="84" height="64" rx="8" fill="#8cc47a" ${line()}/>
    <rect x="22" y="-64" width="84" height="20" rx="7" fill="#a9d796" ${line()}/>
    <path d="M32 -36 v28" stroke="#fff" stroke-width="4" opacity=".4" stroke-linecap="round"/>
    <circle cx="140" cy="-24" r="24" fill="url(#${p}b-yel)" ${line(3)}/>
    <rect x="0" y="0" width="190" height="22" rx="6" fill="url(#${p}wood)" ${line()}/>
    <path d="M6 5 h176" stroke="#f0c294" stroke-width="3" opacity=".8" stroke-linecap="round"/>
    <path d="M34 22 v34 q0 20 24 20" fill="none" ${line()}/>
  </g>`;
}

function poster(p, x, y) {
  return `<g transform="translate(${x} ${y}) rotate(-3)">
    <rect x="6" y="10" width="200" height="220" rx="6" fill="#4a2a18" opacity=".18" filter="url(#${p}soft)"/>
    <rect x="0" y="0" width="200" height="220" rx="6" fill="#fffdf6" ${line(3.5)}/>
    <path d="M200 190 q-14 10 -30 30 h24 q6 0 6 -6z" fill="#efe6d4"/>
    <rect x="-12" y="-8" width="48" height="18" fill="#efe2c6" opacity=".95" transform="rotate(-20)"/>
    <rect x="170" y="-12" width="48" height="18" fill="#efe2c6" opacity=".95" transform="rotate(20 190 0)"/>
    <g stroke-linecap="round" fill="none" opacity=".92">
      <path d="M30 150 a70 70 0 0 1 140 0" stroke="#e9564c" stroke-width="12"/>
      <path d="M48 150 a52 52 0 0 1 104 0" stroke="#f7c948" stroke-width="12"/>
      <path d="M66 150 a34 34 0 0 1 68 0" stroke="#5bb3e6" stroke-width="12"/>
      <path d="M40 40 q10 -14 20 0 t20 0" stroke="#5bb3e6" stroke-width="5"/>
    </g>
    <path d="M150 196 v-26" stroke="#6fb456" stroke-width="5" stroke-linecap="round"/>
    <g fill="#f06292"><circle cx="150" cy="160" r="7"/><circle cx="160" cy="168" r="7"/><circle cx="140" cy="168" r="7"/><circle cx="145" cy="178" r="7"/><circle cx="155" cy="178" r="7"/></g>
    <circle cx="150" cy="170" r="5" fill="#ffd84d"/>
    <path d="M44 172 l6 12 13 2 -9 9 2 13 -12 -6 -12 6 2 -13 -9 -9 13 -2z" fill="#9b7be0"/>
  </g>`;
}

function toybox(p, x, y) {
  return `<g transform="translate(${x} ${y})">
    ${shadow(p, 170, 290, 190, 26, 0.35)}
    <path d="M24 70 L40 -46 L336 -66 L306 56 Z" fill="url(#${p}box)" ${line()}/>
    <path d="M56 -14 l240 -16 M60 24 l232 -12" stroke="#c97b44" stroke-width="4" stroke-linecap="round" opacity=".7"/>
    <path d="M44 -40 l290 -20" stroke="#fcd2a8" stroke-width="4" stroke-linecap="round"/>
    <rect x="6" y="78" width="308" height="40" rx="10" fill="url(#${p}boxIn)"/>
    <circle cx="80" cy="74" r="40" fill="url(#${p}b-red)" ${line(3.5)}/>
    <path d="M58 58 a26 26 0 0 1 22 -12" stroke="#fff" stroke-width="5" fill="none" opacity=".6" stroke-linecap="round"/>
    <circle cx="168" cy="66" r="36" fill="url(#${p}b-blue)" ${line(3.5)}/>
    <path d="M150 50 a22 22 0 0 1 18 -10" stroke="#fff" stroke-width="5" fill="none" opacity=".6" stroke-linecap="round"/>
    <g transform="rotate(-12 232 64)"><rect x="202" y="34" width="60" height="60" rx="7" fill="#8cc47a" ${line(3.5)}/><path d="M210 44 h44" stroke="#c4ebb3" stroke-width="5" stroke-linecap="round"/></g>
    <circle cx="276" cy="84" r="30" fill="none" stroke="#7d5bc9" stroke-width="13"/><circle cx="276" cy="84" r="30" fill="none" stroke="#a88bea" stroke-width="7"/>
    <rect x="0" y="86" width="320" height="200" rx="16" fill="url(#${p}box)" ${line()}/>
    <rect x="0" y="86" width="320" height="30" rx="12" fill="#f9c897" ${line()}/>
    <path d="M14 96 h292" stroke="#fff" stroke-width="4" opacity=".5" stroke-linecap="round"/>
    <path d="M10 140 v130 M310 140 v130" stroke="#c97b44" stroke-width="4" opacity=".5"/>
    <path d="M44 158 q-26 0 -26 26 q0 26 26 26" fill="none" ${line(6)}/>
    <path d="M222 136 l14 30 33 4 -24 23 6 33 -29 -16 -29 16 6 -33 -24 -23 33 -4z" fill="#ffd84d" ${line(4)}/>
    <path d="M214 172 l8 -16" stroke="#fff6c8" stroke-width="4" stroke-linecap="round"/>
  </g>`;
}

function chair(p, x, y) {
  return `<g transform="translate(${x} ${y})">
    ${shadow(p, 150, 238, 170, 24, 0.35)}
    <rect x="40" y="-64" width="220" height="196" rx="56" fill="url(#${p}chair)" ${line()}/>
    <path d="M70 -40 q80 -22 160 0" stroke="#fff" stroke-width="6" fill="none" opacity=".45" stroke-linecap="round"/>
    <path d="M150 -50 v150" stroke="#e08aa6" stroke-width="3" opacity=".6"/>
    <rect x="28" y="108" width="244" height="94" rx="28" fill="url(#${p}chair)" ${line()}/>
    <path d="M50 124 h200" stroke="#fff" stroke-width="5" opacity=".45" stroke-linecap="round"/>
    <rect x="0" y="36" width="74" height="176" rx="36" fill="url(#${p}chairDark)" ${line()}/>
    <rect x="226" y="36" width="74" height="176" rx="36" fill="url(#${p}chairDark)" ${line()}/>
    <path d="M16 60 q20 -14 42 0 M242 60 q20 -14 42 0" stroke="#fff" stroke-width="5" fill="none" opacity=".45" stroke-linecap="round"/>
    <rect x="32" y="200" width="30" height="42" rx="8" fill="url(#${p}wood)" ${line()}/>
    <rect x="238" y="200" width="30" height="42" rx="8" fill="url(#${p}wood)" ${line()}/>
    <rect x="106" y="34" width="88" height="76" rx="24" fill="#fff1b0" ${line()} transform="rotate(-6 150 72)"/>
    <path d="M150 54 a16 16 0 1 1 -14 22" fill="none" stroke="#7ab86a" stroke-width="7" stroke-linecap="round"/>
  </g>`;
}

const RUG = ['#f7a8a8', '#fbe28c', '#a8dba0', '#9fd5ea', '#c9b4ea', '#fbc58f'];

function rug(p, topY, bottomY, topL, topR, botL, botR, rows = 4, cols = 6) {
  const lerp = (a, b, t) => a + (b - a) * t;
  const pt = (c, r) => {
    const t = r / rows;
    const y = lerp(topY, bottomY, t * t * 0.45 + t * 0.55);
    const k = (y - topY) / (bottomY - topY);
    return [Math.round(lerp(lerp(topL, botL, k), lerp(topR, botR, k), c / cols)), Math.round(y)];
  };
  let tiles = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const q = [pt(c, r), pt(c + 1, r), pt(c + 1, r + 1), pt(c, r + 1)];
      tiles += `<path d="M${q.map((v) => v.join(' ')).join(' L')} Z" fill="${RUG[(r * 2 + c + (r % 2)) % RUG.length]}" stroke="#fffaf0" stroke-width="2.5" stroke-opacity=".6"/>`;
    }
  }
  let fringe = '';
  for (let i = 0; i <= 40; i++) {
    const xx = Math.round(lerp(botL - 40, botR + 40, i / 40));
    fringe += `<path d="M${xx} ${bottomY + 40} v14"/>`;
  }
  const outer = `M${topL - 24} ${topY - 18} L${topR + 24} ${topY - 18} L${botR + 42} ${bottomY + 42} L${botL - 42} ${bottomY + 42} Z`;
  return `<g>
    <path d="${outer}" fill="#4a2a18" opacity=".25" filter="url(#${p}soft)" transform="translate(0 10)"/>
    <g stroke="#efe0c2" stroke-width="4" stroke-linecap="round">${fringe}</g>
    <path d="${outer}" fill="#fbf1dc" ${line()}/>
    ${tiles}
    <path d="M${topL} ${topY} L${topR} ${topY} L${botR} ${bottomY} L${botL} ${bottomY} Z" fill="none" stroke="#e8d6b4" stroke-width="5" stroke-dasharray="2 10" stroke-linecap="round"/>
  </g>`;
}

function shell(p, w, h, floorY, panelW) {
  let planks = '';
  let i = 0;
  for (let y = floorY + 8; y < h; y += 48, i++) {
    const shade = i % 2 ? '#d29b6d' : '#c98f61';
    planks += `<rect x="0" y="${y}" width="${w}" height="48" fill="${shade}" opacity=".45"/>`;
    planks += `<path d="M0 ${y} H${w}" stroke="#a9704a" stroke-width="2.5" opacity=".6"/>`;
    for (let x = (i * 233) % 400; x < w; x += 400) {
      planks += `<path d="M${x} ${y} v48" stroke="#a9704a" stroke-width="2" opacity=".5"/>`;
      planks += `<path d="M${x + 60} ${y + 20} q40 -6 80 0 t80 0" stroke="#b47a50" stroke-width="2" fill="none" opacity=".35"/>`;
    }
  }
  let dots = '';
  for (let y = 40; y < floorY - 40; y += 70) {
    for (let x = panelW + 40 + ((y / 70) % 2) * 35; x < w; x += 70) dots += `<circle cx="${x}" cy="${y}" r="3.5"/>`;
  }
  return `<rect width="${w}" height="${h}" fill="url(#${p}wall)"/>
    <g fill="#d9e3b4" opacity=".55">${dots}</g>
    <rect width="${panelW}" height="${floorY}" fill="url(#${p}panel)"/>
    <rect x="${panelW - 14}" width="14" height="${floorY}" fill="#7ab3a6" opacity=".35"/>
    <path d="M${panelW} 0 V${floorY}" ${line()}/>
    <rect y="${floorY}" width="${w}" height="${h - floorY}" fill="url(#${p}floor)"/>
    ${planks}
    <rect y="${floorY}" width="${w}" height="40" fill="#5e3a22" opacity=".25" filter="url(#${p}soft)"/>
    <rect x="-10" y="${floorY - 22}" width="${w + 20}" height="28" fill="#fbf4e6" ${line()}/>
    <path d="M0 ${floorY - 16} H${w}" stroke="#fff" stroke-width="4" opacity=".8"/>`;
}

function finish(p, w, h, lightX, lightY) {
  return `<ellipse cx="${lightX}" cy="${lightY}" rx="${w * 0.55}" ry="${h * 0.6}" fill="url(#${p}light)" opacity=".7" style="mix-blend-mode:soft-light"/>
    <rect width="${w}" height="${h}" fill="url(#${p}vignette)"/>
    <rect width="${w}" height="${h}" filter="url(#${p}grain)" opacity=".35"/>`;
}

export function roomSvg(layout = 'wide') {
  if (layout === 'tall') {
    const p = 'rt-';
    return `<svg class="room-svg room-tall" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      ${defs(p)}
      <g filter="url(#${p}blur)">
        ${shell(p, 900, 1600, 1040, 110)}
        ${shelf(p, -20, 230)}
        ${poster(p, -10, 420)}
        ${windowArt(p, 600, 280)}
        ${chair(p, 700, 900)}
        ${toybox(p, -70, 900)}
        ${rug(p, 1210, 1600, 150, 760, -60, 980)}
      </g>
      ${finish(p, 900, 1600, 780, 500)}
    </svg>`;
  }
  const p = 'rw-';
  return `<svg class="room-svg room-wide" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    ${defs(p)}
    <g filter="url(#${p}blur)">
      ${shell(p, 1600, 900, 600, 150)}
      ${shelf(p, 0, 110)}
      ${poster(p, 30, 210)}
      ${windowArt(p, 1150, 100)}
      ${toybox(p, 40, 470)}
      ${chair(p, 1320, 480)}
      ${rug(p, 690, 900, 420, 1180, 160, 1440)}
    </g>
    ${finish(p, 1600, 900, 1330, 280)}
  </svg>`;
}
