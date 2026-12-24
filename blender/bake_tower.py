"""Light for the whole building and the showroom in it, worked out in one scene.
blender -b --factory-startup --python blender/bake_tower.py -- <job> [quick]
  tower   light maps and corner light of the building, building.glb, where every chair and plant stands and how much light it gets
  things  furniture, plants and cars, one file
  hall    the showroom: light maps, hall.glb, props.glb, plan.json
  probe   what shiny things in the showroom reflect
Then: py blender/finish.py tower | light | probe | tex | plan
"""
import json
import math
import os
import sys

import bpy
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import bake as B  # noqa: E402
import hall  # noqa: E402
import kit  # noqa: E402
import mats  # noqa: E402
import scene as S  # noqa: E402
import tower  # noqa: E402
import tower_props  # noqa: E402
import view  # noqa: E402

RAW = B.RAW
WEB = os.path.join(os.path.dirname(HERE), 'public', 'models', 'building')
os.makedirs(WEB, exist_ok=True)

# points per metre in the light map, against the ground floor = 1
FINE = dict(site=0.5, park=0.7, g=1.0, l1=0.95, l2=0.8, l3=0.95, o4=0.45, roof=0.55)
PLATES = [f'f{n}' for n in tower.OFFICE]
TALL = dict(lavender=0.5, yucca=2.0, palm=1.3, car_a=1.8, car_b=1.6, car_c=1.7, car_d=1.8, car_e=1.6, car_f=1.7, parasol=1.4, sofa=0.95, armchair=0.95, low_table=0.6, bench=0.6, bench_l=0.6)


def standin(o):
    """Motorcycles only stand in the way of the light here."""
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


def setup(quick):
    sc, mods, obs = view.scene(with_bikes=False, sets=False)
    kit.use_gpu(sc, 64)
    sc.cycles.max_bounces = 5
    sc.cycles.diffuse_bounces = 4
    sc.cycles.sample_clamp_indirect = 8
    sky = S.sky(0.0, (1, 1, 1))
    G = {}
    for (n, tag), o in obs.items():
        G[n, tag] = B.classify(o, f'{n}-{tag}' if n != 'hall' else tag)
        B.shade(G[n, tag])
    # thousands of copies slow every step above, so they come last
    for o in view.motorcycles(sc):
        standin(o)
    view.place(sc, mods)
    view.lamps(sc, view.every_lamp(mods), 1.0)
    view.ground(sc)
    print('SET UP', flush=True)
    return sc, mods, G, sky


def night(sky, G, on):
    """Lamps or daylight."""
    B.lamps(on)
    for g in G.values():
        for c, o in g.items():
            if c == 'glow' or c.startswith('screen'):
                o.hide_render = not on
    sky.inputs[1].default_value = 0.0 if on else 1.0


def arrange(items, margin):
    """One light map for all of them: items = [(object, points per metre)]."""
    for o, _ in items:
        o.data.uv_layers.active = o.data.uv_layers.new(name='LM')
    B.pick([o for o, _ in items])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.0, area_weight=0.0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    area = 0
    for o, scale in items:
        me = o.data
        n = len(me.loops)
        uv = np.empty(n * 2, 'f4')
        me.uv_layers['LM'].data.foreach_get('uv', uv)
        uv = uv.reshape(-1, 2)
        vi = np.empty(n, 'i4')
        me.loops.foreach_get('vertex_index', vi)
        co = np.empty(len(me.vertices) * 3, 'f4')
        me.vertices.foreach_get('co', co)
        co = co.reshape(-1, 3)
        A3 = A2 = 0.0
        for p in me.polygons:
            L = list(p.loop_indices)
            for i in range(1, len(L) - 1):
                a, b, c = L[0], L[i], L[i + 1]
                A3 += np.linalg.norm(np.cross(co[vi[b]] - co[vi[a]], co[vi[c]] - co[vi[a]]))
                u, v = uv[b] - uv[a], uv[c] - uv[a]
                A2 += abs(u[0] * v[1] - u[1] * v[0])
        me.uv_layers['LM'].data.foreach_set('uv', (uv * math.sqrt(A3 / max(A2, 1e-12)) * scale / 300).ravel())
        area += A3 / 2 * scale * scale
    B.pick([o for o, _ in items])
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.select_all(action='SELECT')
    bpy.ops.uv.pack_islands(rotate=True, rotate_method='AXIS_ALIGNED', scale=True, margin_method='FRACTION', margin=margin, shape_method='AABB')
    bpy.ops.object.mode_set(mode='OBJECT')
    print('LAID OUT', len(items), 'objects', round(area), 'weighted square metres', flush=True)


