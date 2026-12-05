"""
Records every line Noodle says with Google's Gemini TTS, voice Zephyr (picked
by David), and writes app/voice/*.mp3 plus app/voice/manifest.json.

Each call costs money and Tier 1 allows only 100 calls a day, so lines are sent
several per call (split apart at the long pauses), raw audio is cached in
.voice-cache/gemini/ so a line is only paid for once, and it stops at the first
billing error instead of retrying.

    GEMINI_API_KEY=... python3 scripts/voice/record_gemini.py [--limit N]
"""
import argparse, base64, json, os, re, subprocess, sys, time, urllib.error, urllib.request

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
OUT = os.path.join(ROOT, 'app', 'voice')
CACHE = os.path.join(ROOT, '.voice-cache', 'gemini')
MODEL = 'gemini-3.8-flash-tts'
VOICE = 'Zephyr'
URL = 'https://generativelanguage.googleapis.com/v1beta/interactions'

CHEER = ('You are Noodle, a bubbly cartoon poodle puppy (a girl) cheering on a five-year-old. '
         'Super excited and playful, big bouncy pitch, a smile you can hear, lively but every word clear.')
GENTLE = ('You are Noodle, a bubbly cartoon poodle puppy (a girl) talking to a five-year-old who picked the wrong one. '
          'Gentle, warm and encouraging with a tiny giggle, never disappointed, then excited again for the next try.')

parser = argparse.ArgumentParser()
parser.add_argument('--limit', type=int, default=0, help='make at most N API calls (0 = no limit)')
parser.add_argument('--batch', type=int, default=8,
                    help='lines per API call; the audio is split at the long pauses between them')
args = parser.parse_args()
key = os.environ.get('GEMINI_API_KEY') or sys.exit('Set GEMINI_API_KEY')

lines = json.loads(subprocess.check_output(['node', os.path.join(ROOT, 'scripts', 'voice', 'lines.mjs')]))
os.makedirs(CACHE, exist_ok=True)


def script(text):
    """The transcript Gemini reads: a short beat between sentences."""
    parts = [p for p in re.split(r'(?<=[.!?])\s+', text.strip()) if p]
    return ' <short pause> '.join(parts)


def style(text):
    return GENTLE if re.match(r"(Oops|Good try|That's the)", text) else CHEER


def call(texts):
    body = {'model': MODEL,
            'input': [{'type': 'user_input', 'content': [{'type': 'text',
                       'text': ' <long pause> <long pause> '.join(script(t) for t in texts),
                       'annotations': [{'type': 'speech_metadata', 'style': style(texts[0])}]}]}],
            'response_format': {'type': 'audio'},
            'generation_config': {'speech_config': [{'voice': VOICE}]}}
    req = urllib.request.Request(URL, data=json.dumps(body).encode(),
                                 headers={'x-goog-api-key': key, 'Content-Type': 'application/json'})
    for wait in (20, 40, 80, 160):
        try:
            r = json.load(urllib.request.urlopen(req, timeout=180))
            break
        except urllib.error.HTTPError as e:
            if e.code == 429:  # rate limit: nothing billed, wait and retry
                time.sleep(wait); continue
            sys.exit(f'Stopped: HTTP {e.code} {e.read()[:300].decode(errors="replace")}')
    else:
        sys.exit('Stopped: still rate-limited')
    data = [c['data'] for s in r.get('steps', []) if s.get('type') == 'model_output'
            for c in s.get('content', []) if c.get('type') == 'audio']
    if not data:
        sys.exit(f'Stopped: no audio for {texts[0]!r}')
    return base64.b64decode(data[-1])


