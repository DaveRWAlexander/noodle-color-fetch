/**
 * Helpers for drawing curly poodle fur in SVG. A "fluff" is an ellipse with a
 * ring of bumps around its edge. It is drawn twice, outline first and fill on
 * top, so overlapping bumps merge into one scalloped, curly silhouette.
 */

/** Small seeded random number generator so the art is identical every load. */
export function seededRandom(seed = 7) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

const n1 = (v) => Math.round(v * 10) / 10;

function bumps({ cx, cy, rx, ry, bump = 10, count }, rng) {
  const perimeter = Math.PI * (3 * (rx + ry) - Math.sqrt((3 * rx + ry) * (rx + 3 * ry)));
  const total = count ?? Math.max(8, Math.round(perimeter / (bump * 1.35)));
  const out = [];
  const offset = rng() * Math.PI * 2;
  for (let i = 0; i < total; i++) {
    const a = offset + (i / total) * Math.PI * 2;
    const r = bump * (0.85 + rng() * 0.35);
    out.push([n1(cx + Math.cos(a) * (rx - r * 0.45)), n1(cy + Math.sin(a) * (ry - r * 0.45)), n1(r)]);
  }
  return out;
}

/**
 * Returns SVG for one curly part.
 * opts: fill, outline, width (outline thickness), curl (texture color).
 */
export function fluff(shape, opts, rng) {
  const { fill, outline, width = 5, curl, curls = 0, sheen } = opts;
  const ring = bumps(shape, rng);
  const core = `<ellipse cx="${shape.cx}" cy="${shape.cy}" rx="${n1(shape.rx * 0.92)}" ry="${n1(shape.ry * 0.92)}"`;
  const circles = (attrs) => ring.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" ${attrs}/>`).join('');

  const back = `${core} fill="${outline}" stroke="${outline}" stroke-width="${width * 2}"/>${circles(`fill="${outline}" stroke="${outline}" stroke-width="${width * 2}"`)}`;
  const front = `${core} fill="${fill}"/>${circles(`fill="${fill}"`)}`;

  let texture = '';
  for (let i = 0; i < curls; i++) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng()) * 0.78;
    const x = n1(shape.cx + Math.cos(a) * shape.rx * d);
    const y = n1(shape.cy + Math.sin(a) * shape.ry * d);
    const r = n1(3.5 + rng() * 4);
    const turn = rng() > 0.5 ? 1 : 0;
    texture += `<path d="M${x - r} ${y} a${r} ${r} 0 1 ${turn} ${r * 2} 0" />`;
  }
  // Light curls on the upper-left edge give the coat some volume.
  let shine = '';
  if (sheen) {
    for (const [x, y, r] of ring) {
      if (x < shape.cx && y < shape.cy && rng() > 0.35) {
        shine += `<path d="M${n1(x - r * 0.5)} ${n1(y + r * 0.1)} a${n1(r * 0.55)} ${n1(r * 0.55)} 0 0 1 ${n1(r * 0.8)} ${n1(-r * 0.45)}"/>`;
      }
    }
  }
  return `<g>${back}${front}<g fill="none" stroke="${curl}" stroke-width="2.6" stroke-linecap="round">${texture}</g>${
    shine ? `<g fill="none" stroke="${sheen}" stroke-width="2.4" stroke-linecap="round" opacity=".9">${shine}</g>` : ''
  }</g>`;
}
