# The showroom in ground-floor unit G-01: 19 m of street glass, 22 m deep, 5.7 m high. x runs along the street, d = distance from
# the back wall (0) to the glass (22.2), z up from its floor. Zones are drawn against a wall at d = 0 and then put in their place
# (placed). Everything visitors, lights and the page need to know about the plan ends up in INFO, in the building's own metres.
import math
from contextlib import contextmanager

import numpy as np
import props as P
from kit import TAU, R, S, T, V, Kit, ellipse, frame, inset, lerp, look, resample, rpoly, side, smooth, spline, unit
from parts import SLAB, SLABX, ringed

X0, X1, DEEP, H = -13.4, 5.7, 22.2, 5.68
X1T = 4.62  # the glass to the passage leans in towards the top
COLS = [(-8.4, 20.1), (0.2, 20.1), (-8.4, 7.6), (0.2, 7.6)]
RAIL = 4.05
TRACKS = (2.0, 5.6, 9.2, 12.8, 16.4, 20.6)
BACK, UP = 21.0, 2.262  # the back wall's distance from the street line of the building, and the height of the floor
DOOR = 2.3  # middle of the entrance

INFO = dict(blocks=[], bikes=[], spots={}, zones=[])
LIGHTS = []
WHERE = [np.eye(4)]


@contextmanager
def placed(M, *kits):
    """Draws a zone somewhere else: turned and moved, with its lamps and the floor it takes."""
    WHERE.append(WHERE[-1] @ M)
    on = [k.at(M) for k in kits]
    for c in on:
        c.__enter__()
    yield
    for c in on[::-1]:
        c.__exit__()
    WHERE.pop()


def there(p):
    return tuple((WHERE[-1] @ np.array([*p, 1.0]))[:3])


def solid(x, d, w, deep, a=0.0):
    M = WHERE[-1]
    p = there((x, -d, 0))
    INFO['blocks'].append(dict(x=round(p[0], 3), z=round(-p[1], 3), w=round(w, 3), d=round(deep, 3), ry=round(a + math.atan2(M[1, 0], M[0, 0]), 4)))


def lamp(kind, at, to=None, power=100, size=0.04, angle=40, blend=0.6, col=(1, 0.8, 0.58), size_y=None, group='lamp'):
    LIGHTS.append(dict(kind=kind, at=there(at), to=None if to is None else there(to), power=power, size=size, size_y=size_y, angle=angle, blend=blend, col=col, group=group, along=tuple(WHERE[-1][:3, 0])))


def track(d):
    """The ceiling track nearest to d."""
    return min(TRACKS, key=lambda t: abs(t - d))


def letters(k, mat, s, width, M, depth=0.01, font=SLABX, space=1.06, bevel=0.0):
    """Words fitted to a width, centred on M."""
    t = Kit()
    t.text(mat, s, 1.0, np.eye(4), 1.0, font, space)
    v, f, _, _ = t.parts[mat][0]
    lo, hi = v.min(0), v.max(0)
    q = width / (hi[0] - lo[0])
    c = (lo + hi) / 2
    w = np.c_[(v[:, 0] - c[0]) * q, (v[:, 1] - c[1]) * q, (v[:, 2] - lo[2]) / (hi[2] - lo[2]) * depth]
    k.add(mat, w @ M[:3, :3].T + M[:3, 3], f, None, 30)
    return (hi[1] - lo[1]) * q


def sign(k, g, s, width, M, depth=0.035, font=SLABX, space=1.06):
    letters(k, 'brass', s, width, M, depth, font, space)
    letters(g, 'sign_warm', s, width * 0.988, M @ T(0, 0, depth + 0.0012), 0.0015, font, space)


def ibeam(k, mat, a, b, w=0.16, h=0.26, web=0.012, fl=0.016):
    """A steel beam between two points, flanges level."""
    a, b = V(*a), V(*b)
    d = unit(b - a)
    x = unit(np.cross(d, V(0, 0, 1)))
    M = frame(a, x, V(0, 0, 1), np.cross(x, V(0, 0, 1)))
    if np.dot(M[:3, 2], d) < 0:
        M = frame(b, x, V(0, 0, 1), np.cross(x, V(0, 0, 1)))
    H2, W2 = h / 2, w / 2
    o = [(-W2, -H2), (W2, -H2), (W2, -H2 + fl), (web / 2, -H2 + fl), (web / 2, H2 - fl), (W2, H2 - fl), (W2, H2), (-W2, H2), (-W2, H2 - fl), (-web / 2, H2 - fl), (-web / 2, -H2 + fl), (-W2, -H2 + fl)]
    k.prism(mat, np.array(o), 0, np.linalg.norm(b - a), 0.0, M)


def panel(k, mat, x0, z0, x1, z1, y, thick=0.0):
    """A wall face looking at the street."""
    if thick:
        k.rbox(mat, ((x0 + x1) / 2, y + thick / 2, (z0 + z1) / 2), (x1 - x0, thick, z1 - z0), 0.002, 1)
    else:
        P.quad(k, mat, x1 - x0, z1 - z0, P.at_street((x0 + x1) / 2, y, (z0 + z1) / 2), (x0, z0, x1, z1))


def tiled(k, mat, x0, z0, x1, z1, y, su, sv):
    P.quad(k, mat, x1 - x0, z1 - z0, P.at_street((x0 + x1) / 2, y, (z0 + z1) / 2), (x0 / su, z0 / sv, x1 / su, z1 / sv))


# ================================================================ walls, floor, ceiling
def side_wall(k, mat, d0, d1, z0, z1, su, sv):
    """A piece of the left wall, looking into the room."""
    k.add(mat, [(X0, -d1, z0), (X0, -d0, z0), (X0, -d0, z1), (X0, -d1, z1)], [(0, 1, 2, 3)], [(-d1 / su, z0 / sv), (-d0 / su, z0 / sv), (-d0 / su, z1 / sv), (-d1 / su, z1 / sv)], out=None)


