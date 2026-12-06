#!/usr/bin/env python3
"""Generate raw Noodle pictures with Google's Gemini image model.

Each asset in art/noodle/spec.json is drawn from David's own Noodle
illustrations (the spec's "references"), so new poses stay on-model.
Raw pictures land in art/noodle/raw/<id>[-<n>].png on a white background;
scripts/art/process.py then cuts them out and packages them.

    GEMINI_API_KEY=... python3 scripts/art/generate.py            # missing only
    python3 scripts/art/generate.py --only noodle-sit-wink --takes 3
    python3 scripts/art/generate.py --all                          # redo all

Uses only the Python standard library (plus Pillow for the reference prep).
"""
import argparse
import base64
import io
import json
import os
import ssl
import sys
import time
import urllib.error
import urllib.request
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
SPEC = ROOT / "art/noodle/spec.json"
RAW = ROOT / "art/noodle/raw"
MODEL = os.environ.get("GEMINI_IMAGE_MODEL", "gemini-2.5-flash-image")
API = "https://generativelanguage.googleapis.com/v1beta/models/{}:generateContent"


def ssl_context():
    cafile = os.environ.get("SSL_CERT_FILE") or os.environ.get("REQUESTS_CA_BUNDLE")
    home_ca = Path.home() / ".ccr/ca-bundle.crt"
    if not cafile and home_ca.exists():
        cafile = str(home_ca)
    return ssl.create_default_context(cafile=cafile) if cafile else ssl.create_default_context()


def reference_part(path):
    """References are cutouts; flatten them onto white like the outputs."""
    im = Image.open(ROOT / path).convert("RGBA")
    bg = Image.new("RGBA", im.size, (255, 255, 255, 255))
    bg.alpha_composite(im)
    buf = io.BytesIO()
    bg.convert("RGB").save(buf, "PNG")
    return {"inline_data": {"mime_type": "image/png", "data": base64.b64encode(buf.getvalue()).decode()}}


def build_prompt(spec, asset):
    return (
        "The attached pictures show the same cartoon dog, Noodle"
        + (" (the last ones show the toy and how she holds it). " if asset.get("references") else ". ")
        + f"Draw a NEW picture of her. {asset['prompt']}\n\n"
        f"Style: {spec['style']}\n\nFraming: {spec['framing']}"
    )


def call(key, parts, ctx):
    body = json.dumps({
        "contents": [{"parts": parts}],
        "generationConfig": {"responseModalities": ["IMAGE"], "imageConfig": {"aspectRatio": "1:1"}},
    }).encode()
    req = urllib.request.Request(
        API.format(MODEL), data=body, method="POST",
        headers={"Content-Type": "application/json", "x-goog-api-key": key},
    )
    with urllib.request.urlopen(req, context=ctx, timeout=180) as r:
        data = json.load(r)
    for cand in data.get("candidates", []):
        for part in cand.get("content", {}).get("parts", []):
            blob = part.get("inline_data") or part.get("inlineData")
            if blob:
                return base64.b64decode(blob["data"])
    raise RuntimeError(f"no image in response: {json.dumps(data)[:400]}")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--only", nargs="*", help="asset ids")
    ap.add_argument("--all", action="store_true", help="redo assets that already have a raw picture")
    ap.add_argument("--takes", type=int, default=1, help="pictures per asset, to pick the best")
    args = ap.parse_args()

    key = os.environ.get("GEMINI_API_KEY") or os.environ.get("GOOGLE_API_KEY")
    if not key:
        sys.exit("Set GEMINI_API_KEY first.")
    spec = json.loads(SPEC.read_text())
    refs = [reference_part(p) for p in spec["references"]]
    ctx = ssl_context()
    RAW.mkdir(parents=True, exist_ok=True)

    todo = [a for a in spec["assets"] if not a.get("existing")]
    if args.only:
        todo = [a for a in spec["assets"] if a["id"] in args.only]
    for asset in todo:
        for n in range(1, args.takes + 1):
            out = RAW / (f"{asset['id']}.png" if n == 1 else f"{asset['id']}-{n}.png")
            if out.exists() and not (args.all or args.only):
                continue
            for attempt in range(4):
                try:
                    # An asset can bring its own references, such as the toy she holds.
                    extra = [reference_part(r) for r in asset.get("references", [])]
                    png = call(key, refs + extra + [{"text": build_prompt(spec, asset)}], ctx)
                    out.write_bytes(png)
                    print("drew", out.relative_to(ROOT), flush=True)
                    break
                except (urllib.error.HTTPError, urllib.error.URLError, RuntimeError, TimeoutError) as e:
                    detail = e.read().decode()[:300] if isinstance(e, urllib.error.HTTPError) else str(e)
                    print(f"  {asset['id']} attempt {attempt + 1}: {detail}", file=sys.stderr, flush=True)
                    if isinstance(e, urllib.error.HTTPError) and e.code in (400, 401, 403):
                        sys.exit(1)
                    time.sleep(5 * 2 ** attempt)


if __name__ == "__main__":
    main()
