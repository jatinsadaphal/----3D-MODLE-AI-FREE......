# Things that stand in the showroom. Floor at z = 0; a piece faces -y (the street) unless turned.
import math

import numpy as np
from kit import TAU, R, S, T, V, ellipse, frame, inset, lerp, look, resample, rpoly, side, smooth, spline, unit
from parts import SLAB, SLABX, ringed

STREET = frame((0, 0, 0), (1, 0, 0), (0, 0, 1), (0, -1, 0))  # letters and pictures read from the street side


def at_street(x, y, z):
    return T(x, y, z) @ STREET


def quad(k, mat, w, h, M, uv=(0, 0, 1, 1)):
    """A flat picture, w by h, in the plane of M."""
    P = np.array([(-w / 2, -h / 2, 0), (w / 2, -h / 2, 0), (w / 2, h / 2, 0), (-w / 2, h / 2, 0)]) @ M[:3, :3].T + M[:3, 3]
    u0, v0, u1, v1 = uv
    k.add(mat, P, [(0, 1, 2, 3)], [(u0, v0), (u1, v0), (u1, v1), (u0, v1)], out=None)


# ---------------------------------------------------------------- upholstery
def bulge(amount, tuft=None, axis=2, side_of=1, seam=0.0):
    """A cushion that is fuller in the middle, with buttons if asked: tuft = (columns, rows, depth)."""

    def f(v, h):
        u = v / h
        a, b = [i for i in range(3) if i != axis]
        full = (1 - np.abs(np.clip(u[:, a], -1, 1)) ** 3) * (1 - np.abs(np.clip(u[:, b], -1, 1)) ** 3)
        top = smooth(np.abs(u[:, axis]), 0.55, 0.95) * np.sign(u[:, axis])
        only = np.where(np.sign(u[:, axis]) == side_of, 1.0, 0.25)
        v = v.copy()
        v[:, axis] += amount * full * top * only
        if tuft:
            nx, ny, d = tuft
            gx, gy = (u[:, a] + 1) / 2 * nx, (u[:, b] + 1) / 2 * ny
            r = np.full(len(v), 9.0)
            for ox, oy in ((0.0, 0.0), (0.5, 0.5)):
                r = np.minimum(r, np.hypot((gx + ox) % 1 - 0.5, ((gy + oy) % 1 - 0.5) * 1.15))
            v[:, axis] -= d * np.exp(-((r / 0.17) ** 2)) * np.where(np.sign(u[:, axis]) == side_of, 1, 0) * full ** 0.3
        return v

    return f


def sofa(k, w=2.3, seats=3, mat='leather_tan', legs='steel_black'):
    d, sh = 0.94, 0.43
    k.rbox(mat, (0, 0, 0.235), (w, d - 0.04, 0.15), 0.035, 3)
    for sx in (-1, 1):
        # arms: a padded roll over a slim side
        k.rbox(mat, (sx * (w / 2 - 0.1), 0, 0.4), (0.19, d, 0.36), 0.07, 4, div=2)
        k.tube(mat, [(sx * (w / 2 - 0.1), -d / 2 + 0.05, 0.585), (sx * (w / 2 - 0.1), d / 2 - 0.06, 0.6)], 0.095, 20, curve=False, round_end=True)
        for y in (-d / 2 + 0.1, d / 2 - 0.1):
            k.rbox(legs, (sx * (w / 2 - 0.12), y, 0.08), (0.045, 0.045, 0.16), 0.006, 1)
        k.rbox(legs, (sx * (w / 2 - 0.12), 0, 0.02), (0.03, d - 0.2, 0.012), 0.003, 1)
    inner = w - 0.4
    cw = inner / seats
    for i in range(seats):
        x = -inner / 2 + cw * (i + 0.5)
        k.rbox(mat, (x, -0.07, sh - 0.035), (cw - 0.012, d - 0.24, 0.16), 0.045, 3, div=5, push=bulge(0.032))
        k.rbox(mat, (x, d / 2 - 0.17, sh + 0.24), (cw - 0.012, 0.2, 0.46), 0.06, 2, R('x', math.radians(-10)), div=13, push=bulge(0.035, (3, 3, 0.022), 1, -1))
    k.rbox(mat, (0, d / 2 - 0.045, 0.5), (w - 0.2, 0.09, 0.62), 0.035, 3)
    # piping
    k.tube(mat, [(-inner / 2, -d / 2 + 0.05, 0.312), (inner / 2, -d / 2 + 0.05, 0.312)], 0.006, 8, curve=False)


