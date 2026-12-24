# Prints for the lounge, the tall screens, the consultation screen and the name plates, all from our own renders.
# py blender/art.py
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

HERE = os.path.dirname(os.path.abspath(__file__))
ART, OUT = os.path.join(HERE, 'out', 'art'), os.path.join(HERE, 'out', 'tex')
F = 'C:/Windows/Fonts/'
NAMES = dict(classic='Classic 350', bullet='Bullet 350', hunter='Hunter 350', himalayan='Himalayan 450', interceptor='Interceptor 650', gt='Continental GT 650', meteor='Super Meteor 650')
# from the maker's own model pages
ENGINE = dict(classic='349 cc single, air-oil cooled', bullet='349 cc single, fuel injected', hunter='349 cc single, air-oil cooled', himalayan='452 cc single, liquid cooled', interceptor='648 cc parallel twin', gt='648 cc parallel twin', meteor='648 cc parallel twin')


def font(n, s):
    return ImageFont.truetype(F + n, s)


def cut(name, w):
    im = Image.open(os.path.join(ART, f'cut_{name}.png')).convert('RGBA')
    im = im.crop(im.getbbox())
    return im.resize((w, int(im.height * w / im.width)), Image.LANCZOS)


def stand(im, name, cx, ground, w, shadow=0.5, col=(0, 0, 0)):
    b = cut(name, w)
    s = Image.new('RGBA', im.size, (0, 0, 0, 0))
    ImageDraw.Draw(s).ellipse((cx - w * 0.46, ground - w * 0.022, cx + w * 0.46, ground + w * 0.03), fill=(*col, int(255 * shadow)))
    im.alpha_composite(s.filter(ImageFilter.GaussianBlur(w * 0.012)))
    im.alpha_composite(b, (int(cx - w / 2), int(ground - b.height)))


def spaced(d, xy, s, f, fill, track=0, anchor='mm'):
    w = sum(f.getlength(c) for c in s) + track * (len(s) - 1)
    x = xy[0] - w / 2 if anchor[0] == 'm' else xy[0]
    for c in s:
        d.text((x, xy[1]), c, font=f, fill=fill, anchor='l' + anchor[1])
        x += f.getlength(c) + track


def save(im, n):
    im.convert('RGB').save(os.path.join(OUT, n + '.png'))


def grain(im, k=5):
    a = np.asarray(im.convert('RGB'), float)
    r = np.random.default_rng(3).normal(0, k, a.shape[:2])[..., None]
    return Image.fromarray(np.clip(a + r, 0, 255).astype('uint8')).convert('RGBA')


def print_a():
    w, h = 1426, 1000
    im = Image.new('RGBA', (w, h), '#e6dac0')
    d = ImageDraw.Draw(im)
    d.ellipse((w / 2 - 330, 90, w / 2 + 330, 750), fill='#c8553a')
    d.rectangle((0, 742, w, h), fill='#dccdae')
    stand(im, 'classic', w / 2, 766, 960, 0.45, (60, 40, 20))
    d = ImageDraw.Draw(im)
    spaced(d, (w / 2, 862), 'CLASSIC', font('ROCKEB.TTF', 118), '#143c33', 26)
    spaced(d, (w / 2, 946), 'ROYAL ENFIELD  SINCE 1901', font('ROCKB.TTF', 30), '#6c5236', 8)
    d.rectangle((26, 26, w - 26, h - 26), outline='#143c33', width=5)
    save(grain(im), 'print_a')


def print_b():
    w, h = 1426, 1000
    im = Image.new('RGBA', (w, h), '#e9b872')
    d = ImageDraw.Draw(im)
    d.ellipse((880, 120, 1110, 350), fill='#fbe3b4')
    rng = np.random.default_rng(8)
    for base, amp, col, step in ((430, 210, '#b9715a', 200), (520, 170, '#7d4a52', 150), (610, 130, '#463548', 120), (690, 70, '#262438', 90)):
        x = np.arange(-step, w + step * 2, step)
        y = base - rng.uniform(0.15, 1, len(x)) * amp
        pts = [(-10, h)]
        for i in range(len(x) - 1):
            pts += [(x[i], base + rng.uniform(-10, 20)), ((x[i] + x[i + 1]) / 2, y[i])]
        d.polygon(pts + [(w + 200, h)], fill=col)
    d.rectangle((0, 760, w, h), fill='#1b1a28')
    stand(im, 'himalayan', w / 2, 800, 960, 0.6)
    d = ImageDraw.Draw(im)
    spaced(d, (w / 2, 884), 'HIMALAYAN', font('ROCKEB.TTF', 104), '#f3dcb2', 22)
    spaced(d, (w / 2, 952), 'ROYAL ENFIELD', font('ROCKB.TTF', 30), '#c79a4b', 12)
    save(grain(im), 'print_b')


