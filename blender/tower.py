"""The whole building, one module per level so the page can lift or slide any of them. All lines and levels come from spec.py."""
import math

import numpy as np
from arch import LOGO, Module, band, bar, box, face, facing, flat, glazing, logo, railing, rect, rim, slab  # noqa: F401
from kit import T, V, frame, unit
from spec import *  # noqa: F403

WARM = (1, 0.8, 0.58)
SOFT = (1, 0.9, 0.78)


def bed(m, x0, x1, y0, y1, z, kind='lavender', step=0.34, soil=True):
    """A planted bed: soil, and where every plant stands."""
    if soil:
        flat(m.s, 'soil_top', rect(x0, x1, y0, y1), z)
    r = np.random.default_rng(int(abs(x0 * 71 + y0 * 131 + z * 17)) + 1)
    nx, ny = max(1, round((x1 - x0) / step)), max(1, round((y1 - y0) / step))
    for i in range(nx):
        for j in range(ny):
            x = x0 + (i + 0.5 + r.uniform(-0.3, 0.3)) * (x1 - x0) / nx
            y = y0 + (j + 0.5 + r.uniform(-0.3, 0.3)) * (y1 - y0) / ny
            m.plants.append((kind, round(x, 2), round(y, 2), round(z, 2), round(r.uniform(0.82, 1.2), 2), round(r.uniform(0, 6.28), 2)))


def strips(m, x0, x1, y0, y1, z, n, power, L=1.2, along='y', col=SOFT):
    """Rows of slim ceiling lights."""
    nx, ny = n
    for i in range(nx):
        for j in range(ny):
            x, y = x0 + (i + 0.5) * (x1 - x0) / nx, y0 + (j + 0.5) * (y1 - y0) / ny
            a, b = ((x, y - L / 2, z), (x, y + L / 2, z)) if along == 'y' else ((x - L / 2, y, z), (x + L / 2, y, z))
            m.strip(a, b, 0.07, 'glow_soft', power, col=col, top=True)


# ================================================================ the plot
def site():
    m = Module('site')
    s, d = m.s, m.d
    # forecourt: planks, a dark line between the parking places
    xs = [-20.5, -18.9] + [-14.9 + 2.75 * i for i in range(13)]
    for a, b in zip(xs[:-1], xs[1:]):
        b2 = b - 0.16
        flat(s, 'turf' if a == -20.5 else 'paving', rect(a, b2, KERB, -0.5), 0)
        flat(s, 'charcoal', rect(b2, b, KERB, -0.5), 0)
    flat(s, 'paving', rect(xs[-1], 21.5, KERB, -3.0), 0)
    # the drive goes down half a level on the right and passes under the garden
    face(s, 'paving', (18.1, -3.0, 0), (21.5, -3.0, 0), (21.5, 11.0, PARK), (18.1, 11.0, PARK))
    flat(s, 'paving', rect(18.1, 21.5, 11.0, 78.75), PARK)
    face(s, 'charcoal', (18.1, 11.0, PARK), (18.1, -0.5, PARK), (18.1, -0.5, -0.18), (18.1, -3.0, 0), (18.1, 11.0, PARK))
    # left lane and the lane at the back
    flat(s, 'turf', rect(-20.5, -18.9, -0.5, 78.75), 0.02)
    flat(s, 'paving', rect(-18.9, -14.5, -0.5, 78.75), 0)
    face(s, 'paving', (-14.5, 75.4, 0), (4.0, 75.4, PARK), (4.0, 78.75, PARK), (-14.5, 78.75, 0))
    flat(s, 'paving', rect(4.0, 18.1, 75.4, 78.75), PARK)
    for i, (t, x) in enumerate((('car_a', -13.4), ('car_b', -10.65), ('car_d', -7.9), ('car_c', -2.4), ('car_e', 17.0))):
        m.sets.append((t, x, -7.4 - 0.12 * (i % 3), 0, 3.1416 if i % 2 else 0.0))
    # planted strip along the garden wall
    box(s, 'pale', 21.5, 21.62, -10.0, 78.75, PARK - 0.1, 0.3, 'bk')
    flat(s, 'soil_top', rect(21.62, WALL_X, -10.0, 78.75), 0.22)
    for i in range(21):
        m.plants.append(('yucca', 22.1, round(-8.6 + 4.15 * i, 2), 0.2, round(0.9 + 0.25 * math.sin(i * 2.3) ** 2, 2), round(i * 1.9 % 6.28, 2)))
    for i in range(20):
        m.plants.append(('yucca', -19.7, round(-6 + 4.15 * i, 2), 0, round(0.85 + 0.3 * math.sin(i * 1.7) ** 2, 2), round(i * 2.6 % 6.28, 2)))
    # walls round the plot
    for a in ((WALL_X, WALL_X + 0.25, -12.2, 79.0, PARK - 0.2, 2.5), (-20.75, -20.5, -12.2, 79.0, -0.2, 2.3), (-20.5, WALL_X, 78.75, 79.0, PARK - 0.2, 2.5)):
        box(s, 'charcoal', *a, 'b', t='black')
    logo(m, frame((WALL_X - 0.02, -8.7, 1.05), (0, -1, 0), (0, 0, 1), (-1, 0, 0)), 5.2, 0.1, power=40)
    # street lamps
    for x in (1.7, 16.2):
        d.lathe('black', [(0.11, 0), (0.11, 0.9), (0.075, 0.95), (0.06, 7.3), (0, 7.3)], (x, -12.9, 0), (0, 0, 1), 12)
        bar(d, 'black', (x, -12.9, 7.2), (x, -11.6, 7.2), 0.07, 0.05)
        box(d, 'black', x - 0.17, x + 0.17, -12.0, -11.2, 7.13, 7.24)
        m.strip((x, -11.9, 7.125), (x, -11.3, 7.125), 0.22, 'glow_soft', 0)
        m.lamp('SPOT', (x, -11.6, 7.1), (x, -11.0, 0), 900, 0.2, angle=125, col=(1, 0.86, 0.7))
    # ground lights that wash the pale front of the office block and the dark bands
    for x, to, p in ((-12.5, (-9, -1.8, 25), 5200), (-3.5, (-4, -1.8, 27), 5200), (9.0, (6, -1.9, 11), 1500), (-9.0, (-8, -1.9, 9.5), 900)):
        d.lathe('alu', [(0.11, 0), (0.11, 0.015), (0.085, 0.018), (0.085, 0.008), (0, 0.008)], (x, -11.8, 0), (0, 0, 1), 20, out=None)
        m.lamp('SPOT', (x, -11.8, 0.3), to, p, 0.12, angle=48, blend=0.9, col=(1, 0.8, 0.54))
    return m


