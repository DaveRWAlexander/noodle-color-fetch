/**
 * Adds the purple buckle ring to every collar layer (assets/noodle/collar/),
 * so a collar gift recolors the whole collar. The first collar layers only
 * covered the band. Free: it finds Noodle's purple collar pixels near the
 * band in each sprite, with headless Chromium's canvas. No image API.
 *
 *   node scripts/art/collar-rings.mjs
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { chromium } from 'playwright';

const DIR = 'app/assets/noodle';
const ids = readdirSync(`${DIR}/collar`).filter((f) => f.endsWith('.webp'));
const dataUrl = (path) => `data:image/webp;base64,${readFileSync(path).toString('base64')}`;

const browser = await chromium.launch();
const page = await browser.newPage();
for (const file of ids) {
  const result = await page.evaluate(
    async ([spriteSrc, collarSrc]) => {
      const load = (src) => new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
      const [sprite, collar] = await Promise.all([load(spriteSrc), load(collarSrc)]);
      const { width: w, height: h } = sprite;
      const read = (img) => { const c = new OffscreenCanvas(w, h); const x = c.getContext('2d'); x.drawImage(img, 0, 0, w, h); return x.getImageData(0, 0, w, h); };
      const s = read(sprite);
      const m = read(collar);
      // Where the band is now.
      let [x0, y0, x1, y1] = [w, h, 0, 0];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (m.data[(y * w + x) * 4 + 3] > 32) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
      }
      if (x1 < x0) return { added: 0 };
      const bw = x1 - x0, bh = y1 - y0;
      const pad = Math.max(bw, bh) * 0.5;
      [x0, y0, x1, y1] = [x0 - pad, y0 - pad, x1 + pad, y1 + pad].map(Math.round);
      const hsl = (i) => {
        const [r, g, b] = [s.data[i], s.data[i + 1], s.data[i + 2]];
        const max = Math.max(r, g, b), min = Math.min(r, g, b), l = (max + min) / 510, d = max - min;
        if (!d) return { h: -1, s: 0, l };
        const sat = d / (255 * (1 - Math.abs(2 * l - 1)));
        let hue = max === r ? ((g - b) / d) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
        return { h: (hue * 60 + 360) % 360, s: sat, l };
      };
      const inBox = (x, y) => x >= Math.max(0, x0) && x < Math.min(w, x1) && y >= Math.max(0, y0) && y < Math.min(h, y1);
      // Her collar purple, clearly coloured.
      const strong = (c) => c.h >= 228 && c.h <= 310 && c.s >= 0.28 && c.l >= 0.2 && c.l <= 0.95;
      // The ring's paler lavender metal, only where it touches the collar.
      const pale = (c) => c.h >= 240 && c.h <= 320 && c.s >= 0.08 && c.l >= 0.3 && c.l <= 0.97;
      let added = 0;
      const take = new Uint8Array(w * h);
      const queue = [];
      for (let y = Math.max(0, y0); y < Math.min(h, y1); y++) for (let x = Math.max(0, x0); x < Math.min(w, x1); x++) {
        const p = y * w + x, i = p * 4;
        if (m.data[i + 3] > 200) { take[p] = 1; queue.push(p); } else if (s.data[i + 3] >= 40 && strong(hsl(i))) { take[p] = 2; queue.push(p); }
      }
      while (queue.length) {
        const p = queue.pop(); const px = p % w, py = (p - px) / w;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const x = px + dx, y = py + dy; if (!inBox(x, y)) continue;
          const q = y * w + x; if (take[q]) continue;
          if (s.data[q * 4 + 3] >= 40 && pale(hsl(q * 4))) { take[q] = 2; queue.push(q); }
        }
      }
      for (let p = 0; p < w * h; p++) if (take[p] === 2) {
        const i = p * 4;
        m.data[i] = s.data[i]; m.data[i + 1] = s.data[i + 1]; m.data[i + 2] = s.data[i + 2]; m.data[i + 3] = s.data[i + 3];
        added++;
      }
      const out = new OffscreenCanvas(w, h);
      out.getContext('2d').putImageData(m, 0, 0);
      const blob = await out.convertToBlob({ type: 'image/webp', quality: 0.9 });
      const buf = new Uint8Array(await blob.arrayBuffer());
      let bin = '';
      for (let k = 0; k < buf.length; k += 0x8000) bin += String.fromCharCode(...buf.subarray(k, k + 0x8000));
      return { added, webp: btoa(bin) };
    },
    [dataUrl(`${DIR}/${file}`), dataUrl(`${DIR}/collar/${file}`)],
  );
  if (result.webp) writeFileSync(`${DIR}/collar/${file}`, Buffer.from(result.webp, 'base64'));
  console.log(file, result.added);
}
await browser.close();
