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

Lines are sent about ten per API call (the key allows 100 calls a day) and the
audio is cut apart at the pauses that best fit each line's length. Gemini Flash
then transcribes every piece, and a piece is kept only if it says exactly its
line (numbers, contractions and noises like "woof" aside); misses are retried
in smaller batches, then one at a time. Raw audio is cached in
`.voice-cache/gemini/`, so a line is only paid for once; delete its `.wav`
there to re-record it. Spend so far is tracked in `.voice-cache/gemini/usage.json`.
The whole game (~770 lines) cost about $1. Needs only Node: splitting,
loudness (-16 LUFS) and MP3 encoding are done in JS (`scripts/voice/audio.mjs`).

```sh
GEMINI_API_KEY=... npm run voice -- --dry            # how many lines and calls
GEMINI_API_KEY=... npm run voice -- --limit 1        # try one call first
GEMINI_API_KEY=... npm run voice -- --batch 10       # record everything missing
```

On a fresh clone the cache is empty, so list clips that are already good, one
file name per line, in `.voice-cache/gemini/kept.txt`; they count as done.
The manifest is only rewritten once every line has a clip, unless you run
`npm run voice -- --partial`: that records nothing and writes a manifest from
the Zephyr clips so far, keeps older clips for the rest and lists those lines
in `todo` (the unit test allows exactly those to lack a Zephyr clip).

Each TTS model has its own 100 calls a day. When one runs out, `--lite` uses
`gemini-3.8-flash-lite-tts` and `--model gemini-3.1-flash-tts-preview` the older
Flash model, both with the same Zephyr voice (the 3.1 model takes the style in
the prompt and sends raw PCM, which the recorder handles). Lines with "Chaton"
get a note to say it the Quebec French way.

Never commit the key: the repo is public.

## Free fallback

The old free voice (Kokoro-82M, Apache-2.0, voice af_heart) still works:
`scripts/voice/setup.sh` once, then `npm run voice:kokoro -- --all`.

Clips are loudness-normalized (-16 LUFS) mono MP3s at 56 kbps.
