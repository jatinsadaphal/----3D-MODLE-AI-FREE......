# Motorcycle parts, made to measure. Points are (y, z) in the side view, or (x, y, z). x = right, y = forward, z = up.
import math

import numpy as np
from kit import (
    TAU,
    R,
    S,
    T,
    V,
    ccw,
    cut,
    dense,
    ellipse,
    frame,
    inset,
    lerp,
    look,
    pchip,
    resample,
    rpoly,
    side,
    smooth,
    spline,
    unit,
)

SLAB = 'C:/Windows/Fonts/ROCKB.TTF'
SLABX = 'C:/Windows/Fonts/ROCKEB.TTF'


def p3(x, yz):
    return V(x, yz[0], yz[1])


def turned(c, a):
    """A point turned round a centre in the side plane; a = 0 is forward, 90 is up."""
    return V(c[0] + math.cos(math.radians(a)), c[1] + math.sin(math.radians(a)))


def polar(c, r, a):
    return V(c[0] + r * math.cos(math.radians(a)), c[1] + r * math.sin(math.radians(a)))


# ---------------------------------------------------------------- bodywork
def body(k, mat, outline, width, n=44, m=44, mid=0.42, top=2.2, bot=3.4, ends=(0.03, 0.03), uv=None, shape=None, sharp=60, caps=(True, True)):
    """A closed shell from its side outline and half widths [(y, w), ...]. uv: 'side' lays the two sides on one picture."""
    P = np.asarray(outline, float)
    y0, y1 = P[:, 0].min(), P[:, 0].max()
    e = (y1 - y0) * 0.0015
    ys = lerp(y0 + e, y1 - e, (1 - np.cos(np.linspace(0, math.pi, n))) / 2)
    zt, zb = cut(P, ys)
    w = pchip(*np.array(width).T, ys)
    for d, r in ((ys - y0, ends[0]), (y1 - ys, ends[1])):
        if r:
            t = np.clip(d / r, 0, 1)
            w = w * np.sqrt(np.clip(1 - (1 - t) ** 2, 0.0004, 1))
    a = -math.pi / 2 + np.arange(m) / m * TAU
    c, s = np.cos(a), np.sin(a)
    rings = []
    for i, y in enumerate(ys):
        zm = zb[i] + mid * (zt[i] - zb[i])
        x = np.where(s >= 0, np.abs(c) ** (2 / top), np.abs(c) ** (2 / bot)) * np.sign(c) * w[i]
        z = np.where(s >= 0, zm + (zt[i] - zm) * np.abs(s) ** (2 / top), zm - (zm - zb[i]) * np.abs(s) ** (2 / bot))
        ring = np.c_[x, np.full(m, y), z]
        if shape:
            ring = shape(ring, i / (n - 1), y, zt[i], zb[i])
        rings.append(ring)
    A = np.array(rings)
    f = None
    if uv == 'side':
        z0, z1 = zb.min(), zt.max()

        def f(i, j, q):
            p = A[i % n, j % m]
            u, v = (p[1] - y0) / (y1 - y0), (p[2] - z0) / (z1 - z0)
            return (u, 0.5 + v * 0.5) if q < m // 2 else (1 - u, v * 0.5)

    elif uv == 'wrap':  # leather: metres along and round the shell

        def f(i, j, q):
            p = A[i % n, j % m]
            return (p[1] * 11, (j / m - 0.5) * 7)

    k.skin(mat, A, uv=f, sharp=sharp, caps=caps)
    return A


