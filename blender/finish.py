# After bake.py: takes the grain out of the light maps, packs them and the pictures for the page, writes plan.json.
# py blender/finish.py [light] [tex] [probe] [plan]
import ctypes
import json
import os
import sys

import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import mats  # noqa: E402

RAW, TEX = os.path.join(HERE, 'out', 'raw'), os.path.join(HERE, 'out', 'tex')
ROOT = os.path.dirname(HERE)
WEB = os.path.join(ROOT, 'public', 'models', 'showroom')
os.makedirs(WEB, exist_ok=True)
BLENDER = 'C:/Program Files/Blender Foundation/Blender 5.3/blender.shared'


def denoise(a, kind=b'RT'):
    """Intel's denoiser, the copy that comes with Blender."""
    os.add_dll_directory(BLENDER)
    os.environ['PATH'] = BLENDER.replace('/', os.sep) + os.pathsep + os.environ['PATH']
    for n in ('tbb12', 'OpenImageDenoise_core', 'OpenImageDenoise_device_cpu'):
        ctypes.WinDLL(os.path.join(BLENDER, n + '.dll'), winmode=0x8)
    lib = ctypes.CDLL(os.path.join(BLENDER, 'OpenImageDenoise.dll'))
    P, I, S = ctypes.c_void_p, ctypes.c_int, ctypes.c_size_t
    lib.oidnNewDevice.restype, lib.oidnNewDevice.argtypes = P, [I]
    lib.oidnCommitDevice.argtypes = [P]
    lib.oidnNewFilter.restype, lib.oidnNewFilter.argtypes = P, [P, ctypes.c_char_p]
    lib.oidnSetSharedFilterImage.argtypes = [P, ctypes.c_char_p, P, I, S, S, S, S, S]
    lib.oidnCommitFilter.argtypes = [P]
    lib.oidnExecuteFilter.argtypes = [P]
    lib.oidnGetDeviceError.restype, lib.oidnGetDeviceError.argtypes = I, [P, ctypes.POINTER(ctypes.c_char_p)]
    a = np.ascontiguousarray(a, 'f4')
    out = np.empty_like(a)
    h, w = a.shape[:2]
    dev = lib.oidnNewDevice(1)
    lib.oidnCommitDevice(dev)
    f = lib.oidnNewFilter(dev, kind)
    for n, x in ((b'color', a), (b'output', out)):
        lib.oidnSetSharedFilterImage(f, n, x.ctypes.data_as(P), 3, w, h, 0, 0, 0)
    if kind == b'RT':
        try:
            lib.oidnSetFilterBool.argtypes = [P, ctypes.c_char_p, ctypes.c_bool]
            lib.oidnSetFilterBool(f, b'hdr', True)
        except AttributeError:
            pass
    lib.oidnCommitFilter(f)
    lib.oidnExecuteFilter(f)
    msg = ctypes.c_char_p()
    e = lib.oidnGetDeviceError(dev, ctypes.byref(msg))
    if e:
        raise RuntimeError(msg.value)
    return out


