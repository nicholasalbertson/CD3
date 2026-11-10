#!/usr/bin/env python3
"""Original environment textures for Ashlantern.

Painted here from shapes: blocks, planks, blades, facets, veins.
No photo, no noise field, no outside image is read.
"""
from __future__ import annotations

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "app" / "assets" / "tiles" / "crafted"
S = 128


def chunk(tag: bytes, data: bytes) -> bytes:
    return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)


def write_png(path: Path, w: int, h: int, pixels: list[tuple[int, int, int, int]]) -> None:
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            r, g, b, a = pixels[y * w + x]
            raw.extend((r, g, b, a))
    ihdr = struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", ihdr) + chunk(b"IDAT", zlib.compress(bytes(raw), 9)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


def clamp(v: int) -> int:
    return 0 if v < 0 else 255 if v > 255 else v


def px(r: int, g: int, b: int, a: int = 255) -> tuple[int, int, int, int]:
    return (clamp(r), clamp(g), clamp(b), clamp(a))


def fill(color: tuple[int, int, int, int]) -> list[tuple[int, int, int, int]]:
    return [color] * (S * S)


def setp(img, x, y, color) -> None:
    if 0 <= x < S and 0 <= y < S:
        img[y * S + x] = color


def height_to_normal(height: list[float]) -> list[tuple[int, int, int, int]]:
    out = []
    for y in range(S):
        for x in range(S):
            hL = height[y * S + (x - 1) % S]
            hR = height[y * S + (x + 1) % S]
            hU = height[((y - 1) % S) * S + x]
            hD = height[((y + 1) % S) * S + x]
            nx = (hL - hR) * 2.2
            ny = (hU - hD) * 2.2
            nz = 1.0
            length = max(0.001, (nx * nx + ny * ny + nz * nz) ** 0.5)
            out.append(px(int((nx / length * 0.5 + 0.5) * 255), int((ny / length * 0.5 + 0.5) * 255), int((nz / length * 0.5 + 0.5) * 255)))
    return out