def fender(k, mat, path, prof, thick=0.0022, taper=(0.0, 0.0), n=40, centre=None, bead=True, trim=(0, 0), sharp=50):
    """A mudguard: path = the crown line in the side view, prof = half section [(x, depth below the crown), ...]."""
    P = spline(path, n)
    d = np.gradient(P, axis=0)
    d /= np.linalg.norm(d, axis=1, keepdims=True)
    nrm = np.stack([-d[:, 1], d[:, 0]], 1)
    c = np.asarray(centre, float) if centre is not None else P.mean(0) - V(0, 1)
    flip = np.sign(np.sum(nrm * (P - c), 1))
    nrm *= flip[:, None]
    prof = np.asarray(prof, float)
    pr = spline(prof, 13) if len(prof) > 2 else prof
    half = np.r_[np.c_[-pr[::-1, 0], pr[::-1, 1]], pr[1:]]
    # the inner skin follows the outer one at the metal's thickness
    q = np.gradient(half, axis=0)
    q /= np.linalg.norm(q, axis=1, keepdims=True)
    inner = half + np.stack([-q[:, 1], q[:, 0]], 1) * thick
    loop = np.vstack([half, inner[::-1]])
    rings = []
    for i in range(n):
        t = i / (n - 1)
        e = 1.0
        for s, w in ((t, taper[0]), (1 - t, taper[1])):
            if w:
                e *= math.sqrt(max(1 - (1 - min(s / w, 1)) ** 2, 0.02))
        x = loop[:, 0] * lerp(0.82, 1, e)
        o = loop[:, 1] * lerp(0.25, 1, e) + (1 - lerp(0.25, 1, e)) * loop[:, 1].min()
        q2 = P[i] - nrm[i] * o[:, None]
        rings.append(np.c_[x, q2])
    A = np.array(rings)
    k.skin(mat, A, sharp=sharp)
    if bead:
        e = len(half)
        for j in (0, e - 1):
            k.tube(mat, A[:, j], 0.0028, 7, curve=False)
    return P, nrm


def side_panel(k, mat, outline, x, h, edge=0.014, crown=0.004, back=0.02, uv=False, both=True, n=64, cor=None):
    P = spline(outline, n, True) if cor is None else resample(rpoly(outline, cor), n, True)
    y0, z0 = P.min(0)
    y1, z1 = P.max(0)
    for s in (1, -1) if both else (1,):
        f = None
        if uv:

            def f(y, z, s=s):
                u, v = (y - y0) / (y1 - y0), (z - z0) / (z1 - z0)
                return (u, 0.5 + v * 0.5) if s > 0 else (1 - u, v * 0.5)

        k.dome(mat, P, s * (x - back), h + back, edge, crown, s, seg=4, rings=3, wall=back * 0.8, uv=f)


# ---------------------------------------------------------------- wheels
def tyre(k, c, rad, w, rim, knobs=0, seg=88):
    h, hw = rad - rim, w / 2
    half = [
        (rim - 0.003, hw * 0.6),
        (rim + 0.007, hw * 0.75),
        (rim + h * 0.24, hw * 0.93),
        (rim + h * 0.45, hw * 1.0),
        (rim + h * 0.64, hw * 0.965),
        (rim + h * 0.8, hw * 0.82),
        (rim + h * 0.915, hw * 0.56),
        (rim + h * 0.98, hw * 0.28),
        (rad, 0),
    ]
    prof = spline([(r, -x) for r, x in half] + [(r, x) for r, x in half[-2::-1]], 25)
    k.lathe('tyre', prof, (0, *c), (1, 0, 0), seg, uv=lambda i, j: (j / seg * 22, i / 24), sharp=80)
    # moulded rings on the side walls
    for s in (-1, 1):
        for t, r in ((0.2, 0.0016), (0.55, 0.0012)):
            x = np.interp(rim + h * t, [q[0] for q in half], [q[1] for q in half])
            a = np.linspace(0, TAU, seg, endpoint=False)
            ringed(k, 'tyre', (s * x, *c), rim + h * t, r)
    if knobs:
        for i in range(knobs):
            a = i / knobs * TAU
            for x, wd, off in ((-0.33, 0.24, 0), (0.0, 0.26, 0.5), (0.33, 0.24, 0), (-0.72, 0.2, 0.5), (0.72, 0.2, 0.5)):
                q = a + off * TAU / knobs
                r = np.interp(abs(x) * hw, [z[1] for z in half[::-1]][: len(half) - 3], [z[0] for z in half[::-1]][: len(half) - 3])
                tilt = -math.atan2(x * 0.55, 0.7)
                m = T(0, *c) @ R('x', q) @ T(x * hw, 0, r - 0.001) @ R('y', -tilt)
                with k.at(m):
                    k.rbox('tyre', (0, 0, 0.002), (wd * w * 0.92, TAU * rad / knobs * 0.56, 0.013), 0.003, 1)