# ================================================================ parking
def park():
    m = Module('park')
    s, d = m.s, m.d
    z0, z1 = PARK, 1.55
    x0, x1, y0, y1 = LEFT, 18.1, -0.5, 75.4
    flat(s, 'cast', rect(x0, x1, y0, y1), z0)
    wells = [rect(a + 0.01, b, c, e) for a, b, c, e in WELLS]
    # the three wells touch, so they are cut as one opening
    hole = [(2.95, 33.4), (16.0, 33.4), (16.0, 36.1), (6.5, 36.1), (6.5, 59.0), (17.1, 59.0), (17.1, 63.0), (2.95, 63.0)]
    del wells
    flat(m.cs, 'cast', rect(x0, x1, y0, y1), z1, [hole], False)
    for e, n in ((0.0, -1), (0.12, 1)):
        facing(s, 'cast', [(x0 + e, y1, z0), (x0 + e, y0, z0), (x0 + e, y0, z1), (x0 + e, y1, z1)], (n, 0, 0))
        facing(s, 'cast', [(x1 - 14, y1 - e, z0), (x0, y1 - e, z0), (x0, y1 - e, z1), (x1 - 14, y1 - e, z1)], (0, -n, 0))
        facing(s, 'cast', [(x0, y0 + e, z0), (x1, y0 + e, z0), (x1, y0 + e, z1), (x0, y0 + e, z1)], (0, n, 0))
    lines = (-9.45, -3.15, 1.7, 6.55, 12.85)
    rows = [2.6 + 8.1 * i for i in range(9)]
    for x in lines:
        for y in rows:
            open_air = 6.5 < x < 17 and False
            if x == 1.7 and False:
                continue
            box(s, 'cast', x - 0.28, x + 0.28, y - 0.28, y + 0.28, z0, z1 - (0 if open_air else 0.32), 'bt')
            box(d, 'navy', x - 0.285, x + 0.285, y - 0.285, y + 0.285, z0, z0 + 1.05, 'bt')
            box(d, 'gold_paint', x - 0.287, x + 0.287, y - 0.287, y + 0.287, z0 + 1.05, z0 + 1.12, 'bt')
    for y in rows:
        for a, b in ((x0, 2.95), (6.5, x1)) if 36 < y < 63 else ((x0, x1),):
            box(m.cs, 'cast', a, b, y - 0.22, y + 0.22, z1 - 0.32, z1, 't')
    # places: four rows, two lanes
    n = 0
    for bx, turn in (((-14.2, -9.2), 1), ((-3.3, 1.7), -1), ((1.7, 6.7), 1), ((12.7, 17.7), -1)):
        for i in range(27):
            y = 2.6 + 2.7 * i
            if y > 74 or (bx[0] < -10 and 20.0 < y + 2.7 and y < 33.0):
                continue
            face(s, 'line', (bx[0], y - 0.05, z0 + 0.004), (bx[1], y - 0.05, z0 + 0.004), (bx[1], y + 0.05, z0 + 0.004), (bx[0], y + 0.05, z0 + 0.004))
            n += 1
            sx = bx[0] + 0.55 if turn > 0 else bx[1] - 0.55
            box(d, 'charcoal', sx - 0.08, sx + 0.08, y + 0.45, y + 2.25, z0, z0 + 0.1, 'b')
            if (n * 7) % 5 in (0, 2, 3) and y < 72:
                m.sets.append((('car_a', 'car_b', 'car_c', 'car_e', 'car_d', 'car_b', 'car_f')[n % 7], round((bx[0] + bx[1]) / 2 + (0.1 if turn > 0 else -0.1), 2), round(y + 1.35, 2), z0, -1.5708 if turn > 0 else 1.5708))
    # arrows on the lanes
    for x, up in ((-6.25, 1), (9.7, -1)):
        for y in (9, 25, 41, 57):
            q = [(x - 0.09, y), (x + 0.09, y), (x + 0.09, y + 1.4 * up), (x + 0.32, y + 1.4 * up), (x, y + 2.2 * up), (x - 0.32, y + 1.4 * up), (x - 0.09, y + 1.4 * up)]
            flat(s, 'line', q, z0 + 0.004)
    # light: slim battens over the lanes
    for x in (-6.25, 9.7):
        for i in range(18):
            y = 4 + 4.05 * i
            if x > 6 and (33 < y < 36.5 or 58.6 < y < 63.4):
                continue
            box(m.cd, 'charcoal', x - 0.07, x + 0.07, y - 0.75, y + 0.75, z1 - 0.13, z1 - 0.08)
            m.strip((x, y - 0.72, z1 - 0.133), (x, y + 0.72, z1 - 0.133), 0.09, 'glow_soft', 34, col=(1, 0.93, 0.84), top=True)
    # lift lobby
    x = CORE_X[1]
    box(s, 'white_wall', LEFT + 0.02, x, CORE_Y[0], CORE_Y[1], z0, z1, 'btl')
    lifts(m, x, z0)
    glazing(m, (x, CORE_Y[0] - 0.1), (x + 2.2, CORE_Y[0] - 0.1), z0, z1, pitch=1.1)
    glazing(m, (x + 2.2, CORE_Y[0] - 0.1), (x + 2.2, CORE_Y[1] + 0.1), z0, z1, pitch=1.5, door=(4.3, 6.1))
    glazing(m, (x + 2.2, CORE_Y[1] + 0.1), (x, CORE_Y[1] + 0.1), z0, z1, pitch=1.1)
    m.strip((x + 1.1, CORE_Y[0] + 0.4, z1 - 0.02), (x + 1.1, CORE_Y[1] - 0.4, z1 - 0.02), 0.08, 'glow_soft', 90, top=True)
    # signs
    for y, words in ((14.5, 'LIFTS'), (46.0, 'LIFTS'), (66.0, 'WAY OUT')):
        for bx in (-6.25,):
            box(m.cd, 'navy', bx - 0.95, bx + 0.95, y - 0.03, y + 0.03, z1 - 0.62, z1 - 0.3)
            for sg in (-1, 1):
                m.cx.text('sign_lit', words, 0.24, frame((bx, y + sg * 0.034, z1 - 0.46), (-sg, 0, 0), (0, 0, 1), (0, sg, 0)), 0.004)
    # pipes
    for x in (-11.5, -0.6, 4.2, 15.2):
        for k, r in enumerate((0.055, 0.035)):
            if x == 4.2:
                continue
            m.cd.bar('pipe' if k else 'pipe_red', (x + k * 0.2, 0.2, z1 - 0.42), (x + k * 0.2, 33.0 if x > 6 else 75.0, z1 - 0.42), r, 8)
    return m


def lifts(m, x, z, h=2.2):
    """Four lift doors in the face of the core, looking towards +x."""
    d = m.d
    for i in range(4):
        y = 23.0 + i * 1.95 + (0.9 if i > 1 else 0)
        box(d, 'black', x - 0.01, x + 0.03, y - 0.62, y + 0.62, z, z + h + 0.12, 'bl')
        for sg in (-1, 1):
            box(d, 'alu', x + 0.02, x + 0.045, y + min(0, sg * 0.51) + 0.004, y + max(0, sg * 0.51) - 0.004, z + 0.01, z + h, 'bl')
        box(m.x, 'sign_lit', x + 0.03, x + 0.034, y - 0.13, y + 0.13, z + h + 0.03, z + h + 0.08, 'l')
    box(d, 'alu', x, x + 0.03, 26.75, 26.92, z + 0.95, z + 1.25, 'l')


# ================================================================ moving stairs
def escalator(m, cx, y0, z0, y1, z1, wide=1.0):
    """From (y0, z0) up to (y1, z1), centred on cx. Steps, glass sides, moving handrail, light along the skirt."""
    d, g = m.d, m.x
    sg = 1 if y1 > y0 else -1
    run, rise = abs(y1 - y0), z1 - z0
    n = max(2, round(rise / 0.2))
    W = wide / 2 + 0.3
    P = lambda t, h, x=0.0: V(cx + x, y0 + sg * t, z0 + h)
    flatp = 0.95
    k = rise / run
    # truss, clad in dark metal
    for sx in (-1, 1):
        q = [P(-flatp, -0.02, sx * W), P(0.25, -0.02, sx * W), P(run + 0.25, rise - 0.02, sx * W), P(run + flatp, rise - 0.02, sx * W), P(run + flatp, rise - 0.75, sx * W), P(run + 0.55, rise - 0.95, sx * W), P(0.55, -0.95, sx * W), P(-flatp, -0.62, sx * W)]
        for f in ((0, 1, 6, 7), (1, 2, 5, 6), (2, 3, 4, 5)):
            facing(d, 'navy', [q[i] for i in f], (sx, 0, 0))
    under = [(-flatp, -0.62), (0.55, -0.95), (run + 0.55, rise - 0.95), (run + flatp, rise - 0.75)]
    for (a, ha), (b, hb) in zip(under[:-1], under[1:]):
        q = [P(a, ha, -W), P(b, hb, -W), P(b, hb, W), P(a, ha, W)]
        facing(d, 'navy', q, (0, 0, -1))
    # floor plates and steps
    for a, b, h in ((-flatp, 0.0, 0.0), (run, run + flatp, rise)):
        ya, yb = sorted((P(a, 0)[1], P(b, 0)[1]))
        box(d, 'step', cx - W, cx + W, ya, yb, z0 + h - 0.03, z0 + h + 0.004, 'b')
    for i in range(n):
        t0, t1 = run * i / n, run * (i + 1) / n
        h = rise * (i + 1) / n
        ya, yb = sorted((P(t0, 0)[1], P(t1, 0)[1]))
        box(d, 'step', cx - wide / 2, cx + wide / 2, ya, yb, z0 + h - rise / n - 0.02, z0 + h, 'b')
        yy = P(t0, 0)[1]
        box(d, 'gold_paint', cx - wide / 2, cx + wide / 2, yy - 0.012 + (0.012 if sg > 0 else -0.012), yy + 0.012 + (0.012 if sg > 0 else -0.012), z0 + h, z0 + h + 0.003, 'b')
    # sides
    top = [(-flatp + 0.35, 0.95), (0.1, 0.95), (run + 0.1, rise + 0.95), (run + flatp - 0.35, rise + 0.95)]
    low = [(-flatp + 0.35, 0.1), (0.25, 0.1), (run + 0.25, rise + 0.1), (run + flatp - 0.35, rise + 0.1)]
    for sx in (-1, 1):
        x = sx * (wide / 2 + 0.14)
        for i in range(3):
            q = [P(*low[i], x), P(*low[i + 1], x), P(*top[i + 1], x), P(*top[i], x)]
            g.add('glass_rail', q, [(0, 1, 2, 3)], None, out=None)
        # inner skirt
        q = [P(-flatp, 0.0, x), P(0.2, 0.0, x), P(run + 0.2, rise, x), P(run + flatp, rise, x), P(run + flatp, rise + 0.12, x), P(run + 0.1, rise + 0.16, x), P(0.0, 0.16, x), P(-flatp, 0.12, x)]
        for f in ((0, 1, 6, 7), (1, 2, 5, 6), (2, 3, 4, 5)):
            for n in (-1, 1):  # seen from the steps and from the side
                facing(d, 'step', [q[i] + V(n * 0.012, 0, 0) for i in f], (n, 0, 0))
        # the cover between the steps and the outer side
        c = [(-flatp, 0.012), (0.0, 0.03), (run, rise + 0.03), (run + flatp, rise + 0.012)]
        for (a, ha), (b, hb) in zip(c[:-1], c[1:]):
            e0, e1 = sx * wide / 2, sx * (W + 0.002)
            facing(d, 'step', [P(a, ha, e0), P(b, hb, e0), P(b, hb, e1), P(a, ha, e1)], (0, 0, 1))
        for a, b in (((0.0, 0.17), (run + 0.1, rise + 0.17)),):
            m.strip(P(*a, x - sx * 0.012), P(*b, x - sx * 0.012), 0.02, 'glow_warm', 0, face=(-sx, 0, 0))
        # handrail round both ends
        r = 0.42
        rail = [P(-flatp + 0.35 + r * math.cos(a), 0.5 + r * math.sin(a), x) for a in np.linspace(-1.9, -math.pi - 0.0, 6)]
        rail = [P(-flatp + 0.35 - r * math.sin(a), 0.53 - r * math.cos(a), x) for a in np.linspace(0.1, math.pi - 0.0, 9)]
        rail += [P(0.1, 0.95, x), P(run + 0.1, rise + 0.95, x)]
        rail += [P(run + flatp - 0.35 + r * math.sin(a), rise + 0.53 + r * math.cos(a), x) for a in np.linspace(0, math.pi - 0.1, 9)]
        d.tube('rubber', rail, 0.036, 8, curve=False)


