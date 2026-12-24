# Works out the light once, here, so the page only has to show it.
# blender -b --factory-startup --python blender/bake.py -- hall [quick]     walls, furniture, light maps, plan.json
# blender -b --factory-startup --python blender/bake.py -- probe [quick]    what chrome and the floor reflect
# blender -b --factory-startup --python blender/bake.py -- bikes a,b,c      the motorcycles, full and light
#
# Classes of surface, one draw call each on the page:
#   solid, coat, leather, leaf   colour and share of light at every corner, roughness and metal in the first texture layer
#   anything with a picture      its own picture, tiled
# COLOR_0 = square root of the colour, alpha = open sky share (motorcycles); COLOR_1 = square root of lamp light, alpha = daylight.
import json
import math
import os
import sys

import bpy
import numpy as np
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bikes  # noqa: E402
import hall  # noqa: E402
import kit  # noqa: E402
import mats  # noqa: E402
import scene  # noqa: E402

OUT = os.path.join(HERE, 'out')
RAW = os.path.join(OUT, 'raw')
WEB = os.path.join(os.path.dirname(HERE), 'public', 'models', 'showroom')
for d in (RAW, WEB):
    os.makedirs(d, exist_ok=True)

GLOW = ('led', 'led_spot', 'bulb', 'sign_lit', 'sign_warm', 'shade_in', 'lens_lit', 'glow_warm', 'glow_soft', 'glow_logo')
GLASS = ('partition', 'door_glass', 'glass', 'glass_shop', 'glass_rail')
LEAF = ('leaf', 'blade', 'blade_dark', 'blade_grey', 'bloom', 'canvas')
OWN = {'glass_tower': 'sheen', 'glass_dark': 'pane'}  # the leaning mirror glass and the windows of the office block
PAINT = ('classic_a', 'bullet_a')
GUARD = ('classic_guard',)


def klass(m):
    d = mats.EVERY[m]
    if m in GLOW:
        return 'glow'
    if m in GLASS:
        return 'glass'
    if m in PAINT:
        return 'paint'
    if m in GUARD:
        return 'guard'
    if m == 'smoke':
        return 'smoke'
    if m.startswith('leather') or m in ('jacket_black', 'jacket_brown'):
        return 'leather'
    if m in LEAF:
        return 'leaf'
    if m in OWN:
        return OWN[m]
    if m == 'stone_top':
        return 'tops'
    if d.get('tex'):
        return m
    return 'coat' if d.get('coat') else 'solid'


def attr(me, name, value=None, kind='FLOAT_COLOR'):
    a = me.color_attributes.get(name) or me.color_attributes.new(name, kind, 'POINT')
    if value is not None:
        v = np.empty((len(me.vertices), 4), 'f4')
        v[:] = value
        a.data.foreach_set('color', v.ravel())
    return a


def read(me, name):
    v = np.empty(len(me.vertices) * 4, 'f4')
    me.color_attributes[name].data.foreach_get('color', v)
    return v.reshape(-1, 4)


def write(me, name, v):
    me.color_attributes[name].data.foreach_set('color', np.asarray(v, 'f4').ravel())


def classify(obs, prefix):
    """Mark every corner with its colour and finish, then join what can be drawn together."""
    groups = {}
    for o in obs:
        m = o.data.materials[0].name
        d = mats.EVERY[m]
        c = klass(m)
        col = np.sqrt(np.clip(mats.hexa(d['col']), 0, 1))
        if c == 'glow':
            col = np.sqrt(np.clip(np.array(mats.hexa(d['col'])) * d['glow'] / 12, 0, 1))
        attr(o.data, 'Col', (*col, 1.0))
        if not d.get('tex') or c in ('leather',):
            uv = o.data.uv_layers['UVMap']
            if c != 'leather':
                n = len(o.data.loops)
                uv.data.foreach_set('uv', np.tile(np.array([d['rough'], d['metal']], 'f4'), n))
        groups.setdefault(c, []).append(o)
    out = {}
    for c, os_ in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for o in os_:
            o.select_set(True)
            o.data.materials.clear()
        bpy.context.view_layer.objects.active = os_[0]
        if len(os_) > 1:
            bpy.ops.object.join()
        o = bpy.context.view_layer.objects.active
        o.name = o.data.name = f'{prefix}_{c}'
        o.data.color_attributes.active_color_index = 0
        o.data.color_attributes.render_color_index = 0
        out[c] = o
    return out