def ringed(k, mat, c, r, t, seg=64, n=6, ax=(1, 0, 0), arc=None):
    """A thin torus."""
    a = np.linspace(0, TAU, n, endpoint=False)
    prof = [(r + t * math.cos(q), t * math.sin(q)) for q in a] + [(r + t, 0)]
    k.lathe(mat, prof, c, ax, seg, sharp=80, arc=arc)


def rim_steel(k, c, r0, w, mat='chrome', seg=72):
    h = w / 2
    prof = [
        (r0 + 0.013, -h),
        (r0 + 0.011, -h - 0.002),
        (r0 + 0.001, -h - 0.001),
        (r0 - 0.004, -h + 0.004),
        (r0 - 0.009, -h * 0.62),
        (r0 - 0.017, -h * 0.4),
        (r0 - 0.02, 0),
        (r0 - 0.017, h * 0.4),
        (r0 - 0.009, h * 0.62),
        (r0 - 0.004, h - 0.004),
        (r0 + 0.001, h + 0.001),
        (r0 + 0.011, h + 0.002),
        (r0 + 0.013, h),
        (r0 + 0.004, h * 0.7),
        (r0 + 0.004, -h * 0.7),
        (r0 + 0.013, -h),
    ]
    k.lathe(mat, prof, (0, *c), (1, 0, 0), seg, sharp=60)


