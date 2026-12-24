# Surfaces of the showroom, all tiling: brick, concrete, charcoal floor, walnut, duct, rug. py blender/hall_tex.py
import os

import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out', 'tex')
os.makedirs(OUT, exist_ok=True)


def noise(h, w, cy, cx, seed, octaves=5, fall=0.5):
    """Tiling cloud noise, about -1..1. cy, cx = cells down and across."""
    r = np.random.default_rng(seed)
    out = np.zeros((h, w))
    amp, tot = 1.0, 0.0
    for _ in range(octaves):
        g = r.normal(size=(cy, cx))
        y = np.arange(h) / h * cy
        x = np.arange(w) / w * cx
        yy, xx = np.meshgrid(y, x, indexing='ij')
        out += amp * map_coordinates(g, [yy, xx], order=3, mode='grid-wrap')
        tot += amp * amp
        amp *= fall
        cy, cx = min(cy * 2, h // 2), min(cx * 2, w // 2)
    return out / np.sqrt(tot) / 1.6


def warp(a, dy, dx):
    h, w = a.shape[:2]
    yy, xx = np.meshgrid(np.arange(h), np.arange(w), indexing='ij')
    if a.ndim == 2:
        return map_coordinates(a, [yy + dy, xx + dx], order=1, mode='grid-wrap')
    return np.stack([map_coordinates(a[..., i], [yy + dy, xx + dx], order=1, mode='grid-wrap') for i in range(a.shape[-1])], -1)


def normal(hgt, strength):
    dx = (np.roll(hgt, -1, 1) - np.roll(hgt, 1, 1)) * strength
    dy = (np.roll(hgt, 1, 0) - np.roll(hgt, -1, 0)) * strength
    n = np.stack([-dx, -dy, np.ones_like(hgt)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def lin(h):
    h = h.lstrip('#')
    c = np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def srgb(c):
    c = np.clip(c, 0, 1)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def save(name, col=None, rough=None, nrm=None, q=90):
    if col is not None:
        Image.fromarray((srgb(col) * 255 + 0.5).astype('uint8')).save(os.path.join(OUT, name + '.png'))
    if rough is not None:
        r = (np.clip(rough, 0, 1) * 255).astype('uint8')
        Image.fromarray(np.stack([np.full_like(r, 255), r, np.zeros_like(r)], -1)).save(os.path.join(OUT, name + '_orm.png'))
    if nrm is not None:
        Image.fromarray((np.clip(nrm, 0, 1) * 255 + 0.5).astype('uint8')).save(os.path.join(OUT, name + '_n.png'))


def mix(a, b, t):
    return a + (b - a) * np.asarray(t)[..., None] if np.ndim(t) == 2 else a + (b - a) * t


def brick():
    """0.96 m across (4 bricks), 1.02 m up (12 courses). Old reds and burnt browns, light lime mortar, lit from above."""
    n = 1024
    S = 2
    h = w = n * S
    rng = np.random.default_rng(7)
    rows, cols = 12, 4
    hgt = np.zeros((h, w))
    tint = np.zeros((h, w, 3))
    yy, xx = np.meshgrid((np.arange(h) + 0.5) / h, (np.arange(w) + 0.5) / w, indexing='ij')
    wy = noise(h, w, 24, 24, 3, 4) * 0.0016 * h
    wx = noise(h, w, 24, 24, 4, 4) * 0.0014 * w
    Y = (yy * h + wy) / h % 1.0
    X = (xx * w + wx) / w % 1.0
    row = np.floor(Y * rows).astype(int) % rows
    shift = np.where(row % 2, 0.5, 0.0)
    cx = X * cols + shift
    col = np.floor(cx).astype(int) % cols
    u = cx - np.floor(cx)
    v = Y * rows - np.floor(Y * rows)
    du = np.minimum(u, 1 - u) * 0.24
    dv = np.minimum(v, 1 - v) * 0.085
    d = np.minimum(du, dv)
    edge = 0.0052 + noise(h, w, 40, 40, 5, 4) * 0.0013
    # rounded corners
    q = np.hypot(np.maximum(0.018 - du, 0), np.maximum(0.018 - dv, 0))
    d = np.where((du < 0.018) & (dv < 0.018), np.maximum(0.018 - q, 0), d)
    face = np.clip((d - edge) / 0.0045, 0, 1)
    face = face * face * (3 - 2 * face)
    pal = [lin(c) for c in ('#6f3a2b', '#7d4431', '#5f3226', '#8a4e38', '#4a2a22', '#74402f', '#93604a', '#3d2622', '#6a3b2e')]
    pick = rng.integers(0, len(pal), (rows, cols))
    lift = rng.normal(0, 0.16, (rows, cols))
    lev = rng.random((rows, cols))
    base = np.array(pal)[pick[row, col]] * (1 + lift[row, col])[..., None]
    speck = noise(h, w, 90, 90, 11, 4, 0.7)
    cloud = noise(h, w, 10, 10, 12, 5)
    base = base * (1 + 0.2 * speck + 0.18 * cloud)[..., None]
    burnt = np.clip(noise(h, w, 7, 7, 14, 3) - 0.55, 0, 1)[..., None]
    base = base * (1 - 0.5 * burnt)
    pits = np.clip(noise(h, w, 150, 150, 15, 2) - 0.85, 0, 1) * 1.6
    mortar = lin('#9b9284') * (1 + 0.16 * noise(h, w, 120, 120, 16, 3)[..., None] + 0.12 * cloud[..., None])
    smear = np.clip(noise(h, w, 14, 14, 18, 4) - 0.75, 0, 1)[..., None] * 0.55
    c = mix(mortar, base, face) if False else mortar + (base - mortar) * face[..., None]
    c = c + (mortar - c) * smear * face[..., None]
    hgt = face * (0.75 + 0.25 * lev[row, col]) + 0.05 * speck * face - 0.3 * pits * face + 0.05 * noise(h, w, 100, 100, 19, 3) * (1 - face)
    # shade it as if the lamps were above: this is what gives a flat wall its depth
    low = gaussian_filter(hgt, 5 * S, mode='wrap')
    ao = np.clip(1 + (hgt - low) * 0.95, 0.35, 1.18)
    up = gaussian_filter(np.roll(hgt, 2 * S, 0) - np.roll(hgt, -2 * S, 0), 0.8 * S, mode='wrap')
    c = c * ao[..., None] * np.clip(1 - up * 0.42, 0.5, 1.5)[..., None]
    f = lambda a: zoom(a, (0.5, 0.5) + ((1,) if a.ndim == 3 else ()), order=1) if False else a.reshape(n, 2, n, 2, *a.shape[2:]).mean((1, 3))  # noqa: E731
    save('brick', f(c), f(0.86 - 0.1 * face), normal(gaussian_filter(f(hgt), 0.7, mode='wrap'), 2.6))


def concrete():
    """2.4 m square: cast panels with fine joints, tie holes, clouds and pores."""
    n = 1024
    cl = noise(n, n, 3, 3, 21, 6, 0.55)
    st = noise(n, n, 3, 12, 22, 5, 0.6)
    fine = noise(n, n, 180, 180, 23, 2)
    pores = np.clip(noise(n, n, 110, 110, 24, 2) - 1.05, 0, 1) * 2.4
    v = 1 + 0.13 * cl + 0.05 * st + 0.045 * fine - 0.3 * np.clip(pores, 0, 1)
    c = lin('#86847f')[None, None] * v[..., None]
    c = c * (1 + 0.03 * np.stack([cl, 0 * cl, -cl], -1))
    hgt = 0.02 * fine - 0.35 * np.clip(pores, 0, 1)
    y, x = np.mgrid[0:n, 0:n] / n
    jo = np.minimum(np.minimum(x, 1 - x) * 2.4, np.minimum(np.abs(y - 0), np.abs(1 - y)) * 2.4)
    j = np.clip(1 - jo / 0.0045, 0, 1)
    soft = np.clip(1 - jo / 0.03, 0, 1) ** 2
    holes = np.zeros((n, n))
    ring = np.zeros((n, n))
    for hx in (0.125, 0.375, 0.625, 0.875):
        for hy in (0.25, 0.75):
            r = np.hypot((x - hx) * 2.4, (y - hy) * 2.4)
            holes = np.maximum(holes, np.clip((0.016 - r) / 0.003, 0, 1))
            ring = np.maximum(ring, np.clip(1 - np.abs(r - 0.02) / 0.01, 0, 1))
    c = c * (1 - 0.62 * j - 0.1 * soft - 0.55 * holes - 0.12 * ring)[..., None]
    save('concrete2', c, 0.78 + 0.06 * cl, normal(hgt - j * 0.8 - holes * 1.2, 1.6))


def floor():
    """2.4 m square: four 1.2 m slabs of dark honed stone, hairline joints."""
    n = 1024
    rng = np.random.default_rng(5)
    c1 = noise(n, n, 4, 4, 31, 6, 0.6)
    ve = np.abs(noise(n, n, 3, 4, 32, 5, 0.55))
    vein = np.clip(1 - ve / 0.05, 0, 1) ** 2
    sp = noise(n, n, 200, 200, 33, 2)
    y, x = np.mgrid[0:n, 0:n] / n
    t = np.array([[0.0, 0.05], [-0.045, 0.02]])[(y * 2).astype(int) % 2, (x * 2).astype(int) % 2]
    v = 1 + 0.16 * c1 + 0.1 * sp + t + 0.28 * vein
    c = lin('#3b3c3e')[None, None] * v[..., None]
    fx, fy = (x * 2) % 1, (y * 2) % 1
    d = np.minimum(np.minimum(fx, 1 - fx), np.minimum(fy, 1 - fy)) * 1.2
    j = np.clip(1 - d / 0.0028, 0, 1)
    c = c * (1 - 0.65 * j)[..., None]
    smear = noise(n, n, 6, 6, 35, 5, 0.6)
    r = 0.3 + 0.055 * c1 + 0.075 * np.clip(smear, -1, 1) + 0.5 * j + 0.02 * sp
    save('floor', c, r, normal(gaussian_filter(-j, 0.8, mode='wrap'), 1.2))


def walnut():
    """1.2 m square, grain running up: eight boards."""
    n = 1024
    rng = np.random.default_rng(12)
    boards = 8
    out = np.zeros((n, n, 3))
    hgt = np.zeros((n, n))
    y, x = np.mgrid[0:n, 0:n] / n
    dark, mid, light = lin('#2e1a10'), lin('#5b3620'), lin('#86573a')
    for b in range(boards):
        w = n // boards
        s = slice(b * w, (b + 1) * w)
        yy, xx = y[:, s], (x[:, s] - b / boards) * boards
        cx = rng.uniform(-0.6, 1.6)
        bend = noise(n, n, 2, 2, 50 + b, 3)[:, s] * 0.5
        rings = np.sqrt((xx - cx) ** 2 + (0.18 * np.sin(yy * 2 * np.pi + b) + bend * 0.35) ** 2) * rng.uniform(5, 9) + bend * 1.3
        a = rings % 1.0
        g = np.minimum(a / 0.75, (1 - a) / 0.25)
        fib = noise(n, n, 5, 340, 70 + b, 2)[:, s]
        big = noise(n, n, 3, 9, 90 + b, 3)[:, s]
        t = np.clip(0.52 - 0.34 * g + 0.17 * fib + 0.2 * big + rng.uniform(-0.12, 0.12), 0, 1)
        c = np.where(t[..., None] < 0.5, dark + (mid - dark) * (t[..., None] * 2), mid + (light - mid) * (t[..., None] * 2 - 1))
        e = np.minimum(xx, 1 - xx) * (1.2 / boards)
        j = np.clip(1 - e / 0.0016, 0, 1)
        out[:, s] = c * (1 - 0.75 * j)[..., None]
        hgt[:, s] = 0.05 * fib - j
    save('walnut2', out, 0.44 + 0.1 * noise(n, n, 4, 60, 99, 3), normal(hgt, 0.9))


def duct():
    """Spiral duct: the lock seam climbs one pitch per turn. u along (0.12 m a tile), v round."""
    h, w = 256, 256
    y, x = np.mgrid[0:h, 0:w]
    u = (x / w + y / h) % 1.0
    seam = np.exp(-(((u - 0.5) / 0.05) ** 2)) - 0.6 * np.exp(-(((u - 0.62) / 0.03) ** 2))
    cl = noise(h, w, 4, 4, 41, 4)
    c = lin('#a4a8ab')[None, None] * (1 + 0.1 * cl - 0.25 * np.exp(-(((u - 0.6) / 0.035) ** 2)))[..., None]
    save('duct', c, 0.42 + 0.06 * cl, normal(seam * 1.3, 2.2))


def rug():
    """A hand-knotted runner: border bands and a quiet diamond field, 1 tile = the whole rug (4.4 x 3.2 m)."""
    h, w = 768, 1056
    y, x = np.mgrid[0:h, 0:w]
    X, Y = x / w * 4.4, y / h * 3.2
    d = np.minimum(np.minimum(X, 4.4 - X), np.minimum(Y, 3.2 - Y))
    base, red, sand, ink = lin('#2a2d33'), lin('#5d2a20'), lin('#a08a66'), lin('#15161a')
    c = np.broadcast_to(base, (h, w, 3)).copy()
    k = (np.abs((X * 2.5) % 1 - 0.5) + np.abs((Y * 2.5) % 1 - 0.5))
    c[(np.abs(k - 0.32) < 0.035) & (d > 0.5)] = sand * 0.8
    c[(k < 0.12) & (d > 0.5)] = red
    for a, b, col in ((0.0, 0.05, ink), (0.05, 0.11, red), (0.11, 0.13, sand), (0.13, 0.36, ink * 1.4), (0.36, 0.38, sand), (0.38, 0.46, red)):
        c[(d >= a) & (d < b)] = col
    z = (np.abs(((X + Y) * 5) % 1 - 0.5) < 0.13) & (d >= 0.16) & (d < 0.33)
    c[z] = sand * 0.9
    knot = 0.86 + 0.14 * np.sin(x * np.pi / 1.5) * np.sin(y * np.pi / 1.5)
    c = c * (knot * (1 + 0.13 * noise(h, w, 30, 44, 61, 4)))[..., None]
    save('rug', c)


def rock():
    """1.3 m square of grey-brown stone: ridges, grit, a few pale veins."""
    n = 1024
    a = 1 - np.abs(noise(n, n, 5, 5, 81, 7, 0.62)) * 1.4
    b = noise(n, n, 9, 9, 82, 6, 0.6)
    g = noise(n, n, 220, 220, 83, 2)
    v = np.clip(1 - np.abs(noise(n, n, 3, 5, 84, 5)) / 0.03, 0, 1) ** 2
    h = 0.6 * a + 0.3 * b + 0.08 * g
    low = gaussian_filter(h, 14, mode='wrap')
    c = mix(lin('#4b4540'), lin('#8a8176'), np.clip(0.42 + 0.3 * a - 0.12 + 0.2 * b, 0, 1))
    c = c * np.clip(1 + (h - low) * 0.9 + 0.1 * g, 0.4, 1.5)[..., None]
    c = c + (lin('#b9b0a2') - c) * (v * 0.35)[..., None]
    save('rock', c, 0.9 + 0.05 * g, normal(gaussian_filter(h, 1.0, mode='wrap'), 7))


if __name__ == '__main__':
    import sys

    todo = sys.argv[1:] or ['brick', 'concrete', 'floor', 'walnut', 'duct', 'rug', 'rock']
    for f in todo:
        globals()[f]()
    print('ok', todo)