def armchair(k, mat='leather_brown', legs='walnut_h'):
    w, d = 0.8, 0.8
    k.rbox(mat, (0, -0.02, 0.4), (w - 0.2, d - 0.14, 0.17), 0.05, 3, div=7, push=bulge(0.035))
    k.rbox(mat, (0, d / 2 - 0.15, 0.62), (w - 0.18, 0.17, 0.5), 0.06, 3, R('x', math.radians(-13)), div=9, push=bulge(0.03, (3, 3, 0.014), 1, -1))
    for sx in (-1, 1):
        k.rbox(mat, (sx * (w / 2 - 0.05), 0.0, 0.42), (0.1, d - 0.08, 0.36), 0.045, 3, R('y', sx * math.radians(4)), div=3)
        for sy in (-1, 1):
            k.bar(legs, (sx * (w / 2 - 0.1), sy * (d / 2 - 0.12), 0.3), (sx * (w / 2 - 0.05), sy * (d / 2 - 0.06), 0.0), 0.019, 12, 0.011)
    k.rbox('steel_black', (0, 0, 0.275), (w - 0.22, d - 0.2, 0.05), 0.012, 1)


def desk_chair(k, mat='leather_brown'):
    k.rbox(mat, (0, -0.02, 0.46), (0.48, 0.47, 0.065), 0.028, 2, div=3, push=bulge(0.014))
    k.rbox(mat, (0, 0.225, 0.72), (0.45, 0.055, 0.36), 0.025, 2, R('x', math.radians(-11)), div=4, push=lambda v, h: v - np.c_[0 * v[:, 0], 0.045 * (1 - (v[:, 0] / h[0]) ** 2), 0 * v[:, 0]])
    for sx in (-1, 1):
        k.tube('steel_black', [(sx * 0.2, 0.25, 0.9), (sx * 0.22, 0.215, 0.7), (sx * 0.225, 0.19, 0.47), (sx * 0.225, 0.12, 0.425), (sx * 0.225, -0.16, 0.42), (sx * 0.225, -0.225, 0.39), (sx * 0.225, -0.235, 0.05), (sx * 0.225, -0.2, 0.014), (sx * 0.225, 0.24, 0.014)], 0.0115, 8, bend=12)
    k.bar('steel_black', (-0.225, 0.24, 0.014), (0.225, 0.24, 0.014), 0.0115, 12)


# ---------------------------------------------------------------- tables, lamps
def coffee_table(k, w=1.25, d=0.7, h=0.38):
    k.rbox('walnut_h', (0, 0, h - 0.0225), (w, d, 0.045), 0.006, 1)
    for sx in (-1, 1):
        k.prism('steel_black', rpoly([(-d / 2 + 0.05, 0), (d / 2 - 0.05, 0), (d / 2 - 0.05, h - 0.045), (-d / 2 + 0.05, h - 0.045)], 0.004), -0.02, 0.02, 0.002, side(sx * (w / 2 - 0.14))) if False else None
        for sy in (-1, 1):
            k.rbox('steel_black', (sx * (w / 2 - 0.14), sy * (d / 2 - 0.07), h / 2 - 0.02), (0.045, 0.012, h - 0.045), 0.002, 1)
        k.rbox('steel_black', (sx * (w / 2 - 0.14), 0, 0.006), (0.045, d - 0.14, 0.012), 0.002, 1)
    # books, two cups
    for i, (c, s) in enumerate((('book_a', (0.27, 0.2, 0.026)), ('book_b', (0.25, 0.185, 0.022)), ('book_c', (0.22, 0.165, 0.018)))):
        with k.at(T(-0.3, 0.02, h + 0.013 + i * 0.024) @ R('z', 0.2 - i * 0.22)):
            k.rbox(c, (0, 0, 0), s, 0.0025, 1)
            k.rbox('paper', (0.004, 0, 0), (s[0] - 0.002, s[1] - 0.008, s[2] - 0.008), 0.001, 1)
    for x, y in ((0.24, -0.1), (0.42, 0.13)):
        cup(k, x, y, h)


def cup(k, x, y, z):
    k.lathe('white', [(0, 0.002), (0.05, 0.002), (0.072, 0.012), (0.074, 0.014), (0.05, 0.008), (0, 0.008)], (x, y, z), (0, 0, 1), 28, sharp=50)
    k.lathe('white', [(0.022, 0.008), (0.03, 0.016), (0.0385, 0.045), (0.04, 0.064), (0.0378, 0.064), (0.036, 0.045), (0.028, 0.02), (0, 0.016)], (x, y, z), (0, 0, 1), 28, sharp=60)
    k.lathe('coffee', [(0.037, 0.055), (0, 0.0555)], (x, y, z), (0, 0, 1), 24, out=None)
    k.tube('white', [(x + 0.037, y, z + 0.055), (x + 0.058, y, z + 0.05), (x + 0.056, y, z + 0.03), (x + 0.034, y, z + 0.026)], 0.0042, 8)


