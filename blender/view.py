"""Pictures of the building model. blender -b --factory-startup --python blender/view.py -- <out folder> <time: day|dusk|night> <camera,camera> [w] [samples] [modules]
Cameras: f113, f121 ... are the film's own, solved from it, for checking the shape; the others are ours."""
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bikes  # noqa: E402
import hall  # noqa: E402
import kit  # noqa: E402
import mats  # noqa: E402
import tower  # noqa: E402
import tower_props  # noqa: E402

A = sys.argv[sys.argv.index('--') + 1 :]
OUT, TIME, CAMS = (A + ['', '', ''])[0], (A + ['', 'day'])[1], (A + ['', '', ''])[2].split(',')
W = int(A[3]) if len(A) > 3 else 1120
SPP = int(A[4]) if len(A) > 4 else 48
MODS = A[5].split(',') if len(A) > 5 and A[5] != 'all' else tower.ORDER

OURS = {
    'street': ((-4, -34, 3.2), (3, 0, 12.5), 34),
    'corner': ((52, -42, 16), (2, 22, 14), 32),
    'air': ((62, -22, 40), (2, 30, 14), 30),
    'court': ((19, 62, 4.0), (4, 38, 6.5), 22),
    'court2': ((9, 38.5, 3.9), (4, 60, 7.5), 20),
    'walk': ((1.4, 36, 3.9), (1.9, 60, 4.0), 22),
    'terrace': ((12.6, 26, 14.4), (3, 6, 15.2), 20),
    'lounge': ((15.0, 19.8, 19.9), (6, 11, 20), 20),
    'park': ((-6.3, 3, 0.65), (-5.6, 40, 0.4), 22),
    'pass': ((7.4, -2.6, 3.9), (6.6, 20, 4.5), 22),
    'roof': ((1.5, 24, 38.5), (-9, 4, 34.5), 24),
    'back': ((-60, 92, 34), (0, 40, 12), 32),
    'side': ((60, 45, 14), (0, 40, 14), 30),
    'h_in': ((2.2, -0.3, 3.9), (-4.6, 14.0, 3.7), 19),
    'h_desk': ((-3.0, 9.0, 3.9), (-3.8, 20.4, 3.8), 20),
    'h_lounge': ((-6.9, 6.4, 3.9), (-12.6, 1.6, 3.5), 19),
    'h_gear': ((-8.6, 5.6, 3.9), (-13.2, 11.6, 3.7), 19),
    'h_bay': ((-6.6, 12.6, 3.9), (-11.2, 19.6, 3.6), 20),
    'h_talk': ((0.4, 14.0, 3.9), (3.4, 20.6, 3.6), 20),
    'h_back': ((-2.0, 18.0, 3.9), (1.5, 0.0, 3.5), 19),
    'h_top': ((3.6, 20.2, 7.4), (-6.0, 6.0, 2.6), 17),
    'cars': ((-5.2, -13.5, 1.5), (-10.5, -6.5, 0.7), 26),
    'pave': ((-9.5, -9.5, 2.0), (-4, 6, 4.0), 24),
}


def lay(n):
    d = mats.EVERY[n]
    return (*d['lay'], d.get('turn', False)) if d.get('lay') else None


def place(sc, mods):
    """Furniture and plants, every kind built once and copied."""
    made = {}
    for m in mods.values():
        for t, x, y, z, *r in m.plants + m.sets:
            s, a = (r[0], r[1]) if t in tower_props.PLANTS else (1, r[0])
            if t not in made:
                tmp = bpy.data.collections.new('p_' + t)
                made[t] = tower_props.make(t).build(t, mats.blender, tmp, lay)
            M = Matrix.Translation((x, y, z)) @ Matrix.Rotation(a, 4, 'Z') @ Matrix.Scale(s, 4)
            for src in made[t]:
                o = bpy.data.objects.new(src.name, src.data)
                o.matrix_world = M
                sc.collection.objects.link(o)


