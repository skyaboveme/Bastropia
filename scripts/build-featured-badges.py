#!/usr/bin/env python3
"""Build the Featured on Bastropia badge SVGs.

Text is converted to outlines from the site fonts in public/fonts so the
badges render the same on every site. The mark is cropped from the existing
transparent logo in public/brand/logo-trim.png.

PNG copies are written by scripts/render-featured-badges.mjs.
"""

from __future__ import annotations

import base64
import io
from pathlib import Path

from fontTools.misc.transform import Transform
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.ttLib import TTFont
from PIL import Image

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / "public" / "badge"
FONTS = ROOT / "public" / "fonts"
LOGO = ROOT / "public" / "brand" / "logo-trim.png"

PINE = "#17604a"
PINE_DEEP = "#10281f"
INK = "#141a17"
PAPER = "#fbfaf6"
LINE = "#d9d4c6"
RIVER = "#17b7d4"
RIVER_DEEP = "#0a7590"
CREAM = "#f4efe6"


def load_font(name: str) -> TTFont:
    return TTFont(FONTS / name)


def text_width(font: TTFont, text: str, size: float, tracking: float = 0) -> float:
    glyph_set = font.getGlyphSet()
    cmap = font.getBestCmap()
    units = font["head"].unitsPerEm
    scale = size / units
    width = 0.0
    for index, char in enumerate(text):
        name = cmap.get(ord(char))
        width += size * 0.5 if not name else glyph_set[name].width * scale
        if index < len(text) - 1:
            width += tracking
    return width


def text_paths(font: TTFont, text: str, size: float, x: float, y: float, tracking: float = 0) -> list[str]:
    glyph_set = font.getGlyphSet()
    cmap = font.getBestCmap()
    units = font["head"].unitsPerEm
    scale = size / units
    paths: list[str] = []
    cursor = x
    for char in text:
        name = cmap.get(ord(char))
        if not name:
            cursor += size * 0.5 + tracking
            continue
        glyph = glyph_set[name]
        pen = SVGPathPen(glyph_set)
        glyph.draw(TransformPen(pen, Transform(scale, 0, 0, -scale, cursor, y)))
        commands = pen.getCommands()
        if commands:
            paths.append(commands)
        cursor += glyph.width * scale + tracking
    return paths


def path_group(paths: list[str], fill: str) -> str:
    return "".join(f'<path fill="{fill}" d="{d}"/>' for d in paths)


def crop_mark() -> Image.Image:
    image = Image.open(LOGO).convert("RGBA")
    width, height = image.size
    pixels = image.load()
    min_x, min_y, max_x, max_y = width, height, 0, 0
    for y in range(min(height, 710)):
        for x in range(width):
            if pixels[x, y][3] > 20:
                min_x = min(min_x, x)
                min_y = min(min_y, y)
                max_x = max(max_x, x)
                max_y = max(max_y, y)
    pad = 8
    box = (
        max(0, min_x - pad),
        max(0, min_y - pad),
        min(width, max_x + 1 + pad),
        min(height, max_y + 1 + pad),
    )
    return image.crop(box)


def mark_data_uri(mark: Image.Image, pixel_height: int) -> str:
    ratio = mark.width / mark.height
    pixel_width = max(1, round(pixel_height * ratio))
    resized = mark.resize((pixel_width, pixel_height), Image.Resampling.LANCZOS)
    paletted = resized.quantize(colors=64, method=Image.Quantize.FASTOCTREE)
    buffer = io.BytesIO()
    paletted.save(buffer, format="PNG", optimize=True)
    encoded = base64.b64encode(buffer.getvalue()).decode("ascii")
    return f"data:image/png;base64,{encoded}"


def svg_document(width: int, height: int, body: str) -> str:
    return (
        f'<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" '
        f'width="{width}" height="{height}" viewBox="0 0 {width} {height}" role="img" '
        f'aria-label="Featured on Bastropia">\n'
        f"  <title>Featured on Bastropia</title>\n"
        f"{body}"
        f"</svg>\n"
    )