def floor_lamp(k):
    k.lathe('steel_black', [(0, 0), (0.15, 0), (0.15, 0.012), (0.14, 0.018), (0.016, 0.022), (0, 0.022)], seg=40)
    k.bar('steel_black', (0, 0, 0.02), (0, 0, 1.5), 0.011, 12)
    k.lathe('shade', [(0.15, 1.36), (0.21, 1.36), (0.155, 1.66), (0.15, 1.66)], seg=48, out=None)
    k.lathe('shade_in', [(0.207, 1.361), (0.153, 1.659)], seg=48, out=False)
    k.lathe('bulb', [(0, 1.43), (0.03, 1.445), (0.036, 1.47), (0.03, 1.495), (0, 1.51)], seg=16, sharp=80)


def pendant(k, z, drop, r=0.2):
    """A spun metal shade, black outside and brass inside. z = its lower rim, drop = the cord above."""
    o = [(r, 0), (r * 0.985, 0.012), (r * 0.9, 0.05), (r * 0.66, 0.105), (r * 0.36, 0.14), (0.034, 0.155), (0.03, 0.19), (0.018, 0.215), (0, 0.218)]
    k.lathe('steel_black', o, (0, 0, z), seg=36, sharp=60, out=None)
    k.lathe('brass', [(a * 0.975, b - 0.002) for a, b in o[:6]] + [(0, 0.15)], (0, 0, z), seg=36, sharp=60, out=False)
    ringed(k, 'steel_black', (0, 0, z), r * 0.992, 0.003, 36, 4, (0, 0, 1))
    k.lathe('bulb', [(0, 0.028), (0.028, 0.038), (0.04, 0.066), (0.034, 0.095), (0.016, 0.125), (0.014, 0.15)], (0, 0, z), seg=20, sharp=80)
    k.bar('rubber', (0, 0, z + 0.21), (0, 0, z + 0.21 + drop), 0.0035, 6)


def spot(k, p, target, body='steel_black', L=0.15, r=0.038):
    """A track light hanging from its rail at p, turned towards target."""
    p, t = V(*p), V(*target)
    k.rbox(body, p - V(0, 0, 0.012), (0.09, 0.03, 0.024), 0.004, 1)
    k.bar(body, p - V(0, 0, 0.02), p - V(0, 0, 0.085), 0.007, 8)
    c = p - V(0, 0, 0.1)
    d = unit(t - c)
    k.lathe(body, [(0, -L * 0.45), (r * 0.8, -L * 0.45), (r, -L * 0.4), (r, L * 0.55), (r * 0.9, L * 0.55), (r * 0.8, L * 0.4)], c, d, 16, sharp=40)
    k.lathe('led_spot', [(r * 0.82, L * 0.4), (0, L * 0.42)], c, d, 12, out=None)
    return c + d * L * 0.6, d