def together(objs, name):
    """One copy of them all, so the light is worked out in a single go; the originals step aside."""
    for i, o in enumerate(objs):
        for n, v in (('oid', np.full(len(o.data.vertices), i, 'i4')), ('vid', np.arange(len(o.data.vertices), dtype='i4'))):
            a = o.data.attributes.new(n, 'INT', 'POINT')
            a.data.foreach_set('value', v)
    B.pick(objs)
    bpy.ops.object.duplicate()
    dup = list(bpy.context.selected_objects)
    bpy.context.view_layer.objects.active = dup[0]
    bpy.ops.object.join()
    J = bpy.context.view_layer.objects.active
    J.name = name
    for o in objs:
        o.hide_render = True
        for n in ('oid', 'vid'):
            o.data.attributes.remove(o.data.attributes[n])
    return J


def hand_back(J, objs, name):
    """Corner light from the joined copy to where it belongs."""
    me = J.data
    n = len(me.vertices)
    oid, vid = np.empty(n, 'i4'), np.empty(n, 'i4')
    me.attributes['oid'].data.foreach_get('value', oid)
    me.attributes['vid'].data.foreach_get('value', vid)
    v = B.read(me, name)
    for i, o in enumerate(objs):
        k = oid == i
        w = np.zeros((len(o.data.vertices), 4), 'f4')
        w[vid[k]] = v[k]
        B.attr(o.data, name, (0, 0, 0, 1))
        B.write(o.data, name, w)


