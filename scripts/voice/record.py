"""
Records every line Noodle says with the Kokoro-82M voice model (Apache-2.0)
and writes app/voice/*.mp3 plus app/voice/manifest.json.

Run it whenever a spoken line changes. See scripts/voice/README.md.

    python scripts/voice/record.py --model kokoro-q8.onnx --voices voices.npz
"""
import argparse, json, os, subprocess, sys, tempfile

import numpy as np
import soundfile as sf
from kokoro_onnx import Kokoro

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'app', 'voice')

parser = argparse.ArgumentParser()
parser.add_argument('--model', required=True)
parser.add_argument('--voices', required=True, help='npz file of Kokoro voice styles')
parser.add_argument('--voice', default='af_heart')
parser.add_argument('--speed', type=float, default=0.95)
parser.add_argument('--only-missing', action='store_true')
args = parser.parse_args()

lines = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'scripts', 'voice', 'lines.mjs')]))
os.makedirs(OUT, exist_ok=True)
kokoro = Kokoro(args.model, args.voices)

manifest = {'voice': args.voice, 'model': 'Kokoro-82M v1.0 (q8)', 'speed': args.speed, 'lines': {}}
for i, line in enumerate(lines, 1):
    target = os.path.join(OUT, line['file'])
    manifest['lines'][line['text']] = line['file']
    if args.only_missing and os.path.exists(target):
        continue
    samples, rate = kokoro.create(line['text'], voice=args.voice, speed=args.speed, lang='en-us')
    # a little silence at both ends so nothing sounds clipped
    pad = np.zeros(int(rate * 0.08), dtype=samples.dtype)
    samples = np.concatenate([pad, samples, pad])
    with tempfile.NamedTemporaryFile(suffix='.wav') as wav:
        sf.write(wav.name, samples, rate)
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', wav.name, '-ac', '1',
                        '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11',
                        '-codec:a', 'libmp3lame', '-b:a', '56k', target], check=True)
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
