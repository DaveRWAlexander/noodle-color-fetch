// Records every line Noodle says with Google's Gemini TTS, voice Zephyr (picked
// by David), and writes app/voice/*.mp3 plus app/voice/manifest.json.
//
// Pure Node (no Python or ffmpeg): splitting, trimming, loudness and MP3
// encoding are done here in JS. Each call costs money and the key allows only
// 100 calls a day, so lines are sent several per call (split apart at the long
// pauses, then each piece is transcribed by Gemini Flash and kept only if it
// says its line), raw audio is cached in .voice-cache/gemini/ so a line is only paid
// for once, and it stops at the first billing error instead of retrying.
//
//     GEMINI_API_KEY=... node scripts/voice/record_gemini.mjs [--limit N] [--batch N] [--dry]
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { Mp3Encoder } from '@breezystack/lamejs';
import { loudness, matches, parseWav, splitPoints, trim } from './audio.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = path.join(ROOT, 'app', 'voice');
const CACHE = path.join(ROOT, '.voice-cache', 'gemini');
// Clips already recorded with Zephyr whose raw audio isn't cached here: one
// file name per line. They count as done and are not re-encoded.
const KEPT = path.join(CACHE, 'kept.txt');
// Pieces that failed the transcript check, kept with what was heard so a looser
// check can still use them later without paying again.
const MISSES = path.join(CACHE, 'misses');
const HEARD = path.join(MISSES, 'heard.json');
const USAGE = path.join(CACHE, 'usage.json');
export const MODEL = 'gemini-3.8-flash-tts';
export const VOICE = 'Zephyr';
const URL = 'https://generativelanguage.googleapis.com/v1beta/interactions';
const PRICE_OUT = (process.argv.includes('--model') ? 20 : process.argv.includes('--lite') ? 6 : 9) / 1e6; // 20 = safe guess for other models // $ per audio output token (preview price, 2026)
const PRICE_IN = 0.5 / 1e6;
const CHECK_MODEL = 'gemini-3.8-flash'; // transcribes pieces to check each split
const CHECK_IN = 1 / 1e6, CHECK_OUT = 3.75 / 1e6; // rough $ per token, padded

const CHEER = 'You are Noodle, a bubbly cartoon poodle puppy (a girl) cheering on a five-year-old. '
  + 'Super excited and playful, big bouncy pitch, a smile you can hear, lively but every word clear.';
const GENTLE = 'You are Noodle, a bubbly cartoon poodle puppy (a girl) talking to a five-year-old who picked the wrong one. '
  + 'Gentle, warm and encouraging with a tiny giggle, never disappointed, then excited again for the next try.';

const arg = (name, dflt) => {
  const i = process.argv.indexOf(name);
  return i < 0 ? dflt : Number(process.argv[i + 1]);
};
const LIMIT = arg('--limit', 90); // TTS calls this run (the key allows 100 a day)
// --partial: record nothing, just write a manifest from the Zephyr clips so far.
const PARTIAL = process.argv.includes('--partial');
// --lite: record with Flash Lite TTS (same Zephyr voice, own daily limit, $6/M audio tokens).
const LITE = process.argv.includes('--lite');
// --model ID: record with another Gemini TTS model that has the Zephyr voice.
const MODEL_ARG = process.argv.includes('--model') ? process.argv[process.argv.indexOf('--model') + 1] : null;
const TTS_MODEL = MODEL_ARG ?? (LITE ? 'gemini-3.8-flash-lite-tts' : MODEL);
const BATCH = arg('--batch', 8);
const DRY = process.argv.includes('--dry');
const key = process.env.GEMINI_API_KEY;
if (!key && !DRY && !PARTIAL) { console.error('Set GEMINI_API_KEY'); process.exit(1); }