def simple(c, source=None):
    """A plain stand-in for the light sums: matt colour, clear glass, or a lamp."""
    mt = bpy.data.materials.new('b_' + c)
    mt.use_nodes = True
    nt = mt.node_tree
    nt.nodes.clear()
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    if c in ('glass', 'smoke'):
        s = nt.nodes.new('ShaderNodeBsdfTransparent')
        if c == 'smoke':
            s.inputs[0].default_value = (0.5, 0.5, 0.52, 1)
        nt.links.new(s.outputs[0], out.inputs[0])
        return mt
    a = nt.nodes.new('ShaderNodeAttribute')
    a.attribute_name = 'Col'
    sq = nt.nodes.new('ShaderNodeVectorMath')
    sq.operation = 'MULTIPLY'
    nt.links.new(a.outputs['Color'], sq.inputs[0])
    nt.links.new(a.outputs['Color'], sq.inputs[1])
    col = sq.outputs[0]
    d = mats.EVERY.get(c, {})
    f = os.path.join(OUT, 'tex', f"{d.get('tex')}.png")
    if d.get('tex') and c != 'leather' and os.path.exists(f):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = bpy.data.images.load(f, check_existing=True)
        uv = nt.nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'UVMap'
        nt.links.new(uv.outputs[0], t.inputs[0])
        nt.links.new(t.outputs[0], sq.inputs[0])
        sq.inputs[1].default_value = mats.hexa(d['col'])
        for L in list(nt.links):
            if L.to_socket == sq.inputs[1]:
                nt.links.remove(L)
    if c == 'glow' or d.get('glow') and d.get('tex'):
        s = nt.nodes.new('ShaderNodeEmission')
        s.inputs[1].default_value = 12 if c == 'glow' else d['glow'] * 0.7
        nt.links.new(col, s.inputs[0])
    else:
        s = nt.nodes.new('ShaderNodeBsdfDiffuse')
        nt.links.new(col, s.inputs[0])
    nt.links.new(s.outputs[0], out.inputs[0])
    return mt


def shade(objs):
    done = {}
    for c, o in objs.items():
        done[c] = simple(c)
        o.data.materials.clear()
        o.data.materials.append(done[c])
        o.data.polygons.foreach_set('material_index', np.zeros(len(o.data.polygons), 'i4'))
    return done


def pick(objs):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def lay_out(shell, dim, margin):
    """One light map for everything that does not move."""
    objs = list(shell.values()) + list(dim.values())
    for o in objs:
        L = o.data.uv_layers.new(name='LM')
        o.data.uv_layers.active = L
    for group, scale in ((list(shell.values()), 1.0), (list(dim.values()), 0.42)):
        pick(group)
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
        bpy.ops.object.mode_set(mode='OBJECT')
        # same number of points per metre everywhere, fewer for the dark ceiling
        for o in group:
            me = o.data
            uv = np.empty(len(me.loops) * 2, 'f4')
            me.uv_layers['LM'].data.foreach_get('uv', uv)
            uv = uv.reshape(-1, 2)
            vi = np.empty(len(me.loops), 'i4')
            me.loops.foreach_get('vertex_index', vi)
            co = np.empty(len(me.vertices) * 3, 'f4')
            me.vertices.foreach_get('co', co)
            co = co.reshape(-1, 3)
            ls = np.empty(len(me.polygons), 'i4')
            me.polygons.foreach_get('loop_start', ls)
            a, b, c = ls, ls + 1, ls + 2
            A3 = np.linalg.norm(np.cross(co[vi[b]] - co[vi[a]], co[vi[c]] - co[vi[a]]), axis=1)
            u, v = uv[b] - uv[a], uv[c] - uv[a]
            A2 = np.abs(u[:, 0] * v[:, 1] - u[:, 1] * v[:, 0])
            k = math.sqrt(A3.sum() / max(A2.sum(), 1e-12)) * scale / 60
            me.uv_layers['LM'].data.foreach_set('uv', (uv * k).ravel())
    pick(objs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=margin, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')
    return objs


def bake_image(objs, stand_in, size, name, samples):
    im = bpy.data.images.new(name, size, size, alpha=False, float_buffer=True)
    im.colorspace_settings.name = 'Non-Color'
    for m in stand_in:
        n = m.node_tree.nodes.new('ShaderNodeTexImage')
        n.image = im
        uv = m.node_tree.nodes.new('ShaderNodeUVMap')
        uv.uv_map = 'LM'
        m.node_tree.links.new(uv.outputs[0], n.inputs[0])
        m.node_tree.nodes.active = n
    sc = bpy.context.scene
    sc.cycles.samples = samples
    for i, o in enumerate(objs):
        pick([o])
        o.data.uv_layers.active = o.data.uv_layers['LM']
        bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, margin=6, margin_type='EXTEND', use_clear=i == 0, target='IMAGE_TEXTURES', save_mode='INTERNAL', uv_layer='LM')
        print('BAKED', name, o.name, flush=True)
    a = np.empty(size * size * 4, 'f4')
    im.pixels.foreach_get(a)
    np.save(os.path.join(RAW, name + '.npy'), a.reshape(size, size, 4)[..., :3])
    bpy.data.images.remove(im)


