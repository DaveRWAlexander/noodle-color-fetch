// npm run voice [-- --all]: records missing clips with the cached model.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';

const cache = new URL('../../.voice-cache/', import.meta.url).pathname;
if (!existsSync(`${cache}kokoro-q8.onnx`)) {
  console.error('Run scripts/voice/setup.sh first.');
  process.exit(1);
}
const all = process.argv.includes('--all');
const args = [
  new URL('./record.py', import.meta.url).pathname,
  '--model', `${cache}kokoro-q8.onnx`,
  '--voices', `${cache}voices.npz`,
  ...(all ? [] : ['--only-missing']),
];
const { status } = spawnSync(`${cache}venv/bin/python`, args, { stdio: 'inherit' });
process.exit(status ?? 1);
