"""Things that stand about the building many times over. Each is built once; the page and Blender place copies."""
import math

import numpy as np
import cars
import props as P
from arch import bar, box, face, flat, rect
from kit import R, T, V, Kit, unit


def chair(k, seat='wood', legs='black', arms=False):
    """Faces +y; the back is at -y."""
    for x in (-0.19, 0.19):
        bar(k, legs, (x, 0.19, 0), (x * 0.95, 0.17, 0.44), 0.024)
        bar(k, legs, (x, -0.22, 0), (x * 0.95, -0.2, 0.84), 0.024)
        if arms:
            bar(k, legs, (x * 1.12, 0.16, 0.64), (x * 1.05, -0.2, 0.66), 0.026)
    k.rbox(seat, (0, 0, 0.45), (0.42, 0.42, 0.03), 0.012, 1)
    k.rbox(seat, (0, -0.215, 0.72), (0.4, 0.022, 0.24), 0.01, 1)


def round_seats(k, n, r, **o):
    for i in range(n):
        a = i * 2 * math.pi / n
        with k.at(R('z', a), T(0, -r, 0)):
            chair(k, **o)


def cafe4(k):
    k.rbox('wood', (0, 0, 0.735), (0.78, 0.78, 0.03), 0.008, 1)
    bar(k, 'black', (0, 0, 0.02), (0, 0, 0.72), 0.06)
    k.rbox('black', (0, 0, 0.012), (0.46, 0.46, 0.022), 0.006, 1)
    round_seats(k, 4, 0.66)


def cafe2(k):
    k.rbox('wood', (0, 0, 0.735), (0.68, 0.6, 0.03), 0.008, 1)
    bar(k, 'black', (0, 0, 0.02), (0, 0, 0.72), 0.05)
    k.rbox('black', (0, 0, 0.012), (0.4, 0.4, 0.022), 0.006, 1)
    round_seats(k, 2, 0.58)


def dine(k):
    k.rbox('chair_white', (0, 0, 0.735), (0.84, 1.7, 0.032), 0.01, 1)
    for x in (-0.36, 0.36):
        for y in (-0.76, 0.76):
            bar(k, 'chair_white', (x, y, 0), (x, y, 0.72), 0.045)
    for sx in (-1, 1):
        for y in (-0.52, 0.0, 0.52):
            with k.at(T(sx * 0.68, y, 0), R('z', sx * math.pi / 2)):
                chair(k, 'chair_white', 'chair_white')
    for y in (-0.52, 0, 0.52):
        for sx in (-1, 1):
            k.lathe('white', [(0, 0.752), (0.1, 0.752), (0.115, 0.764), (0.1, 0.76), (0, 0.757)], (sx * 0.24, y, 0), (0, 0, 1), 14, out=None)


def stool(k):
    k.rbox('leather_tan', (0, 0, 0.76), (0.36, 0.36, 0.07), 0.03, 2)
    for x in (-0.15, 0.15):
        for y in (-0.15, 0.15):
            bar(k, 'black', (x * 1.25, y * 1.25, 0), (x, y, 0.73), 0.022)
    for a, b in (((-0.18, -0.18), (0.18, -0.18)), ((0.18, -0.18), (0.18, 0.18)), ((0.18, 0.18), (-0.18, 0.18)), ((-0.18, 0.18), (-0.18, -0.18))):
        bar(k, 'black', (*a, 0.28), (*b, 0.28), 0.018)


def bench(k):
    k.rbox('pale', (0, 0, 0.2), (1.9, 0.5, 0.4), 0.012, 1)
    for i in range(5):
        k.rbox('wood', (0, -0.21 + i * 0.105, 0.435), (1.98, 0.09, 0.04), 0.008, 1)


def bench_l(k):
    """The low corner seat of the film, slatted, with a reclining end."""
    k.rbox('charcoal', (0, 0, 0.16), (2.8, 0.72, 0.18), 0.01, 1)
    k.rbox('charcoal', (1.04, 1.1, 0.16), (0.72, 1.5, 0.18), 0.01, 1)
    for i in range(6):
        k.rbox('wood', (0, -0.31 + i * 0.124, 0.29), (2.86, 0.108, 0.035), 0.006, 1)
    for i in range(6):
        k.rbox('wood', (0.73 + i * 0.124, 1.13, 0.29), (0.108, 1.5, 0.035), 0.006, 1)
    with k.at(T(-1.05, 0, 0.32), R('y', math.radians(38))):
        k.rbox('wood', (-0.36, 0, 0.0), (0.8, 0.66, 0.03), 0.008, 1)