# ================================================================ shops
def shop(m, i, y0, y1, z, zc, kind):
    """One bay along the courtyard. The walls between bays belong to the level; here is what stands inside."""
    d = m.d
    a, b = y0 + 0.12, y1 - 0.12
    c = (a + b) / 2
    xb, xf = -13.5, SHOP_X
    if kind == 'cafe':
        box(d, 'walnut_h', xb + 1.0, xb + 1.65, a + 0.3, b - 0.9, z, z + 1.0, 'b', t='stone_top')
        box(d, 'charcoal', xb + 0.02, xb + 0.1, a, b, z, z + 2.7, 'lb')
        for h in (1.5, 1.95):
            box(d, 'walnut_h', xb + 0.1, xb + 0.38, a + 0.4, b - 0.4, z + h, z + h + 0.04)
        for k in range(4):
            m.sets.append(('cafe4', round(xb + 4.0 + k * 2.4, 2), round(c + (0.55 if k % 2 else -0.55), 2), z, 0.0))
    elif kind == 'books':
        for sg, y in ((1, a), (-1, b)):
            for k in range(4):
                x = xb + 0.6 + k * 2.9
                box(d, 'walnut_h', x, x + 2.7, y if sg > 0 else y - 0.32, y + 0.32 if sg > 0 else y, z, z + 0.12)
                for h in (0.12, 0.62, 1.12, 1.62, 2.12):
                    box(d, 'walnut_h', x, x + 2.7, y if sg > 0 else y - 0.32, y + 0.32 if sg > 0 else y, z + h, z + h + 0.03)
                    r = np.random.default_rng(int(1000 + x * 9 + h * 77 + i))
                    t = x + 0.05
                    while t < x + 2.5 and h < 2.1:
                        w, hh = r.uniform(0.12, 0.42), r.uniform(0.22, 0.36)
                        yy = (y + 0.04, y + 0.26) if sg > 0 else (y - 0.26, y - 0.04)
                        box(d, ('book_a', 'book_b', 'book_c', 'white', 'navy')[r.integers(5)], t, t + w, *yy, z + h + 0.03, z + h + 0.03 + hh, 'b')
                        t += w + r.uniform(0.02, 0.14)
        box(d, 'walnut_h', xb + 6.5, xb + 8.6, c - 0.4, c + 0.4, z, z + 0.78, 'b')
    elif kind == 'gallery':
        for k in range(3):
            x = xb + 2.2 + k * 3.6
            box(d, 'white', x, x + 1.1, c - 0.35, c + 0.35, z, z + 0.9, 'b')
        for k in range(4):
            x = xb + 1.6 + k * 2.9
            box(d, 'black', x, x + 1.7, a, a + 0.04, z + 0.95, z + 2.15)
            box(d, ('canvas', 'gold_paint', 'navy', 'book_a')[k], x + 0.06, x + 1.64, a + 0.03, a + 0.05, z + 1.01, z + 2.09)
    elif kind == 'salon':
        for k in range(4):
            x = xb + 1.6 + k * 2.6
            box(d, 'black', x - 0.03, x + 0.93, a, a + 0.025, z + 0.77, z + 2.23)
            box(d, 'satin', x, x + 0.9, a, a + 0.03, z + 0.8, z + 2.2)
            box(d, 'walnut_h', x - 0.05, x + 0.95, a, a + 0.32, z + 0.72, z + 0.77)
            m.sets.append(('armchair', round(x + 0.45, 2), round(a + 1.05, 2), z, 3.1416))
        box(d, 'stone_top', xf - 2.6, xf - 1.9, b - 1.9, b - 0.3, z, z + 1.05, 'b')
    else:  # ready for a tenant: plain walls, power, a ladder of light
        box(d, 'alu', xb + 0.02, xb + 0.08, c - 0.3, c + 0.3, z + 1.2, z + 1.9)


KINDS = [['cafe', 'gallery', 'shell', 'books', 'salon', 'cafe', 'shell', 'gallery'], ['shell', 'salon', 'cafe', 'gallery', 'shell', 'books', 'cafe', 'shell']]


def shops(m, level, z, zc):
    s = m.s
    x0, x1 = LEFT + 0.25, SHOP_X
    y0, y1 = BAYS[0], BAYS[-1]
    facing(s, 'white_wall', [(x0, y1, z), (x0, y0, z), (x0, y0, zc), (x0, y1, zc)], (1, 0, 0))
    for i, y in enumerate(BAYS):
        box(s, 'white_wall', x0, x1, y - 0.08, y + 0.08, z, zc, 'btl')
        if i == len(BAYS) - 1:
            break
        c = y + 0.08, BAYS[i + 1] - 0.08
        glazing(m, (x1, c[0]), (x1, c[1]), z, zc, pitch=1.25, door=(1.27, 2.47))
        strips(m, x0 + 0.6, x1 - 0.4, c[0], c[1], zc - 0.01, (4, 1), 46, 1.5)
        shop(m, i, y, BAYS[i + 1], z, zc, KINDS[level][i])
        tag = f"{'G' if level == 0 else '1'}-{i + (3 if level == 0 else 1):02d}"
        m.x.text('sign_lit', tag, 0.2, frame((x1 + 0.06, c[0] + 0.62, zc - 0.42), (0, 1, 0), (0, 0, 1), (1, 0, 0)), 0.01)


