/**
 * The cozy playroom behind the game, as SVG. Two layouts share the same
 * furniture: a tall one for phones and a wide one for desktops.
 */
const LINE = '#6b4a3f';
const W = 5;

const stroke = `stroke="${LINE}" stroke-width="${W}" stroke-linejoin="round" stroke-linecap="round"`;

function window_(x, y) {
  return `<g transform="translate(${x} ${y})">
    <rect x="-30" y="-34" width="420" height="16" rx="8" fill="#a98d7d" ${stroke}/>
    <circle cx="-34" cy="-26" r="14" fill="#a98d7d" ${stroke}/>
    <rect x="0" y="0" width="360" height="430" rx="10" fill="#fbf7ee" ${stroke}/>
    <rect x="22" y="22" width="316" height="180" rx="4" fill="#bfe8f8" ${stroke}/>
    <rect x="22" y="222" width="316" height="180" rx="4" fill="#bfe8f8" ${stroke}/>
    <g fill="#fff" opacity=".95">
      <ellipse cx="90" cy="70" rx="44" ry="18"/><ellipse cx="120" cy="58" rx="30" ry="20"/>
      <ellipse cx="250" cy="262" rx="46" ry="16"/><ellipse cx="280" cy="252" rx="28" ry="16"/>
    </g>
    <g transform="translate(262 92)">
      <g stroke="#f7c948" stroke-width="7" stroke-linecap="round">
        ${Array.from({ length: 10 }, (_, i) => {
          const a = (i / 10) * Math.PI * 2;
          return `<line x1="${Math.round(Math.cos(a) * 46)}" y1="${Math.round(Math.sin(a) * 46)}" x2="${Math.round(Math.cos(a) * 60)}" y2="${Math.round(Math.sin(a) * 60)}"/>`;
        }).join('')}
      </g>
      <circle r="36" fill="#ffe36e" stroke="#f2b632" stroke-width="5"/>
    </g>
    <path d="M22 402 V330 q30 -40 62 -14 q22 -40 64 -16 q30 -34 66 -4 q34 -26 62 6 q30 -12 62 18 V402 Z" fill="#8fcf6f" ${stroke}/>
    <path d="M22 402 V362 q40 -22 80 0 q40 -24 90 0 q50 -20 90 0 q30 -10 56 4 V402Z" fill="#6fb456" opacity=".8"/>
    <rect x="-16" y="420" width="392" height="26" rx="8" fill="#efe6d8" ${stroke}/>
  </g>`;
}

function shelf(x, y) {
  return `<g transform="translate(${x} ${y})">
    <rect x="18" y="-58" width="90" height="58" rx="8" fill="#8cc47a" ${stroke}/>
    <rect x="18" y="-58" width="90" height="18" rx="6" fill="#a9d796" ${stroke}/>
    <rect x="0" y="0" width="180" height="22" rx="6" fill="#c98a5a" ${stroke}/>
    <path d="M30 22 v40 q0 20 24 20" fill="none" ${stroke}/>
  </g>`;
}

function poster(x, y) {
  return `<g transform="translate(${x} ${y}) rotate(-3)">
    <rect x="0" y="0" width="200" height="220" rx="6" fill="#fffdf6" ${stroke}/>
    <rect x="-10" y="-8" width="44" height="18" fill="#e9dcc3" opacity=".9" transform="rotate(-20)"/>
    <rect x="170" y="-12" width="44" height="18" fill="#e9dcc3" opacity=".9" transform="rotate(20 190 0)"/>
    <path d="M30 150 a70 70 0 0 1 140 0" fill="none" stroke="#e9564c" stroke-width="12" stroke-linecap="round"/>
    <path d="M48 150 a52 52 0 0 1 104 0" fill="none" stroke="#f7c948" stroke-width="12" stroke-linecap="round"/>
    <path d="M66 150 a34 34 0 0 1 68 0" fill="none" stroke="#5bb3e6" stroke-width="12" stroke-linecap="round"/>
    <path d="M150 196 v-26" stroke="#6fb456" stroke-width="5" stroke-linecap="round"/>
    <g fill="#f06292"><circle cx="150" cy="160" r="7"/><circle cx="160" cy="168" r="7"/><circle cx="140" cy="168" r="7"/><circle cx="145" cy="178" r="7"/><circle cx="155" cy="178" r="7"/></g>
    <circle cx="150" cy="170" r="5" fill="#ffd84d"/>
    <path d="M44 172 l6 12 13 2 -9 9 2 13 -12 -6 -12 6 2 -13 -9 -9 13 -2z" fill="#9b7be0"/>
    <path d="M40 40 q10 -14 20 0 t20 0" fill="none" stroke="#5bb3e6" stroke-width="5" stroke-linecap="round"/>
  </g>`;
}

