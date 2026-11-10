#!/usr/bin/env python3
"""Original environment textures for Ashlantern.

Painted here from shapes: blocks, planks, blades, facets, veins.
No photo, no noise field, no outside image is read.
"""
from __future__ import annotations

import math
import random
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


def stone(base, mortar, cols, rows, ox: int = 0, oy: int = 0) -> tuple[list, list[float]]:
    """Staggered courses. Bricks vary in width, tint, and grime. A few are missing."""
    img = fill(mortar)
    height = [0.15] * (S * S)
    rng = random.Random(cols * 17 + rows * 3 + ox + oy * 5)
    y = 0
    course = 0
    while y < S:
        bh = 14 + (course % 3) * 4
        x = (bh // 2) if course % 2 else 0
        while x < S:
            bw = rng.choice((18, 22, 28, 34))
            missing = rng.random() < 0.07
            tint = rng.randint(-18, 14)
            grime = rng.randint(0, 16)
            block = px(base[0] + tint - grime, base[1] + tint // 2 - grime, base[2] + tint // 3)
            edge = px(base[0] - 34, base[1] - 28, base[2] - 22)
            if not missing:
                for py in range(2, bh - 2):
                    for px_ in range(2, bw - 2):
                        yy = (y + py + oy) % S
                        xx = (x + px_) % S
                        color = edge if py < 4 or px_ < 4 else block
                        if rng.random() < 0.04:
                            color = px(color[0] - 20, color[1] - 16, color[2] - 12)
                        setp(img, xx, yy, color)
                        height[yy * S + xx] = 0.45 if color == edge else 0.9
            x += bw
        y += bh
        course += 1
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
    img = fill(px(96, 108, 74))
    height = [0.45] * (S * S)
    colors = [px(78, 90, 58), px(108, 114, 78), px(88, 98, 66), px(116, 118, 86)]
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
    return lava_variant(3)


def lava_variant(seed: int) -> tuple[list, list[float]]:
    rng = random.Random(seed)
    img = fill(px(78, 44, 38))
    height = [0.82] * (S * S)
    for _plate in range(6):
        x0 = rng.randint(0, S - 24)
        y0 = rng.randint(0, S - 24)
        w = rng.randint(16, 44)
        h = rng.randint(12, 36)
        tone = rng.randint(-14, 16)
        color = px(96 + tone, 56 + tone // 2, 46)
        for y in range(y0, min(S, y0 + h)):
            for x in range(x0, min(S, x0 + w)):
                if (x - x0) + (y - y0) < 3 or (x0 + w - x) + (y0 + h - y) < 2:
                    continue
                setp(img, x, y, color)
                height[y * S + x] = 0.7
    for _vein in range(rng.randint(3, 5)):
        x, y = rng.randint(4, S - 5), rng.randint(4, S - 5)
        angle = rng.random() * math.tau
        for _step in range(rng.randint(28, 70)):
            angle += rng.uniform(-0.7, 0.7)
            x = int(x + math.cos(angle) * 2.2)
            y = int(y + math.sin(angle) * 2.2)
            if x < 2 or y < 2 or x >= S - 2 or y >= S - 2:
                break
            hot = px(210 + rng.randint(0, 30), 70 + rng.randint(0, 50), 18)
            for oy in range(-1, 2):
                for ox in range(-1, 2):
                    if abs(ox) + abs(oy) > 2:
                        continue
                    setp(img, x + ox, y + oy, hot)
                    height[(y + oy) * S + (x + ox)] = 0.22
    return img, height


def grass_variant(seed: int) -> tuple[list, list[float]]:
    rng = random.Random(seed)
    img = fill(px(90 + seed % 3 * 4, 100, 70))
    height = [0.4] * (S * S)
    colors = [px(78, 90, 58), px(108, 114, 78), px(88, 98, 66), px(116, 118, 86), px(84, 94, 62)]
    for _tuft in range(70):
        x = rng.randint(0, S - 1)
        y = rng.randint(0, S - 1)
        color = colors[_tuft % len(colors)]
        length = rng.randint(6, 14)
        for i in range(length):
            yy = (y + i) % S
            setp(img, x, yy, color)
            height[yy * S + x] = 0.9
            if i % 3 == 0:
                setp(img, (x + 1) % S, yy, color)
    return img, height


def crystal_variant(seed: int) -> tuple[list, list[float]]:
    rng = random.Random(seed)
    img = fill(px(110, 150, 184))
    height = [0.4] * (S * S)
    for _facet in range(7):
        ax, ay = rng.randint(0, S - 1), rng.randint(0, S - 1)
        bx, by = rng.randint(0, S - 1), rng.randint(0, S - 1)
        cx, cy = rng.randint(0, S - 1), rng.randint(0, S - 1)
        light = rng.random() > 0.5
        color = px(186, 214, 232) if light else px(78, 118, 160)
        h = 0.92 if light else 0.32
        for y in range(S):
            for x in range(S):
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


def cobble() -> tuple[list, list[float]]:
    rng = random.Random(11)
    img = fill(px(92, 78, 62))
    height = [0.25] * (S * S)
    for _stone in range(18):
        cx, cy = rng.randint(8, S - 8), rng.randint(8, S - 8)
        rx, ry = rng.randint(10, 18), rng.randint(8, 16)
        tone = rng.randint(-12, 18)
        color = px(150 + tone, 132 + tone, 108 + tone // 2)
        edge = px(96, 82, 66)
        for y in range(cy - ry, cy + ry):
            for x in range(cx - rx, cx + rx):
                nx = (x - cx) / rx
                ny = (y - cy) / ry
                d = nx * nx + ny * ny
                if d <= 1:
                    setp(img, x, y, edge if d > 0.72 else color)
                    if 0 <= x < S and 0 <= y < S:
                        height[y * S + x] = 0.9 if d < 0.72 else 0.45
    return img, height


def cliff() -> tuple[list, list[float]]:
    img = fill(px(108, 102, 92))
    height = [0.55] * (S * S)
    for x in range(S):
        for y in range(S):
            band = (x // 14) % 2
            shade = 22 if band else 0
            crack = 1 if (y + x * 3) % 17 == 0 else 0
            setp(img, x, y, px(118 + shade - crack * 36, 110 + shade // 2 - crack * 24, 96))
            height[y * S + x] = 0.3 if crack else 0.75
    return img, height


def cap_stones(mossy: bool, crust: bool) -> tuple[list, list[float]]:
    base = px(92, 58, 50) if crust else px(124, 114, 104)
    mortar = px(52, 34, 30) if crust else px(78, 70, 64)
    img, height = stone(base, mortar, 2, 2, 6 if mossy else 0, 10 if mossy else 0)
    if mossy:
        for cx, cy, rad in ((30, 40, 22), (90, 78, 16), (70, 24, 12)):
            for y in range(cy - rad, cy + rad):
                for x in range(cx - rad, cx + rad):
                    if (x - cx) ** 2 + (y - cy) ** 2 <= rad * rad:
                        setp(img, x, y, px(46, 92, 38))
                        if 0 <= x < S and 0 <= y < S:
                            height[y * S + x] = 0.6
    if crust:
        rng = random.Random(19)
        x, y = 20, 30
        angle = 0.4
        for _step in range(50):
            angle += rng.uniform(-0.5, 0.5)
            x = int(x + math.cos(angle) * 2)
            y = int(y + math.sin(angle) * 2)
            if x < 2 or y < 2 or x >= S - 2 or y >= S - 2:
                break
            setp(img, x, y, px(120, 48, 18))
            height[y * S + x] = 0.3
    return img, height


def pack4(images: list) -> list:
    w = S * 2
    out = [(0, 0, 0, 255)] * (w * w)
    for i, img in enumerate(images):
        ox = (i % 2) * S
        oy = (i // 2) * S
        for y in range(S):
            for x in range(S):
                out[(oy + y) * w + (ox + x)] = img[y * S + x]
    return out


def ellipse(img, w, h, cx, cy, rx, ry, color) -> None:
    for y in range(int(cy - ry), int(cy + ry) + 1):
        for x in range(int(cx - rx), int(cx + rx) + 1):
            if x < 0 or y < 0 or x >= w or y >= h or rx <= 0 or ry <= 0:
                continue
            nx = (x - cx) / rx
            ny = (y - cy) / ry
            if nx * nx + ny * ny <= 1:
                img[y * w + x] = color


def flame_strip() -> tuple[int, int, list]:
    w, h = 256, 128
    img = [(0, 0, 0, 0)] * (w * h)
    leans = [-8, 6, -3, 9]
    heights = [58, 70, 48, 64]
    for frame in range(4):
        ox = frame * 64
        lean = leans[frame]
        tall = heights[frame]
        layers = [
            (16, 78, px(255, 90, 16, 210)),
            (11, 52, px(255, 150, 28, 230)),
            (7, 28, px(255, 210, 70, 240)),
            (3, 12, px(255, 246, 190, 250)),
        ]
        for i, (rx, ry, color) in enumerate(layers):
            cy = 108 - int(tall * (i + 1) / 5)
            cx = ox + 32 + int(lean * i / 3)
            ellipse(img, w, h, cx, cy, rx, max(6, ry * tall / 70), color)
    return w, h, img


def decal_puddle() -> list:
    img = [(0, 0, 0, 0)] * (S * S)
    ellipse(img, S, S, 64, 70, 40, 22, px(70, 110, 130, 150))
    ellipse(img, S, S, 58, 64, 16, 8, px(190, 220, 230, 90))
    return img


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


def save_atlas(name: str, pairs: list) -> None:
    colors = [img for img, _height in pairs]
    normals = [height_to_normal(height) for _img, height in pairs]
    write_png(ROOT / f"{name}.png", S * 2, S * 2, pack4(colors))
    write_png(ROOT / f"{name}_n.png", S * 2, S * 2, pack4(normals))


def main() -> None:
    pairs = {
        "stone": stone(px(168, 140, 112), px(92, 74, 58), 4, 4),
        "wall": stone(px(150, 112, 84), px(78, 58, 44), 3, 5),
        "wood": planks(),
        "dirt": dirt(),
        "grass": grass(),
        "crystal": crystal(),
        "lava": lava_variant(3),
        "cobble": cobble(),
        "cliff": cliff(),
        "cap_stone": cap_stones(False, False),
        "cap_moss": cap_stones(True, False),
        "cap_crust": cap_stones(False, True),
    }
    for name, (img, height) in pairs.items():
        save_pair(name, img, height)
    save_atlas("stone_atlas", [
        stone(px(168, 140, 112), px(92, 74, 58), 4, 4, 0, 0),
        stone(px(150, 126, 98), px(80, 64, 50), 3, 4, 18, 6),
        stone(px(176, 148, 118), px(100, 82, 64), 5, 3, 8, 22),
        stone(px(140, 116, 90), px(74, 58, 46), 4, 5, 30, 14),
    ])
    save_atlas("lava_atlas", [lava_variant(seed) for seed in (2, 9, 15, 27)])
    save_atlas("grass_atlas", [grass_variant(seed) for seed in (1, 4, 8, 13)])
    save_atlas("crystal_atlas", [crystal_variant(seed) for seed in (3, 6, 11, 18)])
    write_png(ROOT / "glow.png", S, S, radial_card())
    write_png(ROOT / "crack.png", S, S, decal_crack())
    write_png(ROOT / "moss.png", S, S, decal_moss())
    write_png(ROOT / "growth.png", S, S, decal_growth())
    write_png(ROOT / "ember.png", S, S, decal_ember())
    write_png(ROOT / "puddle.png", S, S, decal_puddle())
    fw, fh, flame = flame_strip()
    write_png(ROOT / "flame.png", fw, fh, flame)
    print("wrote", ROOT)


if __name__ == "__main__":
    main()