# ================================================================ ground floor
def ground():
    m = Module('g')
    s, d = m.s, m.d
    zb = 1.55
    # floors
    slab(s, rect(-15.8, 17.95, -3.0, 32.0), zb, G, 'tile', None, 'pale')
    slab(s, rect(LEFT, 2.95, 32.0, 64.7), zb, G, 'tile', None, None)
    slab(s, rect(LEFT, 9.2, 64.7, 75.4), zb, G, 'tile', None, 'pale')
    slab(s, rect(2.95, 16.0, 32.0, 33.4), zb, G, 'paving', 'cast', 'pale')
    slab(s, rect(2.95, 17.1, 63.0, 64.7), zb, G, 'paving', 'cast', 'pale')
    # what is left of the parking's roof beside the lawn
    flat(s, 'pale', rect(15.95, 18.1, 32.0, 36.15), zb + 0.01)
    flat(s, 'pale', rect(17.05, 18.1, 58.95, 75.4), zb + 0.01)
    face(s, 'pale', (2.95, 33.4, zb), (2.95, 63.0, zb), (2.95, 63.0, G), (2.95, 33.4, G))
    face(s, 'pale', (LEFT, 75.4, zb), (LEFT, 32.0, zb), (LEFT, 32.0, G), (LEFT, 75.4, G))
    # the garden: a lawn over the parking, wells of daylight round it, timber bridges
    x0, x1, y0, y1 = LAWN
    slab(s, rect(x0, x1, y0, y1), zb, G - 0.05, 'turf', 'cast', 'pale')
    box(d, 'black', x0 - 0.03, x0 + 0.05, y0, y1, G - 0.3, G - 0.03, 'b')
    slab(s, rect(9.2, 17.1, 64.7, 74.9), zb, G - 0.05, 'turf', 'cast', 'pale')
    box(s, 'pale', 16.85, 17.1, 63.0, 74.9, G, G + 0.75, 'b')
    box(s, 'pale', 9.2, 17.1, 74.65, 74.9, G, G + 0.75, 'b')
    for a, b, c, e in DECKS:
        slab(s, rect(a, b, c, e), G - 0.3, G, 'deck', 'cast', 'black')
    rl = lambda *p: railing(m, p, G)
    rl((2.9, 33.45), (2.9, 42.2))
    rl((2.9, 55.25), (2.9, 62.95), (9.35, 62.95))
    rl((12.65, 62.95), (17.0, 62.95))
    rl((6.55, 36.15), (6.55, 42.0))
    rl((6.55, 55.25), (6.55, 58.95), (9.35, 58.95))
    rl((12.65, 58.95), (21.4, 58.95))
    rl((6.55, 36.15), (11.55, 36.15))
    rl((14.65, 36.15), (21.4, 36.15))
    rl((2.95, 33.35), (11.55, 33.35))
    rl((14.65, 33.35), (15.95, 33.35), (15.95, 32.05))
    rl((21.4, 36.2), (21.4, 58.9))
    # seats under a parasol, planters, trees
    for x, y, a in ((18.4, 55.6, 0.0), (18.4, 40.2, 0.0)):
        m.sets.append(('bench_l', x, y, G - 0.05, a))
        m.sets.append(('parasol', x + 0.2, y + 0.4, G - 0.05, a))
    m.sets += [('bench', 13.6, 37.4, G - 0.05, 0.0), ('bench', 9.6, 57.6, G - 0.05, 3.1416), ('bench', 14.6, 72.9, G - 0.05, 0.0)]
    for x, y in ((7.4, 40.6), (7.4, 47.4), (13.6, 36.9), (20.8, 40.8), (20.8, 45.7), (20.8, 50.7), (13.8, 58.2), (10.2, 66.0), (16.2, 68.4)):
        lantern(m, x, y, G - 0.05)
    for y in (38.2, 43.2, 48.2, 53.2, 57.6):
        m.plants.append(('yucca', 20.6, y, G - 0.05, 1.15, y))
    for x, y in ((8.0, 38.0), (8.2, 57.3), (15.6, 66.2), (15.7, 70.6)):
        m.plants.append(('yucca', x, y, G - 0.05, 1.05, x * y % 6))
    # plinth: black slats below, wide steps up to the passage
    for a, b in ((-15.6, STEPS[0]), (STEPS[1], 17.8)):
        for i in range(8):
            box(d, 'black', a, b, -2.75, -2.67, 0.1 + i * 0.18, 0.21 + i * 0.18)
        face(s, 'charcoal', (a, -2.5, 0), (b, -2.5, 0), (b, -2.5, zb), (a, -2.5, zb))
    n = 12
    for i in range(n):
        y, z = STEPS[2] + 3.0 * i / n, G * (i + 1) / n
        for k in range(2):
            box(d, 'charcoal', STEPS[0], STEPS[1], y + k * 0.135, y + k * 0.135 + 0.12, z - 0.05, z)
        box(d, 'black', STEPS[0], STEPS[1], y + 0.02, y + 0.05, z - 0.16, z - 0.05, 't')
        if i % 3 == 1:
            m.strip((STEPS[0] + 0.05, y + 0.012, z - 0.06), (STEPS[1] - 0.05, y + 0.012, z - 0.06), 0.02, 'glow_warm', 16, face=(0, -1, -0.6))
    for x in (STEPS[0] - 0.05, STEPS[1] + 0.05):
        bar(d, 'black', (x, -6.0, 0.95), (x, -3.0, G + 0.95), 0.045)
        bar(d, 'black', (x, -3.0, G + 0.95), (x, -2.2, G + 0.95), 0.045)
        for t in (0.0, 0.5, 1.0):
            bar(d, 'black', (x, -6 + 3 * t, G * t), (x, -6 + 3 * t, G * t + 0.95), 0.035)
    railing(m, [(-13.9, -2.95), (STEPS[0], -2.95)], G)
    railing(m, [(STEPS[1], -2.95), (16.8, -2.95)], G)
    box(s, 'pale', -14.6, STEPS[0] - 0.3, -4.5, -4.4, 0, 0.28, 'b')
    bed(m, -14.6, STEPS[0] - 0.3, -4.4, -2.8, 0.2)
    bed(m, STEPS[1] + 0.3, 17.8, -4.4, -2.8, 0.2)
    m.plants.append(('yucca', 16.6, -3.7, 0.2, 1.35, 1.0))
    # long planter on the garden side
    box(s, 'pale', 17.0, BASE_X, -3.0, 32.6, zb, 3.0, 'bt')
    rim(s, 'pale', 17.0, BASE_X, -3.0, 32.6, 3.0, 2.9, 0.12)
    bed(m, 17.12, BASE_X - 0.12, -2.88, 32.48, 2.9)
    box(s, 'pale', -15.8, -14.2, -3.0, -1.6, G, 2.95, 'bt')
    rim(s, 'pale', -15.8, -14.2, -3.0, -1.6, 2.95, 2.85, 0.1)
    bed(m, -15.7, -14.3, -2.9, -1.7, 2.85)
    # glass to the street
    zt = BAND2[0]
    glazing(m, (-13.4, GLASS_Y), (4.02, GLASS_Y), G, zt, pitch=1.69, door=(14.15, 17.25), door_h=3.49)
    box(s, 'charcoal', LEFT, -13.4, GLASS_Y - 0.06, GLASS_Y + 0.25, G, zt, 'btl')
    m.x.add('glass_shop', [(4.02, GLASS_Y, G), (PASS0[0], GLASS_Y, G), (PASS1[0], GLASS_Y, zt), (4.02, GLASS_Y, zt)], [(0, 1, 2, 3)], None, out=None)
    bar(d, 'black', (4.02, GLASS_Y, G + 0.03), (PASS0[0], GLASS_Y, G + 0.03), 0.06, 0.09)
    # the passage between two leaning walls of glass
    glazing(m, (PASS0[0], GLASS_Y), (PASS0[0], 21.0), G, zt, (PASS1[0], GLASS_Y + 0.0), (PASS1[0], 21.0), pitch=1.48)
    glazing(m, (PASS0[0], 21.2), (PASS0[0], 32.0), G, 5.4, (lerp1(0.55), 21.2), (lerp1(0.55), 32.0), pitch=1.5, door=(3.0, 6.0))
    glazing(m, (PASS0[1], 27.5), (PASS0[1], GLASS_Y), G, zt, (PASS1[1], 27.5), (PASS1[1], GLASS_Y), pitch=1.48, door=(18.0, 20.2))
    glazing(m, (PASS0[1], GLASS_Y), (15.3, GLASS_Y), G, zt, (PASS1[1], GLASS_Y), (15.3, GLASS_Y), pitch=1.69)
    glazing(m, (15.3, GLASS_Y), (15.3, 31.9), G, zt, pitch=1.69)
    glazing(m, (15.3, 27.5), (PASS0[1], 27.5), G, zt, (15.3, 27.5), (PASS1[1], 27.5), pitch=1.69)
    for y in np.arange(1.5, 21.0, 3.0):
        m.down((PASS1[0] + PASS1[1]) / 2 + 0.6, y, zt, 160, 80)
    # G-02: plinths and a wall of shelves, ready for any brand
    for y in (3.0, 9.0, 15.0, 21.0):
        box(d, 'white', 11.3, 13.4, y - 0.5, y + 0.5, G, G + 0.42, 'b')
        for k in range(3):
            box(d, ('walnut_h', 'navy', 'pale')[k], 11.5 + k * 0.65, 11.95 + k * 0.65, y - 0.25, y + 0.25, G + 0.42, G + 0.42 + (0.5, 0.75, 0.35)[k], 'b')
    strips(m, 9.2, 15.0, -0.6, 27.2, zt - 0.02, (2, 7), 85, 1.6)
    # lobby
    core(m, G, 5.4)
    face(m.cs, 'soffit', (LEFT, 21.2, 5.39), (LEFT, 32.0, 5.39), (4.9, 32.0, 5.39), (4.9, 21.2, 5.39))
    box(s, 'white_wall', LEFT + 0.2, 5.4, 21.03, 21.2, G, zt, 'btl')
    box(s, 'white_wall', LEFT + 0.2, 2.9, 32.0, 32.2, G, 5.4, 'btl')
    box(d, 'walnut_h', -3.6, 0.2, 29.3, 30.0, G, G + 1.05, 'b', t='stone_top')
    m.strip((-3.55, 29.29, G + 0.06), (0.15, 29.29, G + 0.06), 0.03, 'glow_warm', 14, face=(0, -1, 0))
    logo(m, frame((-1.7, 31.98, G + 1.95), (1, 0, 0), (0, 0, 1), (0, -1, 0)), 3.0, 0.05, power=16)
    m.sets += [('sofa', -6.5, 23.2, G, 0.0), ('armchair', -4.2, 23.0, G, 0.4), ('low_table', -5.6, 24.6, G, 0.0)]
    m.plants += [('palm', 3.7, 22.2, G, 1.0, 0.4), ('palm', -8.6, 31.0, G, 1.0, 2.0)]
    for x in (-9.5, -5.5, -1.5, 2.5):
        for y in (23.2, 26.6, 30.0):
            m.down(x, y, 5.39, 70)
    # shops and their open corridor
    shops(m, 0, G, 5.4)
    face(m.cs, 'soffit', (SHOP_X, 32.0, 5.395), (SHOP_X, 64.7, 5.395), (2.9, 64.7, 5.395), (2.9, 32.0, 5.395))
    face(m.cs, 'white_ceiling', (LEFT + 0.25, 32.2, 5.398), (LEFT + 0.25, 64.7, 5.398), (SHOP_X, 64.7, 5.398), (SHOP_X, 32.2, 5.398))
    for y in np.arange(34.0, 64.5, 2.6):
        m.down(1.4, y, 5.395, 75)
    escalator(m, 3.95, 49.3, G, 43.2, L1)
    escalator(m, 5.6, 49.3, G, 43.2, L1)
    # the hall under the far wing
    glazing(m, (9.2, 65.0), (9.2, 74.9), G, zt, (10.25, 65.0), (10.25, 74.9), pitch=0.95)
    glazing(m, (2.95, 65.0), (9.2, 65.0), G, zt, (2.95, 65.0), (10.25, 65.0), pitch=1.25, door=(1.25, 3.75))
    glazing(m, (9.2, 74.9), (-1.0, 74.9), G, zt, (10.25, 74.9), (-1.0, 74.9), pitch=1.4)
    box(s, 'white_wall', LEFT + 0.25, 2.6, 64.75, 64.95, G, zt, 'btl')
    box(s, 'white_wall', -1.2, -1.0, 65.0, 75.1, G, zt, 'bt')
    face(m.cs, 'white_ceiling', (-1.0, 65.0, zt), (-1.0, 75.1, zt), (10.2, 75.1, zt), (10.2, 65.0, zt))
    strips(m, -0.6, 9.4, 65.3, 74.8, zt - 0.01, (3, 3), 72, 1.6)
    for i in range(3):
        for j in range(2):
            m.sets.append(('cafe4', 1.6 + i * 2.6, 67.6 + j * 4.2, G, 0.0))
    box(d, 'walnut_h', -0.6, 0.1, 67.0, 72.6, G, G + 1.05, 'b', t='stone_top')
    # outer wall on the blank side
    wall_left(m, GLASS_Y, 75.4, G, zt)
    face(s, 'charcoal', (LEFT, 75.4, G), (-1.0, 75.4, G), (-1.0, 75.4, zt), (LEFT, 75.4, zt)) if False else box(s, 'charcoal', LEFT, -1.0, 75.15, 75.4, G, zt, 'bt', f='white_wall')
    return m


def lerp1(t):
    return PASS0[0] + (PASS1[0] - PASS0[0]) * t


