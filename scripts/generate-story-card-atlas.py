#!/usr/bin/env python3
"""Build the story-card glyph atlas from Newsreader and Plus Jakarta Sans."""

from __future__ import annotations

import json
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
FONT_DIR = Path("/tmp/bloomly-fonts")
OUT_PNG = ROOT / "public/og/story-card-atlas.png"
OUT_JS = ROOT / "functions/lib/story-card-atlas.js"

CHARS = (
    " !\"#$%&'()*+,-./0123456789:;<=>?@"
    "ABCDEFGHIJKLMNOPQRSTUVWXYZ[\\]^_`"
    "abcdefghijklmnopqrstuvwxyz{|}~"
    "’‘“”—–…·•"
    "áàâäãåéèêëíìîïóòôöõúùûüñç"
    "ÁÀÂÄÃÅÉÈÊËÍÌÎÏÓÒÔÖÕÚÙÛÜÑÇ"
)

FONTS = [
    ("masthead", FONT_DIR / "Newsreader.ttf", 22, 500, 22),
    ("title", FONT_DIR / "Newsreader.ttf", 52, 500, 52),
    ("titleLarge", FONT_DIR / "Newsreader.ttf", 64, 500, 64),
    ("dek", FONT_DIR / "Newsreader-Italic.ttf", 22, 400, 22),
    ("quote", FONT_DIR / "Newsreader-Italic.ttf", 36, 400, 36),
    ("kicker", FONT_DIR / "PlusJakartaSans.ttf", 14, 600, None),
    ("byline", FONT_DIR / "PlusJakartaSans.ttf", 16, 500, None),
    ("credit", FONT_DIR / "PlusJakartaSans.ttf", 13, 400, None),
    ("url", FONT_DIR / "PlusJakartaSans.ttf", 14, 500, None),
    ("portraitKicker", FONT_DIR / "PlusJakartaSans.ttf", 15, 600, None),
    ("portraitByline", FONT_DIR / "PlusJakartaSans.ttf", 20, 500, None),
    ("portraitUrl", FONT_DIR / "PlusJakartaSans.ttf", 16, 500, None),
]


def load_font(path: Path, size: int, weight: int, opsz: int | None) -> ImageFont.FreeTypeFont:
    font = ImageFont.truetype(str(path), size)
    axes = font.get_variation_axes()
    values = []
    for axis in axes:
        name = axis["name"]
        if name == b"Weight":
            values.append(weight)
        elif name == b"Optical Size":
            values.append(opsz if opsz is not None else axis["default"])
        else:
            values.append(axis["default"])
    if values:
        font.set_variation_by_axes(values)
    return font


def render_glyph(font: ImageFont.FreeTypeFont, ch: str, size: int) -> dict:
    canvas = Image.new("RGBA", (size * 4, size * 4), (0, 0, 0, 0))
    draw = ImageDraw.Draw(canvas)
    origin_x = size
    origin_y = size * 2
    draw.text((origin_x, origin_y), ch, font=font, fill=(255, 255, 255, 255), anchor="ls")
    bbox = canvas.getbbox()
    adv = float(font.getlength(ch))
    if not bbox:
        return {"image": None, "w": 0, "h": 0, "adv": adv, "bx": 0, "by": 0}
    crop = canvas.crop(bbox)
    return {
        "image": crop,
        "w": crop.width,
        "h": crop.height,
        "adv": adv,
        "bx": bbox[0] - origin_x,
        "by": bbox[1] - origin_y,
    }


def pack(glyphs: list[tuple[str, str, dict]], atlas_w: int = 2048) -> tuple[Image.Image, dict]:
    x = 2
    y = 2
    row_h = 0
    placed = []
    for font_key, ch, glyph in glyphs:
        w = max(1, glyph["w"])
        h = max(1, glyph["h"])
        if x + w + 2 > atlas_w:
            x = 2
            y += row_h + 2
            row_h = 0
        placed.append((font_key, ch, glyph, x, y))
        x += w + 2
        row_h = max(row_h, h)
    atlas_h = y + row_h + 2
    atlas = Image.new("RGBA", (atlas_w, atlas_h), (0, 0, 0, 0))
    metrics: dict[str, dict] = {}
    for font_key, ch, glyph, gx, gy in placed:
        if glyph["image"] is not None:
            atlas.paste(glyph["image"], (gx, gy), glyph["image"])
        metrics.setdefault(font_key, {})[ch] = {
            "x": gx,
            "y": gy,
            "w": glyph["w"],
            "h": glyph["h"],
            "adv": glyph["adv"],
            "bx": glyph["bx"],
            "by": glyph["by"],
        }
    return atlas, metrics


def main() -> None:
    rendered = []
    sizes = {}
    for key, path, size, weight, opsz in FONTS:
        font = load_font(path, size, weight, opsz)
        sizes[key] = size
        for ch in CHARS:
            rendered.append((key, ch, render_glyph(font, ch, size)))
    atlas, metrics = pack(rendered)
    OUT_PNG.parent.mkdir(parents=True, exist_ok=True)
    atlas.save(OUT_PNG, "PNG")
    payload = {
        "width": atlas.width,
        "height": atlas.height,
        "fonts": {key: {"size": sizes[key], "glyphs": metrics[key]} for key, *_ in FONTS},
    }
    OUT_JS.write_text(
        "/** Glyph atlas metrics for Bloomly story share cards. */\n"
        "export const STORY_CARD_ATLAS = "
        + json.dumps(payload, ensure_ascii=False, separators=(",", ":"))
        + ";\n",
        encoding="utf-8",
    )
    print(f"wrote {OUT_PNG} {atlas.width}x{atlas.height}")
    print(f"wrote {OUT_JS} {OUT_JS.stat().st_size} bytes")


if __name__ == "__main__":
    main()
