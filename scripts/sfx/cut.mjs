// Rebuilds app/sfx/*.wav from the CC0 recordings listed in app/sfx/CREDITS.md.
// Downloads each Freesound preview, then cuts one sound out of it in Chromium
// (Playwright): mono, 22.05 kHz, 16-bit WAV, peak-normalized, soft fades.
// Usage: node scripts/sfx/cut.mjs
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = new URL('../../', import.meta.url);
const OUT = new URL('app/sfx/', root);
const CACHE = new URL('.sfx-cache/', root);
const RATE = 22050;

// Freesound previews of CC0 sounds (the license is checked on each page).
const SOURCES = {
  'shih-tzu-bark-single-05': 'https://cdn.freesound.org/previews/372/372528_3294528-hq.mp3',
  'shih-tzu-bark-single-07': 'https://cdn.freesound.org/previews/372/372526_3294528-hq.mp3',
  'shih-tzu-bark-x2-01': 'https://cdn.freesound.org/previews/372/372525_3294528-hq.mp3',
  'poodle-bark': 'https://cdn.freesound.org/previews/170/170015_1585182-hq.mp3',
  'puppy-bark': 'https://cdn.freesound.org/previews/583/583142_3403708-hq.mp3',
  'little-dog-barking': 'https://cdn.freesound.org/previews/615/615307_5790048-hq.mp3',
  'malinois-whining': 'https://cdn.freesound.org/previews/752/752093_71257-hq.mp3',
  'dog-single-howl': 'https://cdn.freesound.org/previews/155/155322_60285-hq.mp3',
  'glass-clink-pack': 'https://cdn.freesound.org/previews/565/565725_1971023-hq.mp3',
};

// Where each clip sits in its recording (seconds), and how loud it ends up.
const CUTS = [
  { name: 'bark-1', src: 'shih-tzu-bark-single-05', from: 0.04, to: 0.45, gain: 0.85 },
  { name: 'bark-2', src: 'shih-tzu-bark-single-07', from: 0.07, to: 0.55, gain: 0.85 },
  { name: 'bark-3', src: 'poodle-bark', from: 1.18, to: 1.62, gain: 0.85 },
  { name: 'bark-4', src: 'shih-tzu-bark-x2-01', from: 0.03, to: 0.66, gain: 0.85 },
  { name: 'yip-1', src: 'puppy-bark', from: 0.08, to: 0.36, gain: 0.75 },
  { name: 'yip-2', src: 'little-dog-barking', from: 0.55, to: 0.8, gain: 0.75 },
  { name: 'yip-3', src: 'puppy-bark', from: 0.58, to: 0.86, gain: 0.75 },
  { name: 'whine', src: 'malinois-whining', from: 2.62, to: 3.2, gain: 0.7 },
  { name: 'howl', src: 'dog-single-howl', from: 0.2, to: 1.25, gain: 0.75 },
  { name: 'clink-1', src: 'glass-clink-pack', from: 15.08, to: 15.45, gain: 0.6 },
  { name: 'clink-2', src: 'glass-clink-pack', from: 24.26, to: 24.6, gain: 0.6 },
];

function wav(samples) {
  const buf = Buffer.alloc(44 + samples.length * 2);
  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + samples.length * 2, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20); // PCM
  buf.writeUInt16LE(1, 22); // mono
  buf.writeUInt32LE(RATE, 24);
  buf.writeUInt32LE(RATE * 2, 28);
  buf.writeUInt16LE(2, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(samples.length * 2, 40);
  samples.forEach((s, i) => buf.writeInt16LE(Math.max(-32767, Math.min(32767, Math.round(s * 32767))), 44 + i * 2));
  return buf;
}

async function source(name) {
  fs.mkdirSync(CACHE, { recursive: true });
  const file = fileURLToPath(new URL(`${name}.mp3`, CACHE));
  if (!fs.existsSync(file)) {
    const res = await fetch(SOURCES[name]);
    if (!res.ok) throw new Error(`${name}: HTTP ${res.status}`);
    fs.writeFileSync(file, Buffer.from(await res.arrayBuffer()));
  }
  return fs.readFileSync(file).toString('base64');
}

const browser = await chromium.launch(process.env.PW_CHROME_PATH ? { executablePath: process.env.PW_CHROME_PATH } : {});
const page = await browser.newPage();
fs.mkdirSync(OUT, { recursive: true });
for (const cut of CUTS) {
  const b64 = await source(cut.src);
  const samples = await page.evaluate(
    async ({ b64, cut, RATE }) => {
      const bytes = Uint8Array.from(atob(b64), (c) => c.charCodeAt(0));
      const src = await new OfflineAudioContext(1, 1, 44100).decodeAudioData(bytes.buffer);
      const len = Math.round((cut.to - cut.from) * RATE);
      const ctx = new OfflineAudioContext(1, len, RATE);
      const node = ctx.createBufferSource();
      node.buffer = src;
      node.connect(ctx.destination); // stereo mixes down to mono
      node.start(0, cut.from, cut.to - cut.from);
      const out = (await ctx.startRendering()).getChannelData(0);
      let peak = 0;
      for (const v of out) peak = Math.max(peak, Math.abs(v));
      const fadeIn = Math.round(0.008 * RATE);
      const fadeOut = Math.round(0.08 * RATE);
      return Array.from(out, (v, i) => {
        let g = cut.gain / peak;
        if (i < fadeIn) g *= i / fadeIn;
        if (i > len - fadeOut) g *= (len - i) / fadeOut;
        return v * g;
      });
    },
    { b64, cut, RATE },
  );
  const file = new URL(`${cut.name}.wav`, OUT);
  fs.writeFileSync(file, wav(samples));
  console.log(`${cut.name}.wav  ${(samples.length / RATE).toFixed(2)} s  ${fs.statSync(file).size} bytes`);
}
await browser.close();