def bake_corners(objs, name, samples):
    sc = bpy.context.scene
    sc.cycles.samples = samples
    for o in objs:
        attr(o.data, name, (0, 0, 0, 1))
        i = o.data.color_attributes.find(name)
        o.data.color_attributes.active_color_index = i
        o.data.color_attributes.render_color_index = i
        pick([o])
        if name == 'AO':
            bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        else:
            bpy.ops.object.bake(type='DIFFUSE', pass_filter={'DIRECT', 'INDIRECT'}, target='VERTEX_COLORS')
        print('BAKED', name, o.name, flush=True)


def settle(o, name, rounds=1):
    """Light at the corners, smoothed a little between neighbours to take the grain out."""
    me = o.data
    v = read(me, name)
    e = np.empty(len(me.edges) * 2, 'i4')
    me.edges.foreach_get('vertices', e)
    e = e.reshape(-1, 2)
    for _ in range(rounds):
        s, n = v.copy(), np.ones(len(v))
        np.add.at(s, e[:, 0], v[e[:, 1]])
        np.add.at(s, e[:, 1], v[e[:, 0]])
        np.add.at(n, e[:, 0], 1)
        np.add.at(n, e[:, 1], 1)
        v = v * 0.4 + 0.6 * s / n[:, None]
    write(me, name, v)
    return v


def export(path, objs, pos=14, extra=None):
    pick(objs)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        use_selection=True,
        export_apply=True,
        export_materials='EXPORT',
        export_vertex_color='NAME',
        export_vertex_color_name='Col',
        export_all_vertex_colors=True,
        export_active_vertex_color_when_no_material=True,
        export_normals=True,
        export_tangents=False,
        export_texcoords=True,
        export_animations=False,
        export_skins=False,
        export_morph=False,
        export_cameras=False,
        export_lights=False,
        export_yup=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=7,
        export_draco_position_quantization=pos,
        export_draco_normal_quantization=9,
        export_draco_texcoord_quantization=14,
        export_draco_color_quantization=10,
        export_draco_generic_quantization=12,
    )
    print('WROTE', os.path.basename(path), round(os.path.getsize(path) / 1024), 'KB', flush=True)


def plain(objs):
    """Materials for the file: only their names matter."""
    for c, o in objs.items():
        m = bpy.data.materials.get('x_' + c) or bpy.data.materials.new('x_' + c)
        o.data.materials.clear()
        o.data.materials.append(m)


def drop(o, keep):
    """Leave only the named colour layers, in order."""
    for a in list(o.data.color_attributes):
        if a.name not in keep:
            o.data.color_attributes.remove(o.data.color_attributes[a.name])