def parasol(k):
    k.lathe('alu', [(0.025, 0), (0.025, 2.62), (0, 2.66)], (0, 0, 0), (0, 0, 1), 10)
    k.rbox('charcoal', (0, 0, 0.04), (0.6, 0.6, 0.08), 0.02, 1)
    r, z0, z1 = 1.42, 2.12, 2.62
    c = [(-r, -r, z0), (r, -r, z0), (r, r, z0), (-r, r, z0), (0, 0, z1)]
    k.add('canvas', c, [(0, 1, 4), (1, 2, 4), (2, 3, 4), (3, 0, 4)], None, 10, out=None)
    k.add('canvas', c[:4] + [(x, y, z0 - 0.16) for x, y, _ in c[:4]], [(4, 5, 1, 0), (5, 6, 2, 1), (6, 7, 3, 2), (7, 4, 0, 3)], None, 10, out=None)
    for x, y, _ in c[:4]:
        bar(k, 'alu', (0, 0, z1 - 0.06), (x, y, z0 - 0.02), 0.014)


def sofa(k):
    P.sofa(k, 2.1, 3)


def armchair(k):
    P.armchair(k)


def low_table(k):
    k.rbox('walnut_h', (0, 0, 0.37), (1.1, 0.6, 0.035), 0.008, 1)
    for x in (-0.48, 0.48):
        for y in (-0.24, 0.24):
            bar(k, 'black', (x, y, 0), (x, y, 0.36), 0.024)


# ---- plants
def blade(k, mat, base, d, length, width, droop, lift=0.0, n=3):
    """A strap leaf that arches over."""
    d = unit(V(*d))
    side = unit(np.cross(d, V(0, 0, 1)) + 1e-6)
    v, f = [], []
    p = V(*base)
    for i in range(n + 1):
        t = i / n
        w = width * (0.55 + 0.75 * t) * (1 - t) ** 0.55 if t < 1 else 0
        q = p + d * length * t + V(0, 0, -droop * length * t * t + lift * t)
        if i < n:
            v += [q - side * w / 2, q + side * w / 2]
        else:
            v += [q]
    for i in range(n - 1):
        f.append((2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2))
    f.append((2 * n - 2, 2 * n - 1, 2 * n))
    k.add(mat, v, f, None, 60, out=None)


def yucca(k, seed=1):
    r = np.random.default_rng(seed)
    heads = [((0.0, 0.0, 1.75), 1.0), ((0.42, 0.16, 1.4), 0.78)]
    for (x, y, z), s in heads:
        k.tube('trunk', [(0, 0, 0), (x * 0.2, y * 0.2, z * 0.4), (x * 0.75, y * 0.75, z * 0.75), (x, y, z)], 0.075 * s + 0.01, 8)
        n = 74
        for i in range(n):
            a = i * 2.39996 + r.uniform(-0.1, 0.1)
            e = math.asin(np.clip(-0.35 + 1.33 * i / n, -1, 1))
            d = (math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))
            L = s * r.uniform(0.68, 0.86) * (1.0 if e < 1 else 0.8)
            blade(k, 'blade' if i % 3 else 'blade_dark', (x + d[0] * 0.05, y + d[1] * 0.05, z + d[2] * 0.08), d, L, 0.045, 0.16 + 0.22 * (1 - math.sin(max(e, 0))), n=3)


def lavender(k, seed=2):
    r = np.random.default_rng(seed)
    for i in range(12):
        a = i * 2.39996
        e = r.uniform(0.9, 1.45)
        d = V(math.cos(a) * math.cos(e), math.sin(a) * math.cos(e), math.sin(e))
        L = r.uniform(0.3, 0.44)
        blade(k, 'blade_grey', (d[0] * 0.05, d[1] * 0.05, 0), d, L * 0.85, 0.02, 0.05, n=2)
        if i % 4 != 3:
            t = d * L
            side = unit(np.cross(d, V(0, 0, 1)))
            up = np.cross(side, d)
            for u in (side, up):
                q = [t * 0.8 - u * 0.012, t * 0.8 + u * 0.012, t * 1.2 + u * 0.017, t * 1.4, t * 1.2 - u * 0.017]
                k.add('bloom', q, [(0, 1, 2, 3, 4)], None, 60, out=None)


def palm(k):
    P.palm(k, 1.75, 13, 3)


SETS = dict(cafe4=cafe4, cafe2=cafe2, dine=dine, stool=stool, bench=bench, bench_l=bench_l, parasol=parasol, sofa=sofa, armchair=armchair, low_table=low_table)
SETS.update({n: (lambda k, a=a: cars.car(k, *a)) for n, a in cars.KINDS.items()})
PLANTS = dict(yucca=yucca, lavender=lavender, palm=palm)


def make(name):
    k = Kit()
    {**SETS, **PLANTS}[name](k)
    return k
