#!/usr/bin/env bash
# One-time setup for recording Noodle's voice. Downloads Kokoro-82M (Apache-2.0)
# from npm (no Hugging Face access needed) into .voice-cache/ and makes a Python venv.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/../.." && pwd)"
CACHE="$ROOT/.voice-cache"
mkdir -p "$CACHE"
cd "$CACHE"
[ -f package.json ] || echo '{"name":"voice-cache","private":true}' > package.json
npm i --ignore-scripts --no-audit --no-fund kokoro-q8-shards@1.0.0 kokoro-js >/dev/null
cat node_modules/kokoro-q8-shards/kokoro-q8.part{0,1,2,3,4,5}.bin > kokoro-q8.onnx
echo "fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478  kokoro-q8.onnx" | sha256sum -c -
python3 -m venv venv
./venv/bin/pip install -q kokoro-onnx soundfile
./venv/bin/python - <<'PY'
import glob, os, numpy as np
voices = {os.path.basename(f)[:-4]: np.fromfile(f, dtype=np.float32).reshape(-1, 1, 256)
          for f in glob.glob('node_modules/kokoro-js/voices/*.bin')}
np.savez('voices.npz', **voices)
print(f'{len(voices)} voices ready')
PY
echo "Done. Now run: npm run voice"