function toybox(x, y) {
  return `<g transform="translate(${x} ${y})">
    <path d="M20 60 L40 -40 L330 -60 L300 50 Z" fill="#e3955a" ${stroke}/>
    <path d="M60 -10 l230 -16" stroke="#c97b44" stroke-width="5" stroke-linecap="round"/>
    <circle cx="80" cy="70" r="40" fill="#e9564c" ${stroke}/>
    <circle cx="170" cy="62" r="36" fill="#6fa8e8" ${stroke}/>
    <rect x="200" y="30" width="60" height="60" rx="6" fill="#8cc47a" ${stroke} transform="rotate(-12 230 60)"/>
    <circle cx="270" cy="80" r="30" fill="none" stroke="#9b7be0" stroke-width="12"/>
    <rect x="0" y="80" width="320" height="200" rx="14" fill="#f0a868" ${stroke}/>
    <rect x="0" y="80" width="320" height="28" rx="10" fill="#f6bd85" ${stroke}/>
    <path d="M40 150 q-24 0 -24 24 q0 24 24 24" fill="none" ${stroke}/>
    <path d="M220 130 l14 30 33 4 -24 23 6 33 -29 -16 -29 16 6 -33 -24 -23 33 -4z" fill="#ffd84d" ${stroke}/>
  </g>`;
}

function chair(x, y) {
  return `<g transform="translate(${x} ${y})">
    <rect x="40" y="-60" width="220" height="190" rx="50" fill="#f4b3c6" ${stroke}/>
    <rect x="30" y="110" width="240" height="90" rx="26" fill="#f7c4d3" ${stroke}/>
    <rect x="0" y="40" width="70" height="170" rx="34" fill="#f09bb5" ${stroke}/>
    <rect x="230" y="40" width="70" height="170" rx="34" fill="#f09bb5" ${stroke}/>
    <rect x="30" y="200" width="30" height="40" rx="8" fill="#c98a5a" ${stroke}/>
    <rect x="240" y="200" width="30" height="40" rx="8" fill="#c98a5a" ${stroke}/>
    <rect x="110" y="40" width="80" height="70" rx="20" fill="#fff0a8" ${stroke}/>
    <path d="M150 60 a14 14 0 1 1 -12 20" fill="none" stroke="#8cc47a" stroke-width="6" stroke-linecap="round"/>
  </g>`;
}

const RUG_COLORS = ['#f7a8a8', '#fbe28c', '#a8dba0', '#9fd5ea', '#c9b4ea', '#fbc58f'];

function rug(topY, bottomY, topL, topR, botL, botR, rows = 4, cols = 6) {
  const lerp = (a, b, t) => a + (b - a) * t;
  const pt = (c, r) => {
    const t = r / rows;
    // rows get taller toward the viewer
    const y = lerp(topY, bottomY, t * t * 0.45 + t * 0.55);
    const l = lerp(topL, botL, (y - topY) / (bottomY - topY));
    const rr = lerp(topR, botR, (y - topY) / (bottomY - topY));
    return [Math.round(lerp(l, rr, c / cols)), Math.round(y)];
  };
  let tiles = '';
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const p = [pt(c, r), pt(c + 1, r), pt(c + 1, r + 1), pt(c, r + 1)];
      const fill = RUG_COLORS[(r * 2 + c * 1 + (r % 2)) % RUG_COLORS.length];
      tiles += `<path d="M${p.map((q) => q.join(' ')).join(' L')} Z" fill="${fill}"/>`;
    }
  }
  const border = `M${topL - 22} ${topY - 16} L${topR + 22} ${topY - 16} L${botR + 40} ${bottomY + 40} L${botL - 40} ${bottomY + 40} Z`;
  return `<g>
    <path d="${border}" fill="#fbf1dc" ${stroke}/>
    ${tiles}
    <path d="M${topL} ${topY} L${topR} ${topY} L${botR} ${bottomY} L${botL} ${bottomY} Z" fill="none" stroke="#fff" stroke-width="5" opacity=".7"/>
  </g>`;
}

function shell(w, h, floorY, panelW) {
  let planks = '';
  for (let y = floorY + 40; y < h; y += 46) {
    planks += `<path d="M0 ${y} H${w}" stroke="#c99472" stroke-width="3"/>`;
  }
  return `<rect width="${w}" height="${h}" fill="#eef3d6"/>
    <ellipse cx="${w / 2}" cy="${floorY * 0.35}" rx="${w * 0.42}" ry="${floorY * 0.5}" fill="#f6f8e6"/>
    <rect width="${panelW}" height="${floorY}" fill="#b7ddd2"/>
    <path d="M${panelW} 0 V${floorY}" ${stroke}/>
    <rect y="${floorY}" width="${w}" height="${h - floorY}" fill="#e2b48c"/>
    ${planks}
    <rect x="-10" y="${floorY - 18}" width="${w + 20}" height="24" fill="#fbf4e6" ${stroke}/>`;
}

export function roomSvg(layout = 'wide') {
  if (layout === 'tall') {
    return `<svg class="room-svg room-tall" viewBox="0 0 900 1600" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      ${shell(900, 1600, 1040, 110)}
      ${shelf(-20, 230)}
      ${poster(-10, 420)}
      ${window_(600, 250)}
      ${chair(700, 900)}
      ${toybox(-70, 900)}
      ${rug(1210, 1600, 150, 760, -60, 980)}
    </svg>`;
  }
  return `<svg class="room-svg room-wide" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
    ${shell(1600, 900, 600, 150)}
    ${shelf(0, 110)}
    ${poster(30, 210)}
    ${window_(1170, 70)}
    ${toybox(40, 470)}
    ${chair(1320, 480)}
    ${rug(690, 900, 420, 1180, 160, 1440)}
  </svg>`;
}