def shell(k, dim, g, p):
    """k = lightmapped, dim = lightmapped with few pixels, g = glass and glowing things, p = lit corner by corner."""
    Q = [(X0, -DEEP, 0), (X1, -DEEP, 0), (X1, 0, 0), (X0, 0, 0)]
    k.add('floor', Q, [(0, 1, 2, 3)], [(q[0] / 2.4, q[1] / 2.4) for q in Q], out=None)
    C = [(X0, 0, H), (X1T, 0, H), (X1T, -DEEP, H), (X0, -DEEP, H)]
    dim.add('ceiling', C, [(0, 1, 2, 3)], None, out=None)
    # back wall: concrete behind the delivery bay, dark behind the desk, brick beside the consultation room
    tiled(k, 'concrete', X0, 0, -6.6, H, 0, 2.4, 2.4)
    tiled(k, 'plaster_dark', -6.6, 0, -0.6, H, 0, 1, 1)
    tiled(k, 'brick', -0.6, 0, X1, H, 0, 0.96, 1.02)
    # left wall: brick over the shelves, brick from floor to ceiling in the lounge
    side_wall(k, 'concrete', 0, 5.0, 0, H, 2.4, 2.4)
    side_wall(k, 'plaster_dark', 5.0, 14.05, 0, 3.2, 1, 1)
    side_wall(k, 'brick', 5.0, 14.05, 3.2, H, 0.96, 1.02)
    side_wall(k, 'brick', 14.05, DEEP, 0, H, 0.96, 1.02)
    k.rbox('steel_black', (X0 + 0.03, -9.5, 3.2), (0.06, 9.1, 0.12), 0.003, 1)
    for a, b in ((X0, -6.7), (-0.5, X1)):
        k.rbox('steel_black', ((a + b) / 2, -0.008, 0.06), (b - a, 0.016, 0.12), 0.002, 1)
    k.rbox('steel_black', (X0 + 0.008, -18.1, 0.06), (0.016, 8.0, 0.12), 0.002, 1)
    # columns: cast concrete in steel shoes
    for x, c in COLS:
        k.prism('concrete', rpoly([(x - 0.26, -c - 0.26), (x + 0.26, -c - 0.26), (x + 0.26, -c + 0.26), (x - 0.26, -c + 0.26)], 0.018, 2), 0, H, 0.0)
        k.rbox('steel_black', (x, -c, 0.09), (0.56, 0.56, 0.18), 0.004, 1)
        k.rbox('steel_black', (x, -c, 2.62), (0.545, 0.545, 0.07), 0.003, 1)
        solid(x, c, 0.62, 0.62)
    # beams both ways
    for x in (-8.4, 0.2):
        ibeam(dim, 'steel_black', (x, 0, H - 0.16), (x, -DEEP, H - 0.16), 0.18, 0.3)
    for d in (3.9, 7.6, 11.6, 15.6, 20.1):
        ibeam(dim, 'steel_black', (X0, -d, H - 0.4), (X1T, -d, H - 0.4), 0.12, 0.2)


def services(p, dim):
    """What an open ceiling shows: spiral ducts, cable trays, pipes."""
    def run(a, b, r, n=26):
        a, b = V(*a), V(*b)
        L = np.linalg.norm(b - a)
        m = max(int(L / 0.9), 1)
        p.lathe('duct', [(r, L * i / m) for i in range(m + 1)], a, b - a, n, uv=lambda i, j: (L * i / m / 0.12, j / n), sharp=80)
        for i in range(0, m + 1, 3):
            t = L * i / m
            p.lathe('steel', [(r + 0.002, t - 0.012), (r + 0.012, t - 0.012), (r + 0.012, t + 0.012), (r + 0.002, t + 0.012)], a, b - a, n, sharp=40)

    z = 4.88
    run((-10.4, -0.4, z), (-10.4, -DEEP + 0.7, z), 0.25, 30)
    for d in np.arange(3.0, 21.5, 3.7):
        run((-10.2, -d, z), (-8.0, -d, z), 0.12, 20)
        p.lathe('duct', [(0.12, 0), (0.12, 0.12), (0.2, 0.2), (0.205, 0.215), (0.18, 0.22)], (-8.0, -d, z + 0.02), (0, 0, -1), 24, uv=lambda i, j: (i * 0.5, j / 24), out=None)
        p.lathe('ink', [(0.18, 0.2), (0, 0.19)], (-8.0, -d, z + 0.02), (0, 0, -1), 20, out=None)
        for s in (-1, 1):
            p.bar('steel', (-10.4 + s * 0.27, -d - 1.4, z), (-10.4 + s * 0.27, -d - 1.4, H), 0.005, 5)
    # cable trays with their cables
    for x, w in ((-5.6, 0.3), (2.4, 0.24)):
        p.rbox('pipe', (x, -DEEP / 2, 5.1), (w, DEEP - 0.6, 0.008), 0.002, 1)
        for s in (-1, 1):
            p.rbox('pipe', (x + s * w / 2, -DEEP / 2, 5.13), (0.006, DEEP - 0.6, 0.07), 0.002, 1)
        for i in range(5):
            c = x + (i - 2) * w / 6
            p.tube('rubber', [(c + 0.012 * math.sin(d * 1.7 + i * 2), -d, 5.115) for d in np.arange(0.5, DEEP - 0.4, 1.3)], 0.011, 6, curve=False)
    # sprinkler and conduit
    for x, q, mat in ((-3.1, 0.026, 'pipe_red'), (-6.6, 0.018, 'pipe'), (-6.68, 0.018, 'pipe'), (1.2, 0.018, 'pipe')):
        p.bar(mat, (x, -0.1, 5.32), (x, -DEEP + 0.2, 5.32), q, 12)
    for d in np.arange(1.6, 21.5, 3.05):
        p.bar('pipe_red', (-3.1, -d, 5.32), (-3.1, -d, 5.02), 0.012, 8)
        p.lathe('brass', [(0, 0), (0.012, 0), (0.02, 0.03), (0.034, 0.036), (0.034, 0.04), (0, 0.04)], (-3.1, -d, 5.02), (0, 0, -1), 12)


def rails(p, targets):
    """Black tracks across the hall; every bike gets its own lamps, the walls get washers."""
    for d in TRACKS:
        a, b = (X0 + 0.5, X1T - 0.5)
        p.rbox('steel_black', ((a + b) / 2, -d, RAIL + 0.015), (b - a, 0.036, 0.034), 0.003, 1)
        for x in np.arange(a + 0.4, b, 2.6):
            p.bar('steel', (x, -d, RAIL + 0.03), (x, -d, H), 0.0025, 4)
    for at, to, power, angle in targets:
        x = min(max(at[0], X0 + 0.7), X1T - 0.7)
        c, d = P.spot(p, (x, -track(-at[1]), RAIL), to)
        lamp('SPOT', c, to, power, 0.035, angle, 0.55, (1, 0.83, 0.64))


