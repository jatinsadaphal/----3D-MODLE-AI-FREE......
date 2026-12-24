"""Building blocks for large buildings: faces, boxes, slabs with holes, glazing, railings, letters."""
import math

import numpy as np
from kit import Kit, T, V, frame, unit
from mathutils import Vector
from mathutils.geometry import tessellate_polygon


class Module:
    """One piece of the building that can move on its own. s = surfaces with a light map, d = details lit at their corners,
    x = glass and things that glow; cs, cd, cx = the same for its ceiling, which the page takes off to look in."""

    def __init__(self, name):
        self.name = name
        self.s, self.d, self.x = Kit(), Kit(), Kit()
        self.cs, self.cd, self.cx = Kit(), Kit(), Kit()
        self.lamps, self.plants, self.sets = [], [], []
        # tops of walls and columns, for the page to close when the level above has lifted off
        self.caps = self.s.caps = self.d.caps = []

    def lamp(self, kind, at, to=None, power=100, size=0.05, size_y=None, angle=90, blend=0.7, col=(1, 0.82, 0.62)):
        self.lamps.append(dict(kind=kind, at=tuple(at), to=None if to is None else tuple(to), power=power, size=size, size_y=size_y, angle=angle, blend=blend, col=col))

    def kits(self):
        return dict(s=self.s, d=self.d, x=self.x, cs=self.cs, cd=self.cd, cx=self.cx)

    def down(self, x, y, z, power=60, angle=95, fit=True, col=(1, 0.82, 0.62), top=True):
        """A small round light in a ceiling."""
        if fit:
            (self.cx if top else self.x).lathe('led_spot', [(0.045, 0), (0, 0.0005)], (x, y, z - 0.004), (0, 0, -1), 10, out=None)
            (self.cd if top else self.d).lathe('alu', [(0.045, 0), (0.058, 0.004), (0.062, 0)], (x, y, z - 0.002), (0, 0, -1), 10, out=None)
        self.lamp('SPOT', (x, y, z - 0.03), (x, y, z - 3), power, 0.05, angle=angle, blend=0.8, col=col)

    def strip(self, a, b, w=0.03, mat='glow_warm', power=0, face=(0, 0, -1), col=(1, 0.76, 0.5), top=False):
        """A line of light from a to b, shining towards face."""
        a, b, n = V(*a), V(*b), unit(V(*face))
        d = unit(b - a)
        s = np.cross(n, d) * w / 2
        q = [a - s, b - s, b + s, a + s]
        (self.cx if top else self.x).add(mat, q, [(0, 1, 2, 3)] if np.dot(np.cross(q[1] - q[0], q[2] - q[0]), n) > 0 else [(3, 2, 1, 0)], None, out=None)
        if power:
            L = np.linalg.norm(b - a)
            self.lamp('AREA', (a + b) / 2 + n * 0.02, (a + b) / 2 + n * 2, power, L, 0.04, col=col)
            self.lamps[-1]['along'] = tuple(d)


def face(k, mat, *p):
    """A flat piece, corners against the clock as seen from outside."""
    k.add(mat, [V(*q) for q in p], [tuple(range(len(p)))], None, out=None)


def facing(k, mat, pts, n):
    """A flat piece that looks towards n, whichever way its corners were given."""
    P = [V(*q) for q in pts]
    if np.dot(np.cross(P[1] - P[0], P[2] - P[0]), V(*n)) < 0:
        P = P[::-1]
    k.add(mat, P, [tuple(range(len(P)))], None, out=None)


def rim(k, mat, x0, x1, y0, y1, z1, soil, w=0.05):
    """The top edge of a planter and its inner sides down to the soil."""
    flat(k, mat, rect(x0, x1, y0, y1), z1, [rect(x0 + w, x1 - w, y0 + w, y1 - w)])
    a, b, c, e = x0 + w, x1 - w, y0 + w, y1 - w
    for p, q, n in (((a, c), (b, c), (0, 1, 0)), ((a, e), (b, e), (0, -1, 0)), ((a, c), (a, e), (1, 0, 0)), ((b, c), (b, e), (-1, 0, 0))):
        facing(k, mat, [(*p, soil), (*q, soil), (*q, z1), (*p, z1)], n)


def box(k, mat, x0, x1, y0, y1, z0, z1, skip='', **other):
    """A plain block. skip leaves out faces: l r (x), f k (y, front and back), b t (z). l='name' etc. gives one face its own surface."""
    if 't' in skip and z1 - z0 > 1.3 and hasattr(k, 'caps'):
        k.caps.append([round(v, 3) for v in (x0, x1, y0, y1, z1)])
    P = lambda i, j, l: ((x0, x1)[i], (y0, y1)[j], (z0, z1)[l])
    F = dict(l=(P(0, 1, 0), P(0, 0, 0), P(0, 0, 1), P(0, 1, 1)), r=(P(1, 0, 0), P(1, 1, 0), P(1, 1, 1), P(1, 0, 1)), f=(P(0, 0, 0), P(1, 0, 0), P(1, 0, 1), P(0, 0, 1)), k=(P(1, 1, 0), P(0, 1, 0), P(0, 1, 1), P(1, 1, 1)), b=(P(0, 1, 0), P(1, 1, 0), P(1, 0, 0), P(0, 0, 0)), t=(P(0, 0, 1), P(1, 0, 1), P(1, 1, 1), P(0, 1, 1)))
    for n, q in F.items():
        if n not in skip:
            face(k, other.get(n, mat), *q)


