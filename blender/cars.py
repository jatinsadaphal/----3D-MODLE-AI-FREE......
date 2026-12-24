"""Three parked cars of no particular make: SUV, saloon, hatchback. Nose at -y, wheels on z = 0, centred."""
import math

import bmesh
import bpy
import numpy as np
from arch import box
from kit import Kit, T, V, pchip

SPEC = {
    'suv': dict(L=4.75, r=0.37, ax=(0.93, 3.78), hood=[(0, 0.6), (0.05, 0.78), (0.22, 0.93), (0.9, 1.04), (1.4, 1.1), (2.5, 1.13), (3.9, 1.17), (4.45, 1.15), (4.68, 1.0), (4.75, 0.72)], low=[(0, 0.36), (0.12, 0.27), (0.6, 0.24), (4.2, 0.25), (4.6, 0.32), (4.75, 0.42)], w=[(0, 0.6), (0.08, 0.79), (0.32, 0.92), (0.9, 0.965), (2.4, 0.965), (3.9, 0.96), (4.45, 0.89), (4.7, 0.78), (4.75, 0.66)],
        cab=[(1.24, 1.07), (1.55, 1.25), (2.1, 1.56), (2.55, 1.655), (3.2, 1.665), (3.85, 1.61), (4.3, 1.44), (4.6, 1.16)], base=0.87, top=0.68),
    'saloon': dict(L=4.65, r=0.335, ax=(0.9, 3.68), hood=[(0, 0.5), (0.05, 0.64), (0.25, 0.77), (0.9, 0.87), (1.35, 0.93), (2.5, 0.95), (3.7, 0.99), (4.3, 1.0), (4.58, 0.93), (4.65, 0.66)], low=[(0, 0.26), (0.12, 0.2), (0.6, 0.17), (4.1, 0.18), (4.5, 0.25), (4.65, 0.36)], w=[(0, 0.58), (0.08, 0.76), (0.32, 0.87), (0.9, 0.905), (2.4, 0.91), (3.7, 0.9), (4.35, 0.84), (4.6, 0.74), (4.65, 0.62)],
        cab=[(1.18, 0.9), (1.5, 1.08), (2.05, 1.35), (2.5, 1.435), (3.0, 1.44), (3.5, 1.38), (3.95, 1.2), (4.28, 1.0)], base=0.81, top=0.6),
    'hatch': dict(L=3.95, r=0.32, ax=(0.76, 3.28), hood=[(0, 0.55), (0.05, 0.7), (0.2, 0.84), (0.7, 0.94), (1.1, 1.0), (2.1, 1.03), (3.2, 1.06), (3.65, 1.05), (3.88, 0.95), (3.95, 0.68)], low=[(0, 0.28), (0.12, 0.22), (0.5, 0.18), (3.5, 0.2), (3.8, 0.27), (3.95, 0.38)], w=[(0, 0.56), (0.08, 0.74), (0.28, 0.84), (0.8, 0.875), (2.0, 0.88), (3.2, 0.875), (3.7, 0.81), (3.9, 0.72), (3.95, 0.6)],
        cab=[(0.98, 0.98), (1.25, 1.14), (1.72, 1.41), (2.15, 1.51), (2.8, 1.515), (3.3, 1.45), (3.62, 1.28), (3.84, 1.07)], base=0.79, top=0.62),
}


def curve(pts, x):
    a = np.array(pts, float)
    return pchip(a[:, 0], a[:, 1], np.asarray(x, float))


def wheel(k, x, y, r, sx):
    ax = (sx, 0, 0)
    w = 0.225
    o = V(x, y, r)
    k.lathe('tyre_plain', [(r * 0.66, 0), (r * 0.94, 0.0), (r, 0.03), (r, w - 0.03), (r * 0.94, w), (r * 0.66, w)], o - V(sx * w, 0, 0), ax, 30, sharp=50)
    k.lathe('ink', [(r * 0.68, w * 0.35), (0, w * 0.35)], o - V(sx * w, 0, 0), ax, 24, out=None)
    k.lathe('alloy', [(r * 0.7, w), (r * 0.66, w - 0.008), (r * 0.62, w - 0.05), (r * 0.64, w - 0.08)], o - V(sx * w, 0, 0), ax, 30, out=None)
    for i in range(5):
        a = i * 2 * math.pi / 5 + 0.3
        for e in (-0.17, 0.17):
            c, s = math.cos(a + e), math.sin(a + e)
            c2, s2 = math.cos(a + e * 0.45), math.sin(a + e * 0.45)
            n = V(0, -s, c) * 0.018
            p0, p1 = o + V(0, c2, s2) * r * 0.12, o + V(0, c, s) * r * 0.66
            f = V(sx * -0.018, 0, 0)
            q = [p0 - n + f, p1 - n + f * 1.4, p1 + n + f * 1.4, p0 + n + f]
            k.add('alloy', q + [v - V(sx * 0.03, 0, 0) for v in q], [(0, 1, 2, 3), (4, 5, 1, 0), (6, 7, 3, 2)] if sx > 0 else [(3, 2, 1, 0), (0, 1, 5, 4), (2, 3, 7, 6)], None, 30, out=None)
    k.lathe('alloy', [(r * 0.17, w - 0.02), (r * 0.15, w - 0.005), (0, w - 0.004)], o - V(sx * w, 0, 0), ax, 16, out=None)