# ---------------------------------------------------------------- riding gear
def helmet(k, shell, kind='full', accent=None, n=36, m=20):
    """Chin at z = 0, looking to -y. full = round 1970s shape with a visor, open = jet helmet with a peak."""
    rx, ry, rz = 0.122, 0.15, 0.142
    c = V(0, 0.012, 0.142)
    az = np.linspace(-math.pi, math.pi, n + 1)  # 0 looks forward
    el = np.linspace(math.radians(-58 if kind == 'full' else -50), math.radians(90), m + 1)

    def pt(a, e, f=1.0):
        ce, se = math.cos(e), math.sin(e)
        front = max(0.0, math.cos(a)) ** 3
        chin = 0.016 * front * float(smooth(-e, 0.25, 0.8)) if kind == 'full' else 0
        back = 0.01 * max(0.0, -math.cos(a)) ** 2 * float(smooth(-e, 0.2, 0.9))
        x = rx * ce ** 0.92 * math.sin(a) * f
        y = -(ry * ce ** 0.9 * math.cos(a) + chin - back) * f
        z = rz * se * f
        return c + V(x, y, z)

    P = [[pt(a, e) for a in az] for e in el]
    groups = {}
    lo, hi, wide = (math.radians(-12), math.radians(27), math.radians(78)) if kind == 'full' else (math.radians(-90), math.radians(24), math.radians(66))
    for i in range(m):
        for j in range(n):
            a, e = (az[j] + az[j + 1]) / 2, (el[i] + el[i + 1]) / 2
            hole = lo < e < hi and abs(a) < wide * (1 - 0.12 * max(0, e))
            if hole:
                mat = 'visor' if kind == 'full' else None
            else:
                mat = accent if accent and abs(math.sin(a)) * math.cos(e) < 0.15 else shell
            if mat is None:
                continue
            groups.setdefault(mat, []).append((P[i][j], P[i][j + 1], P[i + 1][j + 1], P[i + 1][j]))
    for mat, q in groups.items():
        idx, verts, faces = {}, [], []
        for f in q:
            t = []
            for p in f:
                key = tuple(np.round(p, 6))
                if key not in idx:
                    idx[key] = len(verts)
                    verts.append(p)
                if idx[key] not in t:
                    t.append(idx[key])
            if len(t) > 2:
                faces.append(tuple(t))
        fc = [np.mean([verts[i] for i in f], 0) for f in faces]
        # turned outwards one by one: these are open patches
        good = []
        for f, q0 in zip(faces, fc):
            nrm = np.cross(verts[f[1]] - verts[f[0]], verts[f[2]] - verts[f[0]])
            good.append(f if np.dot(nrm, q0 - c) > 0 else f[::-1])
        k.add(mat, verts, good, None, 80, None)
    ring_pts = [pt(a, el[0]) for a in az[:-1]]
    q6 = 6 if n > 30 else 4
    k.tube('rubber', np.array(ring_pts + ring_pts[:1])[:: 1 if n > 30 else 2], 0.006, q6, curve=False, caps=False)
    k.lathe('ink', [(0.1, 0.0), (0, 0.004)], c + V(0, 0, rz * math.sin(el[0])), (0, 0, 1), 24, out=None)
    if kind == 'full':
        # visor frame, hinges, vents
        edge = [pt(a, hi, 1.006) for a in np.linspace(-wide * 0.95, wide * 0.95, 21)] + [pt(a, lo, 1.006) for a in np.linspace(wide, -wide, 21)]
        k.tube('rubber', np.array(edge + edge[:1])[:: 1 if n > 30 else 2], 0.0034, q6, curve=False, caps=False)
        for s in (-1, 1):
            p = pt(s * wide * 1.06, math.radians(8))
            k.pin('steel', p - unit(p - c) * 0.004, p + unit(p - c) * 0.007, 0.013, seg=16)
        for x in (-0.03, 0, 0.03):
            p = pt(x / 0.13, math.radians(-34))
            k.rbox('ink', p, (0.018, 0.012, 0.006), 0.002, 1)
    else:
        # lining, rolled edge, peak, goggles strap
        k.lathe('lining', [(0.0, -0.08), (0.075, -0.075), (0.104, -0.03), (0.108, 0.02), (0.09, 0.075), (0.05, 0.105), (0, 0.112)], c + V(0, 0.01, 0.0), (0, 0, 1), 28 if n > 30 else 16, sharp=80, out=False)
        edge = [pt(a, hi, 1.004) for a in np.linspace(-wide, wide, 21)]
        dn = [pt(wide, e, 1.004) for e in np.linspace(hi, el[0], 8)]
        k.tube('rubber', np.array([V(-p[0], p[1], p[2]) for p in dn[::-1]] + edge + dn)[:: 1 if n > 30 else 2], 0.0055, q6, curve=False)
        rows = []
        for u in (0, 0.5, 1):
            row = []
            for a in np.linspace(-1.02, 1.02, 15):
                p = pt(a, math.radians(27), 1.01)
                row.append(p + V(0, -0.052 * u * math.cos(a), -0.012 * u * math.cos(a)))
            rows.append(row)
        rows = np.array(rows).transpose(1, 0, 2)
        k.skin(shell if not accent else accent, [np.vstack([q, q[::-1] - V(0, 0, 0.0025)]) for q in rows], sharp=50)
        for a in (-0.9, 0, 0.9):
            p = pt(a, math.radians(30), 1.01)
            k.pin('steel', p, p + unit(p - c) * 0.004, 0.006, seg=12)