# ================================================================ reception
def reception(k, g, p):
    cx = -0.6
    a, b = -3.4, 2.2
    z1 = 4.5
    # walnut slats on a dark back, framed in steel
    n = int((b - a) / 0.062)
    for i in range(n):
        x = a + (i + 0.5) * (b - a) / n
        if abs(x - cx) < 2.14:
            for q0, q1 in ((0, 2.38), (4.12, z1)):
                k.rbox('walnut_v', (x, -0.2, (q0 + q1) / 2), (0.036, 0.09, q1 - q0), 0.003, 1)
        else:
            k.rbox('walnut_v', (x, -0.2, z1 / 2), (0.036, 0.09, z1), 0.003, 1)
    k.rbox('plaster_dark', (cx, -0.13, z1 / 2), (b - a, 0.05, z1), 0.002, 1)
    for x in (a - 0.03, b + 0.03):
        k.rbox('steel_black', (x, -0.17, z1 / 2 + 0.03), (0.06, 0.34, z1 + 0.06), 0.004, 1)
    k.rbox('steel_black', (cx, -0.17, z1 + 0.03), (b - a + 0.12, 0.34, 0.06), 0.004, 1)
    P.led(g, (a, -0.3, z1 - 0.012), (b, -0.3, z1 - 0.012), 0.014)
    lamp('AREA', (cx, -0.32, z1 - 0.03), (cx, -0.2, 0), 70, b - a, size_y=0.03)
    # the name on a blackened steel plate
    k.rbox('steel_dark', (cx, -0.235, 3.25), (4.24, 0.05, 1.7), 0.004, 1)
    for sx in (-1, 1):
        for sz in (-1, 1):
            k.pin('brass', (cx + sx * 2.02, -0.258, 3.25 + sz * 0.75), (cx + sx * 2.02, -0.268, 3.25 + sz * 0.75), 0.016, seg=16)
    sign(k, g, 'ROYAL ENFIELD', 3.6, P.at_street(cx, -0.29, 3.36))
    letters(g, 'led', 'ROYAL ENFIELD', 3.62, P.at_street(cx, -0.266, 3.36), 0.004)
    letters(g, 'sign_warm', 'SINCE 1901', 1.05, P.at_street(cx, -0.262, 2.83), 0.008, SLAB, 1.25)
    for sx in (-1, 1):
        k.rbox('brass', (cx + sx * 1.18, -0.264, 2.83), (0.95, 0.006, 0.008), 0.001, 1)
    # desk: slatted front, dark stone top that folds down at one end, a brass line at the foot
    y, L = -2.35, 3.7
    k.rbox('walnut_h', (cx, y + 0.04, 0.55), (L - 0.12, 0.56, 1.0), 0.004, 1)
    m = int(L / 0.055)
    for i in range(m):
        k.rbox('walnut_v', (cx - L / 2 + (i + 0.5) * L / m, y - 0.27, 0.56), (0.03, 0.045, 0.94), 0.003, 1)
    k.rbox('stone_top', (cx, y, 1.07), (L + 0.06, 0.76, 0.045), 0.005, 2)
    for sx in (-1, 1):
        k.rbox('stone_top', (cx + sx * (L / 2 + 0.008), y, 0.535), (0.045, 0.76, 1.03), 0.005, 2)
    k.rbox('steel_black', (cx, y - 0.02, 0.045), (L - 0.08, 0.6, 0.09), 0.003, 1)
    P.led(g, (cx - L / 2 + 0.06, y - 0.31, 0.092), (cx + L / 2 - 0.06, y - 0.31, 0.092), 0.01)
    lamp('AREA', (cx, y - 0.36, 0.08), (cx, y - 0.8, 0), 18, L, size_y=0.03)
    k.rbox('steel_black', (cx, y - 0.298, 0.7), (1.0, 0.012, 0.32), 0.003, 1)
    letters(g, 'sign_warm', 'ROYAL\nENFIELD', 0.56, P.at_street(cx, y - 0.305, 0.7), 0.008)
    with p.at(T(cx - 0.95, y + 0.06, 1.092)):
        P.monitor(p)
        p.rbox('steel_black', (0, 0.22, 0.008), (0.42, 0.13, 0.014), 0.004, 1)
        p.rbox('steel_black', (0.29, 0.22, 0.012), (0.06, 0.1, 0.022), 0.01, 2)
    with p.at(T(cx + 1.25, y - 0.02, 1.092) @ R('z', 0.35)):
        P.helmet(p, 'helmet_cream', 'open', 'helmet_red')
    with p.at(T(cx + 0.55, y - 0.18, 1.092)):
        p.rbox('walnut_h', (0, 0, 0.012), (0.22, 0.12, 0.024), 0.004, 1)
        for i in range(3):
            p.rbox('paper', (-0.066 + i * 0.066, 0.005, 0.045), (0.054, 0.003, 0.06), 0.001, 1, R('x', -0.2))
    for x in (cx - 0.95, cx + 0.75):
        with p.at(T(x, y + 0.95, 0) @ R('z', math.pi)):
            P.desk_chair(p)
    # low cupboard under the name
    k.rbox('walnut_h', (cx, -0.52, 0.42), (4.2, 0.42, 0.72), 0.004, 1)
    k.rbox('stone_top', (cx, -0.52, 0.8), (4.26, 0.46, 0.035), 0.004, 1)
    for i in range(6):
        k.rbox('steel_black', (cx - 2.1 + i * 0.84, -0.7315, 0.42), (0.006, 0.004, 0.72), 0.001, 1)
        if i < 5:
            k.rbox('brass', (cx - 2.1 + i * 0.84 + 0.42, -0.738, 0.7), (0.2, 0.014, 0.012), 0.003, 1)
    for x, s, q in ((cx - 1.6, 'helmet_black', 'full'), (cx + 1.6, 'helmet_green', 'full')):
        with p.at(T(x, -0.5, 0.818) @ R('z', -0.25 * np.sign(x - cx))):
            P.helmet(p, s, q, 'helmet_sand')
    for x in (-1.0, -0.33, 0.33, 1.0):
        with p.at(T(cx + x * 1.45, y - 0.05, 0)):
            P.pendant(p, 2.02, H - 2.25, 0.19)
        lamp('SPOT', (cx + x * 1.45, y - 0.05, 2.12), (cx + x * 1.45, y - 0.05, 0), 110, 0.05, 125, 0.9, (1, 0.8, 0.56))
    solid(cx, 2.35, L + 0.1, 0.8)
    solid(cx, 0.35, 5.8, 0.85)
    for x in (cx - 0.95, cx + 0.75):
        solid(x, 1.4, 0.5, 0.55)


