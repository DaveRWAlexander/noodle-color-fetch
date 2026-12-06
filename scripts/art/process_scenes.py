"""Turn raw generated scene art into game-ready assets.

Raw files live in art/scenes/raw/:
  <id>-wide.(png|jpg|webp)   -> app/assets/scenes/<id>-wide.webp  (1920x1080)
  <id>-tall.(png|jpg|webp)   -> app/assets/scenes/<id>-tall.webp  (1080x1920)
  items/<set>-<item>.(...)   -> app/assets/scenes/items/<set>-<item>.webp (cut out, 512px)

Then writes app/assets/scenes/manifest.json. Run: python3 scripts/art/process_scenes.py
"""
import json
import sys
from collections import deque
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'art' / 'scenes' / 'raw'
OUT = ROOT / 'app' / 'assets' / 'scenes'
SIZES = {'wide': (1920, 1080), 'tall': (1080, 1920)}
ITEM_SIZE = 512
EXTS = {'.png', '.jpg', '.jpeg', '.webp'}

# Scene metadata the game will read. Layout boxes are fractions of the picture.
SCENES = {
    'backyard': {'name': 'Sunny backyard', 'items': 'balls'},
    'playroom': {'name': 'Cosy playroom', 'items': 'toys'},
    'livingroom': {'name': 'Living room', 'items': 'toys'},
    'kitchen': {'name': 'Family kitchen', 'items': 'food'},
    'bathtime': {'name': 'Bath time', 'items': 'bath'},
    'park': {'name': 'Park picnic', 'items': 'park'},
    'bedroom': {'name': 'Bedtime', 'items': 'toys'},
}
LAYOUT = {
    'wide': {'title': [0.0, 0.0, 1.0, 0.2], 'noodle': [0.2, 0.3, 0.5, 0.9], 'items': [0.52, 0.4, 0.9, 0.78], 'bar': [0.0, 0.88, 1.0, 1.0]},
    'tall': {'title': [0.0, 0.0, 1.0, 0.22], 'noodle': [0.2, 0.28, 0.8, 0.68], 'items': [0.05, 0.7, 0.95, 0.88], 'bar': [0.0, 0.9, 1.0, 1.0]},
}


def cover(im, size):
    """Scale to fill size, then crop the centre."""
    tw, th = size
    scale = max(tw / im.width, th / im.height)
    im = im.resize((round(im.width * scale), round(im.height * scale)), Image.LANCZOS)
    left, top = (im.width - tw) // 2, (im.height - th) // 2
    return im.crop((left, top, left + tw, top + th))


def cut_out(im, tol=28):
    """Remove the plain light background by flood-filling from the border."""
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.extend(((x, 0), (x, h - 1)))
    for y in range(h):
        q.extend(((0, y), (w - 1, y)))
    bg = Image.new('L', (w, h), 0)
    bp = bg.load()
    while q:
        x, y = q.popleft()
        i = y * w + x
        if seen[i]:
            continue
        seen[i] = 1
        r, g, b, _ = px[x, y]
        if min(r, g, b) < 255 - tol:
            continue
        bp[x, y] = 255
        for nx, ny in ((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)):
            if 0 <= nx < w and 0 <= ny < h and not seen[ny * w + nx]:
                q.append((nx, ny))
    alpha = Image.eval(bg.filter(ImageFilter.MaxFilter(3)).filter(ImageFilter.GaussianBlur(1)), lambda v: 255 - v)
    im.putalpha(alpha)
    box = alpha.point(lambda v: 255 if v > 8 else 0).getbbox()
    im = im.crop(box)
    side = max(im.size)
    sq = Image.new('RGBA', (side, side), (0, 0, 0, 0))
    sq.paste(im, ((side - im.width) // 2, side - im.height))
    return sq.resize((ITEM_SIZE, ITEM_SIZE), Image.LANCZOS)


def main():
    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'items').mkdir(exist_ok=True)
    manifest = {'layout': LAYOUT, 'scenes': {}, 'items': {}}
    for f in sorted(RAW.glob('*')):
        if f.suffix.lower() not in EXTS:
            continue
        sid, _, shape = f.stem.rpartition('-')
        if shape not in SIZES or sid not in SCENES:
            print(f'skip {f.name}', file=sys.stderr)
            continue
        im = cover(Image.open(f).convert('RGB'), SIZES[shape])
        dest = OUT / f'{sid}-{shape}.webp'
        im.save(dest, 'WEBP', quality=82, method=6)
        entry = manifest['scenes'].setdefault(sid, dict(SCENES[sid]))
        entry[shape] = f'assets/scenes/{dest.name}'
        print(f'{dest.name}: {dest.stat().st_size // 1024} KB')
    for f in sorted((RAW / 'items').glob('*')):
        if f.suffix.lower() not in EXTS:
            continue
        set_name, _, item = f.stem.partition('-')
        dest = OUT / 'items' / f'{f.stem}.webp'
        cut_out(Image.open(f)).save(dest, 'WEBP', quality=88, method=6)
        manifest['items'].setdefault(set_name, {})[item] = f'assets/scenes/items/{dest.name}'
        print(f'items/{dest.name}: {dest.stat().st_size // 1024} KB')
    manifest['scenes'] = {k: manifest['scenes'][k] for k in SCENES if k in manifest['scenes']}
    (OUT / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n')


if __name__ == '__main__':
    main()
