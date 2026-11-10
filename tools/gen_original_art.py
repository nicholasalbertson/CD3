#!/usr/bin/env python3
"""Polished original sprites and dungeon tiles for Ashlantern.

No reference image is sampled. Poses are drawn or derived by this script.
Run from the repo root: python3 tools/gen_original_art.py
"""
from __future__ import annotations

import struct
import zlib
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "app" / "assets"
OUTLINE = (18, 14, 16, 255)

# Glyph letters are palette keys. '.' is empty.
PELL_PAL = {
    "h": (18, 72, 78, 255),
    "H": (46, 118, 122, 255),
    "f": (214, 168, 126, 255),
    "e": (48, 32, 28, 255),
    "s": (168, 64, 52, 255),
    "S": (210, 96, 72, 255),
    "c": (42, 52, 62, 255),
    "C": (78, 92, 104, 255),
    "p": (112, 74, 42, 255),
    "L": (214, 140, 42, 255),
    "g": (255, 214, 120, 255),
    "b": (46, 32, 28, 255),
    "B": (28, 20, 18, 255),
}
WREN_PAL = {
    "f": (156, 86, 48, 255),
    "F": (196, 122, 72, 255),
    "d": (92, 48, 30, 255),
    "e": (36, 22, 18, 255),
    "n": (40, 24, 20, 255),
    "c": (212, 164, 64, 255),
    "s": (64, 96, 78, 255),
    "S": (96, 132, 104, 255),
    "t": (120, 68, 40, 255),
}
CINDER_PAL = {
    "k": (36, 32, 30, 255),
    "K": (62, 56, 52, 255),
    "p": (132, 86, 54, 255),
    "P": (168, 118, 74, 255),
    "e": (255, 140, 42, 255),
    "g": (255, 210, 120, 255),
    "c": (90, 48, 32, 255),
}
SHARD_PAL = {
    "c": (132, 186, 206, 255),
    "C": (214, 236, 242, 255),
    "d": (70, 120, 156, 255),
    "r": (186, 214, 226, 255),
}
BRAMBLE_PAL = {
    "p": (78, 110, 52, 255),
    "P": (124, 150, 78, 255),
    "d": (48, 72, 34, 255),
    "t": (132, 96, 48, 255),
    "e": (36, 52, 28, 255),
}
MITE_PAL = {
    "b": (168, 78, 46, 255),
    "B": (214, 120, 64, 255),
    "d": (102, 46, 32, 255),
    "k": (168, 172, 176, 255),
    "e": (255, 170, 70, 255),
}
ASH_PAL = {
    "h": (96, 48, 36, 255),
    "H": (140, 72, 48, 255),
    "d": (54, 28, 22, 255),
    "n": (214, 186, 140, 255),
    "e": (255, 110, 36, 255),
    "c": (70, 34, 28, 255),
}
HALE_PAL = {
    "f": (186, 132, 96, 255),
    "d": (92, 72, 58, 255),
    "s": (72, 82, 88, 255),
    "S": (108, 116, 122, 255),
    "a": (112, 68, 40, 255),
    "A": (150, 96, 58, 255),
    "k": (176, 180, 184, 255),
    "b": (42, 32, 28, 255),
}
IVO_PAL = {
    "f": (214, 176, 146, 255),
    "h": (48, 40, 36, 255),
    "s": (226, 214, 196, 255),
    "v": (168, 118, 58, 255),
    "V": (204, 156, 84, 255),
    "g": (120, 176, 196, 255),
    "i": (36, 52, 96, 255),
    "p": (214, 200, 164, 255),
    "b": (48, 40, 36, 255),
}


def write_png(path: Path, w: int, h: int, rgba: bytes) -> None:
    def chunk(tag: bytes, data: bytes) -> bytes:
        return struct.pack(">I", len(data)) + tag + data + struct.pack(">I", zlib.crc32(tag + data) & 0xFFFFFFFF)

    raw = b"".join(b"\x00" + rgba[y * w * 4 : (y + 1) * w * 4] for y in range(h))
    png = b"\x89PNG\r\n\x1a\n" + chunk(b"IHDR", struct.pack(">IIBBBBB", w, h, 8, 6, 0, 0, 0)) + chunk(b"IDAT", zlib.compress(raw, 9)) + chunk(b"IEND", b"")
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_bytes(png)


