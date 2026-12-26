#!/usr/bin/env python3
"""Pack Nano Banana 3 generated sprite sheets into clean, transparent WebP flipbooks.

Supports:
1. --mode grid: uniform CxR grid, chroma-keys near-white (or --bg black/magenta) background
   using edge flood-fill so bright internal highlights stay completely opaque!
2. --mode bg: full-bleed scenic arena background or UI texture resized & saved as sharp WebP.
3. --mode single: single isolated prop/emblem cropped to content, padded, centered & alpha-clean.
"""
import argparse
from collections import deque
from pathlib import Path
from PIL import Image


def is_bg_pixel(r, g, b, mode, tol):
    if mode == "white":
        # Pure/near-white background without killing warm golden/cyan glows inside subjects
        return r >= 255 - tol and g >= 255 - tol and b >= 255 - tol
    if mode == "black":
        return r <= tol and g <= tol and b <= tol
    if mode == "magenta":
        return r >= 255 - tol and b >= 255 - tol and g <= tol * 1.3
    return False


def flood_fill_transparent(img, bg_mode="white", tol=30, feather=18):
    """Remove only background connected to image borders, preserving white-hot cores."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()

    visited = bytearray(w * h)
    q = deque()

    def seed(x, y):
        idx = y * w + x
        if visited[idx]:
            return
        r, g, b, a = px[x, y]
        if a == 0 or is_bg_pixel(r, g, b, bg_mode, tol):
            visited[idx] = 1
            q.append((x, y))

    for x in range(w):
        seed(x, 0)
        seed(x, h - 1)
    for y in range(h):
        seed(0, y)
        seed(w - 1, y)

    while q:
        cx, cy = q.popleft()
        px[cx, cy] = (0, 0, 0, 0)
        for nx, ny in ((cx - 1, cy), (cx + 1, cy), (cx, cy - 1), (cx, cy + 1)):
            if 0 <= nx < w and 0 <= ny < h:
                idx = ny * w + nx
                if not visited[idx]:
                    r, g, b, a = px[nx, ny]
                    if is_bg_pixel(r, g, b, bg_mode, tol):
                        visited[idx] = 1
                        q.append((nx, ny))

    # Soft fringe removal on pixels adjacent to transparent border (prevents white/black halos)
    if feather > 0:
        to_soften = []
        for y in range(h):
            for x in range(w):
                r, g, b, a = px[x, y]
                if a == 0:
                    continue
                adj_clear = False
                for nx, ny in ((x - 1, y), (x + 1, y), (x, y - 1), (x, y + 1)):
                    if 0 <= nx < w and 0 <= ny < h and px[nx, ny][3] == 0:
                        adj_clear = True
                        break
                if not adj_clear:
                    continue
                if bg_mode == "white":
                    lum = (r + g + b) / 3.0
                    sat = max(r, g, b) - min(r, g, b)
                    if lum > 255 - tol - feather * 2 and sat < 38:
                        new_a = int(max(0, min(255, (255 - lum) * 255 / max(1, tol + feather * 2))))
                        to_soften.append((x, y, r, g, b, new_a))
                elif bg_mode == "black":
                    lum = max(r, g, b)
                    if lum < tol + feather * 2:
                        new_a = int(max(0, min(255, lum * 255 / max(1, tol + feather * 2))))
                        to_soften.append((x, y, r, g, b, new_a))
        for x, y, r, g, b, new_a in to_soften:
            px[x, y] = (r, g, b, new_a)

    # Also knock out small isolated enclosed white pockets? Optional pass skipped to preserve hot cores.
    return rgba


def knock_out_background_aggressive(img, bg_mode="white", tol=24):
    """Also remove interior bright-flat background holes for sprites with rings/gaps (e.g., sigils, dust)."""
    rgba = flood_fill_transparent(img, bg_mode=bg_mode, tol=tol, feather=22)
    if bg_mode != "white":
        return rgba
    w, h = rgba.size
    px = rgba.load()
    # Second pass: convert pure flat white pixels (very low saturation, lum >= 246)
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            sat = max(r, g, b) - min(r, g, b)
            if r >= 246 and g >= 246 and b >= 246 and sat <= 8:
                px[x, y] = (0, 0, 0, 0)
            elif r >= 232 and g >= 232 and b >= 232 and sat <= 12:
                # Feather nearly-white fringes
                lum = (r + g + b) / 3.0
                alpha = int(max(0, min(a, (248 - lum) * 255 / 20)))
                px[x, y] = (r, g, b, alpha)
    return rgba


def unmultiply_white_soft(img, floor_lum=248):
    """Smoothly un-multiply near-white background for smoke, embers, and soft glows."""
    rgba = img.convert("RGBA")
    w, h = rgba.size
    px = rgba.load()
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a == 0:
                continue
            dist_w = max(255 - r, 255 - g, 255 - b)
            sat = max(r, g, b) - min(r, g, b)
            if r >= floor_lum and g >= floor_lum and b >= floor_lum:
                px[x, y] = (0, 0, 0, 0)
            elif dist_w < 90 and sat < 65:
                alpha = int(max(0, min(255, (dist_w / 90.0) ** 1.15 * 255)))
                if alpha <= 4:
                    px[x, y] = (0, 0, 0, 0)
                else:
                    af = alpha / 255.0
                    nr = int(max(0, min(255, (r - 255 * (1 - af)) / af)))
                    ng = int(max(0, min(255, (g - 255 * (1 - af)) / af)))
                    nb = int(max(0, min(255, (b - 255 * (1 - af)) / af)))
                    px[x, y] = (nr, ng, nb, alpha)
    return rgba


def trim_and_fit(cell_img, out_size, pad_frac=0.06, center_bbox=True):
    """Center sprite content neatly inside a square out_size x out_size canvas."""
    target_w, target_h = out_size if isinstance(out_size, tuple) else (out_size, out_size)
    if center_bbox:
        bbox = cell_img.getbbox()
        if not bbox:
            return Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
        cropped = cell_img.crop(bbox)
    else:
        cropped = cell_img
    cw, ch = cropped.size
    usable_w = int(target_w * (1 - pad_frac * 2))
    usable_h = int(target_h * (1 - pad_frac * 2))
    scale = min(usable_w / max(1, cw), usable_h / max(1, ch))
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))
    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new("RGBA", (target_w, target_h), (0, 0, 0, 0))
    canvas.paste(resized, ((target_w - nw) // 2, (target_h - nh) // 2), resized)
    return canvas


def pack_grid(src_path, out_path, cols, rows, cell_size=192, bg_mode="white", tol=28,
              aggressive=False, preserve_cell_pos=False, quality=88):
    src = Image.open(src_path).convert("RGBA")
    sw, sh = src.size
    cw = sw / cols
    ch = sh / rows
    sheet = Image.new("RGBA", (cols * cell_size, rows * cell_size), (0, 0, 0, 0))

    for r in range(rows):
        for c in range(cols):
            box = (int(round(c * cw)), int(round(r * ch)), int(round((c + 1) * cw)), int(round((r + 1) * ch)))
            cell = src.crop(box)
            if bg_mode == "white-soft":
                clean = unmultiply_white_soft(cell)
            else:
                clean = knock_out_background_aggressive(cell, bg_mode, tol) if aggressive else flood_fill_transparent(cell, bg_mode, tol)
            fitted = trim_and_fit(clean, cell_size, pad_frac=0.05, center_bbox=not preserve_cell_pos)
            sheet.paste(fitted, (c * cell_size, r * cell_size), fitted)

    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, "WEBP", quality=quality, method=4)
    print(f"Saved grid {cols}x{rows} ({sheet.size[0]}x{sheet.size[1]}) -> {out_path} ({Path(out_path).stat().st_size // 1024} KB)")


def pack_bg(src_path, out_path, width=1600, height=1200, quality=84):
    src = Image.open(src_path).convert("RGB")
    sw, sh = src.size
    target_ratio = width / height
    src_ratio = sw / sh
    if src_ratio > target_ratio:
        nw = int(sh * target_ratio)
        left = (sw - nw) // 2
        src = src.crop((left, 0, left + nw, sh))
    elif src_ratio < target_ratio:
        nh = int(sw / target_ratio)
        top = (sh - nh) // 2
        src = src.crop((0, top, sw, top + nh))
    out = src.resize((width, height), Image.Resampling.LANCZOS)
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    out.save(out_path, "WEBP", quality=quality, method=4)
    print(f"Saved bg ({width}x{height}) -> {out_path} ({Path(out_path).stat().st_size // 1024} KB)")


def pack_single(src_path, out_path, size=256, bg_mode="white", tol=28, aggressive=False, quality=88):
    src = Image.open(src_path).convert("RGBA")
    if bg_mode == "white-soft":
        clean = unmultiply_white_soft(src)
    else:
        clean = knock_out_background_aggressive(src, bg_mode, tol) if aggressive else flood_fill_transparent(src, bg_mode, tol)
    fitted = trim_and_fit(clean, size, pad_frac=0.05, center_bbox=True)
    Path(out_path).parent.mkdir(parents=True, exist_ok=True)
    fitted.save(out_path, "WEBP", quality=quality, method=4)
    print(f"Saved single ({size}x{size}) -> {out_path} ({Path(out_path).stat().st_size // 1024} KB)")


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--mode", choices=["grid", "bg", "single"], required=True)
    p.add_argument("--src", required=True)
    p.add_argument("--out", required=True)
    p.add_argument("--cols", type=int, default=4)
    p.add_argument("--rows", type=int, default=2)
    p.add_argument("--cell", type=int, default=192)
    p.add_argument("--width", type=int, default=1600)
    p.add_argument("--height", type=int, default=1200)
    p.add_argument("--bg", choices=["white", "white-soft", "black", "magenta"], default="white")
    p.add_argument("--tol", type=int, default=28)
    p.add_argument("--aggressive", action="store_true")
    p.add_argument("--preserve-pos", action="store_true")
    p.add_argument("--quality", type=int, default=86)
    args = p.parse_args()

    if args.mode == "grid":
        pack_grid(args.src, args.out, args.cols, args.rows, args.cell, args.bg, args.tol, args.aggressive, args.preserve_pos, args.quality)
    elif args.mode == "bg":
        pack_bg(args.src, args.out, args.width, args.height, args.quality)
    else:
        pack_single(args.src, args.out, args.cell, args.bg, args.tol, args.aggressive, args.quality)


if __name__ == "__main__":
    main()