def arches(k, paint, rings, d, holes):
    """The lower body with real openings for the wheels."""
    t = Kit()
    t.skin(paint, rings, sharp=70)
    v, f, _, _ = t.parts[paint][0]
    me = bpy.data.meshes.new('body')
    me.from_pydata(v.tolist(), [], f)
    ob = bpy.data.objects.new('body', me)
    bpy.context.scene.collection.objects.link(ob)
    cut = []
    for sx, y, x, R in holes:
        bm = bmesh.new()
        bmesh.ops.create_cone(bm, cap_ends=True, segments=40, radius1=R, radius2=R, depth=0.6)
        c = bpy.data.meshes.new('c')
        bm.to_mesh(c)
        bm.free()
        o = bpy.data.objects.new('c', c)
        o.rotation_euler = (0, math.pi / 2, 0)
        o.location = (sx * (x - 0.27 + 0.3), y, d['r'] + 0.01)
        bpy.context.scene.collection.objects.link(o)
        m = ob.modifiers.new('b', 'BOOLEAN')
        m.object, m.operation, m.solver = o, 'DIFFERENCE', 'EXACT'
        cut.append(o)
    bpy.context.view_layer.update()
    e = ob.evaluated_get(bpy.context.evaluated_depsgraph_get()).to_mesh()
    P = np.array([q.co[:] for q in e.vertices])
    F = [tuple(p.vertices) for p in e.polygons]
    k.add(paint, P, F, None, 40, out=None)
    for o in (*cut, ob):
        m = o.data
        bpy.data.objects.remove(o)
        bpy.data.meshes.remove(m)


