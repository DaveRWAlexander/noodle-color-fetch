# Noodle's voice

Every line Noodle says is recorded ahead of time with the open
[Kokoro-82M](https://huggingface.co/hexgrad/Kokoro-82M) voice model (Apache-2.0),
voice **af_heart** (picked by David). The game plays `app/voice/*.mp3` and only
falls back to the browser's built-in voice for a line that has no clip.

## How it works

- Each mode exports the lines it can say. `scripts/voice/lines.mjs` collects
  them (from `allLines()` in each mode) and names each clip after its text.
- `app/voice/manifest.json` maps the **exact sentence** to its file. The game
  looks lines up by exact text, so a line must match word for word.
- A unit test fails if any line has no clip, so you can't forget to record.

## Record new or changed lines

Needs Node, Python 3 and ffmpeg.

```sh
scripts/voice/setup.sh     # once: model from npm, Python venv in .voice-cache/
npm run voice              # records only lines that have no clip yet
npm run voice -- --all     # re-records everything (e.g. after changing voice)
```

Clips are loudness-normalized (-16 LUFS) MP3s at 56 kbps, about 20 KB each.
