// Small audio helpers for the voice recorder: 16-bit WAV parsing, finding the
// pauses between lines in a batch recording, trimming silence and measuring
// loudness (ITU-R BS.1770 LUFS), so recording needs no ffmpeg or Python.

/** Reads a 16-bit PCM WAV (mono or the first channel) into { rate, samples }. */
export function parseWav(buf) {
  if (buf.toString('latin1', 0, 4) !== 'RIFF' || buf.toString('latin1', 8, 12) !== 'WAVE') {
    throw new Error('not a WAV file');
  }
  let rate = 0, channels = 1, bits = 16;
  for (let i = 12; i + 8 <= buf.length;) {
    const id = buf.toString('latin1', i, i + 4);
    let size = buf.readUInt32LE(i + 4);
    if (id === 'fmt ') {
      channels = buf.readUInt16LE(i + 10);
      rate = buf.readUInt32LE(i + 12);
      bits = buf.readUInt16LE(i + 22);
    } else if (id === 'data') {
      if (bits !== 16) throw new Error(`need 16-bit WAV, got ${bits}`);
      if (size === 0xffffffff || i + 8 + size > buf.length) size = buf.length - i - 8; // streamed WAV
      const n = Math.floor(size / 2 / channels);
      const samples = new Int16Array(n);
      for (let k = 0; k < n; k++) samples[k] = buf.readInt16LE(i + 8 + k * 2 * channels);
      return { rate, samples };
    }
    i += 8 + size + (size & 1);
  }
  throw new Error('WAV has no data chunk');
}

const FRAME = 0.005; // seconds

/** Runs of silence (every sample under `db` dBFS for at least `minDur` s), in samples. */
export function silences(samples, rate, db = -45, minDur = 0.25) {
  const floor = 32768 * 10 ** (db / 20);
  const step = Math.max(1, Math.round(rate * FRAME));
  const out = [];
  let start = -1;
  for (let i = 0; i < samples.length; i += step) {
    let peak = 0;
    for (let k = i; k < Math.min(i + step, samples.length); k++) peak = Math.max(peak, Math.abs(samples[k]));
    if (peak < floor) {
      if (start < 0) start = i;
    } else if (start >= 0) {
      if (i - start >= minDur * rate) out.push([start, i]);
      start = -1;
    }
  }
  if (start >= 0 && samples.length - start >= minDur * rate) out.push([start, samples.length]);
  return out;
}

/**
 * Where to cut a batch recording of n lines (one entry per line in `chars`,
 * the text length), as n-1 sample positions in the middle of pauses, or null
 * if there aren't enough pauses. Picks the pauses that make each piece's
 * speech length best fit its text, preferring longer pauses. A transcript
 * check afterwards catches a cut in the wrong place.
 */
export function splitPoints({ rate, samples }, chars) {
  const n = chars.length;
  if (n === 1) return [];
  const gaps = silences(samples, rate, -45, 0.15).filter(([s, e]) => s > 0 && e < samples.length);
  const m = gaps.length;
  if (m < n - 1) return null;
  // Speech (non-pause) time up to each gap, so pieces are measured without pauses.
  const quiet = silences(samples, rate, -45, 0.05);
  const speechUpTo = (t) => {
    let q = 0;
    for (const [s, e] of quiet) q += Math.max(0, Math.min(t, e) - s);
    return t - q;
  };
  const mid = gaps.map(([s, e]) => Math.round((s + e) / 2));
  const at = [0, ...mid.map(speechUpTo), speechUpTo(samples.length)]; // index 0 = start, m+1 = end
  const total = at[m + 1];
  const sumChars = chars.reduce((a, c) => a + c, 0);
  const expect = chars.map((c) => (total * c) / sumChars);
  const bonus = gaps.map(([s, e]) => 0.5 * Math.log((e - s) / (0.15 * rate)));
  const fit = (i, a, b) => { // piece i runs from point a to point b (0..m+1)
    const d = at[b] - at[a];
    return d <= 0 ? Infinity : Math.log(d / expect[i]) ** 2;
  };
  // best[i][j]: lowest cost with piece i ending at gap j (point j+1).
  const best = Array.from({ length: n - 1 }, () => new Array(m).fill(Infinity));
  const from = Array.from({ length: n - 1 }, () => new Array(m).fill(-1));
  for (let j = 0; j < m; j++) best[0][j] = fit(0, 0, j + 1) - bonus[j];
  for (let i = 1; i < n - 1; i++) {
    for (let j = i; j < m; j++) {
      for (let k = i - 1; k < j; k++) {
        const c = best[i - 1][k] + fit(i, k + 1, j + 1) - bonus[j];
        if (c < best[i][j]) { best[i][j] = c; from[i][j] = k; }
      }
    }
  }
  let end = -1, low = Infinity;
  for (let j = n - 2; j < m; j++) {
    const c = best[n - 2][j] + fit(n - 1, j + 1, m + 1);
    if (c < low) { low = c; end = j; }
  }
  if (end < 0 || !Number.isFinite(low)) return null;
  const picks = [];
  for (let i = n - 2, j = end; i >= 0; j = from[i][j], i--) picks.unshift(j);
  return picks.map((j) => mid[j]);
}