def jacket(k, mat='jacket_black', trim='steel', bust=True, ribs=True, plain=False):
    """A riding jacket on a tailor's bust. Its hem stands at z = 0, collar at about 0.72."""
    zs = np.array([0.0, 0.05, 0.12, 0.2, 0.3, 0.4, 0.48, 0.54, 0.585, 0.615, 0.635])
    W = np.array([0.205, 0.2, 0.19, 0.186, 0.2, 0.216, 0.222, 0.21, 0.165, 0.11, 0.085])
    D = np.array([0.135, 0.13, 0.122, 0.12, 0.13, 0.138, 0.128, 0.108, 0.088, 0.078, 0.074])
    n = 20 if plain else 44
    z2 = np.linspace(0, 0.635, 12 if plain else 30)
    rng = np.random.default_rng(3)
    ph = rng.random(6) * 6
    rings = []
    for z in z2:
        w, d = np.interp(z, zs, W), np.interp(z, zs, D)
        a = np.arange(n) / n * TAU
        x, y = w * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.86, d * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.9
        fold = 0.004 * np.sin(3 * a + z * 26 + ph[0]) * np.sin(z * 17 + ph[1]) + 0.0035 * np.sin(7 * a - z * 31 + ph[2])
        rings.append(np.c_[x * (1 + fold * 4), y * (1 + fold * 5), np.full(n, z)])
    k.skin(mat, rings, caps=(True, False), sharp=80)
    if plain:
        for sx in (-1, 1):
            P = spline([(sx * 0.165, 0.0, 0.565), (sx * 0.232, 0.004, 0.5), (sx * 0.262, 0.0, 0.38), (sx * 0.272, -0.012, 0.25), (sx * 0.262, -0.05, 0.11), (sx * 0.245, -0.09, -0.02)], 9)
            k.tube(mat, P, lambda t: float(np.interp(t, [0, 0.14, 0.4, 0.6, 1], [0.074, 0.074, 0.062, 0.058, 0.046])), 10, curve=False)
        k.lathe(mat, [(0.088, 0.6), (0.09, 0.66), (0.082, 0.69), (0.076, 0.66)], (0, 0, 0), (0, 0, 1), 14, sharp=60)
        return
    # collar, zip, belt, pockets
    a = np.linspace(-math.pi / 2 + 0.16, 1.5 * math.pi - 0.16, 30)
    k.skin(mat, [np.array([(0.082 * math.cos(q) * s, 0.074 * math.sin(q) * s, z) for s, z in ((1.0, 0.622), (1.06, 0.66), (1.02, 0.69), (0.97, 0.688), (0.95, 0.63))]) for q in a], sharp=60)
    front = lambda z: -(np.interp(z, zs, D)) * 1.0  # noqa: E731
    # knitted hem, the flap beside the zip, seams of the yoke
    a = np.arange(40) / 40 * TAU
    hem = []
    for z, o in ((-0.012, 0.0), (-0.014, 0.006), (0.0, 0.009), (0.034, 0.008), (0.042, 0.002)):
        w, d = np.interp(max(z, 0), zs, W) + o, np.interp(max(z, 0), zs, D) + o
        hem.append(np.c_[w * np.sign(np.cos(a)) * np.abs(np.cos(a)) ** 0.86, d * np.sign(np.sin(a)) * np.abs(np.sin(a)) ** 0.9, np.full(40, z)])
    k.skin(mat, hem, caps=(True, False), sharp=60)
    k.skin(mat, [np.array([(x, front(z) - o, z) for x, o in ((-0.022, 0.0), (-0.021, 0.006), (0.004, 0.0075), (0.007, 0.001))]) for z in np.linspace(0.03, 0.605, 12)], sharp=50)
    for z in (0.12, 0.27, 0.42, 0.55):
        k.pin(trim, (-0.012, front(z) - 0.007, z), (-0.012, front(z) - 0.0095, z), 0.0055, seg=12)
    k.tube(mat, [(x, -np.interp(0.5, zs, D) * max(1 - (abs(x) / 0.2) ** 2.4, 0) ** 0.5 - 0.0015, 0.5 + 0.02 * (abs(x) / 0.2)) for x in np.linspace(-0.185, 0.185, 17)], 0.0026, 6, curve=False)
    k.tube(trim, [(0.012, front(z) - 0.003, z) for z in np.linspace(0.02, 0.6, 14)], 0.0032, 6, curve=False)
    for sx in (-1, 1):
        k.tube(trim, [(sx * 0.07, front(0.2) + 0.008, 0.16), (sx * 0.125, front(0.2) + 0.024, 0.25)], 0.0026, 6, curve=False)
        k.tube(trim, [(sx * 0.045, front(0.42) + 0.0, 0.41), (sx * 0.12, front(0.42) + 0.018, 0.44)], 0.0026, 6, curve=False)
        # sleeves hang from the shoulder with a bent elbow
        path = [(sx * 0.165, 0.0, 0.565), (sx * 0.232, 0.004, 0.5), (sx * 0.262, 0.0, 0.38), (sx * 0.272, -0.012, 0.25), (sx * 0.262, -0.05, 0.11), (sx * 0.245, -0.09, -0.02)]
        P = spline(path, 26)
        dd = np.gradient(P, axis=0)
        rr = np.interp(np.linspace(0, 1, 26), [0, 0.14, 0.4, 0.6, 1], [0.074, 0.074, 0.062, 0.058, 0.043])
        rg = []
        u = V(0, 1, 0)
        for i in range(26):
            t = unit(dd[i])
            u = unit(u - t * np.dot(u, t))
            w = np.cross(t, u)
            q = np.arange(20) / 20 * TAU
            f = 1 + 0.05 * np.sin(3 * q + i * 1.3) * math.sin(i * 0.9 + sx) + 0.035 * np.sin(i * 2.1 + q)
            if ribs and 9 <= i <= 14:
                f = f + 0.045 * (i % 2)
            rg.append([P[i] + rr[i] * f[j] * (math.cos(q[j]) * u + math.sin(q[j]) * w) for j in range(20)])
        k.skin(mat, rg, sharp=80)
        e, t = P[-1], unit(P[-1] - P[-3])
        k.lathe(mat, [(0.0, -0.034), (0.046, -0.034), (0.0485, -0.028), (0.0485, 0.002), (0.045, 0.008), (0.039, 0.008), (0.038, -0.01), (0, -0.012)], e, t, 24, sharp=50)
        k.tube(trim, [e - t * 0.09 + V(sx * 0.047, -0.012, 0.0), e - t * 0.01 + V(sx * 0.046, -0.014, 0)], 0.0024, 6, curve=False)
        if ribs:
            for i in range(5):
                z = 0.575 - i * 0.013
                k.tube(mat, [(sx * (0.09 + i * 0.012), -0.076 - i * 0.004, z), (sx * (0.14 + i * 0.011), -0.05, z + 0.002 - i * 0.004), (sx * (0.185 + i * 0.008), 0.0, z - 0.02 - i * 0.004)], 0.0075, 8)
    if bust:
        k.lathe('bust', [(0.07, 0.62), (0.06, 0.66), (0.054, 0.73), (0.05, 0.76), (0.03, 0.775), (0, 0.778)], seg=26, sharp=60)
        k.lathe('walnut_h', [(0, 0.772), (0.022, 0.776), (0.026, 0.79), (0.014, 0.806), (0, 0.81)], seg=18, sharp=60)


