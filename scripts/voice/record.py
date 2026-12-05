"""
Records every line Noodle says with the Kokoro-82M voice model (Apache-2.0)
and writes app/voice/*.mp3 plus app/voice/manifest.json.

Run it whenever a spoken line changes. See scripts/voice/README.md.

    python scripts/voice/record.py --model kokoro-q8.onnx --voices voices.npz
"""
import argparse, json, os, re, subprocess, sys, tempfile

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'app', 'voice')

parser = argparse.ArgumentParser()
parser.add_argument('--model', required=True)
parser.add_argument('--voices', required=True, help='npz file of Kokoro voice styles')
parser.add_argument('--voice', default='af_heart')
parser.add_argument('--speed', type=float, default=1.02, help='base speed; exclamations go a bit faster')
parser.add_argument('--pitch', type=float, default=1.06, help='>1 sounds brighter and more excited')
parser.add_argument('--gap', type=float, default=0.38, help='seconds of pause between sentences')
parser.add_argument('--only-missing', action='store_true')
args = parser.parse_args()

lines = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'scripts', 'voice', 'lines.mjs')]))
os.makedirs(OUT, exist_ok=True)
kokoro = Kokoro(args.model, args.voices)



def trim(x, rate, thresh=0.01):
    """Cut the model's own leading/trailing silence so our pauses are exact."""
    idx = np.nonzero(np.abs(x) > thresh)[0]
    if len(idx) == 0:
        return x
    return x[max(0, idx[0] - int(rate * 0.02)):min(len(x), idx[-1] + int(rate * 0.06))]


def render(text, target):
    """Speak each sentence on its own so there's a real pause between them
    ("You brought me the green ball!" ... "Good job!"). Exclamations run a bit
    faster, short interjections like "Yes!" get an extra beat, and a small pitch
    lift keeps it bright and excited instead of flat."""
    parts = [p for p in re.split(r'(?<=[.!?])\s+', text.strip()) if p]
    chunks = []
    for n, part in enumerate(parts):
        speed = args.speed * (1.08 if part.endswith('!') else 1.0)
        samples, rate = kokoro.create(part, voice=args.voice, speed=speed, lang='en-us')
        chunks.append(trim(samples, rate))
        if n < len(parts) - 1:
            beat = 0.12 if len(part.split()) <= 2 else 0
            chunks.append(np.zeros(int(rate * (args.gap + beat)), dtype=samples.dtype))
    pad = np.zeros(int(rate * 0.1), dtype=chunks[0].dtype)
    audio = np.concatenate([pad, *chunks, pad])
    filters = []
    if args.pitch != 1.0:
        filters.append(f'asetrate={int(rate * args.pitch)},aresample={rate},atempo={1 / args.pitch:.4f}')
    filters.append('loudnorm=I=-16:TP=-1.5:LRA=11')
    with tempfile.NamedTemporaryFile(suffix='.wav') as wav:
        sf.write(wav.name, audio, rate)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav.name, '-ac', '1',
                        '-af', ','.join(filters), '-codec:a', 'libmp3lame', '-b:a', '56k', target], check=True)


manifest = {'voice': args.voice, 'model': 'Kokoro-82M v1.0 (q8)', 'speed': args.speed,
            'pitch': args.pitch, 'gap': args.gap, 'lines': {}}
for i, line in enumerate(lines, 1):
    target = os.path.join(OUT, line['file'])
    manifest['lines'][line['text']] = line['file']
    if args.only_missing and os.path.exists(target):
        continue
    render(line['text'], target)
    print(f'[{i}/{len(lines)}] {line["file"]}', file=sys.stderr)

with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
    f.write('\n')

# Remove clips for lines that no longer exist
keep = set(manifest['lines'].values()) | {'manifest.json'}
for name in os.listdir(OUT):
    if name not in keep:
        os.remove(os.path.join(OUT, name))
print(f'Recorded {len(lines)} lines with {args.voice}', file=sys.stderr)