def sensors(mods):
    """A small box where every chair and plant stands, to measure the light there."""
    rows, v, f = [], [], []
    for n, m in mods.items():
        for t, x, y, z, *r in m.plants + m.sets:
            s, a = (r[0], r[1]) if t in tower_props.PLANTS else (1.0, r[0])
            rows.append((n, t, x, y, z, a, s))
            h, e = z + TALL.get(t, 0.98) * s, 0.07
            c = [(x + i * e, y + j * e, h + k * e) for k in (-1, 1) for i, j in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            for q in ((4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)):
                b = len(v)
                v += [c[i] for i in q]
                f.append((b, b + 1, b + 2, b + 3))
    me = bpy.data.meshes.new('sensors')
    me.from_pydata(v, [], f)
    o = bpy.data.objects.new('sensors', me)
    bpy.context.scene.collection.objects.link(o)
    for a in ('visible_camera', 'visible_diffuse', 'visible_glossy', 'visible_transmission', 'visible_volume_scatter', 'visible_shadow'):
        setattr(o, a, False)
    m = bpy.data.materials.new('sensor')
    me.materials.append(m)
    return o, rows


def feel(o, name):
    v = B.read(o.data, name)[:, :3].reshape(-1, 5, 4, 3).mean(2)
    return v[:, 0] * 0.36 + v[:, 1:].mean(1) * 0.64


def do_tower(quick):
    sc, mods, G, sky = setup(quick)
    baked = {k: g for k, g in G.items() if k[0] != 'hall' and k[0] not in PLATES}
    walls = [(o, FINE.get(n, 0.35) * (0.72 if tag == 'cs' else 1)) for (n, tag), g in baked.items() if tag in ('s', 'cs') for c, o in g.items()]
    arrange(walls, 0.0011 if quick else 0.00045)
    small = [o for (n, tag), g in baked.items() if tag in ('d', 'cd') for c, o in g.items()]
    W, D = together([o for o, _ in walls], 'WALLS'), together(small, 'SMALL')
    E, rows = sensors(mods)
    use = list({s.material.name: s.material for s in W.material_slots}.values())
    size = 1024 if quick else 4096
    night(sky, G, True)
    B.bake_image([W], use, size, 'tower_lamp', 16 if quick else 220)
    B.bake_corners([D, E], 'Lamp', 48 if quick else 600)
    night(sky, G, False)
    B.bake_image([W], use, size // 2, 'tower_day', 16 if quick else 260)
    B.bake_corners([D, E], 'Day', 48 if quick else 600)
    lamp, day = feel(E, 'Lamp'), feel(E, 'Day').mean(1)
    for n in ('Lamp', 'Day'):
        hand_back(D, small, n)
    L = np.concatenate([B.settle(o, 'Lamp')[:, :3] for o in small])
    Y = np.concatenate([B.settle(o, 'Day')[:, :3] for o in small])
    info = dict(cornerLamp=min(float(np.percentile(L.max(1), 99.7)), 3.0), cornerDay=float(np.percentile(Y.mean(1), 99.7)))
    for o in small:
        a, b = B.read(o.data, 'Lamp'), B.read(o.data, 'Day')
        v = np.empty_like(a)
        v[:, :3] = np.sqrt(np.clip(a[:, :3] / info['cornerLamp'], 0, 1))
        v[:, 3] = np.sqrt(np.clip(b[:, :3].mean(1) / info['cornerDay'], 0, 1))
        B.attr(o.data, 'Light', (0, 0, 0, 1))
        B.write(o.data, 'Light', v)
    json.dump(info, open(os.path.join(RAW, 'tower_scales.json'), 'w'))
    json.dump({n: m.caps for n, m in mods.items() if m.caps}, open(os.path.join(RAW, 'caps.json'), 'w'))
    things = {}
    for (n, t, x, y, z, a, s), l, d in zip(rows, lamp, day):
        things.setdefault(t, []).append([n, round(x, 2), round(z, 2), round(-y, 2), round(a, 2), round(s, 2), *(round(float(q), 3) for q in l), round(float(d), 3)])
    json.dump(things, open(os.path.join(RAW, 'things.json'), 'w'))
    for o in (W, D, E):
        bpy.data.objects.remove(o)
    out = []
    for (n, tag), g in G.items():
        if n == 'hall':
            continue
        B.plain(g)
        for o in g.values():
            o.hide_render = False
            B.drop(o, ('Col', 'Light') if tag in ('d', 'cd') and n not in PLATES else ('Col',))
            out.append(o)
    B.export(os.path.join(WEB, 'building.glb'), out, 15)


def do_things(quick):
    kit.reset()
    out = []
    for t in {**tower_props.SETS, **tower_props.PLANTS}:
        g = B.classify(tower_props.make(t).build(t, mats.blender, None, view.lay), t)
        B.plain(g)
        for o in g.values():
            B.drop(o, ('Col',))
            out.append(o)
        print('THING', t, sum(len(o.data.polygons) for o in g.values()), flush=True)
    B.export(os.path.join(WEB, 'things.glb'), out, 12)


def do_hall(quick):
    sc, mods, G, sky = setup(quick)
    H = {t: G['hall', t] for t in ('shell', 'dim', 'props', 'glow')}
    fixed = [(o, 1.0) for o in H['shell'].values()] + [(o, 0.42) for o in H['dim'].values()]
    arrange(fixed, 0.0016 if quick else 0.0009)
    props = list(H['props'].values())
    W, D = together([o for o, _ in fixed], 'WALLS'), together(props, 'SMALL')
    use = list({s.material.name: s.material for s in W.material_slots}.values())
    size = 1024 if quick else 4096
    night(sky, G, True)
    B.bake_image([W], use, size, 'lamp', 32 if quick else 200)
    B.bake_corners([D], 'Lamp', 64 if quick else 700)
    night(sky, G, False)
    B.bake_image([W], use, size // 2, 'day', 32 if quick else 260)
    B.bake_corners([D], 'Day', 64 if quick else 700)
    for n in ('Lamp', 'Day'):
        hand_back(D, props, n)
    info = {}
    L = np.concatenate([B.settle(o, 'Lamp')[:, :3] for o in props])
    Y = np.concatenate([B.settle(o, 'Day')[:, :3] for o in props])
    info['cornerLamp'] = min(float(np.percentile(L.max(1), 99.7)), 3.0)
    info['cornerDay'] = float(np.percentile(Y.mean(1), 99.7))
    for o in props:
        a, b = B.read(o.data, 'Lamp'), B.read(o.data, 'Day')
        v = np.empty_like(a)
        v[:, :3] = np.sqrt(np.clip(a[:, :3] / info['cornerLamp'], 0, 1))
        v[:, 3] = np.sqrt(np.clip(b[:, :3].mean(1) / info['cornerDay'], 0, 1))
        B.attr(o.data, 'Light', (0, 0, 0, 1))
        B.write(o.data, 'Light', v)
    old = json.load(open(os.path.join(RAW, 'scales.json'))) if os.path.exists(os.path.join(RAW, 'scales.json')) else {}
    json.dump({**old, **info}, open(os.path.join(RAW, 'scales.json'), 'w'))
    for o in (W, D):
        bpy.data.objects.remove(o)
    for n, g in H.items():
        B.plain(g)
        for o in g.values():
            o.hide_render = False
            B.drop(o, ('Col', 'Light') if n == 'props' else ('Col',))
    B.export(os.path.join(B.WEB, 'hall.glb'), [o for n in ('shell', 'dim', 'glow') for o in H[n].values()], 15)
    B.export(os.path.join(B.WEB, 'props.glb'), props, 14)
    for o in props:
        o.modifiers.new('d', 'DECIMATE').ratio = 0.36
    B.export(os.path.join(B.WEB, 'props-lite.glb'), props, 13)
    json.dump(hall.INFO, open(os.path.join(RAW, 'plan.json'), 'w'), indent=1)


def do_probe(quick):
    """All that can be seen from the middle of the hall, once by lamp light and once by daylight."""
    sc, mods, obs = view.scene()
    view.lamps(sc, view.every_lamp(mods), 1.0)
    view.ground(sc)
    kit.use_gpu(sc, 64 if quick else 700)
    sky = S.sky(0.0, (1, 1, 1))
    c = bpy.data.cameras.new('p')
    c.type = 'PANO'
    c.panorama_type = 'EQUIRECTANGULAR'
    o = bpy.data.objects.new('p', c)
    sc.collection.objects.link(o)
    sc.camera = o
    o.location = (-1.0, 9.4, hall.UP + 1.35)
    o.rotation_euler = (math.radians(90), 0, 0)  # the middle of the picture looks away from the street
    sc.render.resolution_x, sc.render.resolution_y = (256, 128) if quick else (1024, 512)
    sc.render.image_settings.file_format = 'OPEN_EXR'
    sc.render.image_settings.color_depth = '32'
    sc.view_settings.view_transform = 'Raw' if 'Raw' in [v.identifier for v in type(sc.view_settings).bl_rna.properties['view_transform'].enum_items] else 'Standard'
    for name in ('lamp', 'day'):
        if name == 'day':
            B.lamps(False)
            for k, L in obs.items():
                for ob in L:
                    m = ob.material_slots[0].material.name if ob.material_slots and ob.material_slots[0].material else ''
                    if mats.EVERY.get(m, {}).get('glow'):
                        ob.hide_render = True
            sky.inputs[1].default_value = 1.0
        sc.render.filepath = os.path.join(RAW, f'probe_{name}.exr')
        bpy.ops.render.render(write_still=True)
        im = bpy.data.images.load(sc.render.filepath)
        a = np.empty(im.size[0] * im.size[1] * 4, 'f4')
        im.pixels.foreach_get(a)
        np.save(os.path.join(RAW, f'probe_{name}.npy'), a.reshape(im.size[1], im.size[0], 4)[..., :3])
        print('PROBE', name, float(a.max()), flush=True)


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1 :]
    dict(tower=do_tower, things=do_things, hall=do_hall, probe=do_probe)[args[0]]('quick' in args)
    print('DONE', args[0], flush=True)