# ================================================================ lounge
def lounge(k, g, p):
    cx, d = -8.0, 0.0
    k.add('rug', [(cx - 2.2, -5.0, 0.012), (cx + 2.2, -5.0, 0.012), (cx + 2.2, -1.8, 0.012), (cx - 2.2, -1.8, 0.012)], [(0, 1, 2, 3)], [(0, 0), (1, 0), (1, 1), (0, 1)], out=None)
    with p.at(T(cx, -1.5, 0)):
        P.sofa(p, 2.5, 3)
    solid(cx, 1.5, 2.6, 1.05)
    with k.at(T(cx, -2.95, 0)):
        P.coffee_table(k)
    solid(cx, 2.95, 1.2, 0.66)
    for x, a in ((cx - 0.85, 0.2), (cx + 0.85, -0.2)):
        with p.at(T(x, -4.45, 0) @ R('z', math.pi + a)):
            P.armchair(p)
        solid(x, 4.45, 0.85, 0.85, a)
    # side table, lamp, palm
    with p.at(T(cx - 1.72, -1.35, 0)):
        P.floor_lamp(p)
    lamp('POINT', (cx - 1.72, -1.35, 1.5), None, 55, 0.09, col=(1, 0.74, 0.46))
    solid(cx - 1.72, 1.35, 0.35, 0.35)
    k.lathe('walnut_h', [(0, 0.5), (0.23, 0.5), (0.235, 0.505), (0.235, 0.525), (0.23, 0.53), (0, 0.53)], (cx + 1.7, -1.4, 0), seg=44, sharp=40)
    k.bar('steel_black', (cx + 1.7, -1.4, 0.0), (cx + 1.7, -1.4, 0.5), 0.014, 12)
    k.lathe('steel_black', [(0, 0), (0.16, 0), (0.16, 0.01), (0, 0.014)], (cx + 1.7, -1.4, 0), seg=36, sharp=40)
    P.cup(k, cx + 1.62, -1.46, 0.53)
    solid(cx + 1.7, 1.4, 0.45, 0.45)
    # three prints in black frames, each with its own lamp
    for i, x in enumerate((cx - 1.75, cx, cx + 1.75)):
        w, h = 1.34, 0.94
        for sx in (-1, 1):
            k.rbox('steel_black', (x + sx * (w / 2 + 0.012), -0.022, 2.05), (0.024, 0.044, h + 0.048), 0.002, 1)
        for sz in (-1, 1):
            k.rbox('steel_black', (x, -0.022, 2.05 + sz * (h / 2 + 0.012)), (w + 0.048, 0.044, 0.024), 0.002, 1)
        P.quad(k, 'print_' + 'abc'[i], w, h, P.at_street(x, -0.012, 2.05))
        lamp('SPOT', (x, -1.35, 4.0), (x, 0, 1.75), 120, 0.03, 36, 0.6)
    letters(k, 'brass', "RIDERS' LOUNGE", 1.9, P.at_street(cx, -0.025, 2.98), 0.025, SLAB, 1.2)
    # pendants over the table
    for x, y, z in ((-0.42, 0.0, 2.45), (0.1, -0.22, 2.75), (0.5, 0.14, 2.58)):
        with p.at(T(cx + x, -2.95 + y, 0)):
            P.pendant(p, z, H - z - 0.21, 0.15)
        lamp('SPOT', (cx + x, -2.95 + y, z + 0.08), (cx + x, -2.95 + y, 0), 45, 0.05, 110, 0.9, (1, 0.76, 0.5))
    # coffee bar
    bx = -4.95
    k.rbox('walnut_h', (bx, -0.36, 0.47), (1.7, 0.6, 0.86), 0.004, 1)
    k.rbox('steel_black', (bx, -0.35, 0.03), (1.62, 0.5, 0.06), 0.002, 1)
    k.rbox('stone_top', (bx, -0.37, 0.92), (1.78, 0.68, 0.04), 0.004, 1)
    for i in range(3):
        k.rbox('steel_black', (bx - 0.85 + (i + 1) * 0.425, -0.6615, 0.47), (0.005, 0.004, 0.86), 0.001, 1)
    with p.at(T(bx - 0.4, -0.38, 0.94)):
        P.coffee_machine(p)
    for i in range(4):
        P.cup(p, bx + 0.2 + i * 0.13, -0.3 - (i % 2) * 0.14, 0.94)
    k.rbox('walnut_h', (bx, -0.14, 1.72), (1.6, 0.26, 0.035), 0.004, 1)
    P.led(g, (bx - 0.76, -0.24, 1.699), (bx + 0.76, -0.24, 1.699), 0.008)
    lamp('AREA', (bx, -0.2, 1.68), (bx, -0.25, 0), 16, 1.5, size_y=0.03)
    for i in range(7):
        x = bx - 0.68 + i * 0.22
        if i % 3 == 2:
            p.lathe('steel', [(0, 0), (0.045, 0), (0.045, 0.13), (0.04, 0.135), (0.02, 0.15), (0, 0.152)], (x, -0.13, 1.738), seg=22, sharp=40)
        else:
            p.lathe('white', [(0.028, 0), (0.04, 0.07), (0.038, 0.07), (0.026, 0.005), (0, 0.005)], (x, -0.13, 1.738), seg=20, sharp=60)
    solid(bx, 0.36, 1.8, 0.75)
    with p.at(T(-11.2, -0.75, 0)):
        P.palm(p, 2.1, 15, 1)
    solid(-11.2, 0.75, 0.55, 0.55)


# ================================================================ consultation room behind glass
def consult(k, g, p):
    a, b, d1 = 2.98, 7.96, 3.0
    s = 0.045
    z1 = 2.75

    def post(x, d, z0=0.0, h=z1):
        k.rbox('steel_black', (x, -d, z0 + (h - z0) / 2), (s, s, h - z0), 0.002, 1)

    def rail_x(x0, x1, d, z):
        k.rbox('steel_black', ((x0 + x1) / 2, -d, z), (x1 - x0, s, s), 0.002, 1)

    def rail_d(x, d0, d2, z):
        k.rbox('steel_black', (x, -(d0 + d2) / 2, z), (s, d2 - d0, s), 0.002, 1)

    door = (5.95, 6.95)
    xs = [a, 3.97, 4.96, door[0], door[1], b]
    for x in xs:
        post(x, d1)
    for z in (s / 2, z1 - s / 2):
        rail_x(a, b if z > 1 else door[0], d1, z)
        for x in (a, b):
            rail_d(x, 0.05, d1, z)
    rail_x(door[1], b, d1, s / 2)
    rail_x(a, b, d1, 2.16)
    for x in (a, b):
        for d in (0.05, 1.03, 2.02):
            post(x, d)
        rail_d(x, 0.05, d1, 2.16)
    for x0, x1 in zip(xs[:-1], xs[1:]):
        for z0, h in ((0.03, 2.15), (2.18, z1 - 0.03)):
            if (x0, x1) == door and z0 < 1:
                continue
            P.quad(g, 'partition', x1 - x0, h - z0, P.at_street((x0 + x1) / 2, -d1, (z0 + h) / 2))
    for x in (a, b):
        g.add('partition', [(x, -0.05, 0.03), (x, -d1, 0.03), (x, -d1, z1), (x, -0.05, z1)], [(0, 1, 2, 3)], None, out=None)
    # the door stands open
    with k.at(T(door[0] + 0.02, -d1, 0) @ R('z', -math.radians(72))), g.at(T(door[0] + 0.02, -d1, 0) @ R('z', -math.radians(72))):
        for x in (0.02, 0.94):
            k.rbox('steel_black', (x, 0, 1.07), (0.04, 0.036, 2.12), 0.002, 1)
        for z in (0.03, 2.11):
            k.rbox('steel_black', (0.48, 0, z), (0.92, 0.036, 0.04), 0.002, 1)
        P.quad(g, 'partition', 0.9, 2.06, T(0.48, 0, 1.07) @ P.STREET)
        for sy in (-1, 1):
            k.bar('brass', (0.88, sy * 0.045, 0.85), (0.88, sy * 0.045, 1.35), 0.009, 12)
    letters(k, 'sign_white', 'CONSULTATION', 1.5, P.at_street(4.46, -d1 - 0.004, 2.445), 0.004, SLAB, 1.25)
    # table, chairs, a wall screen, swatches of leather and paint
    cx, cd = 5.2, 1.55
    k.rbox('walnut_h', (cx, -cd, 0.735), (1.9, 0.86, 0.04), 0.006, 2)
    for sx in (-1, 1):
        for sy in (-1, 1):
            k.bar('steel_black', (cx + sx * 0.72, -cd + sy * 0.12, 0.715), (cx + sx * 0.84, -cd + sy * 0.34, 0.0), 0.016, 12)
        k.rbox('steel_black', (cx + sx * 0.72, -cd, 0.705), (0.05, 0.4, 0.02), 0.002, 1)
    solid(cx, cd, 1.9, 0.9)
    for x, d, r in ((4.75, 2.3, 0), (5.65, 2.32, 0.12), (5.2, 0.78, math.pi)):
        with p.at(T(x, -d, 0) @ R('z', r)):
            P.desk_chair(p, 'leather_tan')
        solid(x, d, 0.5, 0.5)
    k.rbox('steel_black', (cx, -0.035, 1.62), (1.66, 0.05, 0.96), 0.006, 1)
    P.quad(g, 'screen_c', 1.62, 0.92, P.at_street(cx, -0.062, 1.62))
    p.rbox('steel_black', (cx + 0.35, -cd + 0.05, 0.763), (0.34, 0.24, 0.014), 0.004, 1)
    for i, m in enumerate(('helmet_red', 'helmet_green', 'helmet_blue', 'helmet_cream', 'helmet_black')):
        p.rbox(m, (cx - 0.62 + i * 0.105, -cd - 0.16, 0.761), (0.09, 0.14, 0.012), 0.003, 1)
    for i, m in enumerate(('leather_tan', 'leather_brown', 'jacket_black')):
        p.rbox(m, (cx - 0.55 + i * 0.13, -cd + 0.08, 0.759), (0.11, 0.15, 0.006), 0.002, 1)
    for x in (cx - 0.45, cx + 0.45):
        with p.at(T(x, -cd, 0)):
            P.pendant(p, 1.98, H - 2.2, 0.17)
        lamp('SPOT', (x, -cd, 2.06), (x, -cd, 0), 60, 0.05, 115, 0.9, (1, 0.8, 0.56))
    lamp('AREA', (5.5, -1.5, 4.2), (5.5, -1.5, 0), 60, 2.2, size_y=1.2, col=(1, 0.86, 0.7))
    with p.at(T(7.45, -0.55, 0)):
        P.palm(p, 1.6, 12, 8)
    solid(7.45, 0.55, 0.5, 0.5)
    for x0, x1 in ((a, door[0]), (door[1], b)):
        solid((x0 + x1) / 2, d1, x1 - x0, 0.06)
    for x in (a, b):
        solid(x, d1 / 2, 0.06, d1)
    solid(6.1, 3.45, 0.08, 0.95, -0.3)