def car(k, kind, paint):
    d = SPEC[kind]
    L = d['L']
    with k.at(T(0, -L / 2, 0)):
        xs = np.unique(np.r_[np.linspace(0, 0.35, 7), np.linspace(0.35, L - 0.35, 26), np.linspace(L - 0.35, L, 7)])
        t, b, w = curve(d['hood'], xs), curve(d['low'], xs), curve(d['w'], xs)
        # lower body: soft boxes, fuller at the shoulder
        n = 22
        rings = []
        for x, zt, zb, hw in zip(xs, t, b, w):
            a = np.linspace(0, 2 * math.pi, n, endpoint=False) + math.pi / n
            c, s = np.cos(a), np.sin(a)
            y = np.sign(c) * np.abs(c) ** 0.36 * hw * (1 - 0.055 * np.clip(-s, 0, 1) - 0.05 * np.clip(s - 0.55, 0, 1) * 2)
            z = (zt + zb) / 2 + np.sign(s) * np.abs(s) ** 0.5 * (zt - zb) / 2
            rings.append(np.c_[y, np.full(n, x), z])
        hws = {ax: float(curve(d['w'], [ax])[0]) for ax in d['ax']}
        arches(k, paint, rings, d, [(sx, ax, hws[ax], d['r'] + 0.055) for ax in d['ax'] for sx in (-1, 1)])
        # cabin: dark glass with painted roof and pillars
        cx0, cx1 = d['cab'][0][0], d['cab'][-1][0]
        cs = np.linspace(cx0, cx1, 27)
        zr = curve(d['cab'], cs)
        zb2 = curve(d['hood'], cs) - 0.03
        hi = max(zr)
        prof = np.array([(-1, 0.0), (-0.985, 0.3), (-0.955, 0.62), (-0.9, 0.86), (-0.78, 0.965), (-0.45, 1.0), (0, 1.008), (0.45, 1.0), (0.78, 0.965), (0.9, 0.86), (0.955, 0.62), (0.985, 0.3), (1, 0.0)])
        R = []
        for x, z1, z0 in zip(cs, zr, zb2):
            u = np.clip((z1 - z0) / (hi - 1.0 if hi > 1.5 else hi - 0.85), 0, 1)
            hw = d['base'] + (d['top'] - d['base']) * u * prof[:, 1]
            R.append(np.c_[prof[:, 0] * hw, np.full(len(prof), x), z0 + (z1 - z0) * prof[:, 1]])
        R = np.array(R)
        m, q = R.shape[:2]
        V_ = R.reshape(-1, 3)
        faces = {}
        f0, f1 = np.interp(0.985, [0, 1], [0, 1]), None
        del f0, f1
        top = zr > hi - 0.14
        for i in range(m - 1):
            for j in range(q - 1):
                side = j < 3 or j > q - 5
                x = (cs[i] + cs[i + 1]) / 2
                p = (x - cx0) / (cx1 - cx0)
                if not side:
                    mat = paint if top[i] and top[i + 1] else 'car_glass'
                    if j in (3, q - 5):
                        mat = paint
                else:
                    mat = 'black_gloss' if 0.485 < p < 0.525 else paint if p > 0.83 or p < 0.1 or j in (0, q - 2) and False else 'car_glass'
                faces.setdefault(mat, []).append((i * q + j, i * q + j + 1, (i + 1) * q + j + 1, (i + 1) * q + j))
        for mat, F in faces.items():
            k.add(mat, V_, F, None, 60, out=None)
        # wheels in dark arches
        for ax in d['ax']:
            hw = float(curve(d['w'], [ax])[0])
            for sx in (-1, 1):
                q = [(math.cos(a) * (d['r'] + 0.053), math.sin(a) * (d['r'] + 0.053)) for a in np.linspace(-0.12, math.pi + 0.12, 19)]
                xo, xi = sx * (hw - 0.02), sx * (hw - 0.27)
                v = [(x, ax + a, d['r'] + 0.01 + b) for x in (xo, xi) for a, b in q]
                f = [(i, i + 1, 20 + i, 19 + i) for i in range(18)] + [tuple(range(19, 38))]
                k.add('ink', v, f, None, 50, out=None)
                wheel(k, sx * (hw - 0.012), ax, d['r'], sx)
        # sills, bumpers, lamps, plates, mirrors
        hw = float(curve(d['w'], [L / 2])[0])
        for sx in (-1, 1):
            box(k, 'charcoal', *sorted((sx * (hw - 0.05), sx * (hw + 0.004))), d['ax'][0] + d['r'] + 0.08, d['ax'][1] - d['r'] - 0.08, curve(d['low'], [L / 2])[0] - 0.01, curve(d['low'], [L / 2])[0] + 0.12, 'b')
            zh = float(curve(d['hood'], [0.2])[0])
            v = [(sx * 0.44, 0.03, zh - 0.14), (sx * 0.8, 0.17, zh - 0.13), (sx * 0.83, 0.3, zh - 0.05), (sx * 0.78, 0.17, zh - 0.05), (sx * 0.44, 0.045, zh - 0.07)]
            k.add('lens_car', [V(*p) + V(sx * 0.012, -0.03, 0) for p in v], [(0, 1, 2, 3, 4)] if sx > 0 else [(4, 3, 2, 1, 0)], None, 60, out=None)
            zt = float(curve(d['hood'], [L - 0.3])[0])
            v = [(sx * 0.36, L - 0.02, zt - 0.2), (sx * 0.76, L - 0.1, zt - 0.2), (sx * 0.85, L - 0.36, zt - 0.17), (sx * 0.8, L - 0.12, zt - 0.1), (sx * 0.36, L - 0.03, zt - 0.12)]
            k.add('red_lens', [V(*p) + V(sx * 0.014, 0.035, 0) for p in v], [(4, 3, 2, 1, 0)] if sx > 0 else [(0, 1, 2, 3, 4)], None, 60, out=None)
            xm = cx0 + 0.52
            k.rbox(paint, (sx * (d['base'] + 0.13), xm, float(curve(d['hood'], [xm])[0]) + 0.09), (0.2, 0.1, 0.13), 0.04, 2)
        zl = float(curve(d['low'], [0.02])[0])
        k.rbox('charcoal', (0, 0.0, zl + 0.2), (1.0, 0.06, 0.2), 0.02, 1)
        k.rbox('charcoal', (0, 0.01, zl + 0.03), (1.25, 0.08, 0.1), 0.02, 1)
        k.rbox('plate', (0, -0.035, zl + 0.13), (0.5, 0.012, 0.11), 0.004, 1)
        k.rbox('plate', (0, L + 0.012, float(curve(d['low'], [L])[0]) + 0.12), (0.5, 0.012, 0.11), 0.004, 1)
        k.rbox('charcoal', (0, L - 0.04, float(curve(d['low'], [L])[0]) + 0.02), (1.25, 0.1, 0.1), 0.02, 1)


KINDS = dict(car_a=('suv', 'car_white'), car_b=('saloon', 'car_grey'), car_c=('hatch', 'car_blue'), car_d=('suv', 'car_black'), car_e=('saloon', 'car_silver'), car_f=('hatch', 'car_red'))