def flat(k, mat, outline, z, holes=(), up=True):
    """A level surface with openings."""
    loops = [[Vector((x, y, 0)) for x, y in L] for L in (outline, *holes)]
    pts = np.array([(x, y, z) for L in (outline, *holes) for x, y in L], float)
    tri = []
    for t in tessellate_polygon(loops):
        a, b, c = pts[list(t)]
        s = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])
        if abs(s) < 1e-9:
            continue
        tri.append(tuple(t) if (s > 0) == up else tuple(t)[::-1])
    k.add(mat, pts, tri, None, out=None)


def rect(x0, x1, y0, y1):
    return [(x0, y0), (x1, y0), (x1, y1), (x0, y1)]


def slab(k, outline, z0, z1, top=None, bottom=None, edge=None, holes=(), rim=None):
    """A floor: top, underside and edges each with their own surface."""
    if top:
        flat(k, top, outline, z1, holes)
    if bottom:
        flat(k, bottom, outline, z0, holes, False)
    for L, m, inside in [(outline, edge, False)] + [(h, rim or edge, True) for h in holes]:
        if not m:
            continue
        A = sum(L[i][0] * L[(i + 1) % len(L)][1] - L[(i + 1) % len(L)][0] * L[i][1] for i in range(len(L)))
        if (A > 0) == inside:
            L = L[::-1]
        for i in range(len(L)):
            (ax, ay), (bx, by) = L[i], L[(i + 1) % len(L)]
            face(k, m, (ax, ay, z0), (bx, by, z0), (bx, by, z1), (ax, ay, z1))


def band(mod, mat, path, z0, z1, flare=0.0, thick=0.35, closed=False, inner=None, top=None, under=None):
    """A fascia along a path (outside on the right hand when walking it), its foot standing out by flare."""
    P = [V(x, y) for x, y in path]
    n = len(P)
    seg = [unit(P[(i + 1) % n] - P[i]) for i in range(n if closed else n - 1)]
    out = lambda d: V(d[1], -d[0])

    def off(i, e):
        """Corner i moved outwards by e, both sides kept parallel."""
        a = seg[i - 1] if (closed or i > 0) else seg[0]
        b = seg[i % len(seg)] if (closed or i < n - 1) else seg[-1]
        na, nb = out(a), out(b)
        m = unit(na + nb)
        return P[i] + m * e / max(np.dot(m, na), 0.2)

    lo = [off(i, flare) for i in range(n)]
    li = [off(i, flare - thick) for i in range(n)]
    ti = [off(i, -thick) for i in range(n)]
    for i in range(len(seg)):
        j = (i + 1) % n
        face(mod.s, mat, (*lo[i], z0), (*lo[j], z0), (*P[j], z1), (*P[i], z1))
        face(mod.s, top or mat, (*P[i], z1), (*P[j], z1), (*ti[j], z1), (*ti[i], z1))
        face(mod.s, under or mat, (*li[i], z0), (*li[j], z0), (*lo[j], z0), (*lo[i], z0))
        if inner:
            face(mod.s, inner, (*li[j], z0), (*li[i], z0), (*ti[i], z1), (*ti[j], z1))
    if not closed:
        for i, s in ((0, 1), (n - 1, -1)):
            q = [(*lo[i], z0), (*P[i], z1), (*ti[i], z1), (*li[i], z0)]
            face(mod.s, mat, *(q if s > 0 else q[::-1]))


def bar(k, mat, a, b, w=0.05, d=None):
    """A straight square bar, w across and d deep."""
    a, b = V(*a), V(*b)
    z = unit(b - a)
    up = V(0, 0, 1) if abs(z[2]) < 0.9 else V(0, 1, 0)
    x = unit(np.cross(up, z))
    y = np.cross(z, x)
    d = w if d is None else d
    c = [(-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2)]
    v = [p + x * i + y * j for p in (a, b) for i, j in c]
    k.add(mat, v, [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (3, 2, 1, 0), (4, 5, 6, 7)], None, 30)