def lantern(m, x, y, z, h=0.62):
    """A knee-high lamp that lights the ground round it."""
    box(m.d, 'black', x - 0.05, x + 0.05, y - 0.05, y + 0.05, z, z + h - 0.09, 'b')
    box(m.d, 'black', x - 0.06, x + 0.06, y - 0.06, y + 0.06, z + h, z + h + 0.03)
    box(m.x, 'glow_warm', x - 0.045, x + 0.045, y - 0.045, y + 0.045, z + h - 0.09, z + h, 'bt')
    m.lamp('POINT', (x, y, z + h + 0.12), None, 26, 0.08, col=(1, 0.78, 0.52))


def wall_left(m, y0, y1, z0, z1):
    box(m.s, 'charcoal', LEFT, LEFT + 0.2, y0, y1, z0, z1, 'bt', r='white_wall')


def core(m, z0, z1, mat='clad'):
    """Lifts and stairs."""
    x0, x1 = LEFT + 0.2, CORE_X[1]
    box(m.s, mat, x0, x1, CORE_Y[0], CORE_Y[1], z0, z1, 'btl')
    lifts(m, x1, z0)
    m.strip((x1 + 0.12, CORE_Y[0] + 0.2, z1 - 0.02), (x1 + 0.12, CORE_Y[1] - 0.2, z1 - 0.02), 0.05, 'glow_warm', 60, top=True)


# ================================================================ first floor
def first():
    m = Module('l1')
    s, d = m.s, m.d
    zb, zc = 5.4, 8.6
    slab(s, rect(LEFT, 2.9, 32.0, 64.7), zb, L1, 'tile', None, None)
    slab(s, rect(LEFT + 0.2, 4.75, 21.2, 32.0), zb, L1, 'tile', None, None)
    slab(s, rect(4.75, 16.3, 27.5, 32.0), zb, L1, 'tile', 'soffit', None)
    slab(s, rect(2.9, 6.4, 38.9, 43.2), zb, L1, 'tile', 'soffit', None)
    band(m, 'navy', [(4.9, 21.2), (4.9, 27.5), (16.4, 27.5)][::-1], BAND1[0] + 0.5, BAND1[1], 0.0, 0.12, inner='charcoal')
    band(m, 'navy', [(16.4, 27.5), (16.4, 32.0), (2.95, 32.0), (2.95, 38.9), (6.4, 38.9), (6.4, 43.2), (2.95, 43.2), (2.95, 64.7)], *BAND1, 0.12, 0.2, inner='charcoal')
    rl = lambda *p: railing(m, p, L1)
    rl((16.3, 27.6), (16.3, 31.9), (3.0, 31.9), (3.0, 38.95))
    rl((6.35, 39.0), (6.35, 43.1))
    rl((3.0, 43.3), (3.0, 64.6))
    rl((5.0, 21.4), (5.0, 27.6), (16.2, 27.6))
    core(m, L1, zc)
    box(s, 'white_wall', LEFT + 0.2, 2.9, 32.0, 32.2, L1, zc, 'btl')
    box(s, 'white_wall', LEFT + 0.2, 5.0, 21.0, 21.2, L1, zc, 'btl')
    shops(m, 1, L1, zc)
    face(m.cs, 'white_ceiling', (LEFT + 0.25, 32.2, zc), (LEFT + 0.25, 64.7, zc), (SHOP_X, 64.7, zc), (SHOP_X, 32.2, zc))
    face(m.cs, 'soffit', (SHOP_X, 32.0, zc), (SHOP_X, 64.7, zc), (2.3, 64.7, zc), (2.3, 32.0, zc))
    for y in np.arange(34.0, 64.5, 2.6):
        m.down(1.3, y, zc, 75)
    face(m.cs, 'soffit', (LEFT + 0.2, 21.2, zc), (LEFT + 0.2, 32.0, zc), (4.6, 32.0, zc), (4.6, 21.2, zc))
    for x in (-9.5, -5.5, -1.5, 2.5):
        for y in (23.2, 26.6, 30.0):
            m.down(x, y, zc, 60)
    m.sets += [('sofa', -6.0, 23.0, L1, 0.0), ('low_table', -6.0, 24.5, L1, 0.0), ('cafe4', 9.0, 30.0, L1, 0.0), ('cafe4', 12.4, 30.0, L1, 0.0)]
    m.plants += [('palm', 3.9, 22.0, L1, 1.0, 1.2), ('palm', 15.4, 28.4, L1, 0.95, 2.2)]
    escalator(m, 3.95, 38.9, L1, 33.4, L2)
    escalator(m, 5.6, 38.9, L1, 33.4, L2)
    wall_left(m, 21.0, 64.9, L1, zc)
    return m


# ================================================================ second floor: the open terrace behind fins
def fins(m, a, b, z0, z1, step=0.22, deep=0.16, twist=True):
    a, b = V(*a), V(*b)
    L = np.linalg.norm(b - a)
    d = unit(b - a)
    n = int(L / step)
    r = np.random.default_rng(int(L * 100))
    for i in range(n):
        p = a + d * (i + 0.5) * L / n
        t = 0.5 + 0.9 * math.sin(i * 0.23) + r.uniform(-0.1, 0.1) if twist else 0
        u = V(math.cos(t) * -d[1] + math.sin(t) * d[0], math.cos(t) * d[0] + math.sin(t) * d[1]) * deep / 2
        w = V(-u[1], u[0]) / (deep / 2) * 0.012
        q = [p - u - w, p + u - w, p + u + w, p - u + w]
        v = [(*c, z0) for c in q] + [(*c, z1) for c in q]
        m.d.add('black', v, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)], None, 30, out=None)


def second():
    m = Module('l2')
    s, d = m.s, m.d
    zb, zc = 8.6, 12.35
    front, back = [(LEFT, -1.6), (15.2, -1.6), (15.2, 32.0), (LEFT, 32.0)], rect(LEFT, 2.2, 32.0, 64.7)
    slab(s, front, 7.95, L2, 'deck', None, None)
    # ceilings below: dark over the street and the passage, bright in the shops
    zt = BAND2[0]
    x = PASS1
    flat(s, 'charcoal', [(LEFT, -1.7), (15.3, -1.7), (15.3, GLASS_Y), (x[1], GLASS_Y), (x[1], 27.5), (15.3, 27.5), (15.3, 32.0), (4.75, 32.0), (4.75, 21.2), (LEFT, 21.2)], zt, (), False)
    flat(s, 'white_ceiling', rect(x[1], 15.3, GLASS_Y, 27.5), zt - 0.002, (), False)
    slab(s, back, zb, L2, 'deck', None, None)
    slab(s, rect(LEFT, 10.0, 64.7, 75.4), 7.95, L2, 'deck', None, None)
    path = [(3.0, 32.0), (2.3, 32.0), (2.3, 64.7), (10.1, 64.7), (10.1, 75.4), (LEFT, 75.4), (LEFT, FRONT2), (B2R, FRONT2), (B2R, 32.0), (6.5, 32.0)]
    band(m, 'navy', path, *BAND2, 0.28, 0.3, inner='charcoal')
    # planters behind the band along the garden
    box(s, 'charcoal', 1.35, 1.45, 32.6, 64.6, L2, 9.5, 'b')
    bed(m, 1.45, 2.0, 32.7, 64.5, 9.45, step=0.3)
    railing(m, [(14.9, 0.0), (14.9, 31.7), (6.5, 31.7)], 9.6, 0.42)
    railing(m, [(-14.0, -1.5), (15.1, -1.5)], 9.6, 0.42)
    # glass room set back from the edge, fins in front of it
    a, b, c, e = -13.2, 12.4, 2.0, 30.2
    glazing(m, (a, c), (b, c), L2, zc, pitch=1.7, door=(12.0, 14.0))
    glazing(m, (b, c), (b, e), L2, zc, pitch=1.7, door=(15.3, 17.3))
    glazing(m, (b, e), (4.0, e), L2, zc, pitch=1.7)
    fins(m, (3.4, 1.2), (13.0, 1.2), 9.0, zc)
    fins(m, (13.1, 1.3), (13.1, 30.6), 9.0, zc)
    fins(m, (1.0, 33.0), (1.0, 64.4), 9.0, zc)
    glazing(m, (0.2, 32.2), (0.2, 64.7), L2, zc, pitch=2.4, door=(1.2, 3.6))
    for x in (*COL_X, 6.4, 12.9):
        box(s, 'black', x - 0.28, x + 0.28, 0.62, 1.18, L2, zc, 'bt')
    for y in COLUMNS[1:]:
        for x in (COL_X[1],) if y > 32 else (COL_X[1], 12.0):
            box(s, 'black', x - 0.3, x + 0.3, y - 0.3, y + 0.3, L2, zc, 'bt')
    core(m, L2, zc, 'charcoal')
    # tables inside and out
    r = np.random.default_rng(4)
    for x in np.arange(-6.6, 11.6, 3.05):
        for y in np.arange(4.4, 20.5, 3.2):
            m.sets.append(('cafe4', round(x, 2), round(y, 2), L2, round(r.uniform(-0.12, 0.12), 2)))
    for y in np.arange(4.0, 29.0, 3.4):
        m.sets.append(('cafe2', 14.1, round(y, 2), L2, 1.5708))
    for y in np.arange(39.5, 63.5, 3.0):
        m.sets.append(('cafe4', -3.4, round(y, 2), L2, 0.0))
        m.sets.append(('cafe4', -7.6, round(y, 2), L2, 0.0))
    for x in (2.0, 5.2, 8.0):
        for y in (67.4, 71.4):
            m.sets.append(('cafe4', x, y, L2, 0.0))
    box(d, 'walnut_h', -9.8, -9.0, 5.0, 18.5, L2, L2 + 1.08, 'b', t='stone_top')
    box(d, 'charcoal', -13.0, -12.6, 5.0, 18.5, L2, L2 + 2.6, 'b')
    for h in (1.3, 1.75, 2.2):
        box(d, 'walnut_h', -12.6, -12.3, 5.4, 18.1, L2 + h, L2 + h + 0.04)
        m.strip((-12.34, 5.5, L2 + h - 0.005), (-12.34, 18.0, L2 + h - 0.005), 0.02, 'glow_warm', 14)
    flat(m.cs, 'soffit', rect(LEFT, 14.45, 0.0, 31.95), zc, [rect(2.9, 6.5, 24.0, 29.6)], False)
    flat(m.cs, 'soffit', rect(LEFT, 1.95, 31.95, 64.7), zc, (), False)
    flat(m.cs, 'soffit', rect(LEFT, 10.65, 64.7, 75.4), zc, (), False)
    for x in np.arange(-12, 14, 3.7):
        for y in np.arange(1.0, 31.5, 3.6):
            if not (2.5 < x < 6.9 and 23.5 < y < 30):
                m.down(float(x), float(y), zc, 165)
    for y in np.arange(34, 75, 3.4):
        for x in (-10.0, -5.5, -1.6) + ((3.0, 7.4) if y > 65.5 else ()):
            m.down(x, float(y), zc, 165)
    escalator(m, 3.9, 29.6, L2, 24.0, L3, 0.9)
    escalator(m, 5.5, 29.6, L2, 24.0, L3, 0.9)
    railing(m, [(9.9, 65.0), (9.9, 75.2)], 9.6, 0.42)
    wall_left(m, 32.0, 75.4, L2, zc)
    glazing(m, (-13.2, 30.2), (-13.2, 2.0), L2, zc, pitch=2.0)
    return m