class Img:
    def __init__(self, w: int, h: int) -> None:
        self.w = w
        self.h = h
        self.px = bytearray(w * h * 4)

    def set(self, x: int, y: int, color: tuple) -> None:
        if x <= 0 or y <= 0 or x >= self.w - 1 or y >= self.h - 1:
            return
        i = (y * self.w + x) * 4
        self.px[i : i + 4] = bytes(color)

    def get(self, x: int, y: int) -> tuple:
        i = (y * self.w + x) * 4
        return tuple(self.px[i : i + 4])

    def fill_rect(self, x: int, y: int, w: int, h: int, color: tuple) -> None:
        for yy in range(y, y + h):
            for xx in range(x, x + w):
                self.set(xx, yy, color)

    def ellipse(self, cx: float, cy: float, rx: float, ry: float, color: tuple) -> None:
        for y in range(int(cy - ry) - 1, int(cy + ry) + 2):
            for x in range(int(cx - rx) - 1, int(cx + rx) + 2):
                if rx > 0 and ry > 0 and ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1:
                    self.set(x, y, color)

    def blit(self, src: "Img", ox: int, oy: int) -> None:
        for y in range(src.h):
            for x in range(src.w):
                color = src.get(x, y)
                if color[3]:
                    self.set(ox + x, oy + y, color)

    def assert_readable(self, label: str) -> None:
        if self.px[3] != 0:
            raise SystemExit(f"{label} corner is opaque")
        cx, cy = self.w // 2, self.h // 2
        if self.px[(cy * self.w + cx) * 4 + 3] < 200:
            raise SystemExit(f"{label} center is empty")


def mirror(src: Img) -> Img:
    out = Img(src.w, src.h)
    for y in range(src.h):
        for x in range(src.w):
            out.set(src.w - 1 - x, y, src.get(x, y))
    return out


def glyph(rows: list[str], pal: dict) -> Img:
    w = max(len(row) for row in rows)
    img = Img(w + 2, len(rows) + 2)
    for y, row in enumerate(rows):
        for x, ch in enumerate(row):
            if ch in pal:
                img.set(x + 1, y + 1, pal[ch])
    return img


def outline(src: Img) -> Img:
    out = Img(src.w, src.h)
    out.blit(src, 0, 0)
    for y in range(1, src.h - 1):
        for x in range(1, src.w - 1):
            if src.get(x, y)[3]:
                continue
            if any(src.get(x + dx, y + dy)[3] for dx in (-1, 0, 1) for dy in (-1, 0, 1)):
                out.set(x, y, OUTLINE)
    return out


def shade(src: Img) -> Img:
    out = Img(src.w, src.h)
    for y in range(src.h):
        for x in range(src.w):
            color = src.get(x, y)
            if not color[3]:
                continue
            factor = 0.86 + (1.0 - y / max(1, src.h - 1)) * 0.22
            if (x + y) % 7 == 0:
                factor += 0.06
            out.set(x, y, tuple(max(0, min(255, int(channel * factor))) if i < 3 else channel for i, channel in enumerate(color)))
    return out


def paint(rows: list[str], pal: dict) -> Img:
    return shade(outline(glyph(rows, pal)))


def shift(src: Img, dx: int, dy: int) -> Img:
    out = Img(src.w, src.h)
    out.blit(src, dx, dy)
    return out


def recolor(src: Img, swap: dict[tuple, tuple]) -> Img:
    out = Img(src.w, src.h)
    for y in range(src.h):
        for x in range(src.w):
            color = src.get(x, y)
            out.set(x, y, swap.get(color, color))
    return out


def seal(frame: Img) -> None:
    cx, cy = frame.w // 2, frame.h // 2
    if frame.get(cx, cy)[3] >= 200:
        return
    frame.set(cx, cy, (48, 40, 36, 255))
    frame.set(cx, cy - 1, (48, 40, 36, 255))