def print_c():
    w, h = 1426, 1000
    im = Image.new('RGBA', (w, h), '#1c2329')
    d = ImageDraw.Draw(im)
    for i, c in enumerate(('#b10d11', '#e6dac0', '#c79a4b')):
        d.polygon([(0, 250 + i * 74), (w, 60 + i * 74), (w, 122 + i * 74), (0, 312 + i * 74)], fill=c)
    d.rectangle((0, 748, w, h), fill='#151a1f')
    stand(im, 'gt', w / 2, 776, 960, 0.6)
    d = ImageDraw.Draw(im)
    spaced(d, (w / 2, 866), 'CONTINENTAL GT', font('ROCKEB.TTF', 92), '#e6dac0', 16)
    spaced(d, (w / 2, 944), 'ROYAL ENFIELD', font('ROCKB.TTF', 30), '#c79a4b', 12)
    save(grain(im), 'print_c')


def tall(n, model, bg, floor, ink, sub):
    w, h = 726, 1280
    im = Image.new('RGBA', (w, h), bg)
    d = ImageDraw.Draw(im)
    d.rectangle((0, 760, w, h), fill=floor)
    stand(im, model, w / 2, 822, 660, 0.55)
    d = ImageDraw.Draw(im)
    spaced(d, (w / 2, 92), 'ROYAL ENFIELD', font('ROCKB.TTF', 30), sub, 10)
    d.rectangle((w / 2 - 60, 124, w / 2 + 60, 127), fill=sub)
    a, b = NAMES[model].rsplit(' ', 1)
    f = font('ROCKEB.TTF', 84)
    while f.getlength(a.upper()) > w - 80:
        f = font('ROCKEB.TTF', f.size - 4)
    d.text((w / 2, 212), a.upper(), font=f, fill=ink, anchor='mm')
    d.text((w / 2, 318), b, font=font('ROCKEB.TTF', 128), fill=ink, anchor='mm')
    d.text((w / 2, 968), ENGINE[model], font=font('bahnschrift.ttf', 40), fill=ink, anchor='mm')
    d.rectangle((90, 1040, w - 90, 1042), fill=sub)
    d.text((w / 2, 1100), 'Ask us for a test ride', font=font('bahnschrift.ttf', 34), fill=sub, anchor='mm')
    save(im, n)


def screen_c():
    w, h = 1408, 800
    im = Image.new('RGBA', (w, h), '#101418')
    d = ImageDraw.Draw(im)
    d.text((56, 62), 'Find your Royal Enfield', font=font('ROCKB.TTF', 44), fill='#f0ebdf', anchor='lm')
    d.rectangle((56, 104, w - 56, 106), fill='#c79a4b')
    for i, m in enumerate(('classic', 'bullet', 'hunter', 'himalayan', 'interceptor', 'gt')):
        x, y = 56 + (i % 3) * 438, 136 + (i // 3) * 326
        d.rectangle((x, y, x + 420, y + 300), fill='#20262c')
        stand(im, m, x + 210, y + 232, 340, 0.5)
        d = ImageDraw.Draw(im)
        d.text((x + 20, y + 272), NAMES[m], font=font('bahnschrift.ttf', 28), fill='#f0ebdf', anchor='lm')
    d.rectangle((56, 136, 476, 436), outline='#c79a4b', width=5)
    save(im, 'screen_c')


def plaque():
    cw, ch = 512, 344
    im = Image.new('RGB', (cw * 2, ch * 4), '#101113')
    d = ImageDraw.Draw(im)
    for i, m in enumerate(('classic', 'bullet', 'hunter', 'himalayan', 'interceptor', 'gt', 'meteor')):
        x, y = (i % 2) * cw, (i // 2) * ch
        spaced(d, (x + 36, y + 58), 'ROYAL ENFIELD', font('ROCKB.TTF', 22), '#c79a4b', 5, 'lm')
        a, b = NAMES[m].rsplit(' ', 1)
        f = font('ROCKEB.TTF', 66)
        while f.getlength(a) > cw - 72:
            f = font('ROCKEB.TTF', f.size - 2)
        d.text((x + 34, y + 134), a, font=f, fill='#f3efe4', anchor='lm')
        d.text((x + 34, y + 212), b, font=font('ROCKEB.TTF', 72), fill='#f3efe4', anchor='lm')
        d.rectangle((x + 36, y + 262, x + cw - 36, y + 264), fill='#4a4336')
        d.text((x + 36, y + 298), ENGINE[m], font=font('bahnschrift.ttf', 27), fill='#cfc9bb', anchor='lm')
    im.save(os.path.join(OUT, 'plaque.png'))


if __name__ == '__main__':
    print_a()
    print_b()
    print_c()
    tall('screen_a', 'meteor', '#16202e', '#0e1520', '#f0ebdf', '#c79a4b')
    tall('screen_b', 'hunter', '#8b1c17', '#6d1410', '#f6efe0', '#f2cf9a')
    screen_c()
    plaque()
    print('ok')
