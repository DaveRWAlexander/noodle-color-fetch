#!/usr/bin/env python3
"""Turn raw Noodle pictures into game-ready sprites, a manifest and a contact sheet.

For each asset in art/noodle/spec.json:
  source  = its "existing" cutout, else art/noodle/raw/<id>.png (white background)
  output  = app/assets/noodle/<id>.webp, trimmed, transparent, at most 900 px
  recolor = items painted pure red also get <id>-<color>.webp for every game color

    python3 scripts/art/process.py            # writes sprites, manifest, contact sheet
    python3 scripts/art/process.py --sheet-only

Needs Pillow, numpy and scipy (pip install pillow numpy scipy).
"""
import argparse
import colorsys
import json
import re
from pathlib import Path

import numpy as np
from scipy import ndimage
from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[2]
SPEC = ROOT / "art/noodle/spec.json"
RAW = ROOT / "art/noodle/raw"
OUT = ROOT / "app/assets/noodle"
SHEET = ROOT / "art/noodle/contact-sheet.png"
MAX_SIDE = 900
COLLAR = {"src_hue": 0.71, "tol": 0.07, "min_sat": 0.3, "min_v": 0.38}  # lavender-purple collar


def game_colors():
    src = (ROOT / "app/js/modes/colors.js").read_text()
    return dict(re.findall(r"id: '(\w+)', name: '\w+', hex: '(#[0-9a-f]{6})'", src))


def cut_from_white(im, keep_white=False, holes_below=0.45):
    """Clear the white background, then soften the outline.

    White touching the edge is background. White pockets fully enclosed by
    Noodle (the gap between her legs) are background too when they are big,
    pure white and in the lower part of the picture (below holes_below of
    her height), so eye whites stay. Assets marked keepWhite (a blank sign)
    keep every enclosed white.
    """
    rgb = np.asarray(im.convert("RGB")).astype(np.float32)
    m = rgb.min(axis=2)
    labels, n = ndimage.label(m >= 232)
    edge = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    bg = np.isin(labels, edge[edge > 0])
    if not keep_white and n:
        idx = np.arange(1, n + 1)
        area = ndimage.sum(np.ones_like(m), labels, idx)
        mean = ndimage.mean(m, labels, idx)
        cy = np.array([c[0] for c in ndimage.center_of_mass(np.ones_like(m), labels, idx)])
        rows = np.nonzero((~bg).any(axis=1))[0]
        cut_y = rows.min() + holes_below * (rows.max() - rows.min())
        holes = idx[(area >= m.size * 0.0004) & (mean >= 246) & (cy > cut_y)]
        bg |= np.isin(labels, holes)
    near = ndimage.binary_dilation(bg, iterations=3)
    alpha = np.ones_like(m)
    band = near & ~bg
    alpha[band] = np.clip((255 - m[band]) / 105.0, 0, 1)
    alpha[bg] = 0
    # Un-mix the white the soft edge was blended with.
    a = np.maximum(alpha, 1e-3)[..., None]
    rgb = np.clip((rgb - 255 * (1 - a)) / a, 0, 255)
    out = np.dstack([rgb, alpha * 255]).astype(np.uint8)
    return Image.fromarray(out, "RGBA")


def load_cutout(asset):
    if asset.get("existing"):
        im = Image.open(ROOT / asset["existing"]).convert("RGBA")
    else:
        path = RAW / f"{asset['id']}.png"
        if not path.exists():
            return None
        im = Image.open(path).convert("RGBA")
        if np.asarray(im)[..., 3].min() == 255:
            im = cut_from_white(im, asset.get("keepWhite", False), asset.get("holesBelow", 0.45))
    box = im.getchannel("A").point(lambda v: 255 if v > 8 else 0).getbbox()
    im = im.crop(box)
    pad = max(4, round(max(im.size) * 0.015))
    canvas = Image.new("RGBA", (im.width + 2 * pad, im.height + 2 * pad))
    canvas.paste(im, (pad, pad))
    if max(canvas.size) > MAX_SIDE:
        s = MAX_SIDE / max(canvas.size)
        canvas = canvas.resize((round(canvas.width * s), round(canvas.height * s)), Image.LANCZOS)
    return canvas