def glazing(mod, a, b, z0, z1, a2=None, b2=None, pitch=1.6, mat='glass_shop', frame='black', w=0.045, deep=0.09, door=None, rails=(), foot=True, head=True, door_h=2.45):
    """Glass from a to b between two heights. a2, b2 = where it ends at the top, for leaning walls. door = (from, to) in metres left open."""
    a, b = V(*a), V(*b)
    a2 = a if a2 is None else V(*a2)
    b2 = b if b2 is None else V(*b2)
    L = np.linalg.norm(b - a)
    n = max(1, round(L / pitch))
    cuts = [i / n for i in range(n + 1)]
    if door:
        cuts = sorted({c for c in cuts if not door[0] / L - 0.03 < c < door[1] / L + 0.03} | {door[0] / L, door[1] / L})
    P = lambda t, h: V(*((a + (b - a) * t) * (1 - h) + (a2 + (b2 - a2) * t) * h), z0 + (z1 - z0) * h)
    for t, u in zip(cuts[:-1], cuts[1:]):
        if door and abs(t - door[0] / L) < 1e-6:
            h = min(1, door_h / (z1 - z0))
            if h < 0.98:
                mod.x.add(mat, [P(t, h), P(u, h), P(u, 1), P(t, 1)], [(0, 1, 2, 3)], None, out=None)
            bar(mod.d, frame, P(t, h), P(u, h), w * 1.6, deep)
            continue
        mod.x.add(mat, [P(t, 0), P(u, 0), P(u, 1), P(t, 1)], [(0, 1, 2, 3)], None, out=None)
        if foot:
            bar(mod.d, frame, P(t, 0) + V(0, 0, 0.03), P(u, 0) + V(0, 0, 0.03), 0.06, deep)
    for t in cuts:
        bar(mod.d, frame, P(t, 0), P(t, 1), w, deep)
    if head:
        bar(mod.d, frame, P(0, 1) - V(0, 0, 0.03), P(1, 1) - V(0, 0, 0.03), 0.06, deep)
    for h in rails:
        bar(mod.d, frame, P(0, h), P(1, h), w, deep)


def railing(mod, pts, z, h=1.08, closed=False, pitch=1.5):
    """Glass balustrade with a slim dark handrail."""
    n = len(pts)
    for i in range(n if closed else n - 1):
        a, b = V(*pts[i]), V(*pts[(i + 1) % n])
        L = np.linalg.norm(b - a)
        if L < 0.05:
            continue
        m = max(1, round(L / pitch))
        g = 0.012 / L
        for j in range(m):
            p, q = a + (b - a) * (j / m + g), a + (b - a) * ((j + 1) / m - g)
            mod.x.add('glass_rail', [(*p, z - 0.12), (*q, z - 0.12), (*q, z + h), (*p, z + h)], [(0, 1, 2, 3)], None, out=None)
        bar(mod.d, 'black', (*a, z + h + 0.015), (*b, z + h + 0.015), 0.045, 0.03)
        bar(mod.d, 'black', (*a, z + 0.005), (*b, z + 0.005), 0.05, 0.07)


# the developer's own lettering, traced from the title of the film: x to the right, y down, 114 units high at the stem of the P
LOGO = {
    'P': ([(38, 44), (128, 44), (144, 72), (128, 103), (66, 103), (66, 160), (38, 178)], [(66, 64), (115, 64), (120, 73), (114, 84), (66, 84)]),
    'R': ([(154, 44), (241, 44), (262, 71), (247, 93), (262, 105), (262, 129), (234, 129), (234, 113), (222, 103), (182, 103), (182, 125), (154, 142)], [(182, 64), (231, 64), (236, 73), (229, 84), (182, 84)]),
    'I': ([(277, 44), (305, 44), (305, 125), (277, 142)], None),
    'S': ([(337, 44), (431, 44), (418, 64), (352, 64), (346, 71), (352, 79), (416, 79), (432, 104), (415, 129), (316, 129), (330, 109), (401, 109), (406, 102), (400, 96), (336, 96), (318, 70)], None),
    'M': ([(445, 44), (477, 44), (510, 93), (545, 44), (575, 44), (575, 129), (548, 129), (548, 80), (520, 121), (500, 121), (473, 80), (473, 125), (445, 142)], None),
    'A': ([(612, 44), (676, 44), (691, 64), (722, 178), (694, 163), (679, 104), (618, 104), (618, 125), (590, 142), (590, 73)], [(618, 84), (618, 75), (625, 64), (662, 64), (669, 84)]),
}


def logo(mod, M, width, depth=0.18, halo=True, power=0, mat='glow_logo'):
    """PRISMA in lit channel letters. M: x along the word, y up, z towards the reader; centred, standing on its short letters."""
    q = width / (722 - 38)
    for outer, hole in LOGO.values():
        loops = [np.array([((x - 380) * q, (129 - y) * q) for x, y in L]) for L in (outer, hole) if L]
        mod.d.plate('charcoal', loops, 0, depth, 0.0, M)
        mod.x.plate(mat, loops, depth, depth + 0.012, 0.0, M)
    if power:
        c = M @ V(0, 40 * q, depth + 0.25, 1)
        t = M @ V(0, 40 * q, depth + 3, 1)
        mod.lamp('AREA', c[:3], t[:3], power, width, 90 * q, col=(1, 0.78, 0.5))
        mod.lamps[-1]['along'] = tuple(M[:3, 0])