def spokes(k, c, r0, hub_r=0.05, hub_x=0.034, n=36, mat='chrome', gauge=0.0019, dish=(0, 0)):
    for i in range(n):
        a = (i + 0.5) / n * TAU
        s = 1 if i % 2 else -1
        lead = (1 if (i // 2) % 2 else -1) * 0.92
        q = a + lead
        A = V(s * hub_x + dish[0 if s < 0 else 1], c[0] + hub_r * math.cos(q), c[1] + hub_r * math.sin(q))
        B = V(s * 0.006, c[0] + (r0 - 0.02) * math.cos(a), c[1] + (r0 - 0.02) * math.sin(a))
        k.bar(mat, A, B, gauge, 6, caps=False)
        d = unit(B - A)
        k.bar(mat, B - d * 0.02, B, 0.0034, 6)


def hub(k, c, r=0.034, w=0.06, flange=0.053, mat='alloy'):
    h = w / 2
    prof = [
        (0, -h - 0.02),
        (0.02, -h - 0.02),
        (0.022, -h - 0.006),
        (flange * 0.8, -h - 0.004),
        (flange, -h),
        (flange, -h + 0.006),
        (r + 0.004, -h + 0.012),
        (r, 0),
        (r + 0.004, h - 0.012),
        (flange, h - 0.006),
        (flange, h),
        (flange * 0.8, h + 0.004),
        (0.022, h + 0.006),
        (0.02, h + 0.02),
        (0, h + 0.02),
    ]
    k.lathe(mat, prof, (0, *c), (1, 0, 0), 32)


def rim_alloy(k, c, r0, w, mat='black_satin', lip=None, seg=80):
    h = w / 2
    prof = [
        (r0 + 0.014, -h),
        (r0 + 0.012, -h - 0.004),
        (r0 - 0.004, -h - 0.004),
        (r0 - 0.012, -h + 0.004),
        (r0 - 0.014, -h * 0.55),
        (r0 - 0.022, -h * 0.4),
        (r0 - 0.024, 0),
        (r0 - 0.022, h * 0.4),
        (r0 - 0.014, h * 0.55),
        (r0 - 0.012, h - 0.004),
        (r0 - 0.004, h + 0.004),
        (r0 + 0.012, h + 0.004),
        (r0 + 0.014, h),
        (r0 + 0.004, h * 0.7),
        (r0 + 0.004, -h * 0.7),
        (r0 + 0.014, -h),
    ]
    k.lathe(mat, prof, (0, *c), (1, 0, 0), seg, sharp=40)
    if lip:
        for s in (-1, 1):
            k.lathe(lip, [(r0 - 0.003, s * (h + 0.0042)), (r0 + 0.0115, s * (h + 0.0046))], (0, *c), (1, 0, 0), seg, out=None)


def spoke_alloy(k, c, r0, n=7, w=(0.034, 0.026), t=0.026, mat='black_satin', hub_r=0.046, phase=0.0, groove=0.0, pair=0.0, curve=0.0):
    """Cast spokes: broad at both ends, slim in between, slightly waisted across."""
    r1, r2 = hub_r * 0.8, r0 - 0.016
    for i in range(n):
        for sg in (-1, 1) if pair else (0,):
            a = (i + phase) / n * TAU
            rings = []
            for u in np.linspace(0, 1, 11):
                r = lerp(r1, r2, u)
                ww = lerp(w[0], w[1], u) * (1 + 0.55 * abs(2 * u - 1) ** 5) / 2
                tt = lerp(t * 1.25, t * 0.95, u) / 2
                b = 0.004
                sec = [(-ww, -tt + b), (-ww + b, -tt), (ww - b, -tt), (ww, -tt + b), (ww, tt - b), (ww - b, tt)]
                if groove:
                    sec += [(ww * 0.45, tt), (ww * 0.3, tt - groove), (-ww * 0.3, tt - groove), (-ww * 0.45, tt)]
                sec += [(-ww + b, tt), (-ww, tt - b)]
                q = a + sg * pair * lerp(0.35, 1, u) + curve * u * (1 - u)
                e, f = V(math.cos(q), math.sin(q)), V(-math.sin(q), math.cos(q))
                rings.append([V(z, *(V(*c) + e * r + f * s)) for s, z in sec])
            k.skin(mat, rings, sharp=30)
    k.lathe(
        mat,
        [(0, -0.05), (0.024, -0.05), (0.028, -0.036), (hub_r, -0.03), (hub_r, 0.03), (0.028, 0.036), (0.024, 0.05), (0, 0.05)],
        (0, *c),
        (1, 0, 0),
        36,
    )


def disc(k, c, x, ro, ri, arms=6, mat='disc', carrier='black_satin', bolts='chrome', hub_r=0.042, rows=3, thick=0.005, face=1):
    a = lambda n, r, p=0.0: ellipse(c[0], c[1], r, None, n, p)  # noqa: E731
    holes = [a(72, ri)[::-1]]
    per = 30
    for j in range(rows):
        r = lerp(ri + 0.008, ro - 0.007, j / (rows - 1) if rows > 1 else 0.5)
        for i in range(per):
            q = (i + j * 0.34) / per * TAU
            if (i + j) % 5 == 4:
                continue
            holes.append(ellipse(c[0] + r * math.cos(q), c[1] + r * math.sin(q), 0.0031, None, 7)[::-1])
    k.plate(mat, [a(96, ro)] + holes, x - thick / 2, x + thick / 2, 0, side(0))
    # the carrier: a star with a bobbin at the end of every arm
    n = arms * 14
    t = np.arange(n) / n * TAU
    bump = np.clip(np.cos(t * arms) * 1.9 - 0.55, 0, 1)
    rr = lerp(hub_r + 0.01, ri + 0.004, smooth(bump))
    star = np.stack([c[0] + rr * np.cos(t), c[1] + rr * np.sin(t)], 1)
    k.plate(carrier, [star, a(32, hub_r * 0.62)[::-1]], x - 0.0045, x + 0.0045, 0.001, side(0))
    for i in range(arms):
        q = i / arms * TAU
        p = V(x + face * 0.004, c[0] + (ri + 0.001) * math.cos(q), c[1] + (ri + 0.001) * math.sin(q))
        k.pin(bolts, p - V(face * 0.009, 0, 0), p + V(face * 0.002, 0, 0), 0.0072, seg=12)
        h = V(x + face * 0.0045, c[0] + hub_r * 0.86 * math.cos(q + 0.3), c[1] + hub_r * 0.86 * math.sin(q + 0.3))
        k.bolt(bolts, h, (face, 0, 0), 0.0042, 0.004, False)


def caliper(k, c, r, a, x, mat='black_satin', face=1, L=0.1, bolts='chrome', gold=False):
    """Sits over the disc's edge at angle a, long side along the rim."""
    p = polar(c, r, a)
    m = T(x, *p) @ R('x', math.radians(a - 90))
    with k.at(m):
        k.rbox(mat, (face * 0.021, 0, -0.012), (0.026, L, 0.048), 0.009, 2)
        k.rbox(mat, (-face * 0.02, 0, -0.012), (0.022, L * 0.86, 0.044), 0.008, 2)
        k.rbox(mat, (0, 0, 0.0095), (0.05, L * 0.62, 0.012), 0.005, 2)
        for y in (-L * 0.25, L * 0.25):
            k.pin(mat, (face * 0.03, y, -0.012), (face * 0.038, y, -0.012), 0.0165, seg=22)
            k.pin(bolts, (face * 0.036, y, -0.012), (face * 0.0392, y, -0.012), 0.007, seg=12)
        for y in (-L * 0.45, L * 0.45):
            k.bolt(bolts, (face * 0.034, y, 0.004), (face, 0, 0), 0.0052, 0.005, False)
        k.bar(bolts, (face * 0.02, L * 0.3, 0.008), (face * 0.02, L * 0.34, 0.03), 0.004, 8)


def chain(k, c1, r1, c2, r2, x, pitch=0.0159):
    """A roller chain round two sprockets (c1 in front), drawn link by link."""
    c1, c2 = V(*c1), V(*c2)
    d = c2 - c1
    L = np.linalg.norm(d)
    a = math.atan2(d[1], d[0])
    b = math.asin((r1 - r2) / L)
    up, dn = a - math.pi / 2 - b, a + math.pi / 2 + b
    pts = []
    pts += [c1 + r1 * V(math.cos(t), math.sin(t)) for t in np.linspace(dn - TAU, up, 14)]
    pts += [c2 + r2 * V(math.cos(t), math.sin(t)) for t in np.linspace(up, dn, 40)]
    P = resample(np.array(pts), 1200, True)
    tot = np.sum(np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1))
    n = int(tot / pitch) // 2 * 2
    P = resample(np.array(pts), n, True)
    for i in range(n):
        A, B = P[i], P[(i + 1) % n]
        m = (A + B) / 2
        q = math.atan2(B[1] - A[1], B[0] - A[0])
        w = 0.0062 if i % 2 else 0.0085
        with k.at(T(x, *m) @ R('x', q)):
            for s in (-1, 1):
                k.rbox('steel', (s * w, 0, 0), (0.0018, pitch * 1.55, 0.0135), 0.0008, 1)


def sprocket(k, c, r, x, teeth=38, mat='black_satin', thick=0.006, holes=5):
    n = teeth * 4
    t = np.arange(n) / n * TAU
    rr = r + np.where(np.arange(n) % 4 < 2, 0.0045, -0.0035)
    loops = [np.stack([c[0] + rr * np.cos(t), c[1] + rr * np.sin(t)], 1)]
    for i in range(holes):
        q = i / holes * TAU
        loops.append(ellipse(c[0] + r * 0.66 * math.cos(q), c[1] + r * 0.66 * math.sin(q), r * 0.17, None, 16)[::-1])
    k.plate(mat, loops, x - thick / 2, x + thick / 2, 0, side(0))


# ---------------------------------------------------------------- suspension
def leg(k, a, b, sections, x):
    """Turned tubes stacked along a line in the side view. sections: (material, [(t in metres from a, radius), ...])."""
    A, B = p3(x, a), p3(x, b)
    for mat, prof in sections:
        pr = [(r, t) for t, r in prof]
        k.lathe(mat, [(0, pr[0][1])] + pr + [(0, pr[-1][1])], A, B - A, 28, sharp=35)


def gaiter(t0, t1, r0, r1, folds=11):
    out = []
    for i in range(folds):
        a, b = lerp(t0, t1, i / folds), lerp(t0, t1, (i + 1) / folds)
        ra = lerp(r0, r1, i / folds)
        out += [(a + (b - a) * 0.1, ra * 0.84), (a + (b - a) * 0.42, ra), (a + (b - a) * 0.6, ra), (a + (b - a) * 0.92, ra * 0.84)]
    return [(t0, r0 * 0.8)] + out + [(t1, r1 * 0.86)]


def shock(k, top, bottom, x, coil=0.029, wire=0.0045, turns=8, body='black_satin', spring='chrome', cover=None, can=None, span=(0.24, 0.8)):
    A, B = p3(x, top), p3(x, bottom)
    L = np.linalg.norm(B - A)
    d = (B - A) / L
    P = lambda t: A + d * L * t  # noqa: E731
    for p in (A, B):
        k.pin(body, p - V(0.014, 0, 0), p + V(0.014, 0, 0), 0.0165, seg=20)
        k.bolt('chrome', p + V(math.copysign(0.014, x), 0, 0), (math.copysign(1, x), 0, 0), 0.0075, 0.006)
    k.lathe(body, [(0, 0), (0.013, 0), (0.0135, L * span[0] * 0.6), (coil + 0.004, L * span[0] * 0.62), (coil + 0.004, L * span[0]), (0, L * span[0])], A, d, 24)
    k.bar('chrome', P(span[0]), P(span[1]), 0.0065, 14)
    k.bar(body, P(lerp(*span, 0.45)), P(span[1]), 0.0175, 18)
    k.lathe(body, [(0, 0), (coil + 0.004, 0), (coil + 0.004, 0.007), (0.02, 0.012), (0.0145, L * (0.985 - span[1])), (0, L * (0.985 - span[1]))], P(span[1]), d, 24)
    k.spring(spring, P(span[0] + 0.012), P(span[1] - 0.005), coil, wire, turns)
    if cover:
        k.lathe(cover, [(0, 0), (coil * 0.9, 0), (coil + 0.008, 0.012), (coil + 0.008, L * 0.42), (coil + 0.004, L * 0.42), (coil + 0.004, 0.02)], P(0.06), d, 28)
    if can:
        mat, a, b, r = can
        a, b = p3(x + math.copysign(0.006, x), a), p3(x + math.copysign(0.006, x), b)
        k.pin(mat, a, b, r, 0.004, 26)
        e = unit(b - a)
        k.pin('alloy', a - e * 0.012, a + e * 0.006, r * 1.06, 0.003, 26)
        k.bar('alloy', a + e * 0.012, P(0.1), 0.011, 12)


# ---------------------------------------------------------------- front end
def lamp(k, c, r, depth, shell='black_gloss', ring='chrome', tilt=0.0, face=0.0, led=False):
    """A round headlamp looking forward from c (centre of the glass)."""
    ax = (0, math.cos(tilt), math.sin(tilt))
    o = (0, *c)
    prof = [(0, -depth)] + [(r * math.sin(a) ** 0.72, -depth * math.cos(a) ** 0.85) for a in np.linspace(0.18, math.pi / 2, 9)] + [(r * 1.0, 0.004)]
    k.lathe(shell, prof, o, ax, 48, sharp=60)
    k.lathe(ring, [(r * 0.97, -0.004), (r * 1.045, -0.002), (r * 1.06, 0.006), (r * 1.03, 0.016), (r * 0.96, 0.021), (r * 0.9, 0.018), (r * 0.9, 0.006)], o, ax, 56, sharp=60)
    # reflector, bulb shield, glass
    k.lathe('chrome', [(r * 0.92, 0.012), (r * 0.8, -0.012), (r * 0.5, -0.036), (r * 0.16, -0.046), (0, -0.046)], o, ax, 40, out=False, sharp=60)
    k.lathe('lens_lit', [(0, -0.012), (r * 0.17, -0.014), (r * 0.17, -0.044)], o, ax, 24)
    if led:
        ringed(k, 'lens_lit', V(*o) + V(*ax) * 0.004, r * 0.74, 0.0045, 48, 8, ax)
        k.rbox('black_satin', V(*o) + V(*ax) * -0.002, (r * 1.45, 0.02, 0.012), 0.004, 1)
    k.lathe('glass', [(r * 0.93, 0.014), (r * 0.7, 0.024), (r * 0.4, 0.031), (0, 0.034)], o, ax, 40, sharp=80)


def pod(k, c, up, r=0.043, h=0.05, mat='black_satin', ring='chrome', x=0.0, face='gauge'):
    """A round instrument; up = the way its glass faces."""
    o, d = V(x, *c), unit(V(0, *up))
    k.lathe(mat, [(0, 0), (r * 0.72, 0), (r * 0.95, h * 0.3), (r, h * 0.5), (r, h * 0.92)], o, d, 36)
    k.lathe(ring, [(r, h * 0.9), (r * 1.06, h * 0.92), (r * 1.06, h * 1.02), (r * 0.95, h * 1.06), (r * 0.9, h * 1.0)], o, d, 36, sharp=60)
    M = look(o + d * h * 0.985, d, (0, 0, 1))
    n = 36
    a = np.arange(n) / n * TAU
    disc_pts = np.array([[0, 0, 0]] + [[r * 0.92 * math.cos(q), r * 0.92 * math.sin(q), 0] for q in a]) @ M[:3, :3].T + M[:3, 3]
    f = [(0, i + 1, (i + 1) % n + 1) for i in range(n)]
    uv = []
    for i in range(n):
        for q in (None, a[i], a[(i + 1) % n]):
            uv.append((0.5, 0.5) if q is None else (0.5 + 0.5 * math.cos(q), 0.5 + 0.5 * math.sin(q)))
    k.add(face, disc_pts, f, uv, out=None)


def bars(k, pts, mat='chrome', r=0.0111, grip=0.125, lever=True, res=True, ends='chrome', brace=None, sw='black_satin', drop=0.0):
    """Handlebar from its right half [(x, y, z), ...], with grips, switches, levers and the brake reservoir."""
    P = [V(*p) for p in pts]
    L = [V(-p[0], p[1], p[2]) for p in P[::-1] if p[0] > 1e-6]
    k.tube(mat, L + P, r, 14, step=0.1)
    if brace:
        a, b = V(*brace), V(-brace[0], brace[1], brace[2])
        k.tube(mat, [a, b], 0.006, 10, curve=False)
        for p in (a, b):
            k.pin(mat, p - V(0.008, 0, 0), p + V(0.008, 0, 0), 0.0095, seg=14)
    e, d = P[-1], unit(P[-1] - P[-2])
    for s in (1, -1):
        with k.flip(s):
            a = e - d * grip
            prof = [(r, 0), (0.0205, 0.001), (0.0205, 0.005), (0.0165, 0.007)]
            n = 13
            for i in range(n):
                t = lerp(0.01, grip - 0.012, i / n)
                w = (grip - 0.022) / n
                prof += [(0.0158, t), (0.0172, t + w * 0.25), (0.0172, t + w * 0.75)]
            prof += [(0.0165, grip - 0.01), (0.0195, grip - 0.006), (0.0195, grip - 0.001), (0.012, grip)]
            k.lathe('rubber', prof, a, d, 22, sharp=60)
            k.lathe(ends, [(0, 0), (0.0118, 0), (0.0148, 0.004), (0.0148, 0.02), (0.0118, 0.025), (0, 0.025)], e - d * 0.001, d, 22)
            # switch housing
            m = look(a - d * 0.021, d, (0, 0, 1))
            with k.at(m):
                k.rbox(sw, (0, 0, 0), (0.044, 0.046, 0.036), 0.012, 2)
                k.rbox('red' if s > 0 else sw, (0.022, 0.008, 0.002), (0.006, 0.012, 0.014), 0.002, 1)
                k.rbox(sw, (0.022, -0.011, 0.002), (0.005, 0.01, 0.01), 0.002, 1)
            if lever:
                # lever and its perch
                q = a - d * 0.052
                fwd = unit(V(0, 1, -0.32 - drop))
                k.rbox(sw, q + fwd * 0.004, (0.03, 0.034, 0.03), 0.009, 2)
                tip = e + fwd * 0.062 - d * 0.006
                k.tube(
                    'steel' if mat == 'chrome' else 'black_satin',
                    [q + fwd * 0.022, q + fwd * 0.05 + d * 0.022, lerp(q, e, 0.45) + fwd * 0.068, lerp(q, e, 0.8) + fwd * 0.066, tip],
                    lambda t: 0.0072 if t < 0.93 else 0.0088,
                    10,
                    flat=(0.62, 1.25),
                    round_end=True,
                )
    if res:
        a = e - d * (grip + 0.052) + V(0, 0.022, 0.012)
        k.lathe('black_satin', [(0, 0), (0.021, 0), (0.022, 0.004), (0.022, 0.03), (0.0245, 0.031), (0.0245, 0.041), (0.02, 0.044), (0, 0.044)], a, (0, 0.12, 1), 28)
        k.lathe('gauge_glass', [(0.0225, 0.012), (0.0225, 0.022)], a, (0, 0.12, 1), 28, arc=(3.6, 5.6))


def mirror(k, base, bend, head, r=0.052, face=(0, -1, 0.02), mat='chrome', stem=0.0045, squash=1.0):
    """base, bend, head for the right side; the left one is its mirror image."""
    for s in (1, -1):
        with k.flip(s):
            f = unit(V(*face))
            c = V(*head)
            back = c - f * 0.026
            k.tube(mat, [V(*base), V(*bend), back], stem, 9)
            k.pin(mat, V(*base) - V(0, 0, 0.012), V(*base) + V(0, 0, 0.008), 0.0085, seg=12)
            m = look(c, f, (0, 0, 1)) @ S(1, squash, 1)
            with k.at(m):
                k.lathe(mat, [(0, -0.03), (r * 0.3, -0.0285), (r * 0.66, -0.02), (r * 0.92, -0.008), (r, 0.0), (r * 1.0, 0.004), (r * 0.955, 0.0055)], seg=36, sharp=60)
                k.lathe('mirror', [(r * 0.955, 0.004), (0, 0.0046)], seg=36, out=None)


def blinker(k, p, d, r=0.021, L=0.052, mat='chrome', stalk=None, lens='amber'):
    """An indicator: bullet body, coloured end. d = the way it shines."""
    p, d = V(*p), unit(V(*d))
    k.lathe(mat, [(0, -L), (r * 0.42, -L * 0.98), (r * 0.78, -L * 0.74), (r * 0.97, -L * 0.38), (r, 0)], p, d, 26, sharp=60)
    k.lathe(lens, [(r * 0.99, 0), (r * 0.98, 0.006), (r * 0.8, 0.014), (r * 0.4, 0.019), (0, 0.02)], p, d, 26, sharp=60)
    if stalk is not None:
        k.bar(mat if mat != 'chrome' else 'black_satin', V(*stalk), p - d * L * 0.5, 0.0062, 10)


# ---------------------------------------------------------------- pipes
def pipe(k, mat, pts, r, seg=20, step=0.08):
    k.tube(mat, pts, r, seg, step=step, bend=5)


def muffler(k, mat, a, b, prof, seg=32, tip=None, sx=1.0):
    """A silencer turned round the line a to b. prof: (share of the length, radius)."""
    a, b = V(*a), V(*b)
    L = np.linalg.norm(b - a)
    pr = [(r, t * L) for t, r in prof]
    M = look(a, b - a, (0, 0, 1)) @ S(sx, 1, 1)
    with k.at(M):
        k.lathe(mat, [(0, pr[0][1])] + pr, seg=seg, sharp=28)
        r = pr[-1][0]
        k.lathe('black_satin', [(r * 0.98, pr[-1][1] - 0.001), (r * 0.8, pr[-1][1] - 0.002), (r * 0.78, pr[-1][1] - 0.03), (0, pr[-1][1] - 0.03)], seg=seg)


def fins(k, mat, outline, zs, thick, M=None, bevel=0.0009):
    for z in zs:
        k.prism(mat, outline, z - thick / 2, z + thick / 2, bevel, M, 1)


def ribs(k, mat, a, b, n, size, r=0.002):
    for i in range(n):
        k.rbox(mat, lerp(V(*a), V(*b), i / (n - 1)), size, r, 1)


def ring_bolts(k, outline, x, s, every, r=0.0042, h=0.004, mat='steel', skip=()):
    P = resample(outline, max(int(round(perimeter(outline) / every)), 3), True)
    for i, (y, z) in enumerate(P):
        if i in skip:
            continue
        k.pin(mat, (x - s * 0.006, y, z), (x, y, z), r * 1.7, seg=12)
        k.bolt(mat, (x, y, z), (s, 0, 0), r, h, False)


def perimeter(P):
    return np.sum(np.linalg.norm(np.diff(np.vstack([P, P[:1]]), axis=0), axis=1))


def plate_no(k, c, size, tilt, words, mat='plate'):
    """The board where a number plate goes: dealers put the model's name there."""
    m = T(0, *c) @ R('x', tilt)
    with k.at(m):
        k.rbox(mat, (0, 0, 0), (size[0], 0.003, size[1]), 0.0014, 1)
        k.text('ink', words, min(size[1] * 0.42, size[0] * 1.38 / len(words)), frame((0, -0.0021, -size[1] * 0.02), (1, 0, 0), (0, 0, 1), (0, -1, 0)), 0.0006, SLAB, 1.05)
