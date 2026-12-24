# A small modelling kit for Blender: every part is worked out as points and faces, collected by material, and turned into one
# mesh per material at the end. Metres, x = right, y = forward, z = up.
import math

import bmesh
import bpy
import numpy as np

TAU = math.pi * 2


def V(*a):
    return np.array(a, float)


def unit(v):
    v = np.asarray(v, float)
    n = np.linalg.norm(v)
    return v / n if n > 1e-12 else v


def lerp(a, b, t):
    return a + (b - a) * t


def smooth(t, a=0.0, b=1.0):
    t = np.clip((np.asarray(t, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def T(x=0, y=0, z=0):
    m = np.eye(4)
    m[:3, 3] = (x, y, z)
    return m


def R(axis, a):
    c, s = math.cos(a), math.sin(a)
    m = np.eye(4)
    i, j = {'x': (1, 2), 'y': (2, 0), 'z': (0, 1)}[axis]
    m[i, i] = c
    m[j, j] = c
    m[i, j] = -s
    m[j, i] = s
    return m


def S(x, y=None, z=None):
    return np.diag([x, x if y is None else y, x if z is None else z, 1.0])


def frame(o, x, y, z):
    m = np.eye(4)
    m[:3, 0], m[:3, 1], m[:3, 2], m[:3, 3] = x, y, z, o
    return m


def look(o, z, up=(0, 0, 1)):
    """A frame at o whose z axis points along z."""
    z = unit(z)
    u = np.asarray(up, float)
    if abs(np.dot(u, z)) > 0.98:
        u = V(0, 1, 0) if abs(z[1]) < 0.9 else V(1, 0, 0)
    x = unit(np.cross(u, z))
    return frame(o, x, np.cross(z, x), z)


# side plane: a drawing in (y, z) standing at x, its thickness running along +x
def side(x=0.0):
    return frame((x, 0, 0), (0, 1, 0), (0, 0, 1), (1, 0, 0))


# ---- curves
def dense(pts, closed=False, per=18):
    P = np.asarray(pts, float)
    if len(P) < 3 and not closed:
        return P
    P = np.vstack([P[-1], P, P[0], P[1]]) if closed else np.vstack([2 * P[0] - P[1], P, 2 * P[-1] - P[-2]])
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1 : i + 3]
        t0 = 0.0
        t1 = t0 + max(np.linalg.norm(p1 - p0), 1e-9) ** 0.5
        t2 = t1 + max(np.linalg.norm(p2 - p1), 1e-9) ** 0.5
        t3 = t2 + max(np.linalg.norm(p3 - p2), 1e-9) ** 0.5
        t = np.linspace(t1, t2, per, endpoint=False)[:, None]
        a1 = (t1 - t) / (t1 - t0) * p0 + (t - t0) / (t1 - t0) * p1
        a2 = (t2 - t) / (t2 - t1) * p1 + (t - t1) / (t2 - t1) * p2
        a3 = (t3 - t) / (t3 - t2) * p2 + (t - t2) / (t3 - t2) * p3
        b1 = (t2 - t) / (t2 - t0) * a1 + (t - t0) / (t2 - t0) * a2
        b2 = (t3 - t) / (t3 - t1) * a2 + (t - t1) / (t3 - t1) * a3
        out.append((t2 - t) / (t2 - t1) * b1 + (t - t1) / (t2 - t1) * b2)
    out = np.vstack(out)
    return out if closed else np.vstack([out, P[-2]])


def resample(P, n, closed=False):
    P = np.asarray(P, float)
    if closed:
        P = np.vstack([P, P[:1]])
    d = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
    t = np.linspace(0, d[-1], n, endpoint=not closed)
    return np.stack([np.interp(t, d, P[:, i]) for i in range(P.shape[1])], 1)


def spline(pts, n=48, closed=False):
    return resample(dense(pts, closed), n, closed)


def rpoly(pts, r=0.01, seg=5):
    """A polygon with rounded corners. r is one radius, or one for every corner."""
    P = np.asarray(pts, float)
    n = len(P)
    rs = [r] * n if np.isscalar(r) else r
    out = []
    for i in range(n):
        a, b, c = P[i - 1], P[i], P[(i + 1) % n]
        u, v = unit(a - b), unit(c - b)
        ang = math.acos(np.clip(np.dot(u, v), -1, 1))
        if rs[i] <= 0 or ang > 3.1:
            out.append(b)
            continue
        d = min(rs[i] / math.tan(ang / 2), 0.49 * np.linalg.norm(a - b), 0.49 * np.linalg.norm(c - b))
        rr = d * math.tan(ang / 2)
        o = b + unit(u + v) * rr / math.sin(ang / 2)
        p, q = b + u * d - o, b + v * d - o
        sweep = math.pi - ang
        for k in range(seg + 1):
            t = k / seg
            out.append(o + (math.sin((1 - t) * sweep) * p + math.sin(t * sweep) * q) / math.sin(sweep))
    return np.array(out)


def ellipse(cx, cy, rx, ry=None, n=40, a0=0.0):
    a = np.linspace(0, TAU, n, endpoint=False) + a0
    return np.stack([cx + rx * np.cos(a), cy + (rx if ry is None else ry) * np.sin(a)], 1)


def area2(P):
    x, y = P[:, 0], P[:, 1]
    return 0.5 * np.sum(x * np.roll(y, -1) - np.roll(x, -1) * y)


def ccw(P):
    P = np.asarray(P, float)
    return P if area2(P) > 0 else P[::-1]


def inset(P, d):
    """Move a closed outline inwards by d."""
    a, b = np.roll(P, 1, 0), np.roll(P, -1, 0)
    u = P - a
    v = b - P
    u /= np.maximum(np.linalg.norm(u, axis=1, keepdims=True), 1e-9)
    v /= np.maximum(np.linalg.norm(v, axis=1, keepdims=True), 1e-9)
    nu = np.stack([-u[:, 1], u[:, 0]], 1)
    nv = np.stack([-v[:, 1], v[:, 0]], 1)
    m = nu + nv
    m /= np.maximum(np.linalg.norm(m, axis=1, keepdims=True), 1e-9)
    c = np.clip(np.sum(m * nu, 1), 0.45, 1)[:, None]
    return P + m * d / c


def cut(outline, ys):
    """Top and bottom of a closed side outline (y, z) at each y."""
    P = np.vstack([outline, outline[:1]])
    hi, lo = np.full(len(ys), -1e9), np.full(len(ys), 1e9)
    for (y0, z0), (y1, z1) in zip(P[:-1], P[1:]):
        if y0 == y1:
            continue
        a, b = min(y0, y1), max(y0, y1)
        k = (ys >= a - 1e-9) & (ys <= b + 1e-9)
        z = z0 + (z1 - z0) * (ys[k] - y0) / (y1 - y0)
        hi[k] = np.maximum(hi[k], z)
        lo[k] = np.minimum(lo[k], z)
    return hi, lo


def pchip(xs, ys, x):
    """Smooth curve through points that never overshoots."""
    xs, ys = np.asarray(xs, float), np.asarray(ys, float)
    o = np.argsort(xs)
    xs, ys = xs[o], ys[o]
    h = np.diff(xs)
    d = np.diff(ys) / h
    m = np.zeros(len(xs))
    for i in range(1, len(xs) - 1):
        if d[i - 1] * d[i] > 0:
            w1, w2 = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i])
    m[0], m[-1] = d[0], d[-1]
    x = np.clip(np.asarray(x, float), xs[0], xs[-1])
    i = np.clip(np.searchsorted(xs, x) - 1, 0, len(h) - 1)
    t = (x - xs[i]) / h[i]
    return (
        (1 + 2 * t) * (1 - t) ** 2 * ys[i]
        + t * (1 - t) ** 2 * h[i] * m[i]
        + t * t * (3 - 2 * t) * ys[i + 1]
        + t * t * (t - 1) * h[i] * m[i + 1]
    )