def light():
    """Two maps: lamps in colour, daylight in grey. Stored as square roots of a share of the brightest value kept."""
    scales = json.load(open(os.path.join(RAW, 'scales.json')))
    for name, q in (('lamp', 88), ('day', 84)):
        a = np.load(os.path.join(RAW, name + '.npy'))
        filled = a.max(-1) > 0
        d = np.maximum(denoise(a), 0)
        top = min(float(np.percentile(d[filled].max(-1), 99.85)), 2.6)
        scales[name] = top
        v = np.sqrt(np.clip(d / top, 0, 1))[::-1]
        if name == 'day':
            v = v.mean(-1)
        im = Image.fromarray((v * 255 + 0.5).astype('uint8'))
        im.save(os.path.join(RAW, name + '.png'))
        im.save(os.path.join(WEB, name + '.webp'), quality=q, method=6)
        im.resize((im.width // 2, im.height // 2), Image.BOX).save(os.path.join(WEB, name + '-lite.webp'), quality=q, method=6)
        print(name, a.shape, 'top', round(top, 3), 'filled', round(float(filled.mean()), 3), os.path.getsize(os.path.join(WEB, name + '.webp')) // 1024, 'KB')
    json.dump(scales, open(os.path.join(RAW, 'scales.json'), 'w'))


def probe():
    """What shiny things reflect, as brightness on a log scale so lamps stay far brighter than walls."""
    top = {}
    for name, w in (('lamp', 1024), ('day', 512)):
        a = np.load(os.path.join(RAW, f'probe_{name}.npy'))
        a = np.maximum(denoise(a, b'RT'), 0)[::-1]
        h0, w0 = a.shape[:2]
        k = w0 // min(w, w0)
        a = a.reshape(h0 // k, k, w0 // k, k, 3).mean((1, 3))
        a = np.roll(a, -a.shape[1] // 4, 1)  # the middle of the picture looks along x on the page
        # a lamp is a hundred times brighter than a wall, so eight bits hold the logarithm
        t = float(a.max())
        v = np.log2(1 + 32 * a) / np.log2(1 + 32 * t)
        p = os.path.join(WEB, f'probe-{name}.webp')
        Image.fromarray((v * 255 + 0.5).astype('uint8')).save(p, quality=92, method=6)
        top['probe' + name.title()] = t
        print('probe', name, a.shape, 'max', round(t, 1), os.path.getsize(p) // 1024, 'KB')
    scales = json.load(open(os.path.join(RAW, 'scales.json')))
    json.dump({**scales, **top}, open(os.path.join(RAW, 'scales.json'), 'w'))
    for name in ('lamp', 'day'):
        old = os.path.join(WEB, f'probe-{name}.hdr')
        if os.path.exists(old):
            os.remove(old)


SIZES = dict(brick=1024, concrete2=1024, floor=1024, walnut2=1024, rock=512, duct=256, rug=1056, leather=512, tread=256, gauge=256)


def tex():
    """Every picture the page needs, as small as it can be without looking it."""
    want = {}
    for t in mats.EVERY.values():
        if t.get('tex'):
            want[t['tex']] = 1
    total = 0
    for n in sorted(want):
        for tail, q in (('', 82), ('_orm', 78), ('_n', 86)):
            f = os.path.join(TEX, n + tail + '.png')
            if not os.path.exists(f):
                continue
            im = Image.open(f).convert('RGB')
            w = SIZES.get(n)
            if n.endswith('_panel') or n.endswith('_panel_b'):
                w = 512
            if tail and n in ('brick', 'concrete2', 'walnut2', 'floor') and tail == '_orm':
                w = 512
            if w and im.width > w:
                im = im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)
            p = os.path.join(WEB, n + tail + '.webp')
            im.save(p, quality=q, method=6)
            total += os.path.getsize(p)
    print('pictures', len(want), round(total / 1e6, 2), 'MB')


def plan():
    """The page's own copy of the plan, the light levels and the table of materials."""
    P = json.load(open(os.path.join(RAW, 'plan.json')))
    P['light'] = {k: round(v, 4) for k, v in json.load(open(os.path.join(RAW, 'scales.json'))).items()}
    # things as tall as a person or taller, for the camera that circles a motorcycle: x, z, width, depth, height
    P['posts'] = [[x, z, 0.62, 0.62, 5.6] for x in (-8.4, 0.2) for z in (-0.9, -13.4)] + [
        [2.6, -19.5, 5.0, 3.1, 2.75],
        [-13.15, -11.3, 0.5, 8.9, 3.1],
        [-10.6, -20.15, 5.1, 0.2, 3.5],
        [-3.6, -20.8, 5.8, 0.4, 4.5],
        [-3.6, -18.65, 3.9, 0.8, 1.15],
        [-3.8, -21.0, 19.2, 0.1, 5.6],
        [-13.45, -9.9, 0.1, 22.2, 5.6],
        [-3.8, -9.9, 19.2, 22.2, 0.02],
    ]
    P['files'] = {n: max(1, round(os.path.getsize(os.path.join(WEB, n)) / 1024)) for n in sorted(os.listdir(WEB))}
    out = os.path.join(ROOT, 'src', 'scene', 'showroom')
    os.makedirs(out, exist_ok=True)
    json.dump({k: v for k, v in P.items() if k != 'zones'}, open(os.path.join(out, 'plan.json'), 'w'), separators=(',', ':'))
    keep = {}
    for n, d in mats.EVERY.items():
        if d.get('tex'):
            keep[n] = {k: v for k, v in d.items() if k not in ('lay', 'turn')}
    for n in ('classic_a', 'classic_a_b', 'classic_guard', 'classic_guard_b', 'bullet_a', 'bullet_a_b', 'leather', 'leaf', 'smoke'):
        keep[n] = {k: v for k, v in mats.EVERY[n].items() if k not in ('lay', 'turn')}
    json.dump(keep, open(os.path.join(out, 'materials.json'), 'w'), separators=(',', ':'))
    print('plan', len(P['bikes']), 'bikes', len(P['blocks']), 'blocks', P['light'])


BUILDING = os.path.join(ROOT, 'public', 'models', 'building')


def tower():
    """The building: its two light maps, its pictures, where its furniture stands and the levels the page needs."""
    import spec

    os.makedirs(BUILDING, exist_ok=True)
    scales = json.load(open(os.path.join(RAW, 'tower_scales.json')))
    for name, q in (('lamp', 86), ('day', 82)):
        a = np.load(os.path.join(RAW, f'tower_{name}.npy'))
        filled = a.max(-1) > 0
        d = np.maximum(denoise(a), 0)
        top = min(float(np.percentile(d[filled].max(-1), 99.8)), 2.6)
        scales[name] = top
        v = np.sqrt(np.clip(d / top, 0, 1))[::-1]
        if name == 'day':
            v = v.mean(-1)
        im = Image.fromarray((v * 255 + 0.5).astype('uint8'))
        im.save(os.path.join(BUILDING, name + '.webp'), quality=q, method=6)
        im.resize((im.width // 2, im.height // 2), Image.BOX).save(os.path.join(BUILDING, name + '-lite.webp'), quality=q, method=6)
        print(name, a.shape, 'top', round(top, 3), 'filled', round(float(filled.mean()), 3), os.path.getsize(os.path.join(BUILDING, name + '.webp')) // 1024, 'KB')
    for t in ('clad', 'paving2', 'tile2', 'deck', 'turf', 'soffit', 'concrete2', 'walnut2'):
        for tail, w, q in (('', 1024, 80), ('_orm', 512, 76), ('_n', 512 if t in ('turf', 'paving2', 'concrete2', 'walnut2') else 1024, 78)):
            im = Image.open(os.path.join(TEX, t + tail + '.png')).convert('RGB')
            if im.width > w:
                im = im.resize((w, w), Image.LANCZOS)
            im.save(os.path.join(BUILDING, t + tail + '.webp'), quality=q, method=6)
    json.dump(json.load(open(os.path.join(RAW, 'things.json'))), open(os.path.join(BUILDING, 'things.json'), 'w'), separators=(',', ':'))
    files = {n: max(1, round(os.path.getsize(os.path.join(BUILDING, n)) / 1024)) for n in sorted(os.listdir(BUILDING))}
    keep = {n: {k: v for k, v in d.items() if k not in ('turn',)} for n, d in {**mats.ARCH, 'walnut_h': mats.HALL['walnut_h']}.items() if d.get('tex')}
    caps = json.load(open(os.path.join(RAW, 'caps.json')))
    L = {k: getattr(spec, k) for k in ('PARK', 'G', 'L1', 'L2', 'L3', 'OFFICE', 'ROOF', 'TOP', 'BELLY', 'LOUNGE', 'LEFT', 'LAWN', 'WELLS', 'DECKS', 'STEPS', 'BAYS', 'SHOP_X', 'WALK_X', 'PASS0', 'PASS1', 'CORE', 'CORE_X', 'CORE_Y', 'LNG', 'COLUMNS', 'COL_X', 'WING0', 'WING1', 'BACK', 'KERB', 'WALL_X', 'BASE_X', 'LEDGE')}
    json.dump(dict(light={k: round(v, 4) for k, v in scales.items()}, files=files, tex=keep, spec=L, caps=caps), open(os.path.join(ROOT, 'src', 'scene', 'building', 'data.json'), 'w'), separators=(',', ':'))
    print('building', sum(files.values()), 'KB')


if __name__ == '__main__':
    for f in sys.argv[1:] or ['light', 'probe', 'tex', 'plan']:
        globals()[f]()