def stone(base, mortar, cols, rows) -> tuple[list, list[float]]:
    img = fill(mortar)
    height = [0.2] * (S * S)
    bw = S // cols
    bh = S // rows
    gap = 5
    for by in range(rows):
        for bx in range(cols):
            shift = (bh // 2) if bx % 2 else 0
            tint = ((bx * 3 + by * 5) % 7) - 3
            block = px(base[0] + tint * 10, base[1] + tint * 7, base[2] + tint * 5)
            edge = px(base[0] - 28, base[1] - 24, base[2] - 18)
            for y in range(gap, bh - 1):
                for x in range(gap, bw - 1):
                    yy = (by * bh + y + shift) % S
                    xx = (bx * bw + x) % S
                    color = edge if y < gap + 3 or x < gap + 3 else block
                    setp(img, xx, yy, color)
                    height[yy * S + xx] = 0.55 if color == edge else 0.95
    return img, height


def planks() -> tuple[list, list[float]]:
    img = fill(px(92, 58, 32))
    height = [0.5] * (S * S)
    bands = 5
    bh = S // bands
    for b in range(bands):
        tone = px(118 - b * 8, 74 - b * 4, 38)
        y0 = b * bh
        for y in range(y0 + 2, y0 + bh - 2):
            for x in range(S):
                wave = int(3 * __import__("math").sin(x * 0.18 + b))
                setp(img, x, y, px(tone[0] + wave, tone[1] + wave // 2, tone[2]))
                height[y * S + x] = 0.75
        # seam
        for x in range(S):
            setp(img, x, y0, px(48, 28, 16))
            height[y0 * S + x] = 0.2
    # One knot.
    cx, cy = 40, 70
    for y in range(-6, 7):
        for x in range(-8, 9):
            if x * x / 64 + y * y / 36 <= 1:
                setp(img, cx + x, cy + y, px(64, 36, 18))
                height[(cy + y) * S + (cx + x)] = 0.4
    return img, height


def dirt() -> tuple[list, list[float]]:
    img = fill(px(122, 86, 48))
    height = [0.55] * (S * S)
    patches = [(30, 40, 22, px(98, 66, 34), 0.35), (80, 30, 16, px(146, 108, 62), 0.75), (70, 90, 26, px(90, 58, 30), 0.3), (24, 96, 12, px(150, 112, 64), 0.8)]
    for cx, cy, rad, color, h in patches:
        for y in range(cy - rad, cy + rad):
            for x in range(cx - rad, cx + rad):
                if (x - cx) ** 2 + (y - cy) ** 2 <= rad * rad:
                    setp(img, x, y, color)
                    if 0 <= x < S and 0 <= y < S:
                        height[y * S + x] = h
    return img, height


def grass() -> tuple[list, list[float]]:
    img = fill(px(70, 118, 46))
    height = [0.45] * (S * S)
    colors = [px(42, 86, 28), px(96, 150, 58), px(58, 108, 36), px(120, 168, 72)]
    for row in range(0, S, 6):
        for col in range(0, S, 5):
            color = colors[(row // 6 + col // 5) % len(colors)]
            for i in range(10):
                x = col % S
                y = (row + i) % S
                setp(img, x, y, color)
                height[y * S + x] = 0.9
    return img, height


def crystal() -> tuple[list, list[float]]:
    img = fill(px(126, 164, 196))
    height = [0.45] * (S * S)
    facets = []
    step = 32
    for gy in range(0, S, step):
        for gx in range(0, S, step):
            facets.append(((gx, gy), (gx + step, gy), (gx + step // 2, gy + step), px(176, 210, 230), 0.9))
            facets.append(((gx, gy + step), (gx + step, gy + step), (gx + step // 2, gy), px(96, 140, 180), 0.35))
    for (ax, ay), (bx, by), (cx, cy), color, h in facets:
        for y in range(S):
            for x in range(S):
                # Barycentric inclusion.
                d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
                if d == 0:
                    continue
                wa = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d
                wb = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d
                wc = 1 - wa - wb
                if wa >= 0 and wb >= 0 and wc >= 0:
                    setp(img, x, y, color)
                    height[y * S + x] = h
    return img, height


def lava() -> tuple[list, list[float]]:
    img = fill(px(36, 22, 20))
    height = [0.75] * (S * S)
    veins = []
    for start in range(8, S, 36):
        veins.append([(start, 4), ((start + 22) % S, 48), (start, 96), ((start + 14) % S, 124)])
    for vein in veins:
        for i in range(len(vein) - 1):
            x0, y0 = vein[i]
            x1, y1 = vein[i + 1]
            steps = max(abs(x1 - x0), abs(y1 - y0), 1)
            for s in range(steps + 1):
                x = x0 + (x1 - x0) * s // steps
                y = y0 + (y1 - y0) * s // steps
                setp(img, x, y, px(220, 96, 32))
                if 0 <= x < S and 0 <= y < S:
                    height[y * S + x] = 0.3
    return img, height


def radial_card() -> list:
    img = [(0, 0, 0, 0)] * (S * S)
    c = (S - 1) / 2
    for y in range(S):
        for x in range(S):
            d = ((x - c) ** 2 + (y - c) ** 2) ** 0.5 / c
            a = int(max(0.0, 1.0 - d) ** 2 * 220)
            img[y * S + x] = (255, 255, 255, a)
    return img


def decal_crack() -> list:
    img = [(0, 0, 0, 0)] * (S * S)
    pts = [(10, 20), (40, 30), (55, 70), (90, 60), (110, 100)]
    for i in range(len(pts) - 1):
        x0, y0 = pts[i]
        x1, y1 = pts[i + 1]
        steps = max(abs(x1 - x0), abs(y1 - y0), 1)
        for s in range(steps + 1):
            x = x0 + (x1 - x0) * s // steps
            y = y0 + (y1 - y0) * s // steps
            for oy in range(-1, 2):
                setp(img, x, y + oy, px(40, 32, 28, 210))
    return img


def decal_moss() -> list:
    img = [(0, 0, 0, 0)] * (S * S)
    for cx, cy, rad in ((40, 70, 28), (78, 50, 18), (60, 90, 14)):
        for y in range(cy - rad, cy + rad):
            for x in range(cx - rad, cx + rad):
                if (x - cx) ** 2 + (y - cy) ** 2 <= rad * rad:
                    setp(img, x, y, px(62, 120, 48, 180))
    return img


def decal_growth() -> list:
    img = [(0, 0, 0, 0)] * (S * S)
    for (ax, ay), (bx, by), (cx, cy) in [((64, 16), (40, 90), (88, 90)), ((30, 40), (20, 100), (50, 80))]:
        for y in range(S):
            for x in range(S):
                d = (by - cy) * (ax - cx) + (cx - bx) * (ay - cy)
                if d == 0:
                    continue
                wa = ((by - cy) * (x - cx) + (cx - bx) * (y - cy)) / d
                wb = ((cy - ay) * (x - cx) + (ax - cx) * (y - cy)) / d
                wc = 1 - wa - wb
                if wa >= 0 and wb >= 0 and wc >= 0:
                    setp(img, x, y, px(186, 220, 240, 200))
    return img


def decal_ember() -> list:
    img = [(0, 0, 0, 0)] * (S * S)
    c = S // 2
    for y in range(S):
        for x in range(S):
            d = ((x - c) ** 2 + (y - c) ** 2) ** 0.5 / (S * 0.42)
            if d < 1:
                hot = int((1 - d) * 255)
                setp(img, x, y, px(hot, hot // 3, 16, int((1 - d) * 200)))
    return img


def save_pair(name: str, img, height) -> None:
    write_png(ROOT / f"{name}.png", S, S, img)
    write_png(ROOT / f"{name}_n.png", S, S, height_to_normal(height))


def main() -> None:
    pairs = {
        "stone": stone(px(168, 140, 112), px(92, 74, 58), 4, 4),
        "wall": stone(px(150, 112, 84), px(78, 58, 44), 3, 5),
        "wood": planks(),
        "dirt": dirt(),
        "grass": grass(),
        "crystal": crystal(),
        "lava": lava(),
    }
    for name, (img, height) in pairs.items():
        save_pair(name, img, height)
    write_png(ROOT / "glow.png", S, S, radial_card())
    write_png(ROOT / "crack.png", S, S, decal_crack())
    write_png(ROOT / "moss.png", S, S, decal_moss())
    write_png(ROOT / "growth.png", S, S, decal_growth())
    write_png(ROOT / "ember.png", S, S, decal_ember())
    print("wrote", ROOT)


if __name__ == "__main__":
    main()