const lines = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'scripts', 'voice', 'lines.mjs')]));
mkdirSync(CACHE, { recursive: true });
const kept = new Set(existsSync(KEPT) ? readFileSync(KEPT, 'utf8').split(/\r?\n/).filter(Boolean) : []);
const usage = existsSync(USAGE) ? JSON.parse(readFileSync(USAGE, 'utf8')) : { calls: 0, in: 0, out: 0, checks: 0, checkIn: 0, checkOut: 0 };

const script = (text) => text.trim().split(/(?<=[.!?])\s+/).filter(Boolean).join(' <short pause> ');
// Chaton is French for kitten: say it the French way.
const FRENCH = ' Chaton is a French word (the family is in Quebec): say it the Quebec French way, sha-TOHN, not chat-on.';
// Piggy (a toy pig) kept coming out as "Pinky".
const PIGGY = ' Piggy is the name of a toy pig: say it clearly as PIG-ee, with a hard G, never "Pinky".';
const style = (text) => (/^(Oops|Good try|That's the)/.test(text) ? GENTLE : CHEER)
  + (/Chaton/.test(text) ? FRENCH : '') + (/Piggy/.test(text) ? PIGGY : '');
const rawPath = (line) => path.join(CACHE, `${line.file.slice(0, -4)}.wav`);
const done = (line) => existsSync(rawPath(line)) || (kept.has(line.file) && existsSync(path.join(OUT, line.file)));
const cost = () => usage.out * PRICE_OUT + usage.in * PRICE_IN
  + (usage.checkIn ?? 0) * CHECK_IN + (usage.checkOut ?? 0) * CHECK_OUT;

let made = 0;
async function call(texts) {
  if (LIMIT && made >= LIMIT) throw new Error(`Stopped: reached --limit ${LIMIT}`);
  const body = {
    model: TTS_MODEL,
    // Older models (3.1) take no style annotation: the style goes in the prompt instead.
    input: [{ type: 'user_input', content: [MODEL_ARG?.includes('3.1')
      ? { type: 'text', text: `${style(texts[0])} Read the following aloud, saying only these words:
${texts.join(' <long pause> <long pause> ')}` }
      : { type: 'text', text: texts.map(script).join(' <long pause> <long pause> '),
        annotations: [{ type: 'speech_metadata', style: style(texts[0]) }] }] }],
    response_format: { type: 'audio' },
    generation_config: { speech_config: [{ voice: VOICE }] },
  };
  made += 1;
  let j;
  try {
    j = await api(body);
  } catch (e) { // a failed stream is not billed: treat it as a miss and move on
    if (!e.message.includes('"code":"safety"')) throw e;
    console.error(`  stream failed for ${JSON.stringify(texts[0])}`);
    return null;
  }
  usage.calls += 1;
  usage.in += j.usage?.total_input_tokens ?? 0;
  usage.out += j.usage?.total_output_tokens ?? 0;
  writeFileSync(USAGE, `${JSON.stringify(usage, null, 2)}\n`);
  const audio = (j.steps ?? []).filter((s) => s.type === 'model_output')
    .flatMap((s) => s.content ?? []).filter((c) => c.type === 'audio').pop();
  if (!audio) throw new Error(`Stopped: no audio for ${JSON.stringify(texts[0])}`);
  const raw = Buffer.from(audio.data, 'base64');
  if (raw.toString('latin1', 0, 4) === 'RIFF') return parseWav(raw);
  // Older models send raw 16-bit PCM, e.g. audio/L16;codec=pcm;rate=24000.
  console.error(`  raw audio: ${audio.mime_type}`);
  const rate = Number(/rate=(\d+)/.exec(audio.mime_type ?? '')?.[1] ?? 24000);
  return { rate, samples: new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + (raw.length & ~1))) };
}

