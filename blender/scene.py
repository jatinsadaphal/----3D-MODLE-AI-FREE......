# The whole showroom as a Blender scene.
# blender -b --factory-startup --python blender/scene.py -- view <out.png> <camera,camera> [samples] [width]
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

VARIANT = ('classic_a', 'classic_guard', 'classic_tank', 'classic_panel', 'bullet_a', 'bullet_tank', 'bullet_panel', 'hunter_tank', 'interceptor_tank')


def lay(name):
    d = mats.EVERY[name]
    return (*d['lay'], d.get('turn', False)) if d.get('lay') else None


def collection(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def place_bikes(coll):
    """Every model is built once and linked to its places."""
    made = {}
    out = []
    for b in hall.INFO['bikes']:
        if b['model'] not in made:
            k = kit.Kit()
            bikes.ALL[b['model']](k)
            tmp = bpy.data.collections.new('m_' + b['model'])
            made[b['model']] = k.build(b['model'], mats.blender, tmp)
        M = Matrix.Translation((b['x'], -b['z'], b['y'])) @ Matrix.Rotation(b['ry'], 4, 'Z')
        for src in made[b['model']]:
            o = bpy.data.objects.new(f"{b['id']}_{src.name}", src.data)
            o.matrix_world = M
            coll.objects.link(o)
            n = src.data.materials[0].name
            if b['paint'] == 'b' and n in VARIANT:
                o.material_slots[0].link = 'OBJECT'
                o.material_slots[0].material = mats.blender(n + '_b')
            out.append(o)
    return out


def light_up(coll, gain=1.0):
    for i, L in enumerate(hall.LIGHTS):
        d = bpy.data.lights.new(f'L{i}', L['kind'])
        d.energy = L['power'] * gain
        d.color = L['col']
        if L['kind'] == 'SPOT':
            d.spot_size = math.radians(L['angle'])
            d.spot_blend = L['blend']
            d.shadow_soft_size = L['size']
        elif L['kind'] == 'POINT':
            d.shadow_soft_size = L['size']
        else:
            d.shape = 'RECTANGLE'
            d.size = L['size']
            d.size_y = L['size_y'] or L['size']
        o = bpy.data.objects.new(f'L{i}', d)
        o.location = L['at']
        if L['to'] is not None:
            v = Vector(L['to']) - Vector(L['at'])
            # the long side of a strip lies along x (or along y when that is its long side)
            q = v.to_track_quat('-Z', 'Y')
            if L['kind'] == 'AREA':
                z = -v.normalized()
                x = Vector((1, 0, 0)) if abs(z.x) < 0.9 else Vector((0, 1, 0))
                y = z.cross(x).normalized()
                x = y.cross(z).normalized()
                q = Matrix((x, y, z)).transposed().to_quaternion()
            o.rotation_mode = 'QUATERNION'
            o.rotation_quaternion = q
        coll.objects.link(o)


def outside(coll):
    """Pavement, the canopy over the glass, and a plain sky."""
    def box(name, a, b, col):
        x0, y0, z0 = a
        x1, y1, z1 = b
        me = bpy.data.meshes.new(name)
        v = [(x, y, z) for x in (x0, x1) for y in (y0, y1) for z in (z0, z1)]
        me.from_pydata(v, [], [(0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)])
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*col, 1)
        m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.9
        me.materials.append(m)
        coll.objects.link(bpy.data.objects.new(name, me))

    box('street', (-60, -60, -1.7), (80, -11.9, -1.6), (0.2, 0.19, 0.18))
    box('plinth', (-13, -11.9, -1.6), (28.5, 0.4, -0.02), (0.35, 0.34, 0.32))
    box('canopy', (-13.5, -12.46, 6.46), (28.6, 0.4, 8.2), (0.12, 0.13, 0.15))
    for x in (-9.4, -3.6, 2.4, 8.4, 14.6):
        box('pier', (x - 0.4, -11.14, 0), (x + 0.4, -11.02, 6.45), (0.8, 0.79, 0.76))
    for i in range(18):
        x = -11.9 + i * 2.3
        box('bar', (x - 0.02, -11.105, 0), (x + 0.02, -11.055, 6.45), (0.03, 0.03, 0.035))


def sky(strength=1.0, col=(0.62, 0.72, 0.9)):
    w = bpy.data.worlds.new('w')
    bpy.context.scene.world = w
    w.use_nodes = True
    b = w.node_tree.nodes['Background']
    b.inputs[0].default_value = (*col, 1)
    b.inputs[1].default_value = strength
    return b


CAMS = {
    'entrance': ((1.9, -10.2, 1.62), (-1.2, -2.5, 1.55), 20),
    'row': ((2.3, -7.35, 1.62), (14, -7.0, 1.25), 21),
    'reception': ((-2.9, -5.9, 1.62), (-0.3, -0.6, 1.7), 22),
    'lounge': ((-4.7, -6.6, 1.62), (-9.2, -1.6, 1.35), 20),
    'consult': ((3.4, -4.35, 1.62), (6.6, -0.8, 1.4), 20),
    'gear': ((9.2, -4.6, 1.62), (13.6, -0.6, 1.45), 21),
    'delivery': ((20.4, -8.6, 1.62), (24.6, -3.6, 1.35), 21),
    'back': ((19.3, -7.2, 1.62), (4, -6.2, 1.5), 21),
    'street': ((4.0, -24.0, 1.4), (7.5, -5.0, 2.4), 26),
    'high': ((-10.8, -10.2, 4.0), (6, -3.5, 1.0), 19),
}


def make(with_bikes=True):
    kit.reset()
    sc = bpy.context.scene
    kits = hall.build()
    obs = {}
    for n, k in kits.items():
        obs[n] = k.build(n, mats.blender, collection(n), lay)
        print('TRIANGLES', n, k.count())
    light_up(collection('lights'))
    outside(collection('outside'))
    if with_bikes:
        obs['bikes'] = place_bikes(collection('bikes'))
    return sc, obs


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1 :]
    if args[0] == 'view':
        sc, obs = make()
        sky(0.25)
        kit.use_gpu(sc, int(args[3]) if len(args) > 3 else 48)
        w = int(args[4]) if len(args) > 4 else 1000
        sc.render.resolution_x, sc.render.resolution_y = w, int(w * 0.6)
        sc.cycles.max_bounces = 6
        sc.cycles.sample_clamp_indirect = 6
        sc.view_settings.view_transform = 'AgX'
        sc.view_settings.exposure = 0.6
        c = bpy.data.cameras.new('c')
        o = bpy.data.objects.new('c', c)
        sc.collection.objects.link(o)
        sc.camera = o
        c.clip_start = 0.05
        for n in args[2].split(','):
            at, to, lens = CAMS[n]
            o.location = at
            o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
            c.lens = lens
            sc.render.filepath = args[1].replace('.png', f'_{n}.png')
            bpy.ops.render.render(write_still=True)
        print('LAMPS', len(hall.LIGHTS), 'BLOCKS', len(hall.INFO['blocks']))
