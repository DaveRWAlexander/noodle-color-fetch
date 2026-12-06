"""Generate raw scene and item art with Google's Gemini image API.

Needs GEMINI_API_KEY in the environment (never commit it). Writes to art/scenes/raw/,
which is git-ignored; run process_scenes.py afterwards.

  python3 scripts/art/generate_scenes.py --model <id> [--only backyard-wide,items/balls-red] [--force]
"""
import argparse
import base64
import json
import os
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'art' / 'scenes' / 'raw'
REF = ROOT / 'app' / 'assets' / 'noodle-sit.webp'

STYLE = (
    "Cute children's cartoon illustration in exactly the same art style as the attached poodle picture: "
    "clean, confident dark brown outlines of even weight, soft flat colours with gentle cel shading and a light "
    "paper texture, warm cosy pastel palette (mint, butter yellow, peach, soft pink, sky blue, warm wood), "
    "friendly rounded shapes, modern kids' picture-book look for a preschool learning game. Eye-level view, "
    "gentle warm light. Do NOT draw the dog. No people, no animals, no text, no letters, no numbers, no logos."
)
LAYOUT = {
    'wide': ("Wide 16:9 landscape background. Leave a large open, uncluttered floor area across the middle and "
             "lower-centre of the picture where a sitting dog and a few toys will be placed later; keep the "
             "upper-centre wall or sky calm and plain; put furniture and details at the far left and far right edges."),
    'tall': ("Tall 9:16 portrait phone background. Leave a large open, uncluttered floor area filling the middle and "
             "lower half where a sitting dog and a row of toys will be placed later; keep the top quarter calm and "
             "plain; put details only along the left and right edges."),
}
SCENES = {
    'backyard': "A sunny suburban backyard: soft green lawn, a white picket fence with climbing flowers, a small red-roofed dog house at one side, a leafy tree with a tyre swing at the other, blue sky with fluffy clouds and a cheerful sun.",
    'playroom': "A cosy children's playroom: pale green walls with a mint wainscot, a big window with a sunny sky, a wooden toy chest with a star on it, a pink armchair, a framed crayon drawing, a colourful patchwork rug on a warm wood floor.",
    'livingroom': "A cosy living room with warm bronze-grey walls, a stacked-stone chimney with a black wood stove and a cheerful fire, a gold floor lamp, a black leather lounge chair, a royal-blue sofa and a blue and gold rug on a dark wood floor.",
    'kitchen': "A warm family kitchen: buttercream cupboards with round knobs, a window over the sink with a potted herb, a fruit bowl and kettle on the side counters, a low counter with cupboards running all the way along the back wall under a soft cream wall, a checkered tile floor.",
    'bathtime': "A cheerful bathroom with one continuous back wall (sky-blue tiles on the lower half, soft peach paint above, no openings or empty panels): a white clawfoot tub with bubbles at one side, sky-blue tiles, a fluffy towel on a rail, a round mirror, a small plant, a soft bath mat on the floor.",
    'park': "A sunny park: rolling green hills, a winding path, a few round trees and flowers, a picnic blanket at one side, a duck pond in the distance, blue sky with clouds.",
    'bedroom': "A cosy bedroom at dusk: a bed with a patchwork quilt at one side, a round window showing a soft purple evening sky with stars and a moon, a night-light, a fluffy round rug, warm lamp light.",
}
COLORS = ['red', 'orange', 'yellow', 'green', 'blue', 'purple', 'pink']
ITEMS = {
    'balls': {c: f"a shiny {c} rubber ball with one white stripe around it, like the ball in the poodle's mouth" for c in COLORS},
    'bath': {c: f"a {c} rubber duck bath toy" for c in COLORS},
    'toys': {k: v for k, v in [('teddy', 'a brown teddy bear'), ('car', 'a red toy car'), ('duck', 'a yellow rubber duck'),
                               ('block', 'a wooden toy building block'), ('drum', 'a toy drum'), ('kite', 'a diamond kite with a bow tail'),
                               ('boat', 'a toy sailing boat'), ('top', 'a spinning top')]},
    'food': {k: v for k, v in [('apple', 'a red apple'), ('banana', 'a banana'), ('carrot', 'a carrot'), ('strawberry', 'a strawberry'),
                               ('cheese', 'a wedge of cheese'), ('cookie', 'a crunchy tan bone-shaped dog biscuit with no logo'), ('grapes', 'a bunch of purple grapes'),
                               ('bone', 'a dog bone biscuit')]},
    'park': {k: v for k, v in [('flower', 'a daisy flower'), ('leaf', 'an orange autumn leaf'), ('acorn', 'an acorn'),
                               ('butterfly', 'a blue butterfly'), ('pinecone', 'a pinecone')]},
}
ITEM_PROMPT = ("{style} A single {thing}, centred, seen from the front, as a cute game sticker with a clean dark-brown "
               "outline and soft shading, on a plain solid pure white background with nothing else around it. Square image.")


def jobs():
    for sid, body in SCENES.items():
        for shape, lay in LAYOUT.items():
            yield f'{sid}-{shape}', f'{STYLE} {body} {lay}', '16:9' if shape == 'wide' else '9:16'
    for set_name, items in ITEMS.items():
        for key, thing in items.items():
            yield f'items/{set_name}-{key}', ITEM_PROMPT.format(style=STYLE, thing=thing), '1:1'


def generate(model, key, prompt, aspect):
    ref = base64.b64encode(REF.read_bytes()).decode()
    body = {
        'contents': [{'parts': [{'inline_data': {'mime_type': 'image/webp', 'data': ref}}, {'text': prompt}]}],
        'generationConfig': {'responseModalities': ['IMAGE'], 'imageConfig': {'aspectRatio': aspect, **({} if aspect == '1:1' else {'imageSize': '2K'})}},
    }
    req = urllib.request.Request(
        f'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
        data=json.dumps(body).encode(), headers={'Content-Type': 'application/json', 'x-goog-api-key': key})
    with urllib.request.urlopen(req, timeout=300) as r:
        data = json.load(r)
    for part in data['candidates'][0]['content']['parts']:
        blob = part.get('inlineData') or part.get('inline_data')
        if blob:
            return base64.b64decode(blob['data']), blob.get('mimeType', 'image/png')
    raise RuntimeError(f'no image in response: {json.dumps(data)[:400]}')


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--model', required=True)
    ap.add_argument('--only', default='')
    ap.add_argument('--force', action='store_true')
    a = ap.parse_args()
    key = os.environ.get('GEMINI_API_KEY')
    if not key:
        sys.exit('GEMINI_API_KEY is not set')
    only = set(filter(None, a.only.split(',')))
    (RAW / 'items').mkdir(parents=True, exist_ok=True)
    for name, prompt, aspect in jobs():
        if only and name not in only and name.split('-')[0] not in only:
            continue
        if not a.force and any((RAW / f'{name}{e}').exists() for e in ('.png', '.jpg', '.webp')):
            continue
        for attempt in range(3):
            try:
                img, mime = generate(a.model, key, prompt, aspect)
                ext = '.jpg' if 'jpeg' in mime else '.png'
                (RAW / f'{name}{ext}').write_bytes(img)
                print(f'ok {name}', flush=True)
                break
            except urllib.error.HTTPError as e:
                if e.code == 402:
                    sys.exit(f'out of credit at {name}')
                print(f'retry {name}: {e}', flush=True)
                time.sleep(10 * (attempt + 1))
            except Exception as e:  # retry on rate limits and hiccups
                print(f'retry {name}: {str(e)[:200]}', flush=True)
                time.sleep(10 * (attempt + 1))


if __name__ == '__main__':
    main()