# ================================================================ riding gear
def gear(k, g, p):
    shells = ('helmet_red', 'helmet_cream', 'helmet_black', 'helmet_green', 'helmet_sand', 'helmet_blue')
    a, b = 8.75, 20.25
    bays = [(8.75, 11.45), (11.65, 14.35), (14.85, 17.45)]
    # walnut backs between slim posts, shelves with light under every one
    for n, (x0, x1) in enumerate(bays):
        w, cx = x1 - x0, (x0 + x1) / 2
        k.rbox('walnut_v', (cx, -0.035, 1.56), (w, 0.05, 3.06), 0.003, 1)
        for x in (x0 - 0.02, x1 + 0.02):
            k.rbox('steel_black', (x, -0.24, 1.56), (0.04, 0.44, 3.12), 0.002, 1)
        k.rbox('steel_black', (cx, -0.24, 3.1), (w, 0.44, 0.04), 0.002, 1)
        k.rbox('walnut_h', (cx, -0.24, 0.26), (w, 0.42, 0.44), 0.003, 1)
        for i in range(3):
            k.rbox('brass', (x0 + w * (i + 0.5) / 3, -0.456, 0.4), (0.24, 0.014, 0.012), 0.003, 1)
            if i:
                k.rbox('steel_black', (x0 + w * i / 3, -0.4515, 0.26), (0.005, 0.004, 0.42), 0.001, 1)
        P.led(g, (x0 + 0.03, -0.42, 3.074), (x1 - 0.03, -0.42, 3.074), 0.01)
        lamp('AREA', (cx, -0.4, 3.05), (cx, -0.2, 0), 34, w - 0.1, size_y=0.03)
        if n in (0, 2):
            for r, z in enumerate((0.98, 1.5, 2.02, 2.54)):
                k.rbox('walnut_h', (cx, -0.21, z), (w, 0.32, 0.03), 0.003, 1)
                P.led(g, (x0 + 0.03, -0.345, z - 0.019), (x1 - 0.03, -0.345, z - 0.019), 0.008)
                lamp('AREA', (cx, -0.33, z - 0.03), (cx, -0.18, z - 0.5), 9, w - 0.1, size_y=0.02)
                m = 6
                for i in range(m):
                    if (r, i) in ((0, 5), (2, 0)):
                        continue
                    with p.at(T(x0 + (i + 0.5) * w / m, -0.215, z + 0.016) @ R('z', (-0.35 if n else 0.35) + 0.12 * math.sin(i * 2 + r))):
                        q = (i * 5 + r * 2 + n) % 6
                        P.helmet(p, shells[q], 'open' if (i + r + n) % 3 == 1 else 'full', shells[(q + 1 + r) % 6] if (i + r) % 2 else None, 24, 13)
        else:
            # hanging rail with jackets, shelf of gloves and boots, folded shirts
            k.rbox('walnut_h', (cx, -0.21, 2.3), (w, 0.34, 0.03), 0.003, 1)
            P.led(g, (x0 + 0.03, -0.355, 2.281), (x1 - 0.03, -0.355, 2.281), 0.008)
            lamp('AREA', (cx, -0.34, 2.27), (cx, -0.25, 0), 20, w - 0.1, size_y=0.02)
            k.bar('brass', (x0, -0.24, 2.12), (x1, -0.24, 2.12), 0.0125, 14)
            cols = ('jacket_black', 'jacket_brown', 'jacket_black', 'jacket_olive', 'jacket_brown', 'jacket_black', 'jacket_black')
            for i in range(7):
                x = x0 + 0.24 + i * (w - 0.48) / 6
                with p.at(T(x, -0.24, 1.32) @ R('z', math.radians(66 + 5 * math.sin(i * 3))) @ S(0.98)):
                    P.jacket(p, cols[(i + n) % 7], 'steel', False, False, True)
                p.tube('steel', [(x, -0.24, 1.97), (x, -0.24, 2.08), (x, -0.225, 2.125), (x, -0.24, 2.142), (x, -0.255, 2.125)], 0.0028, 6)
            for i in range(4):
                with p.at(T(x0 + 0.34 + i * (w - 0.68) / 3, -0.17, 2.317)):
                    if (i + n) % 2:
                        P.folded(p, ('cloth_grey', 'cloth_white', 'cloth_red', 'cloth_grey'))
                    else:
                        with p.at(R('z', 0.4)):
                            P.pannier(p, 'jacket_brown' if i < 2 else 'jacket_black')
            for i in range(5):
                x = x0 + 0.28 + i * (w - 0.56) / 4
                for s in (-0.058, 0.058):
                    with p.at(T(x + s, -0.16, 0.482) @ R('z', 0.12 * np.sign(s))):
                        P.boot(p, 'jacket_brown' if i % 2 else 'jacket_black')
        solid(cx, 0.24, w + 0.1, 0.52)
    # words on the brick above
    sign(k, g, 'PURE MOTORCYCLING', 7.0, P.at_street(13.1, -0.04, 4.0), 0.05, SLABX, 1.1)
    letters(g, 'led', 'PURE MOTORCYCLING', 7.02, P.at_street(13.1, -0.016, 4.0), 0.004, SLABX, 1.1)
    # two island tables
    for cx, seed in ((10.6, 0), (14.9, 1)):
        d = 2.2
        k.rbox('walnut_h', (cx, -d, 0.86), (1.9, 0.86, 0.05), 0.006, 2)
        k.rbox('walnut_h', (cx, -d, 0.3), (1.78, 0.74, 0.03), 0.003, 1)
        for sx in (-1, 1):
            for sy in (-1, 1):
                k.rbox('steel_black', (cx + sx * 0.88, -d + sy * 0.37, 0.418), (0.04, 0.04, 0.836), 0.002, 1)
        solid(cx, d, 1.95, 0.92)
        for i in range(4):
            with p.at(T(cx - 0.68 + i * 0.27, -d - 0.16, 0.886) @ R('z', 0.08 * (-1) ** i)):
                P.glove(p, 'jacket_brown' if (i // 2 + seed) % 2 else 'jacket_black')
        with p.at(T(cx + 0.62, -d - 0.02, 0.886) @ R('z', 0.3 - seed * 0.5)):
            P.helmet(p, shells[(seed * 3 + 1) % 6], 'open' if seed else 'full', shells[(seed * 2) % 6])
        with p.at(T(cx - 0.55, -d + 0.22, 0.886)):
            P.folded(p, ('cloth_white', 'cloth_grey', 'cloth_red'))
        with p.at(T(cx - 0.12, -d + 0.2, 0.886)):
            P.folded(p, ('cloth_grey', 'cloth_red', 'cloth_white', 'cloth_grey'))
        for i in range(3):
            with p.at(T(cx - 0.55 + i * 0.55, -d, 0.316) @ R('z', 0.2 * (i - 1))):
                P.pannier(p, 'jacket_black' if i % 2 else 'jacket_brown')
    # two jackets on busts
    for x, d, mat, a in ((9.0, 2.0, 'jacket_black', 0.4), (12.75, 2.1, 'jacket_brown', -0.25), (16.7, 2.0, 'jacket_black', -0.35)):
        with p.at(T(x, -d, 0) @ R('z', a)):
            P.bust_stand(p)
            with p.at(T(0, 0, 0.92)):
                P.jacket(p, mat)
        solid(x, d, 0.55, 0.45)


# ================================================================ delivery bay
def delivery(k, g, p):
    cx = 24.0
    # backdrop: walnut in a steel frame, standing clear of the wall
    y, w, h = -1.35, 4.9, 3.5
    n = 5
    for i in range(n):
        k.rbox('walnut_v', (cx - w / 2 + (i + 0.5) * w / n, y, h / 2), (w / n - 0.008, 0.05, h), 0.002, 1)
    for x in (cx - w / 2 - 0.03, cx + w / 2 + 0.03):
        k.rbox('steel_black', (x, y, h / 2 + 0.03), (0.06, 0.16, h + 0.06), 0.003, 1)
    k.rbox('steel_black', (cx, y, h + 0.03), (w, 0.16, 0.06), 0.003, 1)
    sign(k, g, 'ROYAL ENFIELD', 3.5, P.at_street(cx, y - 0.065, 2.62), 0.03)
    letters(g, 'led', 'ROYAL ENFIELD', 3.52, P.at_street(cx, y - 0.04, 2.62), 0.004)
    letters(k, 'sign_white', 'DELIVERY BAY', 1.35, P.at_street(cx, y - 0.03, 2.14), 0.012, SLAB, 1.25)
    solid(cx, 1.35, w + 0.2, 0.3)
    # a frame of light over the platform
    z, a, b = 3.55, 3.7, 2.6
    d = 4.9
    for sy in (-1, 1):
        k.rbox('steel_black', (cx, -d + sy * b / 2, z), (a + 0.08, 0.08, 0.08), 0.004, 1)
        P.led(g, (cx - a / 2, -d + sy * b / 2, z - 0.042), (cx + a / 2, -d + sy * b / 2, z - 0.042), 0.03)
        lamp('AREA', (cx, -d + sy * b / 2, z - 0.06), (cx, -d + sy * b / 2, 0), 75, a, size_y=0.05, col=(1, 0.86, 0.7))
    for sx in (-1, 1):
        k.rbox('steel_black', (cx + sx * a / 2, -d, z), (0.08, b - 0.08, 0.08), 0.004, 1)
        P.led(g, (cx + sx * a / 2, -d - b / 2 + 0.05, z - 0.042), (cx + sx * a / 2, -d + b / 2 - 0.05, z - 0.042), 0.03)
        lamp('AREA', (cx + sx * a / 2, -d, z - 0.06), (cx + sx * a / 2, -d, 0), 50, 0.05, size_y=b, col=(1, 0.86, 0.7))
        for sy in (-1, 1):
            p.bar('steel', (cx + sx * a / 2, -d + sy * b / 2, z + 0.04), (cx + sx * a / 2, -d + sy * b / 2, H), 0.004, 6)
    # glass screen towards the shop
    x = 27.05
    s = 0.045
    for d0 in (0.35, 1.35, 2.35, 3.12):
        k.rbox('steel_black', (x, -d0, 1.375), (s, s, 2.75), 0.002, 1)
    for zz in (s / 2, 1.1, 2.75 - s / 2):
        k.rbox('steel_black', (x, -1.735, zz), (s, 2.77, s), 0.002, 1)
    g.add('partition', [(x, -0.35, 0.03), (x, -3.12, 0.03), (x, -3.12, 2.73), (x, -0.35, 2.73)], [(0, 1, 2, 3)], None, out=None)
    solid(x, 1.75, 0.08, 2.85)
    # the handover table: keys, a helmet, a small palm
    k.rbox('walnut_h', (26.1, -7.0, 0.95), (0.62, 0.42, 0.04), 0.005, 1)
    k.rbox('steel_black', (26.1, -7.0, 0.47), (0.1, 0.1, 0.92), 0.003, 1)
    k.rbox('steel_black', (26.1, -7.0, 0.008), (0.46, 0.34, 0.016), 0.003, 1)
    with p.at(T(26.22, -6.98, 0.972) @ R('z', -0.6)):
        P.helmet(p, 'helmet_red', 'full', 'helmet_cream')
    p.rbox('book_b', (25.92, -7.02, 0.984), (0.16, 0.12, 0.024), 0.004, 1)
    ringed(p, 'steel', (25.92, -7.05, 1.0), 0.014, 0.0016, 20, 6, (0, 0, 1))
    solid(26.1, 7.0, 0.7, 0.5)
    for x, d0, hh, q in ((26.3, 1.12, 2.0, 11), (21.7, 1.1, 1.9, 13)):
        with p.at(T(x, -d0, 0)):
            P.palm(p, hh, 14, q)
        solid(x, d0, 0.5, 0.5)


# ================================================================ doorway
def doorway(k, g, p):
    cx = 0.0
    y = -10.98
    w, h, t = 3.1, 2.95, 0.11
    for sx in (-1, 1):
        k.rbox('steel_black', (cx + sx * (w / 2 - t / 2), y + 0.32, h / 2), (t, 0.9, h), 0.004, 1)
    k.rbox('steel_black', (cx, y + 0.32, h + 0.27), (w, 0.9, 0.54), 0.004, 1)
    letters(g, 'sign_lit', 'ROYAL ENFIELD', 2.35, P.at_street(cx, y - 0.135, h + 0.28), 0.02)
    P.led(g, (cx - w / 2 + t, y + 0.1, h - 0.008), (cx + w / 2 - t, y + 0.1, h - 0.008), 0.02)
    lamp('AREA', (cx, y + 0.1, h - 0.03), (cx, y + 0.1, 0), 60, w - 0.3, size_y=0.05)
    # side lights and two doors pushed open
    lw = 0.98
    for sx in (-1, 1):
        x = cx + sx * (lw + 0.02)
        k.rbox('steel_black', (x, y + 0.3, h / 2), (0.045, 0.05, h), 0.002, 1)
        e = cx + sx * (w / 2 - t)
        P.quad(g, 'door_glass', abs(e - x), h - 0.02, P.at_street((e + x) / 2, y + 0.3, h / 2))
        with k.at(T(x, y + 0.3, 0) @ R('z', sx * math.radians(-78)) @ S(-sx, 1, 1)), g.at(T(x, y + 0.3, 0) @ R('z', sx * math.radians(-78)) @ S(-sx, 1, 1)):
            for q in (0.03, lw - 0.03):
                k.rbox('steel_black', (q, 0, h / 2 - 0.03), (0.05, 0.045, h - 0.1), 0.002, 1)
            for z in (0.06, h - 0.12):
                k.rbox('steel_black', (lw / 2, 0, z), (lw - 0.06, 0.045, 0.09), 0.002, 1)
            g.add('door_glass', [(0.05, 0, 0.1), (lw - 0.05, 0, 0.1), (lw - 0.05, 0, h - 0.16), (0.05, 0, h - 0.16)], [(0, 1, 2, 3)], None, out=None)
            for sy in (-1, 1):
                k.bar('brass', (lw - 0.11, sy * 0.06, 0.75), (lw - 0.11, sy * 0.06, 1.75), 0.013, 14)
        solid(x, 10.35, 0.08, 1.05)
    k.add('mat', [(cx - 1.35, -10.35, 0.006), (cx + 1.35, -10.35, 0.006), (cx + 1.35, -8.9, 0.006), (cx - 1.35, -8.9, 0.006)], [(0, 1, 2, 3)], None, out=None)
    for sx in (-1, 1):
        solid(cx + sx * w / 2, 10.7, 0.2, 0.95)


def street_sign(k, g):
    """The name over the glass, on the dark band of the building."""
    cx, y, w, z = -4.0, -DEEP - 1.02, 9.0, 6.52
    for x in (cx - w * 0.42, cx - w * 0.14, cx + w * 0.14, cx + w * 0.42):
        k.rbox('steel_black', (x, y + 0.02, z), (0.05, 0.12, 1.0), 0.004, 1)
    for q in (z - 0.38, z + 0.38):
        k.rbox('steel_black', (cx, y - 0.045, q), (w, 0.03, 0.04), 0.003, 1)
    letters(k, 'steel_black', 'ROYAL ENFIELD', w, P.at_street(cx, y - 0.06, z), 0.07, SLABX, 1.06)
    letters(g, 'sign_lit', 'ROYAL ENFIELD', w * 0.99, P.at_street(cx, y - 0.1312, z), 0.003, SLABX, 1.06)
    lamp('AREA', (cx, y - 0.45, z), (cx, y, z), 40, w, size_y=0.6, col=(1, 0.88, 0.72))


# ================================================================ the motorcycles
CELLS = ('classic', 'bullet', 'hunter', 'himalayan', 'interceptor', 'gt', 'meteor')


def cell(model):
    """Where a model's plate sits on the shared picture: 2 across, 4 down."""
    i = CELLS.index(model)
    x, y = i % 2, i // 2
    return (x / 2, 1 - (y + 1) / 4, (x + 1) / 2, 1 - y / 4)


def stands(k, g, p):
    """Platforms, lamps and plates. Returns the lamps for the tracks."""
    aim = []
    rows = [
        # id, model, paint, x, d, heading, base
        ('hero', 'classic', 'a', -3.4, 9.4, -116, 'round'),
        ('w1', 'hunter', 'a', -5.6, 18.9, -122, 'box'),
        ('w2', 'interceptor', 'a', -2.2, 18.7, -122, 'box'),
        ('w0', 'bullet', 'a', -1.6, 14.3, -132, 'box'),
        ('i1', 'gt', 'a', -5.6, 14.6, -132, 'box'),
        ('w3', 'meteor', 'a', 2.9, 16.3, 160, 'box'),
        ('w4', 'himalayan', 'a', 2.8, 12.0, 160, 'rock'),
        ('w5', 'classic', 'b', 2.75, 7.6, 160, 'box'),
        ('i2', 'interceptor', 'b', -7.8, 11.2, -128, 'box'),
        ('delivery', 'bullet', 'b', -10.6, 4.4, 208, 'bay'),
    ]
    for bid, model, paint, x, d, deg, base in rows:
        a = math.radians(deg)
        f = V(-math.sin(a), math.cos(a), 0)  # the way it faces
        r = V(f[1], -f[0], 0)
        c = V(x, -d, 0)
        top = 0.14
        M = T(x, -d, 0) @ R('z', a)
        if base == 'round':
            top = 0.2
            k.lathe('steel_black', [(0, 0), (1.7, 0), (1.7, 0.05), (0, 0.05)], c, seg=96, sharp=40)
            k.lathe('steel_black', [(0, 0.09), (1.86, 0.09), (1.865, 0.095), (1.865, 0.19), (1.86, 0.195), (1.62, 0.195)], c, seg=128, sharp=40)
            k.lathe('walnut_h', [(1.62, 0.196), (1.2, 0.196)], c, seg=128, out=None)
            k.lathe('stone_top', [(1.2, 0.2), (0, 0.2)], c, seg=96, out=None)
            k.lathe('brass', [(1.215, 0.1965), (1.215, 0.2015), (1.2, 0.2015), (1.2, 0.1965)], c, seg=128, sharp=40)
            ringed(g, 'led', c + V(0, 0, 0.076), 1.76, 0.012, 128, 6, (0, 0, 1))
            for i in range(10):
                q = i / 10 * TAU
                lamp('AREA', c + V(1.8 * math.cos(q), 1.8 * math.sin(q), 0.07), c + V(2.6 * math.cos(q), 2.6 * math.sin(q), 0), 9, 0.9, size_y=0.03)
            for i in range(12):
                q = (i + 0.5) / 12 * TAU
                solid(x + 1.32 * math.cos(q), d - 1.32 * math.sin(q), 1.12, 0.72, q)
            solid(x, d, 2.4, 2.4)
        else:
            L, w = (3.3, 2.1) if base == 'bay' else (2.6, 1.42)
            with k.at(M), g.at(M):
                if base == 'rock':
                    top = 0.2
                    k.rbox('steel_black', (0, 0, 0.03), (w + 0.06, L + 0.06, 0.06), 0.003, 1)
                    P.rock(k, w * 1.02, L * 1.02, 0.2)
                else:
                    k.rbox('steel_black', (0, 0, 0.022), (w - 0.18, L - 0.18, 0.044), 0.002, 1)
                    k.rbox('steel_black', (0, 0, 0.1), (w, L, 0.076), 0.004, 1)
                    k.rbox('walnut_h' if base == 'bay' else 'stone_top', (0, 0, 0.1385), (w - 0.05, L - 0.05, 0.005), 0.001, 1)
                    for s in (-1, 1):
                        P.led(g, (s * (w / 2 - 0.05), -L / 2 + 0.05, 0.052), (s * (w / 2 - 0.05), L / 2 - 0.05, 0.052), 0.012)
                        P.led(g, (-w / 2 + 0.05, s * (L / 2 - 0.05), 0.052), (w / 2 - 0.05, s * (L / 2 - 0.05), 0.052), 0.012)
            for s in (-1, 1):
                q = c + r * s * (w / 2 + 0.0)
                lamp('AREA', q + V(0, 0, 0.045), q + r * s * 0.6, 14, 0.03, size_y=L - 0.2, group='lamp')
            solid(x, d, w, L, a)
        if base != 'bay':
            # the plate stands off the front corner on the visitors' side
            e = -1 if x > 1 else 1
            s = c + (V(1.98, -0.55, 0) if bid == 'hero' else f * 1.5 + r * e * 0.72)
            yaw = math.radians(35) if bid == 'hero' else math.atan2(f[0], -f[1]) + 0.2 * e
            with p.at(T(*s) @ R('z', yaw)):
                P.spec_stand(p, model, cell(model))
            solid(s[0], -s[1], 0.36, 0.28, yaw)
        w = there(c)
        INFO['bikes'].append(dict(id=bid, model=model, paint=paint, x=round(w[0], 3), z=round(-w[1], 3), y=round(top, 3), ry=round(a, 4)))
        # three lamps each: two from the front quarters, one from behind
        look_at = c + V(0, 0, top + 0.45)
        big = 1.25 if base in ('round', 'bay') else 1.0
        for q, power, angle in ((f * 2.3 + r * 1.3, 380, 40), (f * 2.0 - r * 1.5, 310, 40), (f * -2.1 + r * 0.3, 240, 44)):
            v = c + q
            aim.append(((v[0], v[1]), look_at, power * big, angle))
    return aim


def screens(k, g):
    """Two tall screens on the columns between the bikes."""
    for (x, c), q in ((COLS[3], 'screen_a'), (COLS[2], 'screen_b')):
        y = -c - 0.262
        k.rbox('steel_black', (x, y - 0.03, 1.55), (0.72, 0.06, 1.24), 0.006, 1)
        P.quad(g, q, 0.68, 1.2, P.at_street(x, y - 0.0615, 1.55))


def washers(aim):
    """Light running down the walls."""
    for x in np.arange(-12.9, -7.4, 1.0):
        lamp('SPOT', (x, -0.45, 5.2), (x, -0.02, 2.4), 60, 0.025, 48, 0.7, (1, 0.8, 0.58))
    for x in np.arange(-0.2, 5.0, 0.95):
        lamp('SPOT', (x, -0.42, 5.2), (x, -0.02, 2.6), 75, 0.025, 50, 0.7, (1, 0.77, 0.52))
    for d in np.arange(5.4, 13.9, 0.95):
        lamp('SPOT', (X0 + 0.5, -d, 5.35), (X0 + 0.02, -d, 3.6), 52, 0.025, 58, 0.8, (1, 0.78, 0.54))
    for d in np.arange(14.7, 21.9, 0.95):
        lamp('SPOT', (X0 + 0.42, -d, 5.2), (X0 + 0.02, -d, 2.2), 85, 0.025, 50, 0.7, (1, 0.77, 0.52))
    for d in (12.1, 7.8, 13.7, 9.95, 6.0):
        aim.append(((X0 + 3.9, -d - 0.5), V(X0 + 2.2, -d, 0.95), 170, 40))
    for d in (12.6, 9.7, 6.5):
        aim.append(((X0 + 1.7, -d), V(X0 + 0.1, -d, 1.6), 120, 60))
    for x, d in ((-9.0, 16.4), (-9.2, 20.6), (-7.6, 16.4)):
        aim.append(((x, -d), V(X0 + (1.6 if x < -8 else 4.4), -18.3, 0.6), 280, 52))
    aim += [((-5.0, -5.6), V(-4.5, -2.2, 0.9), 260, 52), ((-2.2, -5.6), V(-2.7, -2.2, 0.9), 260, 52), ((-4.9, -5.6), V(-4.6, -0.3, 1.9), 420, 46), ((-2.1, -5.6), V(-2.5, -0.3, 1.9), 420, 46), ((DOOR, -20.6), V(DOOR, -20.4, 0), 110, 60)]
    # soft fill from long lines of light between the tracks
    for x in (-10.9, -5.6, -0.4, 2.9):
        for d in (3.8, 7.4, 11.0, 14.6, 18.6):
            if x > 2 and d < 5:
                continue
            lamp('AREA', (x, -d, 4.5), (x, -d, 0), 72, 3.0, size_y=0.09, col=(1, 0.88, 0.74))


def lines(g, p):
    """The fittings that go with the soft fill."""
    for x in (-10.9, -5.6, -0.4, 2.9):
        for d in (3.8, 7.4, 11.0, 14.6, 18.6):
            if x > 2 and d < 5:
                continue
            p.rbox('steel_black', (x, -d, 4.555), (3.1, 0.075, 0.075), 0.004, 1)
            P.led(g, (x - 1.5, -d, 4.515), (x + 1.5, -d, 4.515), 0.045)
            for s in (-1, 1):
                p.bar('steel', (x + s * 1.2, -d, 4.59), (x + s * 1.2, -d, H), 0.002, 4)


def build():
    """Four kits: walls and furniture with light maps, the dark ceiling, props lit corner by corner, glass and glow."""
    k, dim, p, g = Kit(), Kit(), Kit(), Kit()
    left = T(X0, 0, 0) @ R('z', math.pi / 2)  # from the back wall to the left wall
    with placed(T(0, BACK, UP), k, dim, p, g):
        shell(k, dim, g, p)
        services(p, dim)
        with placed(T(-3.0, 0, 0), k, g, p):
            reception(k, g, p)
        with placed(T(0, -10.3, 0) @ left, k, g, p):
            lounge(k, g, p)
        with placed(T(-2.86, 0, 0), k, g, p):
            consult(k, g, p)
        with placed(T(0, -22.7, 0) @ left, k, g, p):
            gear(k, g, p)
        with placed(T(-34.6, 0.5, 0), k, g, p):
            delivery(k, g, p)
        with placed(T(DOOR, -11.2, 0), k, g, p):
            doorway(k, g, p)
        street_sign(k, g)
        screens(k, g)
        aim = stands(k, g, p)
        washers(aim)
        rails(p, aim)
        lines(g, p)
    return dict(shell=k, dim=dim, props=p, glow=g)