def bust_stand(k, h=0.95):
    k.lathe('steel_black', [(0, 0), (0.17, 0), (0.17, 0.01), (0.03, 0.022), (0.014, 0.05), (0.014, h)], seg=36)


def glove(k, mat='jacket_black'):
    """Lying flat, fingers to -y."""
    k.rbox(mat, (0, 0.02, 0.018), (0.088, 0.1, 0.034), 0.015, 2)
    k.rbox(mat, (0, 0.105, 0.019), (0.082, 0.085, 0.036), 0.013, 1)
    for i, (x, L) in enumerate(((-0.034, 0.062), (-0.0115, 0.076), (0.0115, 0.072), (0.034, 0.056))):
        k.tube(mat, [(x, -0.02, 0.019), (x * 1.12, -0.02 - L * 0.55, 0.021), (x * 1.16, -0.024 - L, 0.014)], 0.0118, 7, round_end=True, bend=16)
        k.rbox(mat, (x, -0.022, 0.034), (0.017, 0.02, 0.012), 0.005, 1)
    k.tube(mat, [(0.036, 0.045, 0.018), (0.062, 0.015, 0.017), (0.07, -0.018, 0.014)], 0.0128, 7, round_end=True, bend=16)
    k.rbox('steel', (0, 0.135, 0.037), (0.03, 0.012, 0.004), 0.002, 1)