class Kit:
    def __init__(self):
        self.parts = {}
        self.stack = [np.eye(4)]

    # ---- placing
    class _At:
        def __init__(self, k, m):
            self.k, self.m = k, m

        def __enter__(self):
            self.k.stack.append(self.k.stack[-1] @ self.m)
            return self.k

        def __exit__(self, *a):
            self.k.stack.pop()

    def at(self, *m):
        t = np.eye(4)
        for x in m:
            t = t @ x
        return Kit._At(self, t)

    def flip(self, s):
        """s = -1 draws the mirror image on the left side."""
        return Kit._At(self, S(s, 1, 1))

    def add(self, mat, verts, faces, uv=None, sharp=38, out=True):
        """out: True turns the faces outwards, False inwards, None leaves them as they are."""
        m = self.stack[-1]
        verts = np.asarray(verts, float)
        v = verts @ m[:3, :3].T + m[:3, 3]
        faces = [tuple(int(i) for i in f) for f in faces]
        wrong = np.linalg.det(m[:3, :3]) < 0
        if out is not None:
            c = verts.mean(0)
            vol = 0.0
            for n in {len(f) for f in faces}:
                F = np.array([f for f in faces if len(f) == n])
                P = verts[F] - c
                for a in range(1, n - 1):
                    vol += np.sum(P[:, 0] * np.cross(P[:, a], P[:, a + 1]))
            if (vol < 0) == out:
                wrong = not wrong
        if wrong:
            faces = [f[::-1] for f in faces]
            if uv is not None:
                out, i = [], 0
                for f in faces:
                    out += list(uv[i : i + len(f)])[::-1]
                    i += len(f)
                uv = out
        self.parts.setdefault(mat, []).append((v, faces, uv, sharp))

    # ---- surfaces
    def skin(self, mat, rings, ring=True, path=False, caps=(True, True), uv=None, sharp=38, out=True):
        """Skin over equal rings of points. uv(i, j) in ring and point numbers, corner by corner, so seams stay smooth."""
        A = np.asarray(rings, float)
        n, m = A.shape[:2]
        f, t = [], []
        for i in range(n if path else n - 1):
            for j in range(m if ring else m - 1):
                a, b = i * m + j, i * m + (j + 1) % m
                c, d = ((i + 1) % n) * m + (j + 1) % m, ((i + 1) % n) * m + j
                f.append((a, b, c, d))
                if uv:
                    t += [uv(i, j, j), uv(i, j + 1, j), uv(i + 1, j + 1, j), uv(i + 1, j, j)]
        if ring and not path:
            if caps[0]:
                f.append(tuple(range(m))[::-1])
                if uv:
                    t += [uv(0, j, j) for j in range(m)][::-1]
            if caps[1]:
                f.append(tuple((n - 1) * m + j for j in range(m)))
                if uv:
                    t += [uv(n - 1, j, j) for j in range(m)]
        self.add(mat, A.reshape(-1, 3), f, t if uv else None, sharp, out)

    def lathe(self, mat, prof, o=(0, 0, 0), ax=(0, 0, 1), seg=32, arc=None, sharp=38, uv=None, turn=0.0, out=True):
        """Turn a profile [(radius, height), ...] round an axis."""
        M = look(o, ax)
        full = arc is None
        a0, a1 = (0, TAU) if full else arc
        a = np.linspace(a0, a1, seg, endpoint=not full) + turn
        verts, rows = [], []
        for r, h in prof:
            if abs(r) < 1e-7:
                rows.append([len(verts)] * len(a))
                verts.append((0, 0, h))
            else:
                rows.append(list(range(len(verts), len(verts) + len(a))))
                verts += [(r * math.cos(q), r * math.sin(q), h) for q in a]
        f, t = [], []
        for i in range(len(rows) - 1):
            for j in range(len(a) if full else len(a) - 1):
                k = (j + 1) % len(a)
                q = [rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]]
                c = [(i, j), (i, j + 1), (i + 1, j + 1), (i + 1, j)]
                keep = [x for x in range(4) if q[x] != q[x - 1]]
                if len(keep) < 3:
                    continue
                f.append(tuple(q[x] for x in keep))
                if uv:
                    t += [uv(*c[x]) for x in keep]
        v = np.array(verts) @ M[:3, :3].T + M[:3, 3]
        self.add(mat, v, f, t if uv else None, sharp, out)

    def tube(self, mat, pts, r, seg=12, curve=True, caps=True, step=None, flat=None, bend=6.0, sharp=50, round_end=False):
        """A pipe along a curve. r: number, or function of 0..1. flat=(a, b) squeezes the section."""
        P = np.asarray(pts, float)
        if curve and len(P) > 2:
            P = dense(P, per=26)
            L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
            rr = [r(x) if callable(r) else r for x in L / L[-1]]
            keep = [0]
            lim = math.radians(bend)
            for i in range(1, len(P) - 1):
                a, b = unit(P[i] - P[keep[-1]]), unit(P[i + 1] - P[i])
                far = L[i] - L[keep[-1]]
                if (
                    math.acos(np.clip(np.dot(a, b), -1, 1)) > lim * 0.55
                    or abs(rr[i] - rr[keep[-1]]) > 0.0016
                    or far > (step or 0.12)
                ):
                    keep.append(i)
            keep.append(len(P) - 1)
            P = P[keep]
            rr = [rr[i] for i in keep]
        else:
            L = np.r_[0, np.cumsum(np.linalg.norm(np.diff(P, axis=0), axis=1))]
            rr = [r(x) if callable(r) else r for x in L / L[-1]]
        d = np.gradient(P, axis=0) if len(P) > 2 else np.repeat([P[-1] - P[0]], len(P), 0)
        for i in range(1, len(P) - 1):
            d[i] = unit(P[i] - P[i - 1]) + unit(P[i + 1] - P[i])
        d = np.array([unit(x) for x in d])
        u = unit(np.cross(d[0], V(0, 0, 1) if abs(d[0][2]) < 0.9 else V(1, 0, 0)))
        rings = []
        a = np.linspace(0, TAU, seg, endpoint=False)
        fa, fb = flat or (1, 1)
        if round_end:
            q = [0.0, 0.55, 0.85]
            P = np.vstack([[P[0] - d[0] * rr[0] * math.sqrt(1 - x * x) for x in q], P, [P[-1] + d[-1] * rr[-1] * math.sqrt(1 - x * x) for x in q[::-1]]])
            rr = [max(rr[0] * x, 1e-4) for x in q] + list(rr) + [max(rr[-1] * x, 1e-4) for x in q[::-1]]
            d = np.vstack([np.repeat(d[:1], 3, 0), d, np.repeat(d[-1:], 3, 0)])
        for i in range(len(P)):
            u = unit(u - d[i] * np.dot(u, d[i]))
            w = np.cross(d[i], u)
            rings.append([P[i] + rr[i] * (math.cos(q) * fa * u + math.sin(q) * fb * w) for q in a])
        self.skin(mat, rings, caps=(caps, caps), sharp=sharp)

    def bar(self, mat, a, b, r, seg=10, r2=None, caps=True):
        a, b = np.asarray(a, float), np.asarray(b, float)
        r2 = r if r2 is None else r2
        h = np.linalg.norm(b - a)
        p = [(r, 0), (r2, h)]
        if caps:
            p = [(0, 0)] + p + [(0, h)]
        self.lathe(mat, p, a, b - a, seg, sharp=50 if seg > 7 else 80)

    def pin(self, mat, a, b, r, c=None, seg=20):
        """A cylinder with its edges broken."""
        a, b = np.asarray(a, float), np.asarray(b, float)
        h = np.linalg.norm(b - a)
        c = min(r * 0.18, h * 0.3) if c is None else c
        self.lathe(mat, [(0, 0), (r - c, 0), (r, c), (r, h - c), (r - c, h), (0, h)], a, b - a, seg, sharp=50)

    def rbox(self, mat, c, s, r=0.004, seg=2, rot=None, sharp=40, div=0, push=None):
        """A box with rounded edges: centre, size. div puts points across the flats; push(points, normals) moves them."""
        s = np.asarray(s, float)
        h = s / 2
        r = min(r, *(h * 0.999))
        verts, faces, index = [], [], {}
        # grid lines per face: the flat part, then the rounded rims (coordinates past 1 carry the arc)
        t = np.tan(np.linspace(0, math.pi / 4, seg + 1))
        line = np.r_[-(1 + t[::-1]), np.linspace(-1, 1, div + 2)[1:-1], 1 + t]
        for ax in range(3):
            for sg in (-1, 1):
                L = [[corner_pt(ax, sg, a, b, h, r, verts, index) for b in line] for a in line]
                for i in range(len(line) - 1):
                    for j in range(len(line) - 1):
                        f = (L[i][j], L[i + 1][j], L[i + 1][j + 1], L[i][j + 1])
                        if len(set(f)) < 3:
                            continue
                        faces.append(f if sg > 0 else f[::-1])
        v = np.array(verts)
        if push:
            v = push(v, h)
        if rot is not None:
            v = v @ rot[:3, :3].T
        self.add(mat, v + np.asarray(c, float), faces, None, sharp)

    def prism(self, mat, outline, lo, hi, bevel=0.0015, M=None, seg=2, caps=(True, True), sharp=38):
        """A flat shape with thickness and broken edges. outline in the plane of M, thickness along its z."""
        P = ccw(outline)
        rings = []

        def put(Q, z):
            rings.append(np.c_[Q, np.full(len(Q), z)])

        b = min(bevel, (hi - lo) * 0.49)
        if b > 0:
            for i in range(seg + 1):
                a = i / seg * math.pi / 2
                put(inset(P, b * (1 - math.sin(a))), lo + b * (1 - math.cos(a)))
            for i in range(seg + 1):
                a = i / seg * math.pi / 2
                put(inset(P, b * (1 - math.cos(a))), hi - b * (1 - math.sin(a)))
        else:
            put(P, lo)
            put(P, hi)
        A = np.array(rings)
        if M is not None:
            A = A @ M[:3, :3].T + M[:3, 3]
        self.skin(mat, A, caps=caps, sharp=sharp)

    def dome(self, mat, outline, x0, h, edge=0.012, crown=0.0, s=1, seg=4, rings=4, wall=0.0, uv=None, centre=None, sharp=50):
        """A cover standing on the side plane at x0, rising by h towards s (+1 right, -1 left) with soft edges and a slight crown."""
        P = ccw(outline)
        c = P.mean(0) if centre is None else np.asarray(centre, float)
        R3 = [np.c_[P, np.zeros(len(P))]]
        if wall:
            R3.append(np.c_[P, np.full(len(P), wall)])
        for i in range(1, seg + 1):
            a = i / seg * math.pi / 2
            R3.append(np.c_[inset(P, edge * (1 - math.cos(a))), np.full(len(P), wall + (h - wall) * math.sin(a))])
        base = R3[-1][:, :2]
        for i in range(1, rings + 1):
            t = 1 - i / rings
            if i == rings:
                t = 0.06
            R3.append(np.c_[c + (base - c) * t, np.full(len(P), h + crown * (1 - t * t))])
        A = np.array(R3)
        W = np.stack([x0 + s * A[..., 2], A[..., 0], A[..., 1]], -1)
        if s < 0:
            W = W[:, ::-1]
            A = A[:, ::-1]
        g = (lambda i, j, q: uv(*A[i % len(A), j % A.shape[1], :2])) if uv else None
        self.skin(mat, W, caps=(False, True), uv=g, sharp=sharp)

    def bolt(self, mat, p, ax, r=0.005, h=0.004, hexa=True):
        """A bolt head: a washer, then a hexagon or a socket head."""
        if hexa:
            self.lathe(mat, [(r * 1.35, 0), (r * 1.35, h * 0.25), (r, h * 0.25), (r, h * 0.85), (r * 0.82, h), (0, h)], p, ax, 6, sharp=30)
        else:
            self.lathe(mat, [(r, 0), (r, h * 0.8), (r * 0.86, h), (r * 0.5, h), (r * 0.5, h * 0.45), (0, h * 0.45)], p, ax, 10, sharp=35)

    def spring(self, mat, a, b, R0, r, turns, seg=7, per=16):
        a, b = np.asarray(a, float), np.asarray(b, float)
        M = look(a, b - a)
        h = np.linalg.norm(b - a)
        n = int(turns * per)
        t = np.linspace(0, turns * TAU, n + 1)
        P = np.stack([R0 * np.cos(t), R0 * np.sin(t), np.linspace(0, h, n + 1)], 1) @ M[:3, :3].T + M[:3, 3]
        self.tube(mat, P, r, seg, curve=False)

    # ---- shapes that Blender is better at
    def _mesh(self, mat, ob, M, sharp=38):
        bpy.context.collection.objects.link(ob)
        dg = bpy.context.evaluated_depsgraph_get()
        me = ob.evaluated_get(dg).to_mesh()
        v = np.zeros(len(me.vertices) * 3)
        me.vertices.foreach_get('co', v)
        v = v.reshape(-1, 3) @ M[:3, :3].T + M[:3, 3]
        f = [tuple(p.vertices) for p in me.polygons]
        self.add(mat, v, f, None, sharp)
        ob.evaluated_get(dg).to_mesh_clear()
        d = ob.data
        bpy.data.objects.remove(ob)
        bpy.data.curves.remove(d)

    def plate(self, mat, loops, lo, hi, bevel=0.0, M=None, bres=1, sharp=38):
        """A flat plate with holes: first loop outside, the rest holes."""
        c = bpy.data.curves.new('p', 'CURVE')
        c.dimensions = '2D'
        c.fill_mode = 'BOTH'
        c.extrude = (hi - lo) / 2 - bevel
        c.bevel_depth = bevel
        c.bevel_resolution = bres
        c.offset = -bevel
        for L in loops:
            s = c.splines.new('POLY')
            s.points.add(len(L) - 1)
            s.points.foreach_set('co', np.c_[L, np.zeros(len(L)), np.ones(len(L))].ravel())
            s.use_cyclic_u = True
        M = np.eye(4) if M is None else M
        self._mesh(mat, bpy.data.objects.new('p', c), M @ T(0, 0, (lo + hi) / 2), sharp)

    def text(self, mat, s, size, M, depth=0.002, font=None, space=1.0, bevel=0.0, align='CENTER', res=3, line=1.0):
        c = bpy.data.curves.new('t', 'FONT')
        c.body = s
        c.size = size
        c.align_x = align
        c.align_y = 'CENTER'
        c.space_character = space
        c.space_line = line
        c.extrude = depth / 2
        c.bevel_depth = bevel
        c.bevel_resolution = 1
        c.resolution_u = res
        if font:
            c.font = load_font(font)
        self._mesh(mat, bpy.data.objects.new('t', c), M, 40)

    # ---- finish
    def count(self):
        return sum(len(f) - 2 for p in self.parts.values() for _, F, _, _ in p for f in F)

    def build(self, name, materials, coll=None, lay=None):
        """One object per material. lay(material) = (metres a tile across, up, quarter turn) for surfaces that repeat."""
        out = []
        coll = coll or bpy.context.scene.collection
        for mat, parts in self.parts.items():
            nv = 0
            verts, faces, uvs, limit = [], [], [], []
            tile = lay(mat) if lay else None
            for v, f, uv, sh in parts:
                if uv is None and tile:
                    uv = project(v, f, *tile)
                verts.append(v)
                faces += [tuple(i + nv for i in q) for q in f]
                limit += [sh] * len(f)
                uvs += list(uv) if uv is not None else [(0.0, 0.0)] * sum(len(q) for q in f)
                nv += len(v)
            me = bpy.data.meshes.new(f'{name}_{mat}')
            me.from_pydata(np.vstack(verts), [], faces)
            layer = me.uv_layers.new(name='UVMap')
            layer.data.foreach_set('uv', np.asarray(uvs, float).ravel())
            me.polygons.foreach_set('use_smooth', [True] * len(faces))
            bm = bmesh.new()
            bm.from_mesh(me)
            for e in bm.edges:
                if len(e.link_faces) == 2:
                    a, b = e.link_faces
                    if e.calc_face_angle(0) > math.radians(min(limit[a.index], limit[b.index])):
                        e.smooth = False
            bm.to_mesh(me)
            bm.free()
            ob = bpy.data.objects.new(f'{name}_{mat}', me)
            me.materials.append(materials(mat))
            coll.objects.link(ob)
            out.append(ob)
        return out