def motorcycles(sc):
    made = {}
    out = []
    for b in hall.INFO['bikes']:
        if b['model'] not in made:
            k = kit.Kit()
            bikes.ALL[b['model']](k)
            tmp = bpy.data.collections.new('m_' + b['model'])
            made[b['model']] = k.build(b['model'], mats.blender, tmp)
        M = Matrix.Translation((b['x'], -b['z'], b['y'] + hall.UP)) @ Matrix.Rotation(b['ry'], 4, 'Z')
        for src in made[b['model']]:
            o = bpy.data.objects.new(f"{b['id']}_{src.name}", src.data)
            o.matrix_world = M
            sc.collection.objects.link(o)
            n = src.data.materials[0].name
            if b['paint'] == 'b' and n + '_b' in mats.EVERY:
                o.material_slots[0].link = 'OBJECT'
                o.material_slots[0].material = mats.blender(n + '_b')
            out.append(o)
    return out


def scene(names=None, showroom=True, with_bikes=True, sets=True):
    kit.reset()
    sc = bpy.context.scene
    mods = tower.build(names or MODS)
    tri = {}
    obs = {}
    for n, m in mods.items():
        c = bpy.data.collections.new(n)
        sc.collection.children.link(c)
        for tag, k in m.kits().items():
            if k.parts:
                obs[n, tag] = k.build(f'{n}{tag}', mats.blender, c, lay)
        tri[n] = (*(k.count() for k in m.kits().values()), len(m.plants), len(m.sets), len(m.lamps))
    print('TRIS', tri, flush=True)
    if showroom:
        c = bpy.data.collections.new('hall')
        sc.collection.children.link(c)
        for n, k in hall.build().items():
            obs['hall', n] = k.build(n, mats.blender, c, lay)
            print('HALL', n, k.count(), flush=True)
        if with_bikes:
            obs['bikes'] = motorcycles(sc)
    if sets:
        place(sc, mods)
    return sc, mods, obs


def lamps(sc, lights, gain):
    out = []
    for L in lights:
        d = bpy.data.lights.new('L', L['kind'])
        d.energy = L['power'] * gain
        d.color = L['col']
        if L['kind'] == 'SPOT':
            d.shadow_soft_size = L['size']
            d.spot_size = math.radians(L['angle'])
            d.spot_blend = L['blend']
        elif L['kind'] == 'POINT':
            d.shadow_soft_size = L['size']
        else:
            d.shape = 'RECTANGLE'
            d.size, d.size_y = L['size'], L['size_y'] or 0.04
        o = bpy.data.objects.new('L', d)
        at, to = Vector(L['at']), Vector(L['to'] or (L['at'][0], L['at'][1], L['at'][2] - 1))
        z = (at - to).normalized()
        x = Vector(L['along']).normalized() if L.get('along') else Vector((1, 0, 0))
        if abs(x.dot(z)) > 0.9:
            x = Vector((0, 1, 0)) if abs(z.y) < 0.9 else Vector((0, 0, 1))
        y = z.cross(x).normalized()
        x = y.cross(z).normalized()
        o.matrix_world = Matrix(((x.x, y.x, z.x, at.x), (x.y, y.y, z.y, at.y), (x.z, y.z, z.z, at.z), (0, 0, 0, 1)))
        sc.collection.objects.link(o)
        out.append(o)
    return out


def every_lamp(mods):
    return [L for m in mods.values() for L in m.lamps] + hall.LIGHTS


