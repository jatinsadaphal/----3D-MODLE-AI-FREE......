# blender -b --factory-startup --python blender/run.py -- view <bike> <out.png> [side|front|rear|left|close] [samples]
import math
import os
import sys

import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bikes  # noqa: E402
import kit  # noqa: E402
import mats  # noqa: E402
from mathutils import Vector  # noqa: E402

args = sys.argv[sys.argv.index('--') + 1 :]


def studio(scene, cam_at, look_at, lens=60, ortho=None, size=(1280, 820)):
    w = bpy.data.worlds.new('w')
    scene.world = w
    w.use_nodes = True
    w.node_tree.nodes['Background'].inputs[0].default_value = (0.55, 0.57, 0.6, 1)
    w.node_tree.nodes['Background'].inputs[1].default_value = 0.35

    def area(at, to, sx, sy, power, col=(1, 1, 1)):
        d = bpy.data.lights.new('a', 'AREA')
        d.shape = 'RECTANGLE'
        d.size, d.size_y, d.energy, d.color = sx, sy, power, col
        o = bpy.data.objects.new('a', d)
        o.location = at
        o.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        scene.collection.objects.link(o)

    area((0, 0, 3.4), (0, 0, 0.5), 1.2, 4.2, 120)
    area((3.6, 1.4, 1.8), (0, 0, 0.6), 2.2, 1.4, 90, (1, 0.94, 0.86))
    area((3.0, -2.6, 1.2), (0, 0, 0.5), 0.5, 2.2, 45)
    area((-3.4, 0.6, 2.0), (0, 0, 0.6), 2.4, 1.2, 60, (0.86, 0.92, 1))
    me = bpy.data.meshes.new('floor')
    me.from_pydata([(-9, -9, 0), (9, -9, 0), (9, 9, 0), (-9, 9, 0)], [], [(0, 1, 2, 3)])
    fl = bpy.data.objects.new('floor', me)
    m = bpy.data.materials.new('floor')
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (0.23, 0.235, 0.24, 1)
    b.inputs['Roughness'].default_value = 0.5
    me.materials.append(m)
    scene.collection.objects.link(fl)
    c = bpy.data.cameras.new('c')
    if ortho:
        c.type = 'ORTHO'
        c.ortho_scale = ortho
    c.lens = lens
    o = bpy.data.objects.new('c', c)
    o.location = cam_at
    o.rotation_euler = (Vector(look_at) - Vector(cam_at)).to_track_quat('-Z', 'Y').to_euler()
    scene.collection.objects.link(o)
    scene.camera = o
    scene.render.resolution_x, scene.render.resolution_y = size
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.exposure = 0.4


VIEWS = {
    'side': ((6, 0.0, 0.64), (0, 0.0, 0.64), 60, 2.25),
    'left': ((-6, 0.0, 0.64), (0, 0.0, 0.64), 60, 2.25),
    'front': ((2.5, 3.1, 1.25), (0, 0.05, 0.52), 62, None),
    'rear': ((2.4, -3.2, 1.35), (0, -0.05, 0.52), 62, None),
    'lfront': ((-2.6, 3.0, 1.15), (0, 0.05, 0.52), 62, None),
    'nose': ((0.0, 5, 0.75), (0, 0, 0.64), 85, None),
    'engine': ((1.5, 0.75, 0.75), (0.02, 0.0, 0.46), 70, None),
    'head': ((1.05, 1.45, 1.3), (0.02, 0.45, 0.92), 60, None),
    'tail': ((1.5, -1.5, 1.2), (0.02, -0.4, 0.66), 60, None),
}

if args[0] == 'cut':
    # side views on nothing, for the prints and screens: cut <folder> <bike,bike>
    for name in args[2].split(','):
        kit.reset()
        mats._made.clear()
        sc = bpy.context.scene
        k = kit.Kit()
        bikes.ALL[name](k)
        k.build(name, mats.blender)
        studio(sc, *VIEWS['side'], size=(1500, 960))
        bpy.data.objects.remove(bpy.data.objects['floor'])
        kit.use_gpu(sc, 40)
        sc.render.film_transparent = True
        sc.render.image_settings.color_mode = 'RGBA'
        sc.render.filepath = os.path.join(os.path.abspath(args[1]), f'cut_{name}.png')
        bpy.ops.render.render(write_still=True)

if args[0] == 'view':
    kit.reset()
    sc = bpy.context.scene
    k = kit.Kit()
    bikes.ALL[args[1]](k)
    k.build(args[1], mats.blender)
    n = k.count()
    print('TRIANGLES', args[1], n, {m: sum(len(f) - 2 for _, F, _, _ in p for f in F) for m, p in k.parts.items()})
    views = args[3].split(',')
    studio(sc, *VIEWS[views[0]])
    kit.use_gpu(sc, int(args[4]) if len(args) > 4 else 40)
    for v in views:
        at, to, lens, ortho = VIEWS[v]
        c = sc.camera
        c.location = at
        c.rotation_euler = (Vector(to) - Vector(at)).to_track_quat('-Z', 'Y').to_euler()
        c.data.lens = lens
        c.data.type = 'ORTHO' if ortho else 'PERSP'
        if ortho:
            c.data.ortho_scale = ortho
        sc.render.filepath = args[2].replace('.png', f'_{v}.png')
        bpy.ops.render.render(write_still=True)
