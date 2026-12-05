# Noodle character art

New Noodle pictures drawn by Google's Gemini 3 Pro Image model, using David's
own Noodle illustrations as the reference, so every pose stays on-model.
They are **not wired into the game yet**: David reviews them first.

- `contact-sheet.png`: every pose at a glance. `extras-sheet.png`: toy recolors and collar swaps.
- `spec.json`: the list of pictures and the exact prompt for each. Add a line to add a picture.
- `../../app/assets/noodle/`: the game-ready sprites plus `manifest.json`.

## Names

`noodle-<pose>-<expression>[-<item>].webp`, for example `noodle-sit-wink`,
`noodle-jump-celebrate`, `noodle-sit-happy-bone`. Toys painted pure red
(`"recolor": true`) also come as `<id>-<color>.webp` for every game color.

## manifest.json

Each entry has `id`, `pose`, `expression`, `item`, `hold` (mouth or paws),
`file`, `width`, `height`, `displayHeight` (size relative to sitting, so a
lying Noodle isn't blown up to full height), `variants` (color → file),
`collarLayer` (just the collar, for tinting or swapping it) and `anchors`.
Every sprite is trimmed with a small margin. Place it by its bottom center.

`anchors` are fractions of the sprite (x right, y down): `neck` (collar
middle), `collarBox`, `headTop` (for hats; only meaningful for upright poses)
and `mouth` (middle of a held recolorable toy). Ears and tail can be added by
hand under `"anchors"` in spec.json when hair styles need them.

## Remake

Raw generated pictures live in the project files (`art/noodle-raw/`), not git.
Copy them to `art/noodle/raw/`, then:

```sh
pip install pillow numpy scipy
python3 scripts/art/process.py                    # cut out, package, manifest, sheet
python3 scripts/art/process.py --collar teal=#26a69a   # also write collar-teal/ variants
GEMINI_API_KEY=... python3 scripts/art/generate.py --only <id>   # costs money: ask David first
```

Gemini 3 Pro Image costs roughly 13–24 cents per picture. Get David's OK with
an estimate before generating.
