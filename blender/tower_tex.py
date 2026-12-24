"""Surfaces of the building, all tiling: cladding, paving, tile, timber deck, turf, slatted ceiling. py blender/tower_tex.py"""
import numpy as np
from hall_tex import lin, mix, noise, normal, save
from scipy.ndimage import gaussian_filter


def grid(n, nx, ny, stagger=0.0):
    """Tile numbers and distance to the nearest joint, in tiles."""
    y, x = np.meshgrid((np.arange(n) + 0.5) / n, (np.arange(n) + 0.5) / n, indexing='ij')
    r = np.floor(y * ny).astype(int)
    fx = x * nx + (r % 2) * stagger
    c = np.floor(fx).astype(int) % nx
    u, v = fx - np.floor(fx), y * ny - r
    return r, c, u, v


def clad(n=1024):
    """3.6 m square, one floor high: pale champagne panels 1.8 x 1.2 m with fine open joints and a sandy grain."""
    W = 3.6
    r, c, u, v = grid(n, 2, 3, 0.5)
    d = np.minimum(np.minimum(u, 1 - u) * W / 2, np.minimum(v, 1 - v) * W / 3)
    joint = np.clip(1 - d / 0.0045, 0, 1)
    rng = np.random.default_rng(3)
    lift = rng.normal(0, 0.018, (3, 2))[r, c]
    grain = noise(n, n, 200, 200, 5, 3, 0.8)
    cloud = noise(n, n, 6, 6, 9, 5)
    vein = noise(n, n, 5, 26, 12, 5, 0.6)
    base = lin('#cdc0a9')[None, None] * (1 + lift + 0.05 * grain + 0.035 * cloud + 0.03 * vein)[..., None]
    pits = np.clip(noise(n, n, 160, 160, 21, 2) - 0.95, 0, 1)
    base = base * (1 - 0.5 * pits)[..., None]
    col = mix(base, lin('#6d6354')[None, None] * np.ones((n, n, 1)), joint * 0.75)
    h = grain * 0.12 - pits * 0.7 - joint * 1.5
    save('clad', col, 0.62 + 0.08 * grain + 0.1 * joint, normal(gaussian_filter(h, 0.6, mode='wrap'), 0.9))


def paving(n=1024):
    """2.4 m square: light grey granite planks 0.3 x 1.2 m, flamed finish."""
    r, c, u, v = grid(n, 2, 8, 0.5)
    d = np.minimum(np.minimum(u, 1 - u) * 1.2, np.minimum(v, 1 - v) * 0.3)
    joint = np.clip(1 - d / 0.004, 0, 1)
    rng = np.random.default_rng(8)
    lift = rng.normal(0, 0.06, (8, 2))[r, c]
    speck = noise(n, n, 240, 240, 2, 2, 0.8)
    dark = np.clip(noise(n, n, 200, 200, 4, 2) - 0.5, 0, 1)
    comb = noise(n, n, 220, 10, 6, 2, 0.6)
    cloud = noise(n, n, 5, 5, 7, 5)
    base = lin('#a9a9a6')[None, None] * (1 + lift + 0.09 * speck + 0.06 * comb + 0.06 * cloud - 0.35 * dark)[..., None]
    col = mix(base, lin('#4a4a48')[None, None] * np.ones((n, n, 1)), joint * 0.85)
    save('paving2', col, 0.66 + 0.06 * speck + 0.12 * joint, normal(gaussian_filter(0.25 * speck + 0.3 * comb - 2.0 * joint, 0.7, mode='wrap'), 0.9))


def tile(n=1024):
    """1.6 m square: four 0.8 m vitrified tiles, honed grey, tight joints."""
    r, c, u, v = grid(n, 2, 2)
    d = np.minimum(np.minimum(u, 1 - u), np.minimum(v, 1 - v)) * 0.8
    joint = np.clip(1 - d / 0.0022, 0, 1)
    rng = np.random.default_rng(5)
    lift = rng.normal(0, 0.015, (2, 2))[r, c]
    cloud = noise(n, n, 7, 7, 31, 6)
    vein = np.clip(1 - np.abs(noise(n, n, 4, 5, 33, 5, 0.6)) * 14, 0, 1)
    speck = noise(n, n, 220, 220, 35, 2)
    base = lin('#8f8f8d')[None, None] * (1 + lift + 0.07 * cloud + 0.05 * vein + 0.025 * speck)[..., None]
    col = mix(base, lin('#5b5b59')[None, None] * np.ones((n, n, 1)), joint * 0.8)
    save('tile2', col, 0.2 + 0.05 * cloud + 0.5 * joint, normal(-1.2 * gaussian_filter(joint, 0.8, mode='wrap') + 0.02 * cloud, 0.8))