def boot(k, mat='jacket_brown'):
    """A riding boot: heel at y = 0, toe to -y."""
    path = [(0, 0.045, 0.31), (0, 0.045, 0.22), (0, 0.042, 0.14), (0, 0.028, 0.085), (0, -0.02, 0.066), (0, -0.09, 0.056), (0, -0.16, 0.047), (0, -0.2, 0.04)]
    m = 16
    P = spline(path, m)
    d = np.gradient(P, axis=0)
    t = np.linspace(0, 1, m)
    rx = np.interp(t, [0, 0.3, 0.45, 0.62, 0.85, 0.96, 1], [0.056, 0.05, 0.044, 0.046, 0.05, 0.036, 0.012])
    ry = np.interp(t, [0, 0.3, 0.45, 0.6, 0.85, 0.96, 1], [0.066, 0.056, 0.058, 0.05, 0.036, 0.027, 0.01])
    rings = []
    for i in range(m):
        q = unit(d[i])
        up = unit(np.cross(q, V(1, 0, 0)))
        a = np.arange(14) / 14 * TAU
        rings.append([P[i] + V(rx[i] * math.cos(b), 0, 0) + up * ry[i] * math.sin(b) for b in a])
    k.skin(mat, rings, sharp=80)
    out = spline([(0.0, 0.1), (0.042, 0.085), (0.044, 0.02), (0.037, -0.05), (0.053, -0.13), (0.045, -0.195), (0.0, -0.222), (-0.045, -0.195), (-0.053, -0.13), (-0.037, -0.05), (-0.044, 0.02), (-0.042, 0.085)], 26, True)
    k.prism('rubber', out, 0.0, 0.016, 0.0, None, 1)
    k.rbox('rubber', (0, 0.05, 0.012), (0.082, 0.085, 0.024), 0.006, 1)
    for z in (0.12, 0.2, 0.27):
        k.tube('ink', [(math.cos(b) * 0.056, 0.045 + math.sin(b) * 0.066, z) for b in np.linspace(0, TAU, 13)], 0.0042, 4, curve=False, flat=(0.6, 2.2)) if z > 0.15 else None


def folded(k, mats):
    for i, m in enumerate(mats):
        k.rbox(m, (0.004 * (i % 2), 0.003 * ((i * 7) % 3), 0.018 + i * 0.034), (0.25, 0.3, 0.033), 0.012, 2)


def pannier(k, mat='jacket_brown'):
    k.rbox(mat, (0, 0, 0.14), (0.34, 0.15, 0.26), 0.035, 3)
    k.rbox(mat, (0, -0.012, 0.205), (0.35, 0.16, 0.14), 0.035, 3)
    for x in (-0.1, 0.1):
        k.rbox('jacket_black', (x, -0.093, 0.15), (0.026, 0.006, 0.17), 0.002, 1)
        k.rbox('brass', (x, -0.0975, 0.12), (0.036, 0.004, 0.028), 0.001, 1)


# ---------------------------------------------------------------- plants
def palm(k, h=1.75, fronds=13, seed=1, pot='pot'):
    rng = np.random.default_rng(seed)
    k.lathe(pot, [(0, 0), (0.17, 0), (0.18, 0.01), (0.215, 0.4), (0.205, 0.41), (0.198, 0.36), (0, 0.36)], seg=40, sharp=40)
    k.lathe('soil', [(0.199, 0.355), (0, 0.365)], seg=24, out=None)
    V2, F = [], []
    for i in range(fronds):
        a = i / fronds * TAU * 1.618 + rng.random() * 0.4
        up = rng.uniform(0.72, 1.0) * (h - 0.4)
        out = rng.uniform(0.3, 0.62) * (0.65 + 0.5 * (i / fronds))
        d = V(math.cos(a), math.sin(a), 0)
        base = V(*(d[:2] * rng.uniform(0.01, 0.06)), 0.36)
        P = np.array([base + d * out * t ** 1.9 + V(0, 0, up * (1.12 * t - 0.36 * t ** 3.2)) for t in np.linspace(0, 1, 22)])
        k.tube('stem', P[::3], lambda t: lerp(0.0075, 0.0022, t), 6, curve=False)
        n = np.cross(d, V(0, 0, 1))
        for j in range(5, 22):
            t = j / 21
            dirp = unit(P[min(j + 1, 21)] - P[j - 1])
            L = 0.3 * math.sin(math.pi * min(1.0, 0.18 + 0.86 * t)) + 0.05
            for s in (-1, 1):
                q = unit(n * s * 0.86 + dirp * 0.62 + V(0, 0, -0.1 - 0.12 * t))
                w = unit(np.cross(q, V(0, 0, 1)))
                p0, p1, p2 = P[j], P[j] + q * L * 0.5 + V(0, 0, 0.012), P[j] + q * L + V(0, 0, -L * 0.22)
                b = len(V2)
                V2.extend([p0, p1 - w * 0.0135, p1 + w * 0.0135, p2])
                F.extend([(b, b + 1, b + 2), (b + 1, b + 3, b + 2)])
    k.add('leaf', V2, F, None, 80, None)


