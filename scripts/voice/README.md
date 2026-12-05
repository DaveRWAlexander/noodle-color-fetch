# Noodle's voice

Every line Noodle says is recorded ahead of time with Google's **Gemini TTS**
(`gemini-3.8-flash-tts`), voice **Zephyr** (picked by David), told to sound like
a bubbly cartoon poodle puppy (a girl) cheering on a five-year-old. Wrong-answer
lines use a gentler, encouraging style. The game plays `app/voice/*.mp3` and only
falls back to the browser's built-in voice for a line that has no clip.

## How it works

- Each mode exports the lines it can say. `scripts/voice/lines.mjs` collects
  them (from `allLines()` in each mode) and names each clip after its text.
- `app/voice/manifest.json` maps the **exact sentence** to its file. The game
  looks lines up by exact text, so a line must match word for word.
- A unit test fails if any line has no clip, so you can't forget to record.

## Record new or changed lines

Each line is one paid API call (the whole game of ~340 lines costs well under
$1). Raw audio is cached in `.voice-cache/gemini/`, so a line is only paid for
once; delete its `.wav` there to re-record it. The script stops at the first
billing error. Needs Python 3, Node and ffmpeg.

```sh
GEMINI_API_KEY=... npm run voice            # records lines with no cached audio
GEMINI_API_KEY=... npm run voice -- --limit 1   # try one line first
```

Never commit the key: the repo is public.

## Free fallback

The old free voice (Kokoro-82M, Apache-2.0, voice af_heart) still works:
`scripts/voice/setup.sh` once, then `npm run voice:kokoro -- --all`.

Clips are loudness-normalized (-16 LUFS) MP3s at 56 kbps.