# ================================================================ podium terrace and the lounge box
def podium():
    m = Module('l3')
    s, d = m.s, m.d
    zb = 12.35
    slab(s, rect(LEFT, 14.2, 0.2, 32.0), zb, L3, 'deck', None, None, [rect(2.9, 6.5, 24.0, 29.6)], 'charcoal')
    slab(s, rect(LEFT, 1.7, 32.0, 64.7), zb, L3, 'roofing', None, None)
    slab(s, rect(LEFT, 10.4, 64.7, 75.4), zb, L3, 'deck', None, None)
    band(m, 'navy', [(LEFT, FRONT3), (B3R, FRONT3), (B3R, 31.9), (1.9, 31.9), (1.9, 64.7), (10.7, 64.7), (10.7, 75.4), (LEFT, 75.4)], *BAND3, 0.28, 0.3, True, 'charcoal')
    # planting all round the edge
    for a, b, c, e, along in ((-3.6, 14.2, 0.3, 1.0, 'x'), (13.5, 14.2, 1.0, 31.6, 'y'), (2.2, 13.5, 30.9, 31.6, 'x')):
        box(s, 'charcoal', a, b, c, e, L3, 13.5, 'bt')
        rim(s, 'charcoal', a, b, c, e, 13.5, 13.44)
        bed(m, a + 0.05, b - 0.05, c + 0.05, e - 0.05, 13.44, step=0.3)
        if along == 'x':
            q = (e if c < 5 else c)
            m.strip((a, q + (0.012 if c < 5 else -0.012), 13.42), (b, q + (0.012 if c < 5 else -0.012), 13.42), 0.025, 'glow_warm', 70, face=(0, 1 if c < 5 else -1, -0.8))
        else:
            m.strip((a - 0.012, c, 13.42), (a - 0.012, e, 13.42), 0.025, 'glow_warm', 130, face=(-1, 0, -0.8))
    for a, b, c, e in ((9.8, 10.4, 65.0, 75.1), (2.0, 9.8, 65.0, 65.6)):
        box(s, 'charcoal', a, b, c, e, L3, 13.5, 'bt')
        rim(s, 'charcoal', a, b, c, e, 13.5, 13.44)
        bed(m, a + 0.05, b - 0.05, c + 0.05, e - 0.05, 13.44, step=0.3)
    logo(m, frame((10.1, -0.02, 14.18), (1, 0, 0), (0, 0, 1), (0, -1, 0)), 8.2, 0.2, power=90)
    railing(m, [(2.85, 29.6), (2.85, 23.9)], L3)
    railing(m, [(6.55, 29.6), (6.55, 23.9)], L3)
    railing(m, [(2.85, 29.65), (6.55, 29.65)], L3)
    # columns under the office block, louvres where the plant stands
    for y in COLUMNS:
        for x in COL_X:
            if x < -5 and 20 < y < 33:
                continue
            box(s, 'black', x - 0.35, x + 0.35, y - 0.35, y + 0.35, L3, BELLY, 'bt')
    for x, y in ((8.6, 66.4), (8.6, 73.6)):
        box(s, 'black', x - 0.3, x + 0.3, y - 0.3, y + 0.3, L3, BELLY, 'bt')
    for i in range(11):
        z = 13.0 + i * 0.26
        box(d, 'black', 1.0, 1.06, 32.2, 64.5, z, z + 0.13)
        box(d, 'black', LEFT + 0.2, LEFT + 0.26, 0.6, 75.0, z, z + 0.13)
        box(d, 'black', LEFT + 0.2, -4.2, 0.5, 0.56, z, z + 0.13)
    face(s, 'charcoal', (0.85, 32.1, L3), (0.85, 64.6, L3), (0.85, 64.6, BELLY), (0.85, 32.1, BELLY))
    face(s, 'charcoal', (0.85, 32.1, BELLY), (LEFT + 0.4, 32.1, BELLY), (LEFT + 0.4, 32.1, L3), (0.85, 32.1, L3))
    core(m, L3, BELLY, 'charcoal')
    # seats
    r = np.random.default_rng(9)
    for x, y in ((-2.6, 3.4), (1.2, 3.0), (5.2, 3.2), (9.2, 3.4), (12.0, 6.6), (3.2, 7.0), (12.2, 11.0), (-6.2, 6.2), (-2.4, 9.4), (1.8, 11.6), (12.2, 24.4), (9.6, 27.8), (12.2, 28.6), (9.2, 23.0)):
        m.sets.append(('cafe4', x, y, L3, round(r.uniform(-0.5, 0.5), 2)))
    for x, y, a in ((-4.6, 15.0, 1.5708), (-4.6, 19.0, 1.5708)):
        m.sets += [('sofa', x, y, L3, a), ('armchair', x + 2.6, y - 0.5, L3, a + 3.1416), ('low_table', x + 1.25, y, L3, a)]
    for x in (4.0, 7.4):
        for y in (68.0, 72.2):
            m.sets.append(('cafe4', x, y, L3, 0.2))
    m.plants += [('palm', -8.2, 3.0, L3, 1.1, 0.0), ('palm', 7.6, 29.4, L3, 1.05, 1.0), ('palm', 11.2, 19.4, L3, 1.1, 2.0), ('palm', -3.0, 29.6, L3, 1.1, 3.0)]
    lounge(m)
    return m