async function api(body) {
  let r;
  for (const wait of [20, 40, 80, 160, 0]) {
    r = await fetch(URL, { method: 'POST', body: JSON.stringify(body),
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' } });
    if (r.status !== 429 || !wait) break; // rate limit: nothing billed, wait and retry
    await new Promise((ok) => setTimeout(ok, wait * 1000));
  }
  if (!r.ok) throw new Error(`Stopped: HTTP ${r.status} ${(await r.text()).slice(0, 300)}`);
  return r.json();
}

async function transcribe(pieces) {
  const content = [{ type: 'text', text: 'Transcribe each audio clip exactly, word for word, including any extra '
    + 'sounds or words. Reply with only a JSON array of strings, one per clip, in order.' }];
  for (const p of pieces) content.push({ type: 'audio', mime_type: 'audio/wav', data: wavBytes(p.rate, p.samples).toString('base64') });
  const j = await api({ model: CHECK_MODEL, input: [{ type: 'user_input', content }] });
  usage.checks += 1;
  usage.checkIn += j.usage?.total_input_tokens ?? 0;
  usage.checkOut += (j.usage?.total_output_tokens ?? 0) + (j.usage?.total_thought_tokens ?? 0);
  writeFileSync(USAGE, `${JSON.stringify(usage, null, 2)}\n`);
  const text = (j.steps ?? []).filter((s) => s.type === 'model_output').flatMap((s) => s.content ?? [])
    .filter((c) => c.type === 'text').map((c) => c.text).join('');
  try {
    const out = JSON.parse(text.replace(/^\s*```(json)?|```\s*$/g, ''));
    return Array.isArray(out) && out.length === pieces.length ? out.map(String) : null;
  } catch { return null; }
}

/** Records a chunk in one call and keeps each piece whose transcript matches; returns the misses. */
async function record(chunk) {
  const wav = await call(chunk.map((l) => l.text));
  if (!wav) return chunk;
  const cuts = splitPoints(wav, chunk.map((l) => l.text.length));
  if (!cuts) return chunk;
  const marks = [0, ...cuts, wav.samples.length];
  const pieces = chunk.map((l, i) => ({ rate: wav.rate, samples: wav.samples.subarray(marks[i], marks[i + 1]) }));
  const heard = await transcribe(pieces);
  if (!heard) return chunk;
  const misses = [];
  chunk.forEach((l, i) => {
    if (matches(heard[i], l.text)) writeWav(rawPath(l), wav.rate, pieces[i].samples);
    else {
      misses.push(l);
      console.error(`  miss: ${JSON.stringify(l.text)} heard ${JSON.stringify(heard[i])}`);
      writeWav(path.join(MISSES, path.basename(rawPath(l))), wav.rate, pieces[i].samples);
      heardLog[l.file] = heard[i];
      writeFileSync(HEARD, `${JSON.stringify(heardLog, null, 2)}
`);
    }
  });
  return misses;
}

function wavBytes(rate, samples) {
  const b = Buffer.alloc(44 + samples.length * 2);
  b.write('RIFF', 0); b.writeUInt32LE(36 + samples.length * 2, 4); b.write('WAVEfmt ', 8);
  b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(rate, 24);
  b.writeUInt32LE(rate * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34);
  b.write('data', 36); b.writeUInt32LE(samples.length * 2, 40);
  Buffer.from(samples.buffer, samples.byteOffset, samples.length * 2).copy(b, 44);
  return b;
}

function writeWav(file, rate, samples) {
  const b = wavBytes(rate, samples);
  writeFileSync(`${file}.tmp`, b);
  renameSync(`${file}.tmp`, file);
}

// Trim the model's silence, add a short pad, normalize to -16 LUFS, MP3 56 kbps.
function encode(line) {
  const { rate, samples } = parseWav(readFileSync(rawPath(line)));
  const pad = Math.round(rate * 0.1);
  const body = trim(samples, rate);
  const x = new Float32Array(body.length + 2 * pad);
  for (let i = 0; i < body.length; i++) x[pad + i] = body[i] / 32768;
  let gain = 10 ** ((-16 - loudness(x, rate)) / 20);
  let peak = 0;
  for (const v of x) peak = Math.max(peak, Math.abs(v));
  gain = Math.min(gain, 10 ** (-1.5 / 20) / peak); // keep peaks under -1.5 dB
  const pcm = Int16Array.from(x, (v) => Math.round(Math.max(-1, Math.min(1, v * gain)) * 32767));
  const enc = new Mp3Encoder(1, rate, 56);
  const parts = [];
  for (let i = 0; i < pcm.length; i += 1152) parts.push(enc.encodeBuffer(pcm.subarray(i, i + 1152)));
  parts.push(enc.flush());
  writeFileSync(path.join(OUT, line.file), Buffer.concat(parts.map((p) => Buffer.from(p.buffer, p.byteOffset, p.length))));
}

mkdirSync(MISSES, { recursive: true });
const heardLog = existsSync(HEARD) ? JSON.parse(readFileSync(HEARD, 'utf8')) : {};
for (const l of lines) { // an earlier miss that passes the current check counts
  const miss = path.join(MISSES, path.basename(rawPath(l)));
  if (!done(l) && heardLog[l.file] !== undefined && existsSync(miss) && matches(heardLog[l.file], l.text)) {
    renameSync(miss, rawPath(l));
    console.error(`  now passes: ${JSON.stringify(l.text)}`);
  }
}
const todo = lines.filter((l) => !done(l));
const groups = {};
for (const l of todo) (groups[style(l.text)] ??= []).push(l);
const plan = Object.values(groups).reduce((n, g) => n + Math.ceil(g.length / BATCH), 0);
console.error(`${todo.length} of ${lines.length} lines to record in about ${plan} calls`);
if (DRY) process.exit(0);

let stopped = null;
try {
  if (PARTIAL) throw new Error('--partial: nothing recorded');
  // First pass in full batches, then retry the misses in smaller ones, then singly.
  for (const size of [BATCH, Math.max(1, Math.ceil(BATCH / 3)), 1]) {
    for (const group of Object.values(groups)) {
      const left = group.filter((l) => !done(l));
      for (let k = 0; k < left.length; k += size) {
        await record(left.slice(k, k + size));
        console.error(`${made} calls, ${lines.filter(done).length}/${lines.length} lines, $${cost().toFixed(3)} so far`);
      }
    }
  }
} catch (e) {
  stopped = e.message;
}

// Encode every cached line whose MP3 is missing or older than its raw audio.
const stale = (l) => !existsSync(path.join(OUT, l.file)) || statSync(rawPath(l)).mtimeMs > statSync(path.join(OUT, l.file)).mtimeMs;
for (const l of lines) if (existsSync(rawPath(l)) && stale(l)) encode(l);

console.error(`Calls this run: ${made}. Total spent from this cache: $${cost().toFixed(3)} `
  + `(${usage.out} audio tokens, ${usage.in} text tokens, ${usage.calls} calls)`);
const missing = lines.filter((l) => !done(l));
if ((stopped || missing.length) && !PARTIAL) {
  console.error(`${stopped ?? ''}\n${missing.length} lines still need recording. Manifest not changed.`);
  process.exit(1);
}

// With --partial, lines not yet in Zephyr keep their older clip if they have
// one (else the browser voice) and are listed in "todo".
const old = JSON.parse(readFileSync(path.join(OUT, 'manifest.json'), 'utf8')).lines ?? {};
const has = (l) => done(l) || (old[l.text] === l.file && existsSync(path.join(OUT, l.file)));
const manifest = { voice: VOICE, model: MODEL,
  lines: Object.fromEntries(lines.filter(has).map((l) => [l.text, l.file])),
  ...(missing.length ? { todo: missing.map((l) => l.text) } : {}) };
writeFileSync(path.join(OUT, 'manifest.json'), `${JSON.stringify(manifest, null, 2)}\n`);
const keep = new Set([...Object.values(manifest.lines), 'manifest.json']);
for (const name of readdirSync(OUT)) if (!keep.has(name)) rmSync(path.join(OUT, name));
console.error(`Manifest: ${lines.length - missing.length} of ${lines.length} lines in Gemini ${VOICE}`
  + (missing.length ? `, ${missing.length} to do (${missing.filter(has).length} keep an older clip)` : ''));