/** Drops leading and trailing audio under -50 dBFS. */
export function trim(samples, rate, db = -50) {
  const floor = 32768 * 10 ** (db / 20);
  let a = 0, b = samples.length;
  while (a < b && Math.abs(samples[a]) < floor) a++;
  while (b > a && Math.abs(samples[b - 1]) < floor) b--;
  return samples.subarray(a, b);
}

function biquad(x, [b0, b1, b2, a1, a2]) {
  const y = new Float64Array(x.length);
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < x.length; i++) {
    const v = b0 * x[i] + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2;
    x2 = x1; x1 = x[i]; y2 = y1; y1 = v; y[i] = v;
  }
  return y;
}

/** Integrated loudness in LUFS of mono float samples (-1..1), BS.1770-4 gating. */
export function loudness(x, rate) {
  // K-weighting filters for any sample rate (same constants as libebur128).
  let K = Math.tan(Math.PI * 1681.974450955533 / rate);
  const Q = 0.7071752369554196;
  const Vh = 10 ** (3.999843853973347 / 20), Vb = Vh ** 0.4996667741545416;
  let a0 = 1 + K / Q + K * K;
  const shelf = [(Vh + Vb * K / Q + K * K) / a0, 2 * (K * K - Vh) / a0, (Vh - Vb * K / Q + K * K) / a0,
    2 * (K * K - 1) / a0, (1 - K / Q + K * K) / a0];
  K = Math.tan(Math.PI * 38.13547087602444 / rate);
  const Q2 = 0.5003270373238773;
  a0 = 1 + K / Q2 + K * K;
  const hp = [1, -2, 1, 2 * (K * K - 1) / a0, (1 - K / Q2 + K * K) / a0];
  const y = biquad(biquad(x, shelf), hp);
  const block = Math.round(0.4 * rate), hop = Math.round(0.1 * rate);
  const ms = [];
  for (let i = 0; i + block <= y.length; i += hop) {
    let s = 0;
    for (let k = i; k < i + block; k++) s += y[k] * y[k];
    ms.push(s / block);
  }
  if (!ms.length) {
    let s = 0;
    for (const v of y) s += v * v;
    ms.push(s / Math.max(1, y.length));
  }
  const lufs = (m) => -0.691 + 10 * Math.log10(m);
  const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
  const abs = ms.filter((m) => lufs(m) > -70);
  if (!abs.length) return -70;
  const rel = lufs(mean(abs)) - 10;
  const gated = abs.filter((m) => lufs(m) > rel);
  return lufs(mean(gated.length ? gated : abs));
}

// Words only, numbers spelled out, contractions expanded and noises like "woof"
// dropped, so a transcript can be compared with its line word for word.
const ONES = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven',
  'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS = ['', '', 'twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'];
const spell = (n) => (n < 20 ? ONES[n] : `${TENS[Math.floor(n / 10)]} ${n % 10 ? ONES[n % 10] : ''}`);
const SAME = {
  youre: 'you are', thats: 'that is', lets: 'let us', its: 'it is', wheres: 'where is', heres: 'here is',
  whats: 'what is', theres: 'there is', im: 'i am', dont: 'do not', cant: 'can not', cannot: 'can not',
  okay: 'ok', youll: 'you will', well: 'well', ill: 'i will', isnt: 'is not', didnt: 'did not', whos: 'who is',
  // Chaton (French for kitten) is said the French way; transcripts spell it many ways.
  chatan: 'chaton', shaton: 'chaton', shatan: 'chaton', shatone: 'chaton', shatong: 'chaton', chatton: 'chaton',
  titan: 'chaton', // the checker often hears the French sha-TOHN as "Titan"
};
const NOISE = new Set(['woof', 'woofs', 'arf', 'yip', 'yay', 'oh', 'ooh', 'wow', 'ha', 'hee', 'hmm', 'um', 'uh',
  'aw', 'aww', 'ah', 'yippee', 'hooray', 'hurray', 'whee', 'whoa', 'huh', 'heh', 'hehe', 'hm', 'mm', 'mmm', 'haha', 'hahaha']);
export const words = (t) => t.toLowerCase().replace(/[’']/g, '')
  .replace(/\b\d{1,2}\b/g, (d) => ` ${spell(Number(d))} `)
  .replace(/[^a-z]+/g, ' ').trim().split(' ').filter(Boolean)
  .flatMap((w) => (SAME[w] ?? w).split(' '))
  .filter((w) => !NOISE.has(w));
/** A piece passes only if its transcript says exactly its line (noises and spacing aside: pine cone = pinecone). */
export const matches = (heard, text) => words(heard).join('') === words(text).join('');
