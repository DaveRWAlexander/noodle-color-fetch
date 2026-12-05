// Prints every line Noodle can say, with its clip file name, as JSON.
// Collects allLines() from every mode in app/js/modes/.
import { readdirSync } from 'node:fs';
import { clipName } from '../../app/js/voice.js';

const dir = new URL('../../app/js/modes/', import.meta.url);
const texts = new Set();
for (const file of readdirSync(dir).filter((f) => f.endsWith('.js')).sort()) {
  const mod = await import(new URL(file, dir));
  if (typeof mod.allLines === 'function') mod.allLines().forEach((t) => texts.add(t));
}
const lines = [...texts].map((text) => ({ text, file: `${clipName(text)}.mp3` }));
process.stdout.write(JSON.stringify(lines, null, 2) + '\n');
