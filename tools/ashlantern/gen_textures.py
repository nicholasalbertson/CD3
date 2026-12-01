"""Generate Ashlantern's tileable PBR textures (albedo, normal, roughness).

Everything is procedural and original: periodic noise from random spectra and periodic
Voronoi cells, so every map tiles without seams. Run: python3 tools/ashlantern/gen_textures.py
Writes web-psx/assets/hd/<name>_{c,n,r}.jpg (and _e for emissive where used).
"""
import os, sys
import numpy as np
from PIL import Image

N = int(os.environ.get('TEX_SIZE', 1024))
OUT = os.path.join(os.path.dirname(__file__), '..', '..', 'web-psx', 'assets', 'hd')
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(1234)

def noise(n=N, beta=2.0, seed=None):
    """Tileable fractal noise in [0,1] from a 1/f^beta spectrum."""
    r = np.random.default_rng(seed) if seed is not None else rng
    fx = np.fft.fftfreq(n)[:, None]; fy = np.fft.fftfreq(n)[None, :]
    f = np.sqrt(fx * fx + fy * fy); f[0, 0] = 1
    spec = (r.normal(size=(n, n)) + 1j * r.normal(size=(n, n))) / f ** (beta / 2)
    spec[0, 0] = 0
    out = np.real(np.fft.ifft2(spec))
    out -= out.min(); out /= out.max()
    return out

def voronoi(npts, n=N, seed=0, jitter=1.0):
    """Periodic Voronoi: returns (F1 distance, F2-F1 edge distance, cell id), distances in pixels."""
    r = np.random.default_rng(seed)
    pts = r.random((npts, 2)) * n
    yy, xx = np.mgrid[0:n, 0:n].astype(np.float32)
    f1 = np.full((n, n), 1e9, np.float32); f2 = np.full((n, n), 1e9, np.float32); cid = np.zeros((n, n), np.int32)
    for i, (px, py) in enumerate(pts):
        dx = np.abs(xx - px); dx = np.minimum(dx, n - dx)
        dy = np.abs(yy - py); dy = np.minimum(dy, n - dy)
        d = np.sqrt(dx * dx + dy * dy)
        closer = d < f1
        f2 = np.where(closer, f1, np.minimum(f2, d))
        cid = np.where(closer, i, cid)
        f1 = np.where(closer, d, f1)
    return f1, f2 - f1, cid