def project(v, faces, su, sv, turn=False):
    out = []
    for f in faces:
        p = v[list(f)]
        n = np.cross(p[1] - p[0], p[2] - p[0])
        if len(f) > 3:
            n = n + np.cross(p[2] - p[0], p[3] - p[0])
        a = int(np.argmax(np.abs(n)))
        # walls: across and up; floors and tops: x and y
        i, j = {0: (1, 2), 1: (0, 2), 2: (0, 1)}[a]
        if turn:
            i, j = j, i
        out += [(q[i] / su, q[j] / sv) for q in p]
    return out


def corner_pt(ax, sg, a, b, h, r, verts, index):
    p = np.zeros(3)
    p[ax], p[(ax + 1) % 3], p[(ax + 2) % 3] = sg, a, b
    # past 1 the coordinate is the tangent of the angle round the edge
    inner = np.zeros(3)
    n = np.zeros(3)
    inner[ax] = sg * (h[ax] - r)
    n[ax] = sg
    for i, v in (((ax + 1) % 3, a), ((ax + 2) % 3, b)):
        if abs(v) < 1:
            inner[i] = v * (h[i] - r)
            continue
        inner[i] = math.copysign(h[i] - r, v)
        n[i] = math.copysign(abs(v) - 1, v)
    q = inner + unit(n) * r
    k = tuple(np.round(q, 7))
    if k not in index:
        index[k] = len(verts)
        verts.append(q)
    return index[k]


_fonts = {}


def load_font(path):
    if path not in _fonts:
        _fonts[path] = bpy.data.fonts.load(path)
    return _fonts[path]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _fonts.clear()


def use_gpu(scene, samples=64):
    p = bpy.context.preferences.addons['cycles'].preferences
    p.compute_device_type = 'OPTIX'
    p.get_devices()
    for d in p.devices:
        d.use = d.type == 'OPTIX'
    scene.render.engine = 'CYCLES'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = 'OPENIMAGEDENOISE'