# ---------------------------------------------------------------- shop fittings
def rock(k, w, d, h, seed=2):
    """A low slab of mountain for the Himalayan to stand on."""
    rng = np.random.default_rng(seed)
    n, m = 30, 22
    x, y = np.meshgrid(np.linspace(-1, 1, n), np.linspace(-1, 1, m), indexing='ij')
    f = np.zeros_like(x)
    for q in range(1, 6):
        a, b, c = rng.uniform(-3, 3, 2) * q, rng.uniform(0, 6), rng.uniform(0.4, 1)
        f += c / q * np.sin(a[0] * x + a[1] * y + b)
    r = np.maximum(np.abs(x) ** 4, np.abs(y) ** 5)
    j = rng.normal(0, 1, x.shape)
    lane = np.exp(-((x / 0.34) ** 4))  # level under the wheels
    z = h * (1 - r) ** 0.5 * (0.84 + 0.13 * f * (1 - lane) + 0.06 * j * (1 - lane)) + h * 0.1 * lane * (1 - r) ** 0.3
    z = np.where(lane < 0.5, np.round(z / 0.034) * 0.034 * 0.6 + z * 0.4, z)
    V2 = np.stack([x * w / 2 * (1 + 0.05 * np.sin(y * 7) + 0.02 * j), y * d / 2 * (1 + 0.04 * np.sin(x * 9) + 0.012 * np.roll(j, 3, 0)), z], -1)
    faces = []
    for i in range(n - 1):
        for j in range(m - 1):
            a, b, c, e = i * m + j, (i + 1) * m + j, (i + 1) * m + j + 1, i * m + j + 1
            faces += [(a, b, c), (a, c, e)]
    k.add('rock', V2.reshape(-1, 3), faces, None, 14, None)


def spec_stand(k, cell, uv):
    """A slim black post with the model's name on a tilted plate."""
    k.rbox('steel_black', (0, 0, 0.005), (0.24, 0.2, 0.01), 0.002, 1)
    k.rbox('steel_black', (0, 0.02, 0.4), (0.04, 0.01, 0.8), 0.002, 1)
    m = T(0, 0, 0.82) @ R('x', math.radians(38))
    with k.at(m):
        k.rbox('steel_black', (0, 0, 0), (0.27, 0.01, 0.19), 0.003, 1)
        k.rbox('brass', (0, -0.0054, -0.0915), (0.27, 0.002, 0.004), 0.0005, 1)
        quad(k, 'plaque', 0.262, 0.176, T(0, -0.0058, 0.002) @ STREET, uv)


def monitor(k, w=0.56, h=0.33, screen='screen_c', uv=(0, 0, 1, 1)):
    """Seen from +y (the staff side) with the screen to +y."""
    k.rbox('steel_black', (0, 0, 0.31), (w, 0.022, h), 0.005, 1)
    k.rbox('steel_black', (0, -0.03, 0.18), (0.05, 0.02, 0.28), 0.004, 1)
    k.rbox('steel_black', (0, -0.02, 0.005), (0.22, 0.17, 0.01), 0.004, 1)
    M = frame((0, 0.0116, 0.31), (-1, 0, 0), (0, 0, 1), (0, 1, 0))
    quad(k, screen, w - 0.016, h - 0.016, M, uv)


def coffee_machine(k):
    k.rbox('steel', (0, 0, 0.2), (0.34, 0.36, 0.36), 0.02, 2)
    k.rbox('steel_black', (0, -0.16, 0.3), (0.3, 0.12, 0.1), 0.012, 2)
    k.rbox('steel_black', (0, -0.13, 0.02), (0.32, 0.22, 0.03), 0.006, 1)
    for x in (-0.07, 0.07):
        k.pin('steel', (x, -0.19, 0.245), (x, -0.19, 0.215), 0.03, seg=20)
        k.bar('walnut_h', (x, -0.21, 0.232), (x, -0.33, 0.225), 0.011, 10)
    k.pin('steel', (0.13, -0.225, 0.3), (0.13, -0.245, 0.3), 0.018, seg=18)
    for i in range(5):
        k.lathe('white', [(0.024, 0), (0.034, 0.05), (0.032, 0.05), (0.022, 0.004), (0, 0.004)], (-0.12 + i * 0.06, 0.04, 0.382), seg=18, sharp=60)


def led(k, a, b, w=0.012, mat='led'):
    """A line of light between two points."""
    a, b = V(*a), V(*b)
    c, d = (a + b) / 2, b - a
    s = np.where(np.abs(d) > 1e-6, np.abs(d), w)
    k.rbox(mat, c, s, 0.001, 1)