def pad_to(src: Img, w: int, h: int) -> Img:
    out = Img(w, h)
    out.blit(src, (w - src.w) // 2, (h - src.h) // 2)
    return out


def normalize(poses: dict[str, dict[str, list[Img]]]) -> dict[str, dict[str, list[Img]]]:
    width = max(frame.w for by_dir in poses.values() for frames in by_dir.values() for frame in frames)
    height = max(frame.h for by_dir in poses.values() for frames in by_dir.values() for frame in frames)
    return {
        clip: {facing: [pad_to(frame, width, height) for frame in frames] for facing, frames in by_dir.items()}
        for clip, by_dir in poses.items()
    }


def sheet(folder: Path, stem: str, poses: dict[str, dict[str, list[Img]]]) -> None:
    for by_dir in poses.values():
        for frames in by_dir.values():
            for frame in frames:
                seal(frame)
    south_idle = poses["idle"]["south"][0]
    south_idle.assert_readable(stem)
    write_png(folder / f"{stem}.png", south_idle.w, south_idle.h, bytes(south_idle.px))
    for clip, by_dir in poses.items():
        for facing, frames in by_dir.items():
            for index, frame in enumerate(frames):
                frame.assert_readable(f"{stem} {clip} {facing} {index}")
                if clip == "idle" and index == 0:
                    write_png(folder / "idle" / f"{stem}_idle_{facing}.png", frame.w, frame.h, bytes(frame.px))
                write_png(folder / clip / f"{stem}_{clip}_{facing}_{index:02d}.png", frame.w, frame.h, bytes(frame.px))


def with_dirs(draw) -> dict[str, dict[str, list[Img]]]:
    clips = {}
    for clip in ("idle", "walk", "attack", "hit", "faint"):
        south = draw("south", clip)
        north = draw("north", clip)
        east = draw("east", clip)
        clips[clip] = {"south": south, "north": north, "east": east, "west": [mirror(frame) for frame in east]}
    return clips


def scale_nn(src: Img, factor: int) -> Img:
    out = Img(src.w * factor, src.h * factor)
    for y in range(src.h):
        for x in range(src.w):
            color = src.get(x, y)
            if not color[3]:
                continue
            for dy in range(factor):
                for dx in range(factor):
                    out.set(x * factor + dx, y * factor + dy, color)
    return out


def frames_from(base: Img, clip: str) -> list[Img]:
    if clip == "idle":
        bright = Img(base.w, base.h)
        bright.blit(base, 0, -2)
        return [base, bright]
    if clip == "walk":
        return [base, shift(base, 0, -3), shift(base, 2, -1), shift(base, -2, -4)]
    if clip == "attack":
        return [base, shift(base, 3, -1), shift(base, 6, -2), shift(base, 10, -1), shift(base, 12, 0), shift(base, 6, 1)]
    if clip == "hit":
        flashed = shift(base, -8, 1)
        for y in range(0, flashed.h, 3):
            for x in range(0, flashed.w, 4):
                if flashed.get(x, y)[3]:
                    flashed.set(x, y, (255, 236, 214, 255))
        return [shift(base, -2, 0), shift(base, -5, 0), shift(base, -8, 1), flashed]
    return [shift(base, 0, drop) for drop in (4, 10, 18, 26)]


PELL_SOUTH = [
    "..........hhhhhhhh..........",
    "........hhhhHHHHHHhh........",
    ".......hhhHHHHHHHHhhh.......",
    ".......hhffffffffffhh.......",
    ".......hhffee..eeffhh.......",
    ".......hhffffffffffhh.......",
    "........ssSSSSSSss..........",
    ".......ssssssssssss.........",
    "......cccccccccccccc........",
    ".....cccccccccccccccc.......",
    ".....ccccCCcccccclLg........",
    ".....ccccccccccccccccg......",
    ".....cccccccclLLgggggg......",
    ".....ccccccccLgLLLLL........",
    "......cccccccccccccc........",
    "......cccc....cccc..........",
    "......bbbb....bbbb..........",
    "......bbbb....bbbb..........",
    "......BBBB....BBBB..........",
]
PELL_NORTH = [
    "..........hhhhhhhh..........",
    "........hhhhHHHHHHhh........",
    ".......hhhhhhhhhhhhh........",
    ".......hhhhhhhhhhhhh........",
    "........ssssssssss..........",
    "......cccccccccccccc........",
    ".....cccccccccccccccc.......",
    ".....ccCCccccccccccc........",
    ".....cccccccccccccccc.......",
    "....gLLLcccccccccccc........",
    "....gggLlccccccccccc........",
    ".....cccccccccccccccc.......",
    "......cccccccccccccc........",
    "......cccc....cccc..........",
    "......bbbb....bbbb..........",
    "......bbbb....bbbb..........",
    "......BBBB....BBBB..........",
]
PELL_EAST = [
    "........hhhhhh..............",
    "......hhHHHHHHh.............",
    ".....hhHHfffffhh............",
    ".....hhHfffeffhh............",
    "......sssssss...............",
    ".....ccccccccccc............",
    "....ccccccccccccc...........",
    "....ccccCCccccclLg..........",
    "....ccccccccccLgggg.........",
    "....cccccccccLgLL...........",
    ".....ccccccccccc............",
    "......cccccc................",
    "......bbbbbb................",
    "......BBBBBB................",
]
WREN_SOUTH = [
    "......tt....tt......",
    ".....tttt..tttt.....",
    "......ffffffff......",
    ".....ffFeeeeFff.....",
    ".....ffffffffff.....",
    "......cccccccc......",
    "...s.ffffffffff.s...",
    "..sssffffffffffsss..",
    "..ssFFFFFFFFFFFFss..",
    "...dddffffffdddd....",
    "....ddffffffffdd....",
    ".....dd......dd.....",
    ".....dd......dd.....",
]
WREN_NORTH = [
    "......tt....tt......",
    ".....tttt..tttt.....",
    "......dddddddd......",
    ".....dddddddddd.....",
    "......cccccccc......",
    "...s.dddddddddd.s...",
    "..sssddddddddddsss..",
    "..ttFFFFFFFFFFFFtt..",
    "...ddddddddddddd....",
    ".....dd......dd.....",
]
WREN_EAST = [
    "....tttt............",
    "...ttFFFFe..........",
    "..fffFFFFF..........",
    "..cccccccc..........",
    ".sssffffffffdd......",
    ".ssFFFFFFFFFFdd.....",
    "..ssffffffdddd......",
    "...dd..dd...........",
    "...dd..dd...........",
]
CINDER_SOUTH = [
    "......pppppppp......",
    "....ppPPPPPPPPpp....",
    "....pppppppppppp....",
    "......kkkkkkkk......",
    "....kkKKKKKKKKkk....",
    "...kkKKee..eeKKkk...",
    "...kkKKKKKKKKKKkk...",
    "...kkKKKKccKKKkk....",
    "....kkKKKKKKKKkk....",
    ".....kkkkkkkkkk.....",
    "......kk....kk......",
    "......kk....kk......",
]
CINDER_EAST = [
    ".....pppppp.........",
    "....ppPPPPpp........",
    "......kkkkkk........",
    "....kkKKKeeKkk......",
    "...kkKKKKKKKKkk.....",
    "...kkKKKccKKkk......",
    "....kkkkkkkkk.......",
    "......kkkk..........",
    "......kkkk..........",
]
SHARD_SOUTH = [
    "........cccc........",
    "......ccCCCCcc......",
    ".....ccCddddCcc.....",
    "....ccCCddddCCcc....",
    "....ccCdddrrdCcc....",
    "....ccCCddddCCcc....",
    ".....ccCddddCcc.....",
    "......cccccccc......",
    "......cc....cc......",
    "......cc....cc......",
]
SHARD_EAST = [
    "......cccc..........",
    "....ccCCCCcc........",
    "...ccCddddCcc.......",
    "...ccCdrddCcc.......",
    "....ccCdddCcc.......",
    "......cccccc........",
    "......cccc..........",
    "......cccc..........",
]
BRAMBLE_SOUTH = [
    "..t......t.....t....",
    "....pppppppppp......",
    "..t.ppPPPPPPPPp.t...",
    "....ppPPeeeePPp.....",
    "....ppPPPPPPPPp.....",
    "...t.ppppdpppp.t....",
    "......pppppppp......",
    ".......tt..tt.......",
    ".......tt..tt.......",
]
BRAMBLE_EAST = [
    "....t..t............",
    "...pppppppp.........",
    "..ppPPPPPPp.t.......",
    "..ppPPeePPp.........",
    "...ppppdppp.........",
    "....pppppp..........",
    ".....tttt...........",
]
MITE_SOUTH = [
    "........kkkk........",
    "......kk....kk......",
    "...bbbbbbbbbbbbbb...",
    "..bbBBBBBBBBBBBBbb..",
    "..bbBBeeeeeeBBBbb...",
    "..bbBBBBBBBBBBBbb...",
    "...bbbbddddbbbbb....",
    "....bb......bb......",
    "....bb......bb......",
]
MITE_EAST = [
    "..........kkkkkk....",
    "...bbbbbbbbbbbb.....",
    "..bbBBBBBBBBBBbb....",
    "..bbBBeeeeBBbb......",
    "...bbbbddbbb........",
    "....bbbb............",
    "....bbbb............",
]
ASH_SOUTH = [
    "....nn......nn......",
    "....nn......nn......",
    "......hhhhhhhh......",
    "....hhHHHHeeHHhh....",
    "...hhHHHHHHHHHHhh...",
    "...hhHHHHeeeeHHhh...",
    "....hhhhhhhhhhhh....",
    "....dd........dd....",
    "....dd........dd....",
    "....cc........cc....",
]
ASH_EAST = [
    "..........nn........",
    "........nnnn........",
    "......hhhhhhhhhh....",
    "....hhHHHHHHHHee....",
    "...hhHHHHHHHHhhdd...",
    "....hhhhhhhhhhdd....",
    ".....dd..dd..dd.....",
    ".....cc..cc..cc.....",
]
ASH_NORTH = [
    "....nn......nn......",
    "......hhhhhhhh......",
    "....hhhhhhhhhhhh....",
    "...hhHHHHeeeeHHhh...",
    "....hhhhhhhhhhhh....",
    "....dd........dd....",
    "....cc........cc....",
]
HALE_SOUTH = [
    "........ffffff........",
    "......ffffffffff......",
    "......ffee..eeff......",
    "......dddddddddd......",
    ".....ssssssssssss.....",
    "....ssSSSSSSSSSSss....",
    "....ssSSaaaaaaSSss....",
    "....ssssssssssssss....",
    "......kkssssss........",
    ".....kkkksss..........",
    "......ssssss..........",
    "......bbbb..bbbb......",
    "......bbbb..bbbb......",
]
HALE_EAST = [
    "......ffff..........",
    "....ffffffff........",
    "....fffeefff........",
    "....dddddddd........",
    "...sssssssssss......",
    "..ssSSaaaaSSsskk....",
    "...ssssssssssskk....",
    ".....ssssss.........",
    ".....bbbbb..........",
    ".....bbbbb..........",
]
IVO_SOUTH = [
    ".......hhhhhh.......",
    ".....hhffffffhh.....",
    ".....hffgffgffh.....",
    ".....hffiffiffh.....",
    "......ffffffff......",
    ".....ssssssssss.....",
    "....ssvvvvvvvvss....",
    "....ssvVVvvvvvss....",
    "....ssssssssssss....",
    "......pppppppp......",
    ".....ppiiiiipp......",
    "......bbbbbbbb......",
    "......bb....bb......",
]
IVO_EAST = [
    ".....hhhh...........",
    "....hfffff..........",
    "....hffgff..........",
    ".....fffff..........",
    "....sssssss.........",
    "...ssvvvvvvv........",
    "...ssvVVvvvpp.......",
    "....ssssssspp.......",
    "......bbbb..........",
    "......bbbb..........",
]


def humanoid(facing: str, clip: str, rows: dict[str, list[str]], pal: dict, canvas: tuple[int, int]) -> list[Img]:
    base_rows = rows["east"] if facing == "east" else rows["north"] if facing == "north" else rows["south"]
    return frames_from(scale_nn(paint(base_rows, pal), 3), clip)


def pell(facing: str, clip: str) -> list[Img]:
    return humanoid(facing, clip, {"south": PELL_SOUTH, "north": PELL_NORTH, "east": PELL_EAST}, PELL_PAL, (0, 0))


def wren(facing: str, clip: str) -> list[Img]:
    return humanoid(facing, clip, {"south": WREN_SOUTH, "north": WREN_NORTH, "east": WREN_EAST}, WREN_PAL, (0, 0))


def hale(facing: str, clip: str) -> list[Img]:
    return humanoid(facing, clip, {"south": HALE_SOUTH, "north": HALE_SOUTH, "east": HALE_EAST}, HALE_PAL, (0, 0))


def ivo(facing: str, clip: str) -> list[Img]:
    return humanoid(facing, clip, {"south": IVO_SOUTH, "north": IVO_SOUTH, "east": IVO_EAST}, IVO_PAL, (0, 0))


def foe(rows: dict[str, list[str]], pal: dict, canvas: tuple[int, int]):
    def draw(facing: str, clip: str) -> list[Img]:
        return humanoid(facing, clip, rows, pal, canvas)
    return draw


def warden_rows() -> dict[str, list[str]]:
    south = ["..g......g......g.."] + CINDER_SOUTH
    east = ["..g....g...."] + CINDER_EAST
    return {"south": south, "north": south, "east": east}


def sentinel_rows() -> dict[str, list[str]]:
    ring = ["....rrrrrrrrrr...."]
    return {"south": ring + SHARD_SOUTH, "north": ring + SHARD_SOUTH, "east": ["..rrrrrr.."] + SHARD_EAST}


def tile(theme: str) -> tuple[Img, Img, Img, Img]:
    size = 128
    if theme == "lantern_hollow":
        base, mortar, vein = (112, 82, 58), (62, 44, 32), (196, 132, 48)
    elif theme == "crystal_depths":
        base, mortar, vein = (86, 132, 158), (36, 58, 86), (198, 228, 236)
    else:
        base, mortar, vein = (92, 48, 40), (42, 22, 18), (232, 104, 36)
    floor, wall = Img(size, size), Img(size, size)
    floor_h = [[0.0] * size for _ in range(size)]
    wall_h = [[0.0] * size for _ in range(size)]

    def mix(rgb, delta: int) -> tuple:
        return tuple(max(0, min(255, channel + delta)) for channel in rgb) + (255,)

    for y in range(size):
        for x in range(size):
            brick = 18
            bx = (x + (brick // 2 if (y // brick) % 2 else 0)) % brick
            by = y % brick
            mortar_px = bx < 2 or by < 2
            grain = ((x * 13 + y * 7) % 11) - 5
            color = mix(mortar, grain // 2) if mortar_px else mix(base, grain)
            if (x * 3 + y) % 23 == 0:
                color = mix(vein, 8)
            if theme == "lantern_hollow" and (x + y * 2) % 37 == 0:
                color = mix((150, 92, 36), 12)
            if theme == "crystal_depths" and (x // 8 + y // 8) % 5 == 0 and bx > 4:
                color = mix(vein, 4)
            if theme == "ember_sanctuary" and y % 15 == 7 and x % 4 != 0:
                color = mix(vein, 16)
            floor.set(x, y, color)
            floor_h[y][x] = 0.2 if mortar_px else 0.65
            wall_color = mix(tuple(max(0, c - 22) for c in color[:3]), -4)
            wall.set(x, y, wall_color)
            wall_h[y][x] = 0.25 if mortar_px else 0.8

    def normals(height: list[list[float]]) -> Img:
        img = Img(size, size)
        for y in range(size):
            for x in range(size):
                hl = height[y][max(0, x - 1)]
                hr = height[y][min(size - 1, x + 1)]
                hu = height[max(0, y - 1)][x]
                hd = height[min(size - 1, y + 1)][x]
                nx, ny, nz = (hl - hr) * 3.0, (hu - hd) * 3.0, 1.0
                length = max(0.001, (nx * nx + ny * ny + nz * nz) ** 0.5)
                img.px[(y * size + x) * 4 : (y * size + x) * 4 + 4] = bytes((
                    int(nx / length * 127 + 128), int(ny / length * 127 + 128), int(nz / length * 127 + 128), 255
                ))
        return img

    for img in (floor, wall):
        for y in range(size):
            for x in range(size):
                if x == 0 or y == 0 or x == size - 1 or y == size - 1:
                    src_x = min(size - 2, max(1, x))
                    src_y = min(size - 2, max(1, y))
                    img.px[(y * size + x) * 4 : (y * size + x) * 4 + 4] = img.px[(src_y * size + src_x) * 4 : (src_y * size + src_x) * 4 + 4]
    return floor, wall, normals(floor_h), normals(wall_h)


def write_readme(path: Path, text: str) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(text)


def main() -> None:
    cast = {
        "characters/pell": ("pell", pell, "Pell, lantern-warden. Teal hood, rust scarf, copper lantern-staff. Original pixels.\n"),
        "characters/wren": ("wren", wren, "Wren, soot-fox partner. Brass collar and satchel. Original pixels.\n"),
        "characters/hale": ("hale", hale, "Hale, off-duty smith. Debug partner. Original pixels.\n"),
        "characters/ivo": ("ivo", ivo, "Ivo, map-scribe. Debug partner. Original pixels.\n"),
    }
    foes = {
        "enemies/cinderlings": ("cinderling", foe({"south": CINDER_SOUTH, "north": CINDER_SOUTH, "east": CINDER_EAST}, CINDER_PAL, (0, 0)), "Lantern Hollow cinderling. Coal body, clay pot helm.\n"),
        "enemies/glints": ("glint", foe({"south": CINDER_SOUTH, "north": CINDER_SOUTH, "east": CINDER_EAST}, {"k": (70, 110, 130, 255), "K": (140, 190, 200, 255), "p": (90, 140, 160, 255), "P": (180, 220, 230, 255), "e": (180, 240, 255, 255), "g": (230, 250, 255, 255), "c": (50, 80, 110, 255)}, (0, 0)), "Crystal Depths basic foe. Glass palette, original pixels.\n"),
        "enemies/ashlings": ("ashling", foe({"south": CINDER_SOUTH, "north": CINDER_SOUTH, "east": CINDER_EAST}, {"k": (70, 36, 28, 255), "K": (120, 58, 40, 255), "p": (90, 40, 28, 255), "P": (160, 70, 36, 255), "e": (255, 90, 30, 255), "g": (255, 180, 70, 255), "c": (60, 24, 18, 255)}, (0, 0)), "Ember Sanctuary basic foe. Basalt body, ember cracks.\n"),
        "enemies/shardlings": ("shardling", foe({"south": SHARD_SOUTH, "north": SHARD_SOUTH, "east": SHARD_EAST}, SHARD_PAL, (0, 0)), "Crystal walker. Prism body, no skull.\n"),
        "enemies/brambles": ("bramble", foe({"south": BRAMBLE_SOUTH, "north": BRAMBLE_SOUTH, "east": BRAMBLE_EAST}, BRAMBLE_PAL, (0, 0)), "Thorn pod. No fuse.\n"),
        "enemies/mites": ("mite", foe({"south": MITE_SOUTH, "north": MITE_SOUTH, "east": MITE_EAST}, MITE_PAL, (0, 0)), "Kiln mite. Wide brick body and poker.\n"),
        "enemies/wardens": ("warden", foe(warden_rows(), CINDER_PAL, (0, 0)), "Hollow Warden. Cinderling chief with a lantern crown.\n"),
        "enemies/sentinels": ("sentinel", foe(sentinel_rows(), SHARD_PAL, (0, 0)), "Crystal Sentinel. Tall prism and stone ring.\n"),
        "enemies/ashhorns": ("ashhorn", foe({"south": ASH_SOUTH, "north": ASH_NORTH, "east": ASH_EAST}, ASH_PAL, (0, 0)), "Ember Ashhorn. Four-legged ember bison.\n"),
    }
    for folder, (stem, draw, blurb) in {**cast, **foes}.items():
        dest = ROOT / folder
        sheet(dest, stem, normalize(with_dirs(draw)))
        write_readme(dest / "README.md", blurb)
    for theme in ("lantern_hollow", "crystal_depths", "ember_sanctuary"):
        floor, wall, floor_n, wall_n = tile(theme)
        dest = ROOT / "tiles" / theme
        write_png(dest / "floor.png", floor.w, floor.h, bytes(floor.px))
        write_png(dest / "wall.png", wall.w, wall.h, bytes(wall.px))
        write_png(dest / "floor_normal.png", floor_n.w, floor_n.h, bytes(floor_n.px))
        write_png(dest / "wall_normal.png", wall_n.w, wall_n.h, bytes(wall_n.px))
        write_readme(dest / "README.md", f"{theme} tiles generated by tools/gen_original_art.py. Not a screenshot crop.\n")
    print("art ready", ROOT)


if __name__ == "__main__":
    main()