def lounge(m):
    """The box that hangs over the terrace: narrow at the tower, wide open to the garden."""
    s, d, g = m.s, m.d, m.x
    y0, y1, xi, xo = LNG['y0'], LNG['y1'], LNG['xi'], LNG['xo']
    f0, f1 = LNG['floor']
    zi, zo = LNG['roof_in'], LNG['roof_out']
    th = 0.42
    # its leg
    box(s, 'navy', *CORE, L3, f0, 'bt')
    box(d, 'alu', CORE[0] - 0.03, CORE[0], 14.4, 16.4, L3 + 0.02, L3 + 2.2, 'br')
    # floor
    slab(s, rect(xi, xo, y0, y1), f0, f1, 'tile', 'pale', 'pale')
    # roof, rising outwards
    for a, b, up, mat in ((zi, zo, False, 'soffit'), (zi + th, zo + th, True, 'pale')):
        q = [(xi, y0, a), (xo, y0, b), (xo, y1, b), (xi, y1, a)]
        face(s, mat, *(q if up else q[::-1]))
    face(s, 'pale', (xi, y0, zi), (xo, y0, zo), (xo, y0, zo + th), (xi, y0, zi + th))
    face(s, 'pale', (xo, y1, zo), (xi, y1, zi), (xi, y1, zi + th), (xo, y1, zo + th))
    face(s, 'pale', (xo, y0, zo), (xo, y1, zo), (xo, y1, zo + th), (xo, y0, zo + th))
    # inner end: pale frame, drapes on both sides, a dark slatted core with the bar
    box(s, 'pale', xi - 0.25, xi, y0, y1, f0, zi + th, '')
    for a, b in ((y0 + 0.35, 13.4), (17.2, y1 - 0.35)):
        n = int((b - a) / 0.05)
        v, f = [], []
        for i in range(n + 1):
            y = a + (b - a) * i / n
            x = xi + 0.16 + 0.055 * math.sin(i * 0.95) + 0.02 * math.sin(i * 0.31)
            v += [(x, y, f1 + 0.02), (x, y, zi - 0.03)]
        for i in range(n):
            f.append((2 * i, 2 * i + 2, 2 * i + 3, 2 * i + 1))
        d.add('canvas', v, f, None, 60, out=None)
    roof = lambda x: zi + (zo - zi) * (x - xi) / (xo - xi)
    for x in np.arange(xi + 1.6, xi + 5.2, 0.16):
        for y in (13.3, 17.3):
            box(d, 'black', x, x + 0.06, y - 0.07, y + 0.07, f1, roof(x), 'b')
    box(s, 'black', xi + 0.02, xi + 1.6, 13.4, 17.2, f1, roof(xi), 'bt')
    box(d, 'walnut_h', 10.6, 11.25, 13.2, 17.4, f1, f1 + 1.08, 'b', t='stone_top')
    m.strip((11.26, 13.3, f1 + 0.08), (11.26, 17.3, f1 + 0.08), 0.02, 'glow_warm', 16, face=(1, 0, 0))
    for i in range(4):
        m.sets.append(('stool', 11.85, 13.8 + i * 1.0, f1, 0.0))
    # glass on three sides, slim fins on the ends
    xg = xo - 0.95
    for y, sg in ((y0 + 0.3, -1), (y1 - 0.3, 1)):
        q = [(xi, y, f1), (xg, y, f1), (xg, y, roof(xg)), (xi, y, roof(xi))]
        g.add('glass_shop', q, [(0, 1, 2, 3)], None, out=None)
        for x in np.arange(xi + 0.3, xg, 0.62):
            box(d, 'pale', x, x + 0.03, y - 0.07, y + 0.07, f1, roof(x), 'b')
    glazing(m, (xg, y0 + 0.3), (xg, y1 - 0.3), f1, roof(xg), pitch=2.4, w=0.03)
    # light: a warm line inside the rim, small lamps in the ceiling
    e = 0.05
    A, B = V(xi + e, y0 + e, zi - 0.012), V(xo - e, y0 + e, zo - 0.012)
    C, D = V(xo - e, y1 - e, zo - 0.012), V(xi + e, y1 - e, zi - 0.012)
    m.strip(A, B, 0.05, 'glow_warm', 70)
    m.strip(B, C, 0.05, 'glow_warm', 80)
    m.strip(C, D, 0.05, 'glow_warm', 70)
    m.strip((xi + 0.02, y0 + 0.06, f1 + 0.1), (xi + 0.02, y0 + 0.06, zi - 0.1), 0.05, 'glow_warm', 30, face=(1, 0, 0))
    for x in np.arange(xi + 2.2, xo - 0.8, 2.3):
        for y in np.arange(y0 + 1.6, y1 - 1, 2.35):
            m.down(float(x), float(y), roof(float(x)) - 0.01, 95, 75, top=False)
    for x in np.arange(xi + 1.2, xo, 2.6):
        for y in (y0 + 0.9, y1 - 0.9):
            m.down(float(x), y, f0, 190, 85, top=False)
    for x in (13.6, 8.2):
        for y in (10.4, 12.7, 17.9, 19.9) if x > 10 else (10.6, 19.8):
            m.sets.append(('dine', x, y, f1, 0.0))
    # covered way across to the office floors
    box(s, 'navy', 3.0, xi, 13.9, 16.7, f0, f1 + 2.6, 'lr')


# ================================================================ office floors
def glass_in(z):
    return glass_x(z) - LEDGE


def office(n):
    m = Module(f'o{n}')
    s, d, g = m.s, m.d, m.x
    zf = OFFICE[n]
    z0, z1 = zf - 0.45, zf + 3.15
    rb, rt = zf + RIBBON[0], zf + RIBBON[1]
    yf, yb, dp = -1.8, WING1, 0.45
    end = lambda z: glass_x(z) - 3.9  # where the front window band stops
    W0 = WING0 + 3.3
    bands = [(z0, rb), (rt, z1)]
    for a, b in bands:
        face(s, 'clad', (LEFT, yf, a), (glass_x(a), yf, a), (glass_x(b), yf, b), (LEFT, yf, b))
        face(s, 'clad', (LEFT, yb, a), (LEFT, yf, a), (LEFT, yf, b), (LEFT, yb, b))
        face(s, 'clad', (wing_x(a), yb, a), (LEFT, yb, a), (LEFT, yb, b), (wing_x(b), yb, b))
        face(s, 'clad', (wing_x(a), WING0, a), (wing_x(a), yb, a), (wing_x(b), yb, b), (wing_x(b), WING0, b))
    face(s, 'clad', (end(rb), yf, rb), (glass_x(rb), yf, rb), (glass_x(rt), yf, rt), (end(rt), yf, rt))
    face(s, 'clad', (wing_x(rb), WING0, rb), (wing_x(rb), W0, rb), (wing_x(rt), W0, rt), (wing_x(rt), WING0, rt))
    # the window band: sill, head, jambs, dark glass set back
    wi, wt = wing_x(rb), wing_x(rt)
    for z, up in ((rb, True), (rt, False)):
        e, w = end(z), wing_x(z)
        o = [(LEFT, yf), (e, yf), (e, yf + dp), (LEFT + dp, yf + dp), (LEFT + dp, yb - dp), (w - dp, yb - dp), (w - dp, W0), (w, W0), (w, yb), (LEFT, yb)]
        flat(s, 'clad', o, z, (), up)
    face(s, 'clad', (end(rb), yf, rb), (end(rt), yf, rt), (end(rt), yf + dp, rt), (end(rb), yf + dp, rb))
    face(s, 'clad', (wi, W0, rb), (wt, W0, rt), (wt - dp, W0, rt), (wi - dp, W0, rb))
    q = [((LEFT + dp, yf + dp), (end(rb), yf + dp), (end(rt), yf + dp), (LEFT + dp, yf + dp)), ((LEFT + dp, yb - dp), (LEFT + dp, yf + dp), (LEFT + dp, yf + dp), (LEFT + dp, yb - dp)), ((wi - dp, yb - dp), (LEFT + dp, yb - dp), (LEFT + dp, yb - dp), (wt - dp, yb - dp)), ((wi - dp, W0), (wi - dp, yb - dp), (wt - dp, yb - dp), (wt - dp, W0))]
    for a, b, c, e in q:
        g.add('glass_dark', [(*a, rb), (*b, rb), (*c, rt), (*e, rt)], [(0, 1, 2, 3)], None, out=None)
        L = np.linalg.norm(V(*b) - V(*a))
        k = max(1, round(L / 1.8))
        for i in range(1, k):
            t = i / k
            bar(d, 'black', V(*(V(*a) * (1 - t) + V(*b) * t), rb), V(*(V(*e) * (1 - t) + V(*c) * t), rt), 0.05, 0.08)
    # edge of the pale frame beside the leaning glass
    y2 = yf + 0.4
    face(s, 'clad', (glass_x(z0), yf, z0), (glass_x(z0), y2, z0), (glass_x(z1), y2, z1), (glass_x(z1), yf, z1))
    face(s, 'clad', (glass_x(z0), y2, z0), (glass_in(z0), y2, z0), (glass_in(z1), y2, z1), (glass_x(z1), y2, z1))
    # the leaning glass, two panes to a floor with a fine pale line between
    y3 = WING0 + 0.5
    zm = (z0 + z1) / 2
    for a, b in ((z0, zm), (zm, z1)):
        g.add('glass_tower', [(glass_in(a), y2, a), (glass_in(a), y3, a), (glass_in(b), y3, b), (glass_in(b), y2, b)], [(0, 1, 2, 3)], None, out=None)
        bar(d, 'alu', (glass_in(b) + 0.02, y2, b), (glass_in(b) + 0.02, WING0 - 4 if b > 33 else y3, b), 0.035, 0.03)
    # the wing's glass, looking back along the building
    k = 0.4
    for a, b in ((z0, zm), (zm, z1)):
        g.add('glass_tower', [(glass_in(a), y3, a), (wing_x(a) - k, y3, a), (wing_x(b) - k, y3, b), (glass_in(b), y3, b)], [(0, 1, 2, 3)], None, out=None)
        bar(d, 'alu', (glass_in(b), y3 - 0.02, b), (wing_x(b) - k, y3 - 0.02, b), 0.035, 0.03)
    face(s, 'clad', (wing_x(z0) - k, WING0, z0), (wing_x(z0), WING0, z0), (wing_x(z1), WING0, z1), (wing_x(z1) - k, WING0, z1))
    face(s, 'clad', (wing_x(z0) - k, y3, z0), (wing_x(z0) - k, WING0, z0), (wing_x(z1) - k, WING0, z1), (wing_x(z1) - k, y3, z1))
    if n == 4:
        belly(m)
    return m


def plate(n):
    """What slides out of the tower: floor, lifts and stairs of one office level."""
    m = Module(f'f{n}')
    s = m.s
    zf = OFFICE[n]
    yf, yb, y3 = -1.8, WING1, WING0 + 0.5
    i = 0.5
    o = [(LEFT + i, yf + i), (glass_in(zf) - 0.03, yf + i), (glass_in(zf) - 0.03, y3 + 0.03), (wing_x(zf) - i, y3 + 0.03), (wing_x(zf) - i, yb - i), (LEFT + i, yb - i)]
    slab(s, o, zf - 0.35, zf, 'tile', 'white_ceiling', 'cast')
    core(m, zf, zf + 3.0, 'white_wall')
    m.lamps.clear()
    return m