def normal_from_height(h, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    nz = np.ones_like(h)
    l = np.sqrt(dx * dx + dy * dy + nz * nz)
    n = np.stack([-dx / l, dy / l, nz / l], -1)
    return ((n * 0.5 + 0.5) * 255).clip(0, 255).astype(np.uint8)

def ao_from_height(h, radius=6):
    blur = h.copy()
    for k in range(1, radius + 1, 2):
        blur = (blur + np.roll(blur, k, 0) + np.roll(blur, -k, 0) + np.roll(blur, k, 1) + np.roll(blur, -k, 1)) / 5
    return np.clip(1 - (blur - h) * 3.0, 0.45, 1)

def save(name, color, height, rough, nstrength=6.0, emissive=None, size=None):
    rgb = (np.clip(color, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(rgb).save(os.path.join(OUT, f'{name}_c.jpg'), quality=86, optimize=True)
    Image.fromarray(normal_from_height(height, nstrength)).save(os.path.join(OUT, f'{name}_n.jpg'), quality=82, optimize=True)
    r8 = (np.clip(rough, 0, 1) * 255).astype(np.uint8)
    Image.fromarray(r8).resize((N // 2, N // 2), Image.LANCZOS).save(os.path.join(OUT, f'{name}_r.jpg'), quality=85, optimize=True)
    if emissive is not None:
        e8 = (np.clip(emissive, 0, 1) * 255).astype(np.uint8)
        Image.fromarray(e8).resize((N // 2, N // 2), Image.LANCZOS).save(os.path.join(OUT, f'{name}_e.jpg'), quality=85, optimize=True)
    print('wrote', name)

def tint(gray, c0, c1):
    c0 = np.array(c0)[None, None] / 255; c1 = np.array(c1)[None, None] / 255
    return c0 + (c1 - c0) * gray[..., None]

def cell_rand(cid, seed):
    r = np.random.default_rng(seed).random(cid.max() + 1)
    return r[cid]

def flagstone(name, seed, base0, base1, grout, cells=34, wetness=0.0):
    f1, edge, cid = voronoi(cells, seed=seed)
    n1 = noise(beta=2.2, seed=seed + 1); n2 = noise(beta=1.2, seed=seed + 2); n3 = noise(beta=2.8, seed=seed + 3)
    gw = 5.0
    bevel = np.clip(edge / gw, 0, 1) ** 0.55
    cr = cell_rand(cid, seed + 4)
    tilt = (cell_rand(cid, seed + 5) - 0.5) * 0.25
    height = bevel * (0.75 + 0.15 * cr) + n1 * 0.18 + n2 * 0.05 + tilt * (f1 / 60)
    # chips and cracks
    cracks = noise(beta=1.6, seed=seed + 6)
    crack_mask = np.clip(1 - np.abs(cracks - 0.5) * 60, 0, 1) * (n3 > 0.55)
    height -= crack_mask * 0.25
    g = np.clip(0.35 + 0.45 * n1 + 0.25 * cr + 0.12 * (n2 - 0.5), 0, 1)
    col = tint(g, base0, base1)
    col = col * (1 - (1 - bevel[..., None]) * 0.0) 
    grout_c = np.array(grout)[None, None] / 255
    gmask = (1 - bevel)[..., None]
    col = col * (1 - gmask) + grout_c * gmask
    col *= ao_from_height(height)[..., None]
    moss = np.clip((noise(beta=2.4, seed=seed + 7) - 0.62) * 4, 0, 1) * (1 - bevel * 0.6)
    col = col * (1 - moss[..., None] * 0.55) + np.array([0.24, 0.32, 0.15])[None, None] * moss[..., None] * 0.55
    rough = 0.82 - 0.12 * n2 + 0.12 * (1 - bevel)
    if wetness:
        wet = np.clip((noise(beta=2.6, seed=seed + 8) - (1 - wetness)) * 5, 0, 1)
        col *= (1 - 0.35 * wet[..., None]); rough = rough * (1 - wet * 0.75)
    save(name, col, height, rough, nstrength=9)

def bricks(name, seed, c0, c1, mortar, rows=8, cols=4):
    yy, xx = np.mgrid[0:N, 0:N] / N
    row = np.floor(yy * rows); off = (row % 2) * 0.5
    u = (xx * cols + off) % 1; v = (yy * rows) % 1
    bid = (row * 97 + np.floor(xx * cols + off) % cols).astype(np.int64)
    n1 = noise(beta=2.0, seed=seed); n2 = noise(beta=1.3, seed=seed + 1)
    mu = 0.035; mv = 0.06
    eu = np.minimum(u, 1 - u) / mu; ev = np.minimum(v, 1 - v) / mv
    bevel = np.clip(np.minimum(eu, ev), 0, 1) ** 0.5
    br = np.random.default_rng(seed + 2).random(int(bid.max()) + 1)[bid]
    height = bevel * (0.8 + 0.1 * br) + n1 * 0.25 + n2 * 0.06
    chip = np.clip((noise(beta=1.8, seed=seed + 3) - 0.72) * 6, 0, 1)
    height -= chip * 0.25 * bevel
    stain = noise(beta=1.0, seed=seed + 4)
    g = np.clip(0.15 + 0.45 * n1 + 0.4 * br + 0.15 * (stain - 0.5), 0, 1)
    col = tint(g, c0, c1) * (0.8 + 0.35 * noise(beta=2.6, seed=seed + 5))[..., None]
    col *= (0.6 + 0.4 * bevel)[..., None]
    gm = (1 - bevel)[..., None]
    col = col * (1 - gm) + (np.array(mortar)[None, None] / 255) * gm
    col *= ao_from_height(height)[..., None]
    soot = np.clip(1 - yy, 0, 1) ** 3 * 0.0
    rough = 0.88 - 0.1 * n2
    save(name, col, height, rough, nstrength=10)

def strata(name, seed, c0, c1, accent=None, emissive=False):
    yy, xx = np.mgrid[0:N, 0:N] / N
    ridge = lambda n: 1 - np.abs(n * 2 - 1)
    n1 = noise(beta=2.3, seed=seed + 1); n2 = noise(beta=1.4, seed=seed + 2)
    r1 = ridge(noise(beta=1.9, seed=seed + 5)); r2 = ridge(noise(beta=1.5, seed=seed + 6))
    warp = noise(beta=2.4, seed=seed) * 0.25
    layers = (np.sin((yy + warp) * np.pi * 2 * 5) * 0.5 + 0.5) ** 2
    f1, edge, cid = voronoi(18, seed=seed + 3)
    blocks = np.clip(edge / 9, 0, 1) ** 0.5
    cr = cell_rand(cid, seed + 7)
    height = blocks * (0.45 + 0.25 * cr) + n1 * 0.35 + r1 * 0.25 + r2 * 0.1 + layers * 0.12
    g = np.clip(0.18 + n1 * 0.4 + r1 * 0.2 + cr * 0.25 + layers * 0.1, 0, 1)
    ao = ao_from_height(height, 10)
    col = tint(g, c0, c1) * (ao ** 1.6)[..., None]
    col *= (0.55 + 0.45 * blocks)[..., None]
    em = None
    if accent is not None:
        veins = np.clip(1 - np.abs(noise(beta=1.7, seed=seed + 4) - 0.5) * 26, 0, 1) * (1 - blocks * 0.5)
        a = np.array(accent)[None, None] / 255
        col = col * (1 - veins[..., None] * 0.75) + a * veins[..., None] * 0.75
        if emissive: em = veins[..., None] * a
    rough = 0.92 - 0.2 * n2 * blocks
    save(name, col, height, rough, nstrength=13, emissive=em)

def crystal_floor(name, seed):
    f1, edge, cid = voronoi(70, seed=seed)
    n1 = noise(beta=2.0, seed=seed + 1)
    cr = cell_rand(cid, seed + 2)
    facet = np.clip(edge / 4, 0, 1) ** 0.6
    height = facet * (0.6 + 0.3 * cr) + n1 * 0.15 - (f1 / 80) * 0.2
    g = np.clip(0.2 + 0.5 * cr + 0.3 * n1, 0, 1)
    col = tint(g, (34, 44, 70), (120, 150, 200)) * ao_from_height(height)[..., None]
    glint = np.clip((cr - 0.85) * 6, 0, 1) * facet
    col += np.array([0.35, 0.6, 1.0])[None, None] * glint[..., None] * 0.5
    rough = 0.25 + 0.5 * (1 - facet) + 0.2 * n1
    save(name, col, height, rough, nstrength=8, emissive=glint[..., None] * np.array([0.3, 0.6, 1.0])[None, None])

def basalt_lava(name, seed):
    f1, edge, cid = voronoi(40, seed=seed)
    n1 = noise(beta=2.2, seed=seed + 1); n2 = noise(beta=1.4, seed=seed + 2)
    plate = np.clip(edge / 6, 0, 1) ** 0.5
    height = plate * 0.8 + n1 * 0.25
    g = np.clip(0.15 + 0.35 * n1 + 0.2 * n2, 0, 1)
    col = tint(g, (22, 16, 14), (92, 70, 60)) * ao_from_height(height)[..., None]
    lava = (1 - plate) ** 2
    hot = np.array([1.0, 0.42, 0.08])[None, None]
    col = col * (1 - lava[..., None]) + hot * lava[..., None] * 0.9
    rough = 0.95 - 0.5 * lava
    save(name, col, height, rough, nstrength=10, emissive=hot * lava[..., None])

def planks(name, seed):
    yy, xx = np.mgrid[0:N, 0:N] / N
    boards = 6
    row = np.floor(yy * boards); v = (yy * boards) % 1
    off = np.random.default_rng(seed).random(boards)[row.astype(int)]
    u = (xx + off) % 1
    warp = noise(beta=2.4, seed=seed + 1) * 0.08
    grain = np.sin((v + warp * 3 + u * 0.05) * np.pi * 2 * 14 + noise(beta=1.6, seed=seed + 2) * 6) * 0.5 + 0.5
    seam_v = np.clip(np.minimum(v, 1 - v) / 0.03, 0, 1) ** 0.6
    cut = (np.abs(((u * 2) % 1) - 0.5) > 0.495)
    seam = seam_v * (1 - cut * 0.8)
    br = np.random.default_rng(seed + 3).random(boards)[row.astype(int)]
    height = seam * (0.7 + grain * 0.12) + noise(beta=1.3, seed=seed + 4) * 0.05
    g = np.clip(0.3 + 0.35 * grain + 0.25 * br, 0, 1)
    col = tint(g, (88, 54, 30), (176, 122, 74)) * ao_from_height(height)[..., None]
    col *= (0.35 + 0.65 * seam)[..., None]
    rough = 0.6 + 0.2 * grain
    save(name, col, height, rough, nstrength=6)

def ground(name, seed, c0, c1, blades=False):
    n1 = noise(beta=2.0, seed=seed); n2 = noise(beta=1.1, seed=seed + 1); n3 = noise(beta=2.6, seed=seed + 2)
    height = n1 * 0.5 + n2 * 0.25
    g = np.clip(0.2 + 0.5 * n1 + 0.3 * n2, 0, 1)
    col = tint(g, c0, c1)
    if blades:
        streak = noise(beta=0.6, seed=seed + 3)
        col *= (0.75 + 0.5 * streak)[..., None]
        height += streak * 0.4
        dry = np.clip((n3 - 0.6) * 4, 0, 1)
        col = col * (1 - dry[..., None] * 0.5) + np.array([0.55, 0.5, 0.3])[None, None] * dry[..., None] * 0.5
        flowers = (np.random.default_rng(seed + 4).random((N, N)) > 0.9993)
        for k in range(2): flowers = flowers | np.roll(flowers, 1, k)
        col[flowers] = [0.95, 0.9, 0.6]
    else:
        pebbles = np.clip((noise(beta=0.8, seed=seed + 5) - 0.7) * 5, 0, 1)
        height += pebbles * 0.4
        col *= (1 + pebbles[..., None] * 0.25)
    col *= ao_from_height(height)[..., None]
    rough = 0.92 - 0.08 * n2
    save(name, col, height, rough, nstrength=7)

def cobbles(name, seed):
    f1, edge, cid = voronoi(90, seed=seed)
    n1 = noise(beta=2.0, seed=seed + 1)
    cr = cell_rand(cid, seed + 2)
    dome = np.clip(edge / 7, 0, 1) ** 0.4
    height = dome * (0.7 + 0.2 * cr) + n1 * 0.12
    g = np.clip(0.3 + 0.4 * cr + 0.3 * n1, 0, 1)
    col = tint(g, (110, 100, 88), (196, 184, 164))
    gm = (1 - dome)[..., None]
    col = col * (1 - gm) + np.array([0.32, 0.28, 0.22])[None, None] * gm
    col *= ao_from_height(height)[..., None]
    rough = 0.75 - 0.15 * dome * cr
    save(name, col, height, rough, nstrength=9)

def fur(name, seed):
    n = N // 2
    a = noise(n=n, beta=0.9, seed=seed)
    # stretch along one axis for fibre direction, then wrap-safe blur across
    b = (a + np.roll(a, 1, 0) + np.roll(a, 2, 0) + np.roll(a, 3, 0) + np.roll(a, 4, 0)) / 5
    h = b * 0.8 + noise(n=n, beta=1.6, seed=seed + 1) * 0.2
    Image.fromarray(normal_from_height(h, 10)).save(os.path.join(OUT, f'{name}_n.jpg'), quality=85, optimize=True)
    print('wrote', name)

if __name__ == '__main__':
    only = set(sys.argv[1:])
    jobs = {
        'stone': lambda: flagstone('stone', 11, (92, 84, 74), (176, 164, 146), (52, 46, 40), wetness=0.35),
        'wall': lambda: bricks('wall', 21, (98, 84, 70), (170, 150, 128), (60, 52, 44)),
        'cliff': lambda: strata('cliff', 31, (60, 66, 84), (140, 150, 176), accent=(120, 200, 255), emissive=True),
        'cliffember': lambda: strata('cliffember', 41, (40, 26, 22), (120, 84, 70), accent=(255, 110, 30), emissive=True),
        'crystal': lambda: crystal_floor('crystal', 51),
        'lava': lambda: basalt_lava('lava', 61),
        'wood': lambda: planks('wood', 71),
        'grass': lambda: ground('grass', 81, (52, 88, 34), (128, 170, 72), blades=True),
        'dirt': lambda: ground('dirt', 91, (84, 64, 44), (150, 120, 88)),
        'cobble': lambda: cobbles('cobble', 101),
        'fur': lambda: fur('fur', 111),
    }
    for k, f in jobs.items():
        if not only or k in only: f()
