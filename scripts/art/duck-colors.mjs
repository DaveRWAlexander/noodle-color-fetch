/**
 * Noodle holding a bath duck, in every duck color. The painted sprites
 * (noodle-sit-happy-duck-big / -small) hold a yellow duck; this repaints the
 * duck's yellow body in the body color of each bath duck sticker
 * (app/assets/scenes/items/bath-<color>.webp), keeping its shading, the
 * orange beak and the outline. Noodle, her collar and her eyes are not yellow,
 * so they stay as they are. The collar layer of the yellow sprite serves every
 * color (see baseSprite in app/js/sprites.js).
 *
 *   node scripts/art/duck-colors.mjs
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const DIR = 'app/assets/noodle';
const ITEMS = 'app/assets/scenes/items';
const COLORS = ['red', 'blue', 'yellow', 'green', 'orange', 'purple', 'pink'];
const SIZES = ['big', 'small'];
const dataUrl = (path) => `data:image/webp;base64,${readFileSync(path).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage();
await page.evaluate(() => {
  window.load = (src) => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
  window.pixels = (img) => {
    const c = new OffscreenCanvas(img.width, img.height); const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    return { c, x, d: x.getImageData(0, 0, img.width, img.height) };
  };
  window.hsv = (r, g, b) => {
    r /= 255; g /= 255; b /= 255;
    const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min;
    let h = 0;
    if (d) h = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return { h: ((h * 60) + 360) % 360, s: max ? d / max : 0, v: max };
  };
  window.rgb = (h, s, v) => {
    const f = (n) => { const k = (n + h / 60) % 6; return v - v * s * Math.max(0, Math.min(k, 4 - k, 1)); };
    return [f(5), f(3), f(1)].map((c) => Math.round(Math.max(0, Math.min(1, c)) * 255));
  };
  /** The main body color: the most common well-lit, colored hue among opaque pixels. */
  window.bodyColor = (d, keep = () => true) => {
    const bins = new Map(); const px = d.data;
    for (let i = 0; i < px.length; i += 4) {
      if (px[i + 3] < 250) continue;
      const c = hsv(px[i], px[i + 1], px[i + 2]);
      if (c.s < 0.2 || c.v < 0.6 || !keep(c)) continue;
      const k = Math.round(c.h / 6);
      const b = bins.get(k) ?? { n: 0, h: 0, s: 0, v: 0 };
      b.n++; b.h += c.h; b.s += c.s; b.v += c.v; bins.set(k, b);
    }
    const b = [...bins.values()].sort((a, z) => z.n - a.n)[0];
    return { h: b.h / b.n, s: b.s / b.n, v: b.v / b.n };
  };
});

for (const size of SIZES) {
  const base = `noodle-sit-happy-duck-${size}`;
  for (const color of COLORS) {
    const out = await page.evaluate(async ([src, sticker]) => {
      const img = await load(src);
      const { c, x, d } = pixels(img);
      const from = bodyColor(d, (k) => k.h >= 40 && k.h <= 70);
      const to = bodyColor(pixels(await load(sticker)).d);
      const px = d.data; const W = d.width, N = W * d.height;
      // Warm, lit pixels: the duck's body, wing, shading and beak (the brown
      // outline is darker and keeps the parts apart).
      const warm = new Uint8Array(N); const hsvs = new Array(N);
      for (let p = 0; p < N; p++) {
        const i = p * 4; if (px[i + 3] < 30) continue;
        const k = hsv(px[i], px[i + 1], px[i + 2]); hsvs[p] = k;
        if (k.h >= 18 && k.h <= 78 && k.s >= 0.1 && k.v >= 0.42) warm[p] = 1;
      }
      // The beak is the biggest patch of strong orange: it stays orange, like
      // on every sticker. (It touches the body, so it is found on its own.)
      const orange = (p) => warm[p] && hsvs[p].h < 38 && hsvs[p].s > 0.5;
      const patch = new Int32Array(N); let beak = [], label = 0;
      for (let p = 0; p < N; p++) {
        if (!orange(p) || patch[p]) continue;
        const part = []; const st = [p]; patch[p] = ++label;
        while (st.length) {
          const q = st.pop(); part.push(q); const qx = q % W;
          for (const r of [q - 1, q + 1, q - W, q + W]) {
            if (r < 0 || r >= N || patch[r] || !orange(r)) continue;
            if ((r === q - 1 && qx === 0) || (r === q + 1 && qx === W - 1)) continue;
            patch[r] = label; st.push(r);
          }
        }
        if (part.length > beak.length) beak = part;
      }
      let rim = beak;
      for (let it = 0; it < 2; it++) rim = rim.flatMap((q) => [q, q - 1, q + 1, q - W, q + W]);
      for (const q of rim) if (q >= 0 && q < N) warm[q] = 0;
      // Every other warm part is the duck: recolor it, unless it is orange on the whole.
      const seen = new Uint8Array(N);
      for (let p = 0; p < N; p++) {
        if (!warm[p] || seen[p]) continue;
        const part = []; const st = [p]; seen[p] = 1; let hs = 0;
        while (st.length) {
          const q = st.pop(); part.push(q); hs += hsvs[q].h; const qx = q % W;
          for (const r of [q - 1, q + 1, q - W, q + W]) {
            if (r < 0 || r >= N || !warm[r] || seen[r]) continue;
            if ((r === q - 1 && qx === 0) || (r === q + 1 && qx === W - 1)) continue;
            seen[r] = 1; st.push(r);
          }
        }
        if (hs / part.length < 38) continue;
        for (const q of part) {
          const k = hsvs[q]; const i = q * 4;
          const h = (to.h + (k.h - from.h) * 0.6 + 360) % 360;
          const [r, g, b] = rgb(h, Math.min(1, (to.s * k.s) / from.s), Math.min(1, (to.v * k.v) / from.v));
          px[i] = r; px[i + 1] = g; px[i + 2] = b;
        }
      }
      x.putImageData(d, 0, 0);
      const blob = await c.convertToBlob({ type: 'image/webp', quality: 0.9 });
      const buf = new Uint8Array(await blob.arrayBuffer());
      let s = ''; for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
      return btoa(s);
    }, [dataUrl(`${DIR}/${base}.webp`), dataUrl(`${ITEMS}/bath-${color}.webp`)]);
    writeFileSync(`${DIR}/${base}-${color}.webp`, Buffer.from(out, 'base64'));
    console.log(`${base}-${color}`);
  }
}
await browser.close();
