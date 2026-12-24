# Every material by name: colour (linear), metal, rough, and what else it needs. The page reads the same table (materials.json).
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out')


def hexa(h):
    h = h.lstrip('#')
    c = [int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


def m(col, metal=0.0, rough=0.5, **more):
    return dict(col=col, metal=metal, rough=rough, **more)


MOTO = {
    'chrome': m('#eceef0', 1, 0.06),
    'steel': m('#b9bbbf', 1, 0.28),
    'alloy': m('#a6a8ac', 1, 0.4),
    'case': m('#aeb0b3', 1, 0.33),
    'case_black': m('#333539', 0.5, 0.4),
    'black_satin': m('#292a2d', 0.2, 0.44),
    'black_gloss': m('#08090a', 0.0, 0.14, coat=1),
    'rubber': m('#242425', 0, 0.74),
    'tyre': m('#ffffff', 0, 0.84, tex='tread'),
    'leather': m('#262321', 0, 0.5, tex='leather'),
    'leather_brown': m('#3a2014', 0, 0.48, tex='leather'),
    'disc': m('#b4b6b9', 1, 0.24),
    'gold': m('#c9a15a', 1, 0.24),
    'rim_gold': m('#b98a4a', 1, 0.3),
    'spring_red': m('#8f1a16', 0.1, 0.3),
    'mirror': m('#f4f5f6', 1, 0.015),
    'glass': m('#ffffff', 0, 0.02, glass=0.16),
    'gauge_glass': m('#d9d2c2', 0, 0.08),
    'lens_lit': m('#fff6e6', 0, 0.3, glow=2.2),
    'red_lens': m('#8d0f10', 0, 0.12, coat=1, glow=0.35),
    'amber': m('#d9680f', 0, 0.14, coat=1, glow=0.15),
    'red': m('#a3201c', 0, 0.4),
    'gauge': m('#ffffff', 0, 0.3, tex='gauge', glow=0.7),
    'grille': m('#0e0f10', 0.3, 0.6),
    'ink': m('#101113', 0.2, 0.45),
    'cream': m('#e9e2d0', 0, 0.4),
    'plate': m('#f2f0ea', 0, 0.45),
    'smoke': m('#2a2d31', 0, 0.05, glass=0.42),
    # paint, one set for every motorcycle
    'classic_a': m('#0b3b33', 0.35, 0.2, coat=1),
    'classic_guard': m('#eceef0', 1, 0.06),
    'classic_a_b': m('#5d0f13', 0.25, 0.18, coat=1),
    'classic_guard_b': m('#5d0f13', 0.25, 0.18, coat=1),
    'classic_tank_b': m('#ffffff', 1, 1, coat=1, tex='classic_tank_b'),
    'classic_panel_b': m('#ffffff', 1, 1, coat=1, tex='classic_panel_b'),
    'bullet_a_b': m('#3d0b10', 0.2, 0.16, coat=1),
    'bullet_tank_b': m('#ffffff', 1, 1, coat=1, tex='bullet_tank_b'),
    'bullet_panel_b': m('#ffffff', 1, 1, coat=1, tex='bullet_panel_b'),
    'hunter_tank_b': m('#ffffff', 1, 1, coat=1, tex='hunter_tank_b'),
    'interceptor_tank_b': m('#ffffff', 1, 1, coat=1, tex='interceptor_tank_b'),
    'classic_tank': m('#ffffff', 1, 1, coat=1, tex='classic_tank'),
    'classic_panel': m('#ffffff', 1, 1, tex='classic_panel'),
    'bullet_a': m('#0a0a0b', 0.1, 0.16, coat=1),
    'bullet_tank': m('#ffffff', 1, 1, coat=1, tex='bullet_tank'),
    'bullet_panel': m('#ffffff', 1, 1, coat=1, tex='bullet_panel'),
    'hunter_a': m('#141517', 0.2, 0.4),
    'hunter_tank': m('#ffffff', 1, 1, coat=1, tex='hunter_tank'),
    'hunter_panel': m('#ffffff', 1, 1, tex='hunter_panel'),
    'himalayan_a': m('#dfe0de', 0.05, 0.3, coat=1),
    'himalayan_tank': m('#ffffff', 1, 1, coat=1, tex='himalayan_tank'),
    'interceptor_tank': m('#ffffff', 1, 1, coat=1, tex='interceptor_tank'),
    'interceptor_panel': m('#ffffff', 1, 1, coat=1, tex='interceptor_panel'),
    'gt_a': m('#a80d10', 0.05, 0.18, coat=1),
    'gt_tank': m('#ffffff', 1, 1, coat=1, tex='gt_tank'),
    'gt_panel': m('#ffffff', 1, 1, tex='gt_panel'),
    'meteor_a': m('#12284a', 0.45, 0.2, coat=1),
    'meteor_tank': m('#ffffff', 1, 1, coat=1, tex='meteor_tank'),
    'meteor_panel': m('#ffffff', 1, 1, coat=1, tex='meteor_panel'),
}

# lay = metres a picture covers across and up; turn = grain sideways
HALL = {
    'floor': m('#ffffff', 0, 1, tex='floor', lay=(2.4, 2.4)),
    'brick': m('#d9cfc8', 0, 1, tex='brick', lay=(0.96, 1.02)),
    'concrete': m('#e6e4e0', 0, 1, tex='concrete2', lay=(2.4, 2.4)),
    'walnut_v': m('#ffffff', 0, 1, tex='walnut2', lay=(1.2, 1.2)),
    'walnut_h': m('#ffffff', 0, 1, tex='walnut2', lay=(1.2, 1.2), turn=True),
    'steel_black': m('#26272a', 0.3, 0.44),
    'steel_dark': m('#2c2e32', 0.4, 0.42),
    'plaster_dark': m('#3a3c40', 0, 0.85),
    'ceiling': m('#2a2b2e', 0, 0.95),
    'stone_top': m('#35373b', 0, 0.17),
    'rock': m('#ffffff', 0, 1, tex='rock', lay=(1.3, 1.3)),
    'mat': m('#18191a', 0, 0.97),
    'brass': m('#b8904f', 1, 0.28),
    'steel': m('#b9bbbf', 1, 0.28),
    'duct': m('#ffffff', 0.85, 1, tex='duct'),
    'pipe': m('#2b2d30', 0.4, 0.5),
    'pipe_red': m('#6e1712', 0.1, 0.45),
    'partition': m('#dfe9e6', 0, 0.03, glass=0.1),
    'door_glass': m('#dfe9e6', 0, 0.03, glass=0.08),
    'led': m('#ffd9a6', 0, 0.5, glow=5.0),
    'led_spot': m('#ffe3bf', 0, 0.5, glow=11.0),
    'bulb': m('#ffd59a', 0, 0.5, glow=9.0),
    'sign_lit': m('#fff0d8', 0, 0.5, glow=3.2),
    'sign_warm': m('#ffc878', 0, 0.5, glow=2.1),
    'sign_white': m('#f3f0e8', 0, 0.5),
    'rug': m('#ffffff', 0, 0.96, tex='rug'),
    'print_a': m('#ffffff', 0, 0.55, tex='print_a'),
    'print_b': m('#ffffff', 0, 0.55, tex='print_b'),
    'print_c': m('#ffffff', 0, 0.55, tex='print_c'),
    'screen_a': m('#ffffff', 0, 0.2, tex='screen_a', glow=1.0),
    'screen_b': m('#ffffff', 0, 0.2, tex='screen_b', glow=1.0),
    'screen_c': m('#ffffff', 0, 0.2, tex='screen_c', glow=1.0),
    'plaque': m('#ffffff', 0, 0.4, tex='plaque', glow=0.35),
    'leather_tan': m('#8a5230', 0, 0.46, tex='leather', lay=(0.11, 0.11)),
    'leather_brown': m('#4a2a1a', 0, 0.42, tex='leather', lay=(0.11, 0.11)),
    'white': m('#ece9e2', 0, 0.3),
    'paper': m('#e8e2d4', 0, 0.8),
    'coffee': m('#2a160c', 0, 0.2),
    'book_a': m('#5a1d18', 0, 0.6),
    'book_b': m('#1f3a34', 0, 0.6),
    'book_c': m('#c2a878', 0, 0.6),
    'shade': m('#cdbb9a', 0, 0.9, glow=0.5),
    'shade_in': m('#ffe2b8', 0, 0.9, glow=2.6),
    'rubber': m('#242425', 0, 0.76),
    'ink': m('#0d0e0f', 0, 0.6),
    'lining': m('#4a2f22', 0, 0.85, two=True),
    'visor': m('#101418', 0.3, 0.06, coat=1),
    'jacket_black': m('#29292b', 0, 0.42, tex='leather', lay=(0.09, 0.09)),
    'jacket_brown': m('#4d2c1a', 0, 0.46, tex='leather', lay=(0.09, 0.09)),
    'jacket_olive': m('#4b4a35', 0, 0.85),
    'cloth_white': m('#d9d5ca', 0, 0.92),
    'cloth_grey': m('#54575c', 0, 0.92),
    'cloth_red': m('#7a211b', 0, 0.92),
    'bust': m('#c9b795', 0, 0.9),
    'helmet_red': m('#8e1512', 0.1, 0.16, coat=1),
    'helmet_black': m('#0c0c0d', 0.1, 0.14, coat=1),
    'helmet_cream': m('#d8ccb0', 0, 0.18, coat=1),
    'helmet_green': m('#123c33', 0.2, 0.18, coat=1),
    'helmet_blue': m('#17335c', 0.3, 0.18, coat=1),
    'helmet_sand': m('#a8793c', 0.2, 0.2, coat=1),
    'pot': m('#242527', 0, 0.55),
    'soil': m('#2a1f17', 0, 1),
    'stem': m('#4d5a30', 0, 0.7),
    'leaf': m('#3f6632', 0, 0.55, two=True),
    'chrome': m('#eceef0', 1, 0.06),
}

# the building and its courtyard
ARCH = {
    'clad': m('#ffffff', 0, 1, tex='clad', lay=(3.6, 3.6)),
    'paving': m('#ffffff', 0, 1, tex='paving2', lay=(2.4, 2.4)),
    'tile': m('#ffffff', 0, 1, tex='tile2', lay=(1.6, 1.6)),
    'deck': m('#ffffff', 0, 1, tex='deck', lay=(1.44, 2.4)),
    'turf': m('#ffffff', 0, 1, tex='turf', lay=(2.0, 2.0)),
    'soffit': m('#ffffff', 0, 1, tex='soffit', lay=(0.96, 0.96)),
    'cast': m('#d8d6d2', 0, 1, tex='concrete2', lay=(2.4, 2.4)),
    'navy': m('#2d323c', 0.3, 0.42),
    'charcoal': m('#34373e', 0.15, 0.55),
    'satin': m('#c3cbcf', 0.1, 0.32),
    'black': m('#1f2126', 0.3, 0.45),
    'white_wall': m('#e9e7e2', 0, 0.75),
    'white_ceiling': m('#dcdad5', 0, 0.9),
    'pale': m('#cdc0a9', 0, 0.62),
    'alu': m('#aeb1b6', 1, 0.34),
    'line': m('#e9e4d6', 0, 0.7),
    'gold_paint': m('#b08d4a', 0, 0.6),
    'roofing': m('#8b8a86', 0, 0.9),
    'glass_tower': m('#0d1a33', 0.75, 0.05),
    'glass_dark': m('#0b0f16', 0.5, 0.05),
    'glass_shop': m('#cfe3df', 0, 0.02, glass=0.12),
    'glass_rail': m('#cfe6e0', 0, 0.02, glass=0.1),
    'glow_warm': m('#ffc987', 0, 0.5, glow=6.0),
    'glow_soft': m('#ffe9cc', 0, 0.5, glow=3.0),
    'glow_logo': m('#ffd9a0', 0, 0.5, glow=3.4),
    'step': m('#5b5e63', 0.8, 0.42),
    'wood': m('#7a4f30', 0, 0.55),
    'canvas': m('#e6dfcf', 0, 0.9, two=True),
    'chair_white': m('#eceae4', 0, 0.4),
    'soil_top': m('#4a3b2b', 0, 1),
    'trunk': m('#a59a86', 0, 0.9),
    'car_white': m('#e6e6e3', 0, 0.22, coat=1),
    'car_grey': m('#3a3d42', 0.5, 0.26, coat=1),
    'car_black': m('#0c0d0f', 0.2, 0.18, coat=1),
    'car_silver': m('#a9acb0', 0.7, 0.28, coat=1),
    'car_blue': m('#1b2f5e', 0.4, 0.22, coat=1),
    'car_red': m('#6f1512', 0.3, 0.22, coat=1),
    'car_glass': m('#0c1013', 0.2, 0.05),
    'tyre_plain': m('#1c1c1d', 0, 0.85),
    'lens_car': m('#dfe5ea', 0.3, 0.08, coat=1),
    'blade': m('#6d8a3c', 0, 0.55, two=True),
    'blade_dark': m('#45622a', 0, 0.55, two=True),
    'blade_grey': m('#74866a', 0, 0.7, two=True),
    'bloom': m('#8779a6', 0, 0.8, two=True),
}
HALL.update(ARCH)
EVERY = {**HALL, **MOTO, **{k: v for k, v in HALL.items() if k in ('leather_brown',)}}

_made = {}


def blender(name, table=EVERY):
    import bpy

    if name in _made:
        return _made[name]
    d = table[name]
    mt = bpy.data.materials.new(name)
    _made[name] = mt
    mt.use_nodes = True
    nt = mt.node_tree
    b = next(n for n in nt.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*hexa(d['col']), 1)
    b.inputs['Metallic'].default_value = d['metal']
    b.inputs['Roughness'].default_value = d['rough']
    if d.get('coat'):
        b.inputs['Coat Weight'].default_value = 1
        b.inputs['Coat Roughness'].default_value = 0.04
    if d.get('glow'):
        b.inputs['Emission Color'].default_value = (*hexa(d['col']), 1)
        b.inputs['Emission Strength'].default_value = d['glow']
    if d.get('glass'):
        b.inputs['Alpha'].default_value = d['glass']
    t = d.get('tex')
    if t:
        f = os.path.join(OUT, 'tex', t + '.png')
        if os.path.exists(f):
            n = nt.nodes.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(f, check_existing=True)
            nt.links.new(n.outputs['Color'], b.inputs['Base Color'])
            if d.get('glow'):
                nt.links.new(n.outputs['Color'], b.inputs['Emission Color'])
        f = os.path.join(OUT, 'tex', t + '_orm.png')
        if os.path.exists(f):
            n = nt.nodes.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(f, check_existing=True)
            n.image.colorspace_settings.name = 'Non-Color'
            s = nt.nodes.new('ShaderNodeSeparateColor')
            nt.links.new(n.outputs['Color'], s.inputs[0])
            nt.links.new(s.outputs['Green'], b.inputs['Roughness'])
            nt.links.new(s.outputs['Blue'], b.inputs['Metallic'])
        f = os.path.join(OUT, 'tex', t + '_n.png')
        if os.path.exists(f):
            n = nt.nodes.new('ShaderNodeTexImage')
            n.image = bpy.data.images.load(f, check_existing=True)
            n.image.colorspace_settings.name = 'Non-Color'
            q = nt.nodes.new('ShaderNodeNormalMap')
            nt.links.new(n.outputs['Color'], q.inputs['Color'])
            nt.links.new(q.outputs['Normal'], b.inputs['Normal'])
    return mt


def dump(path, table=MOTO):
    json.dump(table, open(path, 'w'), indent=1)