def split(wav, n):
    """Cut a batch recording into n clips at its n-1 longest silences, or None
    if the pauses between lines aren't clearly longer than those inside them."""
    if n == 1:
        return [wav]
    tmp = os.path.join(CACHE, '_batch.wav')
    with open(tmp, 'wb') as f:
        f.write(wav)
    log = subprocess.run(['ffmpeg', '-i', tmp, '-af', 'silencedetect=noise=-45dB:d=0.25', '-f', 'null', '-'],
                         capture_output=True, text=True).stderr
    starts = [float(x) for x in re.findall(r'silence_start: ([\d.]+)', log)]
    ends = [float(x) for x in re.findall(r'silence_end: ([\d.]+)', log)]
    gaps = sorted(zip(starts, ends), key=lambda g: g[1] - g[0], reverse=True)
    if len(gaps) < n:
        cut = gaps[:n - 1]
    else:  # the n-1 line breaks must be clearly longer than the next-longest pause
        cut = gaps[:n - 1]
        if cut[-1][1] - cut[-1][0] < 1.3 * (gaps[n - 1][1] - gaps[n - 1][0]):
            return None
    if len(cut) < n - 1 or min(e - s for s, e in cut) < 0.6:
        return None
    marks = [0.0] + sorted((s + e) / 2 for s, e in cut) + [None]
    out = []
    for a, b in zip(marks, marks[1:]):
        seg = tmp + '.seg.wav'
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', tmp, '-ss', str(a),
                        *(['-to', str(b)] if b else []), seg], check=True)
        out.append(open(seg, 'rb').read())
    return out


def raw_path(line):
    return os.path.join(CACHE, line['file'][:-4] + '.wav')


def save(line, data):
    with open(raw_path(line) + '.tmp', 'wb') as f:
        f.write(data)
    os.replace(raw_path(line) + '.tmp', raw_path(line))


made = 0
todo = [l for l in lines if not os.path.exists(raw_path(l))]
groups = {}
for l in todo:
    groups.setdefault(style(l['text']), []).append(l)
for group in groups.values():
    for k in range(0, len(group), args.batch):
        if args.limit and made >= args.limit:
            break
        chunk = group[k:k + args.batch]
        clips = split(call([l['text'] for l in chunk]), len(chunk))
        made += 1
        if clips is None:  # couldn't split cleanly: record these one by one
            print(f'  batch of {len(chunk)} did not split cleanly, recording singly', file=sys.stderr)
            for l in chunk:
                save(l, call([l['text']]))
                made += 1
        else:
            for l, c in zip(chunk, clips):
                save(l, c)
        print(f'{made} calls, {sum(os.path.exists(raw_path(l)) for l in lines)}/{len(lines)} lines', file=sys.stderr)

for line in lines:
    if not os.path.exists(raw_path(line)):
        continue
    # Trim the model's silence, add a short pad, normalize, encode like the old clips.
    subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-i', raw_path(line), '-ac', '1', '-af',
                    'silenceremove=start_periods=1:start_threshold=-50dB,areverse,'
                    'silenceremove=start_periods=1:start_threshold=-50dB,areverse,'
                    'adelay=100,apad=pad_dur=0.1,loudnorm=I=-16:TP=-1.5:LRA=11',
                    '-codec:a', 'libmp3lame', '-b:a', '56k', os.path.join(OUT, line['file'])], check=True)

missing = [l for l in lines if not os.path.exists(raw_path(l))]
if missing:
    sys.exit(f'Made {made} new clips; {len(missing)} lines still need recording. Manifest not changed.')

manifest = {'voice': VOICE, 'model': MODEL, 'lines': {l['text']: l['file'] for l in lines}}
with open(os.path.join(OUT, 'manifest.json'), 'w') as f:
    json.dump(manifest, f, indent=2, ensure_ascii=False)
    f.write('\n')
keep = set(manifest['lines'].values()) | {'manifest.json'}
for name in os.listdir(OUT):
    if name not in keep:
        os.remove(os.path.join(OUT, name))
print(f'Recorded {len(lines)} lines with Gemini {VOICE} ({made} new calls)', file=sys.stderr)