def ground(sc):
    me = bpy.data.meshes.new('earth')
    me.from_pydata([(-600, -600, -0.06), (600, -600, -0.06), (600, -12.7, -0.06), (-600, -12.7, -0.06), (22.9, -12.7, -0.06), (600, 600, -0.06), (22.9, 600, -0.06), (-20.8, -12.7, -0.06), (-20.8, 600, -0.06), (-600, 600, -0.06), (22.9, 79, -0.06), (-20.8, 79, -0.06)], [], [(0, 1, 2, 3), (4, 2, 5, 6), (3, 7, 8, 9), (11, 10, 6, 8)])
    m = bpy.data.materials.new('earth')
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs[0].default_value = (0.07, 0.085, 0.045, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 1
    me.materials.append(m)
    sc.collection.objects.link(bpy.data.objects.new('earth', me))


def sky(sc):
    w = bpy.data.worlds.new('w')
    sc.world = w
    w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes['Background']
    tc, sp, ramp = nt.nodes.new('ShaderNodeTexCoord'), nt.nodes.new('ShaderNodeSeparateXYZ'), nt.nodes.new('ShaderNodeValToRGB')
    nt.links.new(tc.outputs['Generated'], sp.inputs[0])
    nt.links.new(sp.outputs['Z'], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], bg.inputs[0])
    C = {'day': [(0.0, (0.62, 0.72, 0.82)), (0.12, (0.42, 0.58, 0.8)), (0.6, (0.12, 0.27, 0.56))], 'dusk': [(0.0, (0.55, 0.4, 0.33)), (0.1, (0.3, 0.3, 0.42)), (0.6, (0.05, 0.08, 0.2))], 'night': [(0.0, (0.035, 0.04, 0.06)), (0.2, (0.014, 0.02, 0.045)), (0.7, (0.005, 0.008, 0.02))]}[TIME]
    e = ramp.color_ramp.elements
    e[0].position, e[0].color = C[0][0], (*C[0][1], 1)
    e[1].position, e[1].color = C[2][0], (*C[2][1], 1)
    x = e.new(C[1][0])
    x.color = (*C[1][1], 1)
    bg.inputs[1].default_value = 1.0
    if TIME != 'night':
        d = bpy.data.lights.new('sun', 'SUN')
        d.energy, d.color, d.angle = (4.2, (1, 0.93, 0.82), 0.01) if TIME == 'day' else (0.5, (1, 0.6, 0.36), 0.03)
        o = bpy.data.objects.new('sun', d)
        o.rotation_euler = Vector((0.75, -0.62, 0.72) if TIME == 'day' else (0.9, -0.5, 0.12)).to_track_quat('Z', 'Y').to_euler()
        sc.collection.objects.link(o)


def camera(sc, name):
    c = bpy.data.cameras.new(name)
    o = bpy.data.objects.new(name, c)
    sc.collection.objects.link(o)
    c.clip_start, c.clip_end = 0.1, 2000
    if name in OURS:
        p, t, lens = OURS[name]
        o.location = p
        o.rotation_euler = (Vector(t) - Vector(p)).to_track_quat('-Z', 'Y').to_euler()
        c.lens = lens
    else:
        v = json.load(open(os.path.join(HERE, 'film_solve.json')))['cams'][name]
        x, y, z, yaw, pit, rol, lf = v
        F = np.array([math.cos(yaw) * math.cos(pit), math.sin(pit), math.sin(yaw) * math.cos(pit)])
        Rr = np.array([-math.sin(yaw), 0, math.cos(yaw)])
        U = np.cross(Rr, F)
        q = lambda a: np.array([a[2], a[0], a[1]])
        f, r, u = q(F), q(Rr), q(U)
        M = np.eye(4)
        M[:3, 0], M[:3, 1], M[:3, 2], M[:3, 3] = r, u, -f, (z - 14.5, x, y + 0.8)
        o.matrix_world = Matrix(M.tolist())
        c.lens = math.exp(lf) / 1120 * 36
    sc.camera = o


if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    sc, mods, obs = scene()
    lamps(sc, every_lamp(mods), {'day': 0.5, 'dusk': 1.0, 'night': 1.0}[TIME])
    ground(sc)
    sky(sc)
    kit.use_gpu(sc, SPP)
    sc.cycles.max_bounces = 6
    sc.cycles.sample_clamp_indirect = 6
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.exposure = {'day': 0.0, 'dusk': 1.1, 'night': 1.4}[TIME]
    sc.render.resolution_x, sc.render.resolution_y = W, W * 9 // 16
    sc.render.image_settings.file_format = 'PNG'
    for n in CAMS:
        camera(sc, n)
        sc.render.filepath = os.path.join(os.path.abspath(OUT), f'{n}_{TIME}.png')
        bpy.ops.render.render(write_still=True)
        print('SAVED', n, flush=True)