def belly(m):
    """Underside of the office block, with its small lamps, and the pale edge under the leaning glass."""
    s = m.s
    z = BELLY
    x, w = glass_x(z), wing_x(z)
    flat(s, 'pale', [(LEFT, -1.8), (x, -1.8), (x, 61.0), (x - LEDGE, 61.0), (x - LEDGE, WING0), (w, WING0), (w, WING1), (LEFT, WING1)], z, (), False)
    box(s, 'pale', glass_in(z + 0.4) - 0.1, x + 0.02, -1.4, 61.0, z - 0.004, z + 0.42)
    box(s, 'pale', x - 0.6, w - 0.4, WING0, WING0 + 0.5, z, z + 0.4, 'b')
    m.strip((x - 0.62, 61.1, z + 0.3), (w - 0.45, WING0 - 0.02, z + 0.42), 0.03, 'glow_warm', 0) if False else m.strip((x - 0.3, WING0 + 0.02, z + 0.44), (w - 0.5, WING0 + 0.02, z + 0.44), 0.04, 'glow_warm', 40, face=(0, 0, 1))
    for y in np.arange(0.2, 60, 3.0):
        m.down(x - 0.9, float(y), z, 170, 85, top=False)
        if y < 31:
            for q in (-1.4, -5.6):
                m.down(q, float(y), z, 170, 85, top=False)
    for q in np.arange(LEFT + 1.2, x - 1, 3.0):
        m.down(float(q), -1.2, z, 45, 80, top=False)
    for q in np.arange(4.0, w - 0.5, 2.4):
        for y in (WING0 + 1.4, WING1 - 1.2):
            m.down(float(q), y, z, 60, 85, top=False)


# ================================================================ roof
def roof():
    m = Module('roof')
    s, d = m.s, m.d
    z0, z1 = ROOF - 0.45, TOP
    yf, yb = -1.8, WING1
    face(s, 'clad', (LEFT, yf, z0), (glass_x(z0), yf, z0), (glass_x(z1), yf, z1), (LEFT, yf, z1))
    face(s, 'clad', (LEFT, yb, z0), (LEFT, yf, z0), (LEFT, yf, z1), (LEFT, yb, z1))
    face(s, 'clad', (wing_x(z0), yb, z0), (LEFT, yb, z0), (LEFT, yb, z1), (wing_x(z1), yb, z1))
    face(s, 'clad', (wing_x(z0), WING0, z0), (wing_x(z0), yb, z0), (wing_x(z1), yb, z1), (wing_x(z1), WING0, z1))
    # rim
    t = 0.4
    x, w = glass_x(z1), wing_x(z1)
    outer = [(LEFT, yf), (x, yf), (x, WING0), (w, WING0), (w, yb), (LEFT, yb)]
    inner = [(LEFT + t, yf + t), (x - t, yf + t), (x - t, WING0 + t), (w - t, WING0 + t), (w - t, yb - t), (LEFT + t, yb - t)]
    flat(s, 'clad', outer, z1, [inner])
    n = len(inner)
    for i in range(n):
        a, b = inner[(i + 1) % n], inner[i]
        face(s, 'clad', (*a, ROOF), (*b, ROOF), (*b, z1), (*a, z1))
    flat(s, 'roofing', inner, ROOF, [rect(-13.6, x - 0.9, 1.0, 20.5), rect(-7.0, x - 0.9, 20.5, 30.5)] if False else [rect(-13.6, x - 0.9, 1.0, 20.5)])
    # cornice over the leaning glass, its line of light underneath
    c0 = z1 - 0.42
    face(s, 'clad', (glass_x(c0), yf + 0.4, c0), (glass_x(c0), WING0, c0), (x, WING0, z1), (x, yf + 0.4, z1))
    face(s, 'pale', (glass_x(c0), WING0, c0), (glass_x(c0), yf + 0.4, c0), (glass_x(c0) - 0.75, yf + 0.4, c0), (glass_x(c0) - 0.75, WING0, c0))
    face(s, 'charcoal', (glass_in(z0), yf + 0.4, z0), (glass_in(z0), WING0 + 0.5, z0), (glass_in(c0) - 0.1, WING0 + 0.5, c0), (glass_in(c0) - 0.1, yf + 0.4, c0))
    face(s, 'clad', (glass_x(z0), yf, z0), (glass_x(z0), yf + 0.4, z0), (glass_x(c0), yf + 0.4, c0), (glass_x(c0), yf, c0))
    face(s, 'clad', (glass_x(z0), yf + 0.4, z0), (glass_in(z0), yf + 0.4, z0), (glass_in(c0), yf + 0.4, c0), (glass_x(c0), yf + 0.4, c0))
    face(s, 'clad', (glass_x(c0), WING0, c0), (wing_x(c0), WING0, c0), (w, WING0, z1), (x, WING0, z1))
    face(s, 'pale', (glass_x(c0) - 0.6, WING0 + 0.6, c0), (wing_x(c0), WING0 + 0.6, c0), (wing_x(c0), WING0, c0), (glass_x(c0) - 0.6, WING0, c0))
    face(s, 'charcoal', (glass_in(z0), WING0 + 0.55, z0), (wing_x(z0) - 0.4, WING0 + 0.55, z0), (wing_x(c0) - 0.4, WING0 + 0.55, c0), (glass_in(c0), WING0 + 0.55, c0))
    face(s, 'clad', (wing_x(z0) - 0.4, WING0, z0), (wing_x(z0), WING0, z0), (wing_x(c0), WING0, c0), (wing_x(c0) - 0.4, WING0, c0))
    m.strip((glass_x(c0) - 0.5, yf + 0.5, c0 - 0.01), (glass_x(c0) - 0.5, WING0 - 0.1, c0 - 0.01), 0.06, 'glow_warm', 420)
    m.strip((glass_x(c0) - 0.2, WING0 + 0.3, c0 - 0.01), (wing_x(c0) - 0.5, WING0 + 0.3, c0 - 0.01), 0.06, 'glow_warm', 120)
    # names
    logo(m, frame((-4.2, yf + 0.15, z1 + 0.36), (1, 0, 0), (0, 0, 1), (0, -1, 0)), 7.4, 0.2, power=60)
    lean = unit(V(0.2233, 0, -1) * -1)
    logo(m, frame((glass_x(33.6) - 0.35, 56.8, 33.45), (0, 1, 0), lean, unit(np.cross(V(0, 1, 0), lean))), 6.6, 0.14, power=60)
    # terrace on the street end
    flat(s, 'deck', rect(-13.6, x - 0.9, 1.0, 20.5), ROOF + 0.12)
    for a, b, c, e in ((-13.6, x - 0.9, 1.0, 1.7), (-13.6, -12.9, 1.7, 20.5), (x - 1.6, x - 0.9, 1.7, 20.5)):
        box(s, 'pale', a, b, c, e, ROOF, ROOF + 0.62, 'bt')
        rim(s, 'pale', a, b, c, e, ROOF + 0.62, ROOF + 0.56)
        bed(m, a + 0.05, b - 0.05, c + 0.05, e - 0.05, ROOF + 0.56, step=0.32)
    railing(m, [(-13.7, 0.8), (x - 0.75, 0.8), (x - 0.75, 20.6)], ROOF + 0.4, 0.95)
    m.strip((-12.9, 1.715, ROOF + 0.5), (x - 1.6, 1.715, ROOF + 0.5), 0.025, 'glow_warm', 80, face=(0, 1, -0.8))
    m.strip((-12.885, 1.8, ROOF + 0.5), (-12.885, 20.4, ROOF + 0.5), 0.025, 'glow_warm', 110, face=(1, 0, -0.8))
    m.strip((x - 1.615, 1.8, ROOF + 0.5), (x - 1.615, 20.4, ROOF + 0.5), 0.025, 'glow_warm', 110, face=(-1, 0, -0.8))
    for px, py in ((-12.2, 7.4), (-3.0, 7.4), (-3.0, 19.6), (-7.0, 13.0)):
        lantern(m, px, py, ROOF + 0.12)
    for px, py in ((-10.0, 5.2), (-6.0, 5.2), (-10.0, 9.6), (-6.0, 9.6)):
        m.sets += [('cafe4', px, py, ROOF + 0.12, 0.2), ('parasol', px, py, ROOF + 0.12, 0.0)]
    m.sets += [('sofa', -8.4, 15.6, ROOF + 0.12, 0.0), ('sofa', -4.6, 17.4, ROOF + 0.12, -1.5708), ('low_table', -7.6, 17.3, ROOF + 0.12, 0.0), ('armchair', -10.8, 17.6, ROOF + 0.12, 1.5708)]
    m.plants += [('palm', -12.2, 19.4, ROOF + 0.12, 1.2, 0.3), ('palm', -2.8, 13.0, ROOF + 0.12, 1.15, 1.4), ('palm', -12.2, 12.6, ROOF + 0.12, 1.1, 2.7)]
    # lift head and sun panels
    box(s, 'charcoal', LEFT + 0.6, CORE_X[1] + 2.2, CORE_Y[0] - 0.4, CORE_Y[1] + 0.4, ROOF, ROOF + 3.0, 'b', t='roofing')
    box(d, 'alu', CORE_X[1] + 2.2, CORE_X[1] + 2.24, 24.6, 26.8, ROOF + 0.05, ROOF + 2.3, 'bl')
    for y in np.arange(36.0, 73.5, 2.1):
        for px in (-11.8, -9.7, -7.6, -5.5, -3.4):
            q = [(px, y, ROOF + 0.25), (px + 2.0, y, ROOF + 0.25), (px + 2.0, y + 1.1, ROOF + 0.62), (px, y + 1.1, ROOF + 0.62)]
            face(d, 'glass_dark', *q)
            face(d, 'alu', *q[::-1])
    return m


ORDER = ['site', 'park', 'g', 'l1', 'l2', 'l3', 'o4', 'o5', 'o6', 'o7', 'o8', 'f4', 'f5', 'f6', 'f7', 'f8', 'roof']


def build(names=ORDER):
    make = dict(site=site, park=park, g=ground, l1=first, l2=second, l3=podium, roof=roof, **{f'o{n}': (lambda n=n: office(n)) for n in OFFICE}, **{f'f{n}': (lambda n=n: plate(n)) for n in OFFICE})
    return {n: make[n]() for n in names}
