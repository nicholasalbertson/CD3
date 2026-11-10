#!/usr/bin/env python3
"""Original synthesized music and SFX for Ashlantern.

Every sample is computed here. No recorded or copied audio is read.
Run from the repo root: python3 tools/gen_original_audio.py
"""
from __future__ import annotations

import math
import random
import struct
import wave
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1] / "app" / "assets" / "audio"
SR = 22050


def write_wav(path: Path, samples: list[float]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    with wave.open(str(path), "w") as handle:
        handle.setnchannels(1)
        handle.setsampwidth(2)
        handle.setframerate(SR)
        frames = bytearray()
        for sample in samples:
            value = max(-1.0, min(1.0, sample))
            frames += struct.pack("<h", int(value * 32767))
        handle.writeframes(frames)


def env(index: int, length: int, attack: float = 0.02, release: float = 0.2) -> float:
    t = index / length
    a = min(1.0, t / max(attack, 0.001))
    r = min(1.0, (1.0 - t) / max(release, 0.001))
    return a * r


def mix_at(buffer: list[float], start: int, clip: list[float], gain: float = 1.0) -> None:
    for i, sample in enumerate(clip):
        pos = start + i
        if 0 <= pos < len(buffer):
            buffer[pos] += sample * gain


def tone(freq: float, seconds: float, gain: float = 0.2, wave_kind: str = "sine") -> list[float]:
    count = int(SR * seconds)
    out = []
    for i in range(count):
        t = i / SR
        phase = 2.0 * math.pi * freq * t
        if wave_kind == "square":
            sample = 1.0 if math.sin(phase) >= 0 else -1.0
        elif wave_kind == "tri":
            sample = 2.0 * abs(2.0 * ((freq * t) % 1.0) - 1.0) - 1.0
        else:
            sample = math.sin(phase)
        out.append(sample * env(i, count, 0.01, 0.35) * gain)
    return out


def noise(seconds: float, gain: float = 0.15, seed: int = 1) -> list[float]:
    rng = random.Random(seed)
    count = int(SR * seconds)
    return [((rng.random() * 2.0) - 1.0) * env(i, count, 0.005, 0.25) * gain for i in range(count)]


def loop_bed(notes: list[float], seconds: float, kind: str, pad: float) -> list[float]:
    count = int(SR * seconds)
    buffer = [0.0] * count
    step = count // len(notes)
    for index, freq in enumerate(notes):
        mix_at(buffer, index * step, tone(freq, 0.55, 0.16, kind))
        mix_at(buffer, index * step, tone(freq / 2.0, 0.9, 0.06, "sine"))
        mix_at(buffer, index * step, tone(freq * 2.0, 0.35, 0.035, "sine"))
        if index % 2 == 0:
            mix_at(buffer, index * step, noise(0.04, 0.035, index + 11))
    for i in range(count):
        buffer[i] += math.sin(2.0 * math.pi * pad * (i / SR)) * 0.04
        # Soft crossfade so a forward loop does not click.
        edge = min(i, count - 1 - i, int(SR * 0.05))
        if edge < int(SR * 0.05):
            buffer[i] *= edge / float(SR * 0.05)
    peak = max(1e-6, max(abs(s) for s in buffer))
    return [s / peak * 0.7 for s in buffer]


def ambience(seconds: float, hum: float, seed: int) -> list[float]:
    """A quiet original bed: filtered noise plus a slow hum. No samples."""
    count = int(SR * seconds)
    rng = random.Random(seed)
    low = 0.0
    out: list[float] = []
    for i in range(count):
        white = rng.random() * 2.0 - 1.0
        low = low * 0.94 + white * 0.06
        t = i / SR
        sample = low * 0.18 + math.sin(2.0 * math.pi * hum * t) * 0.035
        sample += math.sin(2.0 * math.pi * hum * 0.5 * t) * 0.02
        edge = min(i, count - 1 - i, int(SR * 0.12))
        if edge < int(SR * 0.12):
            sample *= edge / float(SR * 0.12)
        out.append(sample)
    return out


def ab_loop(a_notes: list[float], b_notes: list[float], kind: str, pad: float) -> list[float]:
    return loop_bed(a_notes, 6.4, kind, pad) + loop_bed(b_notes, 6.4, kind, pad * 0.5)


def _third(freq: float) -> float:
    return freq * 1.25992


def _fifth(freq: float) -> float:
    return freq * 1.49831


def _reverb(buffer: list[float]) -> None:
    """Two short taps. Original, and cheap enough to run once per track."""
    for delay_s, gain in ((0.07, 0.2), (0.13, 0.09)):
        delay = int(SR * delay_s)
        for i in range(delay, len(buffer)):
            buffer[i] += buffer[i - delay] * gain


def long_track(a_notes: list[float], b_notes: list[float], kind: str, pad: float, seconds: float = 48.0, pulse: bool = False, drum: str = "soft") -> list[float]:
    """Intro, then A and B. Melody, a simple chord, a bass line, a drum pattern, and a short reverb."""
    count = int(SR * seconds)
    buffer = [0.0] * count
    root = a_notes[0]
    mix_at(buffer, 0, tone(root / 2.0, 3.4, 0.14, "sine"))
    mix_at(buffer, 0, tone(root, 3.4, 0.07, kind))
    mix_at(buffer, 0, tone(_third(root), 3.4, 0.04, "sine"))
    mix_at(buffer, 0, tone(_fifth(root), 3.4, 0.04, "sine"))
    section = [a_notes, b_notes]
    step = int(SR * 0.5)
    start = int(SR * 4.0)
    index = 0
    while start < count - step:
        phrase = section[(index // len(a_notes)) % 2]
        freq = phrase[index % len(phrase)]
        mix_at(buffer, start, tone(freq, 0.42, 0.1, kind))
        mix_at(buffer, start, tone(_third(freq), 0.42, 0.045, "sine"))
        mix_at(buffer, start, tone(_fifth(freq), 0.42, 0.04, "tri"))
        if index % 2 == 0:
            mix_at(buffer, start, tone(freq / 2.0, 0.95, 0.08, "sine"))
        beat = index % 4
        if drum == "drive" or beat == 0 or (drum == "hats" and beat == 2):
            mix_at(buffer, start, tone(70.0, 0.08, 0.2 if beat == 0 else 0.1, "sine"))
        if drum in ("soft", "hats", "drive") and beat % 2 == 1:
            mix_at(buffer, start, noise(0.03, 0.045, index + 3))
        elif drum == "sparse" and beat == 2:
            mix_at(buffer, start, noise(0.03, 0.03, index + 5))
        if pulse and beat % 2 == 0:
            mix_at(buffer, start, tone(pad / 2.0, 0.08, 0.14, "square"))
        if beat == 0:
            mix_at(buffer, start, tone(pad, 0.5, 0.03, "tri"))
        start += step
        index += 1
    _reverb(buffer)
    peak = max(1e-6, max(abs(s) for s in buffer))
    return [s / peak * 0.7 for s in buffer]


def main() -> None:
    write_wav(ROOT / "music_town.wav", long_track([392, 440, 494, 587, 494, 440], [349, 392, 440, 523, 440, 392], "sine", 196, 48.0, False, "soft"))
    write_wav(ROOT / "music_lantern_hollow.wav", long_track([293, 349, 392, 349, 330, 294], [247, 294, 349, 330, 277, 247], "tri", 146, 48.0, False, "sparse"))
    write_wav(ROOT / "music_crystal_depths.wav", long_track([523, 659, 784, 659, 587, 523], [494, 587, 698, 659, 554, 494], "sine", 261, 48.0, False, "hats"))
    write_wav(ROOT / "music_ember_sanctuary.wav", long_track([220, 247, 196, 220, 185, 196], [185, 220, 247, 220, 196, 174], "square", 110, 48.0, False, "drive"))
    write_wav(ROOT / "music_lantern_hollow_deep.wav", long_track([247, 311, 370, 311, 277, 247], [220, 277, 330, 294, 247, 220], "tri", 123, 52.0, False, "sparse"))
    write_wav(ROOT / "music_crystal_depths_deep.wav", long_track([698, 784, 880, 784, 659, 587], [659, 784, 880, 784, 698, 659], "sine", 220, 52.0, False, "hats"))
    write_wav(ROOT / "music_ember_sanctuary_deep.wav", long_track([185, 220, 165, 196, 147, 165], [147, 185, 220, 196, 165, 147], "square", 92, 52.0, False, "drive"))
    write_wav(ROOT / "sfx_hit.wav", tone(520, 0.08, 0.35, "square") + tone(280, 0.12, 0.2, "sine"))
    write_wav(ROOT / "sfx_hurt.wav", tone(240, 0.16, 0.3, "tri") + noise(0.08, 0.08, 3))
    write_wav(ROOT / "sfx_faint.wav", tone(180, 0.4, 0.25, "sine") + tone(120, 0.45, 0.18, "tri"))
    write_wav(ROOT / "sfx_trap.wav", noise(0.12, 0.28, 9) + tone(140, 0.14, 0.2, "square"))
    write_wav(ROOT / "sfx_hunger.wav", tone(660, 0.1, 0.12, "sine") + tone(540, 0.16, 0.1, "sine"))
    write_wav(ROOT / "sfx_telegraph.wav", tone(180, 0.22, 0.22, "tri") + tone(360, 0.18, 0.12, "sine"))
    write_wav(ROOT / "sfx_step.wav", noise(0.04, 0.12, 4))
    write_wav(ROOT / "sfx_ui.wav", tone(880, 0.05, 0.12, "sine"))
    write_wav(ROOT / "sting_victory.wav", tone(523, 0.18, 0.22, "sine") + tone(659, 0.22, 0.2, "sine") + tone(784, 0.28, 0.18, "sine"))
    write_wav(ROOT / "sting_defeat.wav", tone(196, 0.3, 0.22, "tri") + tone(146, 0.36, 0.18, "sine"))
    write_wav(ROOT / "sting_boss.wav", tone(110, 0.2, 0.2, "square") + tone(165, 0.24, 0.16, "tri"))
    write_wav(ROOT / "music_boss_lantern_hollow.wav", long_track([220, 277, 330, 277, 247, 220], [196, 247, 294, 277, 220, 196], "tri", 110, 46.0, True, "drive"))
    write_wav(ROOT / "music_boss_crystal_depths.wav", long_track([440, 554, 659, 554, 494, 440], [392, 494, 587, 554, 440, 392], "sine", 220, 46.0, True, "hats"))
    write_wav(ROOT / "music_boss_ember_sanctuary.wav", long_track([146, 174, 196, 164, 138, 146], [130, 164, 196, 174, 146, 130], "square", 73, 46.0, True, "drive"))
    write_wav(ROOT / "sfx_hit_spark.wav", tone(980, 0.05, 0.18, "sine") + tone(1460, 0.04, 0.1, "sine"))
    write_wav(ROOT / "ambience_town.wav", ambience(4.0, 196.0, 2))
    write_wav(ROOT / "ambience_lantern_hollow.wav", ambience(4.4, 146.0, 5))
    write_wav(ROOT / "ambience_crystal_depths.wav", ambience(4.2, 220.0, 8))
    write_wav(ROOT / "ambience_ember_sanctuary.wav", ambience(4.6, 110.0, 13))
    print("wrote audio under", ROOT)


if __name__ == "__main__":
    main()