def lamps(on):
    for o in bpy.data.objects:
        if o.type == 'LIGHT':
            o.hide_render = not on


# ================================================================
def do_hall(quick):
    sc, obs = scene.make(True)  # the hall as it was; bake_tower.py has the one that stands in the building
    kit.use_gpu(sc, 64)
    sc.cycles.max_bounces = 5
    sc.cycles.diffuse_bounces = 4
    sc.cycles.sample_clamp_indirect = 8
    sky = scene.sky(0.0, (1, 1, 1))
    G = {n: classify(obs[n], n) for n in ('shell', 'dim', 'props', 'glow')}
    for g in G.values():
        shade(g)
    # motorcycles only stand in the way of the light here
    for o in obs['bikes']:
        for s in o.material_slots:
            s.link = 'OBJECT'
            d = mats.EVERY[(s.material.name if s.material else 'steel').replace('.001', '')]
            key = 'clear' if d.get('glass') else 'dark'
            m = bpy.data.materials.get('bk_' + key)
            if not m:
                m = bpy.data.materials.new('bk_' + key)
                m.use_nodes = True
                nt = m.node_tree
                nt.nodes.clear()
                out = nt.nodes.new('ShaderNodeOutputMaterial')
                b = nt.nodes.new('ShaderNodeBsdfTransparent' if key == 'clear' else 'ShaderNodeBsdfDiffuse')
                if key == 'dark':
                    b.inputs[0].default_value = (0.12, 0.12, 0.12, 1)
                nt.links.new(b.outputs[0], out.inputs[0])
            s.material = m
    size = 1024 if quick else 4096
    objs = lay_out(G['shell'], G['dim'], 0.0016 if quick else 0.0009)
    use = [o.data.materials[0] for o in objs]
    print('LAID OUT', flush=True)
    bake_image(objs, use, size, 'lamp', 32 if quick else 200)
    props = list(G['props'].values())
    bake_corners(props, 'Lamp', 64 if quick else 700)
    lamps(False)
    G['glow'].get('glow') and setattr(G['glow']['glow'], 'hide_render', True)
    for c in ('screen_a', 'screen_b', 'screen_c'):
        if c in G['glow']:
            G['glow'][c].hide_render = True
    sky.inputs[1].default_value = 1.0
    bake_image(objs, use, size // 2, 'day', 32 if quick else 260)
    bake_corners(props, 'Day', 64 if quick else 700)
    # one layer for both: lamps in colour, daylight beside it
    info = {}
    L = np.concatenate([settle(o, 'Lamp')[:, :3] for o in props])
    D = np.concatenate([settle(o, 'Day')[:, :3] for o in props])
    info['cornerLamp'] = min(float(np.percentile(L.max(1), 99.7)), 3.0)
    info['cornerDay'] = float(np.percentile(D.mean(1), 99.7))
    for o in props:
        a, b = read(o.data, 'Lamp'), read(o.data, 'Day')
        v = np.empty_like(a)
        v[:, :3] = np.sqrt(np.clip(a[:, :3] / info['cornerLamp'], 0, 1))
        v[:, 3] = np.sqrt(np.clip(b[:, :3].mean(1) / info['cornerDay'], 0, 1))
        attr(o.data, 'Light', (0, 0, 0, 1))
        write(o.data, 'Light', v)
    np.save(os.path.join(RAW, 'corner_scale.npy'), np.array([info['cornerLamp'], info['cornerDay']]))
    json.dump(info, open(os.path.join(RAW, 'scales.json'), 'w'))
    for n, g in G.items():
        plain(g)
        for o in g.values():
            drop(o, ('Col', 'Light') if n == 'props' else ('Col',))
    fixed = [o for n in ('shell', 'dim', 'glow') for o in G[n].values()]
    export(os.path.join(WEB, 'hall.glb'), fixed, 15)
    export(os.path.join(WEB, 'props.glb'), props, 14)
    for o in props:
        m = o.modifiers.new('d', 'DECIMATE')
        m.ratio = 0.36
    export(os.path.join(WEB, 'props-lite.glb'), props, 13)
    json.dump(hall.INFO, open(os.path.join(RAW, 'plan.json'), 'w'), indent=1)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(RAW, 'hall.blend'), compress=True)