def deck(n=1024):
    """1.44 m across (10 boards), 2.4 m along: oiled hardwood with shadow gaps."""
    y, x = np.meshgrid((np.arange(n) + 0.5) / n, (np.arange(n) + 0.5) / n, indexing='ij')
    b = np.floor(x * 10).astype(int)
    u = x * 10 - b
    d = np.minimum(u, 1 - u) * 0.144
    gap = np.clip(1 - (d - 0.0022) / 0.0014, 0, 1)
    rng = np.random.default_rng(12)
    off = rng.random(10)[b]
    end = np.abs((y + off) % 1.0 - 0.5) * 2.4
    butt = np.clip(1 - end / 0.0025, 0, 1)
    lift = rng.normal(0, 0.13, 10)[b]
    warm = rng.random(10)[b]
    grain = noise(n, n, 5, 170, 41, 4, 0.75)
    fine = noise(n, n, 14, 400, 43, 2, 0.8)
    base = mix(lin('#6b4128')[None, None] * np.ones((n, n, 1)), lin('#8a5a38')[None, None] * np.ones((n, n, 1)), warm)
    base = base * (1 + lift + 0.16 * grain + 0.1 * fine)[..., None]
    k = np.maximum(gap, butt)
    col = base * (1 - 0.93 * k)[..., None]
    ridge = np.sin(u * np.pi * 2 * 9) * 0.35
    save('deck', col, 0.5 + 0.08 * grain + 0.3 * k, normal(gaussian_filter(ridge * 0.35 + 0.15 * grain - 2.6 * k, 0.7, mode='wrap'), 1.0))


def turf(n=1024):
    """2 m square of mown grass."""
    a = noise(n, n, 150, 230, 51, 3, 0.8)
    b = noise(n, n, 230, 150, 52, 3, 0.8)
    blade = np.maximum(a, b)
    patch = noise(n, n, 8, 8, 53, 5)
    dry = np.clip(noise(n, n, 90, 90, 54, 3) - 0.6, 0, 1)
    g = lin('#3d5a24')[None, None] * np.ones((n, n, 1))
    col = mix(g, lin('#6f8a3c')[None, None], np.clip(0.35 + 0.5 * blade, 0, 1)) * (0.92 + 0.16 * patch + 0.16 * blade)[..., None]
    col = mix(col, lin('#8d8450')[None, None], dry * 0.35)
    save('turf', np.clip(col, 0.004, 1), 0.86 + 0.06 * blade, normal(gaussian_filter(blade, 0.8, mode='wrap'), 1.7))


def soffit(n=512):
    """0.96 m square: narrow timber slats with dark gaps, for ceilings outdoors."""
    y, x = np.meshgrid((np.arange(n) + 0.5) / n, (np.arange(n) + 0.5) / n, indexing='ij')
    b = np.floor(x * 12).astype(int)
    u = x * 12 - b
    gap = np.clip(1 - np.abs(np.minimum(u, 1 - u) * 0.08 - 0.0) / 0.012, 0, 1) ** 0.5
    gap = (np.minimum(u, 1 - u) * 0.08 < 0.011).astype(float)
    gap = gaussian_filter(gap, 0.7, mode='wrap')
    rng = np.random.default_rng(14)
    lift = rng.normal(0, 0.1, 12)[b]
    grain = noise(n, n, 4, 120, 61, 4, 0.75)
    base = lin('#8a6440')[None, None] * (1 + lift + 0.16 * grain)[..., None]
    save('soffit', base * (1 - 0.95 * gap)[..., None], 0.55 + 0.35 * gap, normal(gaussian_filter(-2.5 * gap, 0.8, mode='wrap'), 1.0))


if __name__ == '__main__':
    import sys

    for f in sys.argv[1:] or ['clad', 'paving', 'tile', 'deck', 'turf', 'soffit']:
        globals()[f]()
