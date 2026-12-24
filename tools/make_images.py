# Light WebP copies of our 3D pictures for the home page, unit sheets and link previews: py tools/make_images.py
import os
from PIL import Image

R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
W, O = os.path.join(R, 'film-work'), os.path.join(R, 'public', 'img')
os.makedirs(O, exist_ok=True)
jobs = {'tower': ('ref/tower.jpg', (960, 1600, 2560)), 'tower_wide': ('zoom/tower_wide.jpg', (960, 1600, 2560)), 'day': ('ref/day.jpg', (960, 1600, 2560)), 'aerial': ('ref/aerial.jpg', (960, 1600))}
for n in ('showroom', 'cafe', 'garden', 'games'):
    jobs[n] = (f'ref/{n}.jpg', (960, 1600))
for room in ('lounge', 'cabin', 'meeting'):
    for style, folder in (('warm', 'ref'), ('minimal', 'ref_minimal'), ('dark', 'ref_dark')):
        jobs[f'{room}_{style}'] = (f'{folder}/{room}.jpg', (960, 1600, 2400))
total = n = 0
for name, (src, sizes) in jobs.items():
    p = os.path.join(W, src)
    if not os.path.exists(p):
        print('missing', src)
        continue
    im = Image.open(p).convert('RGB')
    n += 1
    for w in sizes:
        q = os.path.join(O, f'{name}_{w}.webp')
        im.resize((w, w * im.height // im.width), Image.LANCZOS).save(q, quality=80, method=6)
        total += os.path.getsize(q)
D = os.path.join(W, 'plans')
for f in sorted(os.listdir(D)) if os.path.isdir(D) else []:
    q = os.path.join(O, f[:-4] + '.webp')
    Image.open(os.path.join(D, f)).convert('RGB').save(q, quality=80, method=6)
    total += os.path.getsize(q)
    n += 1
print(n, 'pictures,', total // 1024, 'KB in all')