def do_probe(quick):
    """All that can be seen from the middle of the hall, once by lamp light and once by daylight."""
    sc, obs = scene.make(True)
    kit.use_gpu(sc, 64 if quick else 900)
    sky = scene.sky(0.0, (1, 1, 1))
    c = bpy.data.cameras.new('p')
    c.type = 'PANO'
    c.panorama_type = 'EQUIRECTANGULAR'
    o = bpy.data.objects.new('p', c)
    sc.collection.objects.link(o)
    sc.camera = o
    o.location = (7.4, -7.2, 1.35)
    o.rotation_euler = (math.radians(90), 0, 0)  # the middle of the picture looks at the back wall
    sc.render.resolution_x, sc.render.resolution_y = (256, 128) if quick else (1024, 512)
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.view_settings.view_transform = 'Raw' if 'Raw' in [v.identifier for v in type(sc.view_settings).bl_rna.properties['view_transform'].enum_items] else 'Standard'
    for name in ('lamp', 'day'):
        if name == 'day':
            lamps(False)
            for ob in obs['glow']:
                if mats.EVERY[ob.data.materials[0].name].get('glow'):
                    ob.hide_render = True
            sky.inputs[1].default_value = 1.0
        sc.render.filepath = os.path.join(RAW, f'probe_{name}.exr')
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(sc.render.filepath)
        a = np.empty(im.size[0] * im.size[1] * 4, 'f4')
        im.pixels.foreach_get(a)
        np.save(os.path.join(RAW, f'probe_{name}.npy'), a.reshape(im.size[1], im.size[0], 4)[..., :3])
        print('PROBE', name, float(a.max()), flush=True)


def do_bikes(names, quick):
    lite = {}
    for name in names:
        kit.reset()
        mats._made.clear()
        sc = bpy.context.scene
        kit.use_gpu(sc, 32)
        k = kit.Kit()
        bikes.ALL[name](k)
        g = classify(k.build(name, mats.blender), name)
        shade(g)
        me = bpy.data.meshes.new('floor')
        me.from_pydata([(-4, -4, 0), (4, -4, 0), (4, 4, 0), (-4, 4, 0)], [], [(0, 1, 2, 3)])
        fl = bpy.data.objects.new('floor', me)
        sc.collection.objects.link(fl)
        w = scene.sky(1.0, (1, 1, 1))
        sc.world.light_settings.distance = 0.55
        for c in ('glass', 'smoke'):
            if c in g:
                g[c].hide_render = True
        bake_corners([o for c, o in g.items() if c not in ('glass', 'smoke', 'glow')], 'AO', 48 if quick else 256)
        for c, o in g.items():
            v = read(o.data, 'Col')
            if 'AO' in o.data.color_attributes:
                a = settle(o, 'AO', 1)[:, 0]
                v[:, 3] = np.clip(a, 0, 1)
            else:
                v[:, 3] = 1
            write(o.data, 'Col', v)
            drop(o, ('Col',))
        bpy.data.objects.remove(fl)
        plain(g)
        for o in g.values():
            o.hide_render = False
        export(os.path.join(WEB, f'{name}.glb'), list(g.values()), 13)
        for tail, ratio, bits in (('-mid', 0.27, 12), ('-lite', 0.085, 11)):
            for c, o in g.items():
                for m in list(o.modifiers):
                    o.modifiers.remove(m)
                m = o.modifiers.new('d', 'DECIMATE')
                n = len(o.data.polygons)
                m.ratio = 1 if n < 60 or c in ('glow', 'glass', 'gauge', 'smoke') else min(1, ratio * (1.9 if c in ('tank', 'panel', 'paint', 'guard', 'coat') or '_tank' in c else 1))
            export(os.path.join(WEB, f'{name}{tail}.glb'), list(g.values()), bits)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1 :]
    quick = 'quick' in args
    if args[0] == 'hall':
        do_hall(quick)
    elif args[0] == 'probe':
        do_probe(quick)
    else:
        do_bikes(args[1].split(','), quick)
    print('DONE', args[0], flush=True)
