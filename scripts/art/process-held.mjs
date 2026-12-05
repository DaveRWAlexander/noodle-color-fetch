/**
 * Turns raw "Noodle holding X" pictures (on white) into game sprites, the
 * Node way (the laptop has no Python): cut out the white background, crop,
 * pad and scale like scripts/art/process.py, then write the collar layer
 * (band and buckle ring) and the anchors into the manifest.
 *
 *   node scripts/art/process-held.mjs raw/noodle-sit-happy-apple.png ...
 *
 * Each file's name (without .png and any "-<take>") is the sprite id.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { basename } from 'node:path';
import { chromium } from 'playwright';

const DIR = 'app/assets/noodle';
const MANIFEST = `${DIR}/manifest.json`;
const MAX_SIDE = 900;

async function processOne(page, png) {
  return page.evaluate(async ([src, MAX]) => {
    const img = await new Promise((ok, fail) => { const i = new Image(); i.onload = () => ok(i); i.onerror = fail; i.src = src; });
    let w = img.width, h = img.height;
    let c = new OffscreenCanvas(w, h); let x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, w, h); const px = d.data;
    const N = w * h;
    const minc = new Uint8Array(N);
    for (let p = 0; p < N; p++) minc[p] = Math.min(px[p * 4], px[p * 4 + 1], px[p * 4 + 2]);
    // Label near-white regions; edge-touching ones are background.
    const lab = new Int32Array(N); let n = 0; const stats = [null];
    for (let p = 0; p < N; p++) {
      if (lab[p] || minc[p] < 232) continue;
      n++; let area = 0, sum = 0, sy = 0, edge = false; const st = [p]; lab[p] = n;
      while (st.length) {
        const q = st.pop(); const qx = q % w, qy = (q - qx) / w; area++; sum += minc[q]; sy += qy;
        if (qx === 0 || qy === 0 || qx === w - 1 || qy === h - 1) edge = true;
        for (const r of [q - 1, q + 1, q - w, q + w]) {
          if (r < 0 || r >= N || lab[r] || minc[r] < 232) continue;
          if ((r === q - 1 && qx === 0) || (r === q + 1 && qx === w - 1)) continue;
          lab[r] = n; st.push(r);
        }
      }
      stats.push({ area, mean: sum / area, cy: sy / area, edge });
    }
    const bg = new Uint8Array(N);
    for (let p = 0; p < N; p++) if (lab[p] && stats[lab[p]].edge) bg[p] = 1;
    let top = h, bottom = 0;
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) if (!bg[y * w + xx]) { top = Math.min(top, y); bottom = Math.max(bottom, y); }
    const cut = top + 0.45 * (bottom - top);
    for (let p = 0; p < N; p++) { const s = lab[p] && stats[lab[p]]; if (s && !s.edge && s.area >= N * 0.0004 && s.mean >= 246 && s.cy > cut) bg[p] = 1; }
    // Soft edge: 3 px band next to the background.
    const near = new Uint8Array(N); let frontier = [];
    for (let p = 0; p < N; p++) if (bg[p]) { near[p] = 1; frontier.push(p); }
    for (let it = 0; it < 3; it++) { const nx = []; for (const q of frontier) { const qx = q % w; for (const r of [q - 1, q + 1, q - w, q + w]) { if (r < 0 || r >= N || near[r]) continue; if ((r === q - 1 && qx === 0) || (r === q + 1 && qx === w - 1)) continue; near[r] = 1; nx.push(r); } } frontier = nx; }
    for (let p = 0; p < N; p++) {
      const i = p * 4; let a = 1;
      if (bg[p]) a = 0; else if (near[p]) a = Math.min(1, Math.max(0, (255 - minc[p]) / 105));
      const aa = Math.max(a, 1e-3);
      for (let k = 0; k < 3; k++) px[i + k] = Math.min(255, Math.max(0, (px[i + k] - 255 * (1 - aa)) / aa));
      px[i + 3] = Math.round(a * 255);
    }
    x.putImageData(d, 0, 0);
    // Crop to her, pad, scale.
    let [x0, y0, x1, y1] = [w, h, -1, -1];
    for (let y = 0; y < h; y++) for (let xx = 0; xx < w; xx++) if (px[(y * w + xx) * 4 + 3] > 8) { x0 = Math.min(x0, xx); x1 = Math.max(x1, xx); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const cw = x1 - x0 + 1, ch = y1 - y0 + 1; const pad = Math.max(4, Math.round(Math.max(cw, ch) * 0.015));
    let W = cw + 2 * pad, H = ch + 2 * pad; const s = Math.min(1, MAX / Math.max(W, H));
    W = Math.round(W * s); H = Math.round(H * s);
    const out = new OffscreenCanvas(W, H); const o = out.getContext('2d'); o.imageSmoothingQuality = 'high';
    o.drawImage(c, x0 - pad, y0 - pad, cw + 2 * pad, ch + 2 * pad, 0, 0, W, H);
    const od = o.getImageData(0, 0, W, H); const op = od.data; const M = W * H;
    // Collar: lavender purple (process.py COLLAR), biggest piece.
    const hsv = (i) => { const r = op[i] / 255, g = op[i + 1] / 255, b = op[i + 2] / 255; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), dd = mx - mn; let hh = 0; if (dd) hh = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; hh = ((hh * 60 + 360) % 360) / 360; return { h: hh, s: mx ? dd / mx : 0, v: mx }; };
    const collar = new Uint8Array(M);
    for (let p = 0; p < M; p++) { const i = p * 4; if (op[i + 3] < 128) continue; const c2 = hsv(i); if (Math.abs(c2.h - 0.71) <= 0.07 && c2.s >= 0.3 && c2.v >= 0.38) collar[p] = 1; }
    const cl = new Int32Array(M); let best = 0, k = 0; const parts = [null];
    for (let p = 0; p < M; p++) { if (!collar[p] || cl[p]) continue; k++; const b = { n: 0, x0: W, y0: H, x1: 0, y1: 0 }; const st = [p]; cl[p] = k; while (st.length) { const q = st.pop(); b.n++; const qx = q % W, qy = (q - qx) / W; b.x0 = Math.min(b.x0, qx); b.x1 = Math.max(b.x1, qx); b.y0 = Math.min(b.y0, qy); b.y1 = Math.max(b.y1, qy); for (const r of [q - 1, q + 1, q - W, q + W]) { if (r < 0 || r >= M || !collar[r] || cl[r]) continue; if ((r === q - 1 && qx === 0) || (r === q + 1 && qx === W - 1)) continue; cl[r] = k; st.push(r); } } parts.push(b); if (!best || b.n > parts[best].n) best = k; }
    // A held food can hide the middle of the collar: keep the other pieces of it too.
    const keep = new Set();
    if (best) {
      const B = parts[best]; const bw = B.x1 - B.x0, bh = B.y1 - B.y0;
      parts.forEach((b, i) => { if (b && b.n >= Math.max(30, B.n * 0.08) && b.y0 <= B.y1 + bh * 1.5 && b.y1 >= B.y0 - bh * 1.5 && b.x0 <= B.x1 + bw && b.x1 >= B.x0 - bw) keep.add(i); });
    }
    const take = new Uint8Array(M); let [cx0, cy0, cx1, cy1, sx, sy, bestN] = [W, H, 0, 0, 0, 0, 0];
    for (let p = 0; p < M; p++) if (keep.has(cl[p])) { take[p] = 1; bestN++; const qx = p % W, qy = (p - qx) / W; cx0 = Math.min(cx0, qx); cx1 = Math.max(cx1, qx); cy0 = Math.min(cy0, qy); cy1 = Math.max(cy1, qy); sx += qx; sy += qy; }
    // Grow over the paler buckle ring that touches it (see collar-rings.mjs).
    const hsl = (i) => { const [r, g, b] = [op[i], op[i + 1], op[i + 2]]; const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 510, dd = mx - mn; if (!dd) return { h: -1, s: 0, l }; let hh = mx === r ? ((g - b) / dd) % 6 : mx === g ? (b - r) / dd + 2 : (r - g) / dd + 4; return { h: (hh * 60 + 360) % 360, s: dd / (255 * (1 - Math.abs(2 * l - 1))), l }; };
    const padC = Math.max(cx1 - cx0, cy1 - cy0) * 0.5;
    const inBox = (qx, qy) => qx >= cx0 - padC && qx <= cx1 + padC && qy >= cy0 - padC && qy <= cy1 + padC && qx >= 0 && qy >= 0 && qx < W && qy < H;
    const pale = (c2) => c2.h >= 240 && c2.h <= 320 && c2.s >= 0.08 && c2.l >= 0.3 && c2.l <= 0.97;
    const st = []; for (let p = 0; p < M; p++) if (take[p]) st.push(p);
    while (st.length) { const q = st.pop(); const qx = q % W, qy = (q - qx) / W; for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const rx = qx + dx, ry = qy + dy; if (!inBox(rx, ry)) continue; const r = ry * W + rx; if (take[r] || op[r * 4 + 3] < 40) continue; if (pale(hsl(r * 4))) { take[r] = 2; st.push(r); } } }
    // Dilate by one, like process.py.
    const grown = take.slice();
    for (let p = 0; p < M; p++) if (take[p]) { const qx = p % W; for (const r of [p - 1, p + 1, p - W, p + W]) if (r >= 0 && r < M && !((r === p - 1 && qx === 0) || (r === p + 1 && qx === W - 1))) grown[r] = 1; }
    const lay = new ImageData(W, H);
    for (let p = 0; p < M; p++) if (grown[p]) for (let j = 0; j < 4; j++) lay.data[p * 4 + j] = op[p * 4 + j];
    const layC = new OffscreenCanvas(W, H); layC.getContext('2d').putImageData(lay, 0, 0);
    // Anchors.
    const f3 = (v) => Math.round(v * 1000) / 1000;
    const anchors = {};
    if (bestN) {
      anchors.neck = { x: f3(sx / bestN / W), y: f3(sy / bestN / H) };
      anchors.collarBox = [f3(cx0 / W), f3(cy0 / H), f3(cx1 / W), f3(cy1 / H)];
      const tops = []; for (let qx = cx0; qx <= cx1; qx++) { for (let qy = 0; qy < H; qy++) if (op[(qy * W + qx) * 4 + 3] > 128) { tops.push([qx, qy]); break; } }
      const tmin = Math.min(...tops.map((t) => t[1])); const bx = tops.filter((t) => t[1] <= tmin + 6).map((t) => t[0]);
      anchors.headTop = { x: f3(bx.reduce((a, b) => a + b, 0) / bx.length / W), y: f3(tmin / H) };
    }
    const enc = async (cv) => { const blob = await cv.convertToBlob({ type: 'image/webp', quality: 0.88 }); const buf = new Uint8Array(await blob.arrayBuffer()); let bin = ''; for (let q = 0; q < buf.length; q += 0x8000) bin += String.fromCharCode(...buf.subarray(q, q + 0x8000)); return btoa(bin); };
    return { W, H, anchors, sprite: await enc(out), collar: await enc(layC) };
  }, [`data:image/png;base64,${readFileSync(png).toString('base64')}`, MAX_SIDE]);
}

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
const browser = await chromium.launch();
const page = await browser.newPage();
for (const png of process.argv.slice(2)) {
  const id = basename(png, '.png').replace(/-\d+$/, '');
  const r = await processOne(page, png);
  writeFileSync(`${DIR}/${id}.webp`, Buffer.from(r.sprite, 'base64'));
  writeFileSync(`${DIR}/collar/${id}.webp`, Buffer.from(r.collar, 'base64'));
  const item = id.replace('noodle-sit-happy-', '');
  const entry = {
    id, pose: 'sit', expression: 'happy', item, hold: 'mouth', file: `assets/noodle/${id}.webp`,
    width: r.W, height: r.H, displayHeight: 1, anchors: r.anchors, collarLayer: `assets/noodle/collar/${id}.webp`,
  };
  const at = manifest.assets.findIndex((a) => a.id === id);
  if (at >= 0) manifest.assets[at] = entry; else manifest.assets.push(entry);
  console.log(id, r.W, r.H, JSON.stringify(r.anchors));
}
await browser.close();
writeFileSync(MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