def recolor(im, hex_color, src_hue=0.0, tol=0.04, min_sat=0.55, min_v=0.25):
    """Move one painted hue to another color, keeping shading.

    Defaults pick out the pure red items. COLLAR picks out Noodle's lavender
    collar, so unlockable collar colors need no new drawings.
    """
    arr = np.asarray(im).astype(np.float32) / 255
    r, g, b, a = arr[..., 0], arr[..., 1], arr[..., 2], arr[..., 3]
    mx, mn = arr[..., :3].max(axis=2), arr[..., :3].min(axis=2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    hue = np.zeros_like(mx)
    d = np.maximum(mx - mn, 1e-6)
    hue = np.where(mx == r, ((g - b) / d) % 6, hue)
    hue = np.where(mx == g, (b - r) / d + 2, hue)
    hue = np.where(mx == b, (r - g) / d + 4, hue)
    hue = hue / 6
    dist = np.abs(hue - src_hue)
    dist = np.minimum(dist, 1 - dist)  # around the color wheel, 0..0.5
    mask = (dist < tol) & (sat > min_sat) & (mx > min_v) & (a > 0)
    th, ts, tv = colorsys.rgb_to_hsv(*(int(hex_color[i:i + 2], 16) / 255 for i in (1, 3, 5)))
    ref_v = np.percentile(mx[mask], 80) if mask.any() else 1
    v = np.clip(mx / ref_v * tv, 0, 1)
    ref_s = np.percentile(sat[mask], 80) if mask.any() else 1
    s = np.clip(sat / ref_s * ts, 0, 1)
    h6 = th * 6
    i = np.floor(h6) % 6
    f = h6 - np.floor(h6)
    p, q, t = v * (1 - s), v * (1 - s * f), v * (1 - s * (1 - f))
    choices = [(v, t, p), (q, v, p), (p, v, t), (p, q, v), (t, p, v), (v, p, q)]
    out = arr.copy()
    for k, (cr, cg, cb) in enumerate(choices):
        sel = mask & (i == k)
        out[..., 0][sel], out[..., 1][sel], out[..., 2][sel] = cr[sel], cg[sel], cb[sel]
    return Image.fromarray((out * 255).astype(np.uint8), "RGBA")


def hue_mask(im, src_hue=0.0, tol=0.04, min_sat=0.55, min_v=0.25):
    arr = np.asarray(im).astype(np.float32) / 255
    mx, mn = arr[..., :3].max(axis=2), arr[..., :3].min(axis=2)
    sat = np.where(mx > 0, (mx - mn) / np.maximum(mx, 1e-6), 0)
    r, g, b = arr[..., 0], arr[..., 1], arr[..., 2]
    d = np.maximum(mx - mn, 1e-6)
    hue = np.where(mx == r, ((g - b) / d) % 6, np.where(mx == g, (b - r) / d + 2, (r - g) / d + 4)) / 6
    dist = np.abs(hue - src_hue)
    dist = np.minimum(dist, 1 - dist)
    return (dist < tol) & (sat > min_sat) & (mx > min_v) & (arr[..., 3] > 0)


def frac(x, y, im):
    return {"x": round(float(x) / im.width, 3), "y": round(float(y) / im.height, 3)}


def anchors(im, asset):
    """Points the game can hang extras on, as fractions of the sprite.

    neck/collar come from the painted collar; headTop is the top of the head
    above it; mouth is the middle of a red (recolorable) held item. Ears and
    tail are filled in by hand in spec.json ("anchors") when needed.
    """
    out = {}
    collar = hue_mask(im, **COLLAR)
    collar = ndimage.binary_opening(collar, iterations=1)
    if collar.sum() > 50:
        lab, n = ndimage.label(collar)
        biggest = 1 + int(np.argmax(ndimage.sum(collar, lab, range(1, n + 1))))
        collar = lab == biggest
        ys, xs = np.nonzero(collar)
        out["neck"] = frac(xs.mean(), ys.mean(), im)
        out["collarBox"] = [round(xs.min() / im.width, 3), round(ys.min() / im.height, 3),
                            round(xs.max() / im.width, 3), round(ys.max() / im.height, 3)]
        x0, x1 = xs.min(), xs.max()
        alpha = np.asarray(im.getchannel("A"))[:, x0:x1 + 1] > 128
        cols = np.nonzero(alpha.any(axis=0))[0]
        if len(cols):
            tops = alpha[:, cols].argmax(axis=0)
            best = cols[tops <= tops.min() + 6]
            out["headTop"] = frac(x0 + best.mean(), tops.min(), im)
    if asset.get("recolor"):
        item = hue_mask(im)
        if item.any():
            ys, xs = np.nonzero(item)
            out["mouth" if asset.get("hold", "mouth") == "mouth" else "item"] = frac(xs.mean(), ys.mean(), im)
    out.update(asset.get("anchors", {}))
    return out, collar if "neck" in out else None


def collar_layer(im, mask):
    """Just the collar, so the game can tint or swap it on its own layer."""
    arr = np.asarray(im).copy()
    grown = ndimage.binary_dilation(mask, iterations=1)
    arr[..., 3] = np.where(grown, arr[..., 3], 0)
    return Image.fromarray(arr, "RGBA")


def save(im, name):
    im.save(OUT / name, "WEBP", quality=88, method=4)
    return f"assets/noodle/{name}"


def contact_sheet(entries):
    cell, label_h, cols = 300, 46, 6
    rows = -(-len(entries) // cols)
    sheet = Image.new("RGB", (cols * cell, rows * (cell + label_h) + 90), "#f7efe4")
    draw = ImageDraw.Draw(sheet)
    try:
        font = ImageFont.truetype("DejaVuSans.ttf", 17)
        big = ImageFont.truetype("DejaVuSans-Bold.ttf", 34)
    except OSError:
        font = big = ImageFont.load_default()
    draw.text((24, 26), f"Noodle character sheet - {len(entries)} poses", fill="#4b3a33", font=big)
    for n, (label, path) in enumerate(entries):
        x, y = (n % cols) * cell, (n // cols) * (cell + label_h) + 90
        draw.rounded_rectangle((x + 8, y + 8, x + cell - 8, y + cell - 8), 18, fill="#fffaf3", outline="#e3d4c2", width=2)
        im = Image.open(ROOT / "app" / path).convert("RGBA")
        im.thumbnail((cell - 36, cell - 36), Image.LANCZOS)
        sheet.paste(im, (x + (cell - im.width) // 2, y + (cell - im.height) // 2), im)
        w = draw.textlength(label, font=font)
        draw.text((x + (cell - w) / 2, y + cell + 4), label, fill="#4b3a33", font=font)
    sheet.save(SHEET, optimize=True)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--sheet-only", action="store_true")
    ap.add_argument("--collar", nargs="*", default=[], metavar="NAME=#HEX",
                    help="also write collar-<name>/<id>.webp with the collar recolored")
    args = ap.parse_args()
    spec = json.loads(SPEC.read_text())
    colors = game_colors()
    OUT.mkdir(parents=True, exist_ok=True)
    manifest_path = OUT / "manifest.json"

    if args.sheet_only:
        manifest = json.loads(manifest_path.read_text())
    else:
        manifest = {"character": spec["character"], "anchor": "bottom-center", "assets": []}
        for asset in spec["assets"]:
            im = load_cutout(asset)
            if im is None:
                print("waiting for raw picture:", asset["id"])
                continue
            entry = {
                "id": asset["id"], "pose": asset["pose"], "expression": asset["expression"],
                "item": asset.get("item"), "hold": asset.get("hold", "mouth") if asset.get("item") else None,
                "file": save(im, f"{asset['id']}.webp"), "width": im.width, "height": im.height,
                "displayHeight": asset.get("displayHeight", 1.0),
            }
            for spec_c in args.collar:
                name, hx = spec_c.split("=")
                (OUT / f"collar-{name}").mkdir(exist_ok=True)
                entry.setdefault("collars", {})[name] = save(recolor(im, hx, **COLLAR), f"collar-{name}/{asset['id']}.webp")
            entry["anchors"], cmask = anchors(im, asset)
            if cmask is not None:
                (OUT / "collar").mkdir(exist_ok=True)
                entry["collarLayer"] = save(collar_layer(im, cmask), f"collar/{asset['id']}.webp")
            if asset.get("recolor"):
                entry["variants"] = {c: save(recolor(im, h), f"{asset['id']}-{c}.webp") for c, h in colors.items()}
            manifest["assets"].append(entry)
            print("packed", asset["id"])
        manifest_path.write_text(json.dumps(manifest, indent=2) + "\n")

    entries = [(a["id"].removeprefix("noodle-"), a["file"]) for a in manifest["assets"]]
    contact_sheet(entries)
    print(f"{len(entries)} sprites, sheet at {SHEET.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