def wide_badge(
    mark_uri: str,
    mark_w: float,
    mark_h: float,
    dark: bool,
    kicker_font: TTFont,
    title_font: TTFont,
    url_font: TTFont,
) -> str:
    width, height = 240, 80
    bg = PINE_DEEP if dark else PAPER
    border = "#1d3d32" if dark else LINE
    kicker_fill = CREAM if dark else PINE
    title_fill = CREAM if dark else INK
    url_fill = RIVER if dark else RIVER_DEEP
    mark_draw_h = 62.0
    mark_draw_w = mark_draw_h * (mark_w / mark_h)
    mark_x = 10.0
    mark_y = (height - mark_draw_h) / 2
    text_x = mark_x + mark_draw_w + 10
    body = (
        f'  <rect x="0.75" y="0.75" width="{width - 1.5}" height="{height - 1.5}" rx="10" fill="{bg}" stroke="{border}" stroke-width="1.5"/>\n'
        f'  <image href="{mark_uri}" xlink:href="{mark_uri}" x="{mark_x:.2f}" y="{mark_y:.2f}" '
        f'width="{mark_draw_w:.2f}" height="{mark_draw_h:.2f}" preserveAspectRatio="xMidYMid meet"/>\n'
        f"  {path_group(text_paths(kicker_font, 'FEATURED ON', 9.5, text_x, 26, tracking=1.15), kicker_fill)}\n"
        f"  {path_group(text_paths(title_font, 'Bastropia', 22, text_x, 50, tracking=0.1), title_fill)}\n"
        f"  {path_group(text_paths(url_font, 'bastropia.com', 11, text_x, 66, tracking=0.2), url_fill)}\n"
    )
    return svg_document(width, height, body)


def square_badge(
    mark_uri: str,
    mark_w: float,
    mark_h: float,
    dark: bool,
    kicker_font: TTFont,
    title_font: TTFont,
    url_font: TTFont,
) -> str:
    width, height = 125, 125
    bg = PINE_DEEP if dark else PAPER
    border = "#1d3d32" if dark else LINE
    kicker_fill = CREAM if dark else PINE
    title_fill = CREAM if dark else INK
    url_fill = RIVER if dark else RIVER_DEEP
    mark_draw_h = 56.0
    mark_draw_w = mark_draw_h * (mark_w / mark_h)
    mark_x = (width - mark_draw_w) / 2
    mark_y = 8.0
    kicker_text, title_text, url_text = "FEATURED ON", "Bastropia", "bastropia.com"
    kicker_size, title_size, url_size = 8.4, 16.5, 9.2
    kicker_w = text_width(kicker_font, kicker_text, kicker_size, tracking=0.9)
    title_w = text_width(title_font, title_text, title_size, tracking=0.05)
    url_w = text_width(url_font, url_text, url_size, tracking=0.15)
    body = (
        f'  <rect x="0.75" y="0.75" width="{width - 1.5}" height="{height - 1.5}" rx="12" fill="{bg}" stroke="{border}" stroke-width="1.5"/>\n'
        f'  <image href="{mark_uri}" xlink:href="{mark_uri}" x="{mark_x:.2f}" y="{mark_y:.2f}" '
        f'width="{mark_draw_w:.2f}" height="{mark_draw_h:.2f}" preserveAspectRatio="xMidYMid meet"/>\n'
        f"  {path_group(text_paths(kicker_font, kicker_text, kicker_size, (width - kicker_w) / 2, 81, tracking=0.9), kicker_fill)}\n"
        f"  {path_group(text_paths(title_font, title_text, title_size, (width - title_w) / 2, 100, tracking=0.05), title_fill)}\n"
        f"  {path_group(text_paths(url_font, url_text, url_size, (width - url_w) / 2, 114.5, tracking=0.15), url_fill)}\n"
    )
    return svg_document(width, height, body)


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    kicker_font = load_font("outfit-600-latin.woff2")
    url_font = load_font("outfit-500-latin.woff2")
    title_font = load_font("fraunces-700-latin.woff2")
    mark = crop_mark()
    wide_uri = mark_data_uri(mark, 186)
    square_uri = mark_data_uri(mark, 168)
    badges = {
        "featured-on-bastropia.svg": wide_badge(wide_uri, mark.width, mark.height, False, kicker_font, title_font, url_font),
        "featured-on-bastropia-dark.svg": wide_badge(wide_uri, mark.width, mark.height, True, kicker_font, title_font, url_font),
        "featured-on-bastropia-square.svg": square_badge(square_uri, mark.width, mark.height, False, kicker_font, title_font, url_font),
        "featured-on-bastropia-square-dark.svg": square_badge(square_uri, mark.width, mark.height, True, kicker_font, title_font, url_font),
    }
    for name, svg in badges.items():
        path = OUT / name
        path.write_text(svg, encoding="utf-8")
        print(f"wrote {path.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
