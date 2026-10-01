#!/usr/bin/env python3
"""
Generate every Ekatostore logo / favicon file from the mark's exact geometry
(src/features/home/components/logo.tsx: a spine and three bars on a 24-unit grid).

    python scripts/generate-brand-assets.py

Writes public/brand/* (SVG, PNG, JPG for any use) and the files Next.js turns
into <link> tags automatically: src/app/favicon.ico, src/app/icon.svg and
src/app/apple-icon.png. Rasters are drawn at 8x and downsampled for clean edges.
Needs Pillow (pip install pillow).
"""
from pathlib import Path

from PIL import Image, ImageDraw

MARIGOLD = "#f2b233"
HARBOUR = "#0f1c33"
ROOT = Path(__file__).resolve().parent.parent
BRAND = ROOT / "public" / "brand"
APP = ROOT / "src" / "app"

# The mark: (x, y, w, h) on a 24-unit grid, corner radius 1.25 units. The "E"
# spans x 3..21 and y 3..21 (18 units square).
BARS = [(3, 3, 4.5, 18), (3, 3, 18, 4.5), (3, 9.75, 14, 4.5), (3, 16.5, 10, 4.5)]
BAR_RADIUS = 1.25


def mark_svg_rects(fill: str, scale: float, ox: float, oy: float) -> str:
    return "".join(
        f'<rect x="{ox + (x - 3) * scale:.3f}" y="{oy + (y - 3) * scale:.3f}" width="{w * scale:.3f}" '
        f'height="{h * scale:.3f}" rx="{BAR_RADIUS * scale:.3f}" fill="{fill}"/>'
        for x, y, w, h in BARS
    )


def svg_tile(size=512, e_share=0.58, radius_share=0.22) -> str:
    """Marigold E on a harbour-navy rounded tile - the app icon / favicon."""
    e = size * e_share
    scale = e / 18
    off = (size - e) / 2
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {size} {size}" role="img" aria-label="Ekatostore">'
            f'<title>Ekatostore</title>'
            f'<rect width="{size}" height="{size}" rx="{size * radius_share:.1f}" fill="{HARBOUR}"/>'
            f"{mark_svg_rects(MARIGOLD, scale, off, off)}</svg>\n")


def svg_mark(fill: str) -> str:
    """The E alone on a transparent background (viewBox tight to the mark)."""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 18 18" role="img" aria-label="Ekatostore">'
            f'<title>Ekatostore</title>{mark_svg_rects(fill, 1, 0, 0)}</svg>\n')


def raster(size: int, *, tile: str, e_share: float, radius_share: float = 0.22, ss: int = 8) -> Image.Image:
    """tile: 'rounded' (transparent corners), 'square' (full-bleed, opaque)."""
    big = size * ss
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    if tile == "rounded":
        d.rounded_rectangle([0, 0, big - 1, big - 1], radius=round(big * radius_share), fill=HARBOUR)
    else:
        d.rectangle([0, 0, big, big], fill=HARBOUR)
    e = big * e_share
    scale = e / 18
    off = (big - e) / 2
    for x, y, w, h in BARS:
        x0 = off + (x - 3) * scale
        y0 = off + (y - 3) * scale
        d.rounded_rectangle([x0, y0, x0 + w * scale, y0 + h * scale], radius=BAR_RADIUS * scale, fill=MARIGOLD)
    return img.resize((size, size), Image.LANCZOS)


def hinted(size: int) -> Image.Image:
    """
    Pixel-perfect small icons (16, 32, 48): every straight edge of the E sits on
    a whole pixel (bars size/8 thick, gaps size/16), so the gaps stay crisp in a
    browser tab. Drawn at 8x on pixel-aligned coordinates, then downsampled, so
    only the rounded corners get smoothing.
    """
    assert size % 16 == 0, "hinting needs a multiple of 16"
    ss = 8
    big = size * ss
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    d.rounded_rectangle([0, 0, big - 1, big - 1], radius=round(big * 0.22), fill=HARBOUR)
    bar, gap = size // 8, size // 16
    x0 = y0 = size // 4
    half = size // 2
    widths = [half, round(half * 14 / 18), round(half * 10 / 18)]
    r = bar * ss * BAR_RADIUS / 4.5          # the logo's corner ratio, in 8x pixels
    # spine (square ends: its corners are covered by the top and bottom bars)
    d.rectangle([x0 * ss, (y0 + bar // 2) * ss, (x0 + bar) * ss - 1, (y0 + 3 * bar + 2 * gap - bar // 2) * ss - 1], fill=MARIGOLD)
    for i, w in enumerate(widths):
        y = y0 + i * (bar + gap)
        d.rounded_rectangle([x0 * ss, y * ss, (x0 + w) * ss - 1, (y + bar) * ss - 1], radius=r, fill=MARIGOLD)
    # BOX = plain area averaging: aligned edges stay perfectly sharp (Lanczos would soften them).
    return img.resize((size, size), Image.BOX)


def main() -> None:
    BRAND.mkdir(parents=True, exist_ok=True)
    (BRAND / "ekatostore-icon.svg").write_text(svg_tile(), encoding="utf-8")
    (BRAND / "ekatostore-mark.svg").write_text(svg_mark(MARIGOLD), encoding="utf-8")
    (BRAND / "ekatostore-mark-navy.svg").write_text(svg_mark(HARBOUR), encoding="utf-8")
    (APP / "icon.svg").write_text(svg_tile(), encoding="utf-8")

    # Favicon-style tiles: multiples of 48px (Google's favicon rule), transparent corners.
    hinted(48).save(BRAND / "ekatostore-icon-48.png", optimize=True)
    for size in (96, 144, 192, 512, 1024):
        raster(size, tile="rounded", e_share=0.58).save(BRAND / f"ekatostore-icon-{size}.png", optimize=True)

    # JPG can't be transparent: full-bleed navy squares.
    for size in (512, 1024):
        raster(size, tile="square", e_share=0.52).convert("RGB").save(
            BRAND / f"ekatostore-logo-{size}.jpg", quality=95, subsampling=0, optimize=True)
    # Organization logo for search engines (≥ 112px, square, opaque).
    raster(512, tile="square", e_share=0.52).convert("RGB").save(BRAND / "ekatostore-logo-512.png", optimize=True)
    # Android "maskable" icon: the E inside the central safe zone, since launchers crop to a circle.
    raster(512, tile="square", e_share=0.44).save(BRAND / "ekatostore-maskable-512.png", optimize=True)

    # Files Next.js links automatically.
    raster(180, tile="square", e_share=0.54).convert("RGB").save(APP / "apple-icon.png", optimize=True)  # iOS rounds it
    # favicon.ico: the three tab sizes, each pixel-hinted.
    frames = [hinted(n) for n in (16, 32, 48)]
    frames[-1].save(APP / "favicon.ico", format="ICO", sizes=[(16, 16), (32, 32), (48, 48)], append_images=frames[:-1])

    for f in sorted([*BRAND.iterdir(), APP / "favicon.ico", APP / "icon.svg", APP / "apple-icon.png"]):
        print(f"{f.relative_to(ROOT)}  ({f.stat().st_size:,} bytes)")


if __name__ == "__main__":
    main()
