# The paint shop: tank and side panel pictures, tyre tread, leather, dials. py blender/liveries.py
# Every tank picture holds both sides: the right side in the upper half, the left side in the lower half.
# _orm = roughness in green, metal in blue.
import math
import os

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter, ImageFont
from refs import PANELS, TANKS

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'out', 'tex')
os.makedirs(OUT, exist_ok=True)
FONTS = 'C:/Windows/Fonts/'
SS = 2


def dense(P, per=16):
    """Same smooth outline as kit.spline, without Blender."""
    P = np.asarray(P, float)
    P = np.vstack([P[-1], P, P[0], P[1]])
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1 : i + 3]
        t = [0.0]
        for a, b in ((p0, p1), (p1, p2), (p2, p3)):
            t.append(t[-1] + max(np.linalg.norm(b - a), 1e-9) ** 0.5)
        t0, t1, t2, t3 = t
        u = np.linspace(t1, t2, per, endpoint=False)[:, None]
        a1 = (t1 - u) / (t1 - t0) * p0 + (u - t0) / (t1 - t0) * p1
        a2 = (t2 - u) / (t2 - t1) * p1 + (u - t1) / (t2 - t1) * p2
        a3 = (t3 - u) / (t3 - t2) * p2 + (u - t2) / (t3 - t2) * p3
        b1 = (t2 - u) / (t2 - t0) * a1 + (u - t0) / (t2 - t0) * a2
        b2 = (t3 - u) / (t3 - t1) * a2 + (u - t1) / (t3 - t1) * a3
        out.append((t2 - u) / (t2 - t1) * b1 + (u - t1) / (t2 - t1) * b2)
    return np.vstack(out)


class Side:
    """One side of a tank or panel, drawn in the reference picture's own points."""

    def __init__(self, ref, outline, w=1024, h=512, base='#000000', rough=0.2, metal=0.0):
        self.ref = ref
        P = dense(ref.L(*outline))
        self.lo, self.hi = P.min(0), P.max(0)
        self.w, self.h = w * SS, h * SS
        self.c = Image.new('RGB', (self.w, self.h), base)
        self.r = Image.new('L', (self.w, self.h), int(rough * 255))
        self.m = Image.new('L', (self.w, self.h), int(metal * 255))

    def xy(self, px, py):
        y, z = self.ref(px, py)
        return ((y - self.lo[0]) / (self.hi[0] - self.lo[0]) * self.w, (1 - (z - self.lo[1]) / (self.hi[1] - self.lo[1])) * self.h)

    def scale(self):
        a, b = self.xy(300, 200), self.xy(301, 201)
        return abs(b[0] - a[0]), abs(b[1] - a[1])

    def mask(self, pts, smooth=True, closed=True):
        P = dense(pts) if smooth else pts
        im = Image.new('L', (self.w, self.h), 0)
        ImageDraw.Draw(im).polygon([self.xy(*p) for p in P], fill=255)
        return im

    def put(self, mask, col, rough=None, metal=None):
        self.c.paste(Image.new('RGB', self.c.size, col), (0, 0), mask)
        if rough is not None:
            self.r.paste(int(rough * 255), (0, 0, *self.r.size), mask)
        if metal is not None:
            self.m.paste(int(metal * 255), (0, 0, *self.m.size), mask)

    def area(self, pts, col, rough=None, metal=None, smooth=True):
        self.put(self.mask(pts, smooth), col, rough, metal)

    def line(self, pts, col, width, rough=None, metal=None, closed=True, smooth=True):
        """width in picture points."""
        P = dense(pts) if smooth and closed else np.asarray(pts, float)
        q = [self.xy(*p) for p in P]
        if closed:
            q += q[:2]
        im = Image.new('L', self.c.size, 0)
        d = ImageDraw.Draw(im)
        sx, sy = self.scale()
        d.line(q, fill=255, width=max(1, int(width * (sx + sy) / 2)), joint='curve')
        self.put(im, col, rough, metal)

    def text(self, s, px, py, height, col, font='ROCKB.TTF', rough=None, metal=None, spacing=0.8, slant=0.0, stretch=1.0, outline=None, track=0.0):
        """Words centred on a picture point; height of a capital in picture points."""
        sx, sy = self.scale()
        f = ImageFont.truetype(FONTS + font, 200)
        lines = s.split('\n')
        W = max(int(f.getlength(x) + track * 200 * len(x)) for x in lines) + 80
        H = int(200 * spacing * (len(lines) - 1)) + 300
        im = Image.new('L', (W, H), 0)
        d = ImageDraw.Draw(im)
        for i, x in enumerate(lines):
            w = f.getlength(x) + track * 200 * (len(x) - 1)
            at = W / 2 - w / 2
            for ch in x:
                d.text((at, 150 + i * 200 * spacing), ch, font=f, fill=255, anchor='lm')
                at += f.getlength(ch) + track * 200
        k = height / 140  # a capital is about 0.7 of the size
        im = im.resize((max(1, int(W * k * sx * stretch)), max(1, int(H * k * sy))), Image.LANCZOS)
        if slant:
            w, h = im.size
            im = im.transform((w + int(abs(slant) * h), h), Image.AFFINE, (1, slant, -slant * h if slant > 0 else 0, 0, 1, 0), Image.BICUBIC)
        x, y = self.xy(px, py)
        at = (int(x - im.width / 2), int(y - im.height / 2 - (len(lines) - 1) * 0))
        full = Image.new('L', self.c.size, 0)
        full.paste(im, at)
        if outline:
            n = int(outline[1] * (sx + sy) / 2) // 2 * 2 + 1
            self.put(full.filter(ImageFilter.MaxFilter(max(n, 3))), outline[0], rough, metal)
        self.put(full, col, rough, metal)

    def ring(self, px, py, r, col, width=None, rough=None, metal=None):
        P = [(px + r * math.cos(a), py + r * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 90, endpoint=False)]
        im = self.mask(P, False)
        if width:
            q = r - width
            P = [(px + q * math.cos(a), py + q * math.sin(a)) for a in np.linspace(0, 2 * math.pi, 90, endpoint=False)]
            im = ImageChops.subtract(im, self.mask(P, False))
        self.put(im, col, rough, metal)


def save(name, right, left):
    """Two finished sides to one picture. The left side reads the right way round for someone standing on the left."""
    w, h = right.w // SS, right.h // SS
    fin = lambda im: im.resize((w, h), Image.LANCZOS)  # noqa: E731
    c = Image.new('RGB', (w, h * 2))
    c.paste(fin(right.c), (0, 0))
    c.paste(fin(left.c), (0, h))
    c.save(os.path.join(OUT, name + '.png'))
    r, m = Image.new('L', c.size), Image.new('L', c.size)
    for im, k in ((r, 'r'), (m, 'm')):
        im.paste(fin(getattr(right, k)), (0, 0))
        im.paste(fin(getattr(left, k)), (0, h))
    Image.merge('RGB', (Image.new('L', c.size, 255), r, m)).save(os.path.join(OUT, name + '_orm.png'))


def mirrored(s):
    """The left side: same drawing mirrored, so words are added after this."""
    n = Side.__new__(Side)
    n.__dict__ = dict(s.__dict__)
    for k in 'crm':
        setattr(n, k, getattr(s, k).transpose(Image.FLIP_LEFT_RIGHT))
    ref, lo, hi, w, h = s.ref, s.lo, s.hi, s.w, s.h
    n.xy = lambda px, py: (w - Side.xy(s, px, py)[0], Side.xy(s, px, py)[1])
    return n


def both(name, make, words, table=TANKS, w=1024, h=512, tail='', **base):
    ref, pts = table[name]
    s = Side(ref, pts, w, h, **base)
    make(s)
    l = mirrored(s)
    words(s)
    words(l)
    save(name + ('_tank' if table is TANKS else '_panel') + tail, s, l)


def shrink(pts, d):
    P = np.array(pts, float)
    c = P.mean(0)
    v = P - c
    n = np.linalg.norm(v, axis=1, keepdims=True)
    return c + v * (1 - d / n)


# ---------------------------------------------------------------- tanks
GOLD, CREAM = '#c79a4b', '#ece4d0'


def classic(s):
    body = [(321, 187), (331, 174), (345, 163.5), (364, 153), (388, 144.5), (415, 140), (436, 142), (450, 150), (458, 162), (460, 177), (454, 189), (442, 196), (420, 198.5), (390, 198.5), (355, 197.5), (334, 195.5), (323, 192)]
    top = body[:9] + [(470, 120), (400, 110), (320, 120)]
    s.area(top, '#e9ebed', 0.07, 1.0, smooth=False)
    s.area(body, '#e9ebed', 0.07, 1.0)
    s.line(body, '#c0662a', 1.3, 0.3, 0.1)


def classic_words(s):
    s.area([(400, 158), (440, 158), (437, 170), (429, 177), (420, 180), (411, 177), (403, 170)], '#f3efe4', 0.25, 0.1, smooth=False)
    s.line([(400, 158), (440, 158), (437, 170), (429, 177), (420, 180), (411, 177), (403, 170)], '#b98a3c', 0.9, 0.25, 0.9, smooth=False)
    s.text('ROYAL\nENFIELD', 420, 164.2, 4.5, '#141414', spacing=0.86, rough=0.3, metal=0.0)


def bullet(s):
    line = [(334, 184), (340, 173), (352, 162), (372, 153.5), (398, 149), (428, 147.5), (445, 152), (454, 163), (455, 177), (449, 187), (437, 192), (400, 193.5), (360, 192), (341, 189)]
    s.line(line, GOLD, 1.15, 0.28, 0.85)
    s.line(shrink(line, 3.0), GOLD, 0.45, 0.28, 0.85)


def bullet_words(s):
    # wings of thin gold bars behind the name
    flip = s.xy(400, 170)[0] > s.xy(420, 170)[0]
    for i in range(5):
        y = 160 + i * 3.1
        a, b = 378 + i * 4.2, 404
        s.line([(a, y), (b, y)], GOLD, 1.5, 0.28, 0.9, closed=False, smooth=False)
    s.area([(402, 156), (436, 156), (441, 166), (436, 178), (402, 178), (398, 167)], '#7d1518', 0.25, 0.1, smooth=False)
    s.line([(402, 156), (436, 156), (441, 166), (436, 178), (402, 178), (398, 167)], GOLD, 1.0, 0.28, 0.9, smooth=False)
    s.text('ROYAL\nENFIELD', 419.5, 163, 5.4, '#e8c67d', spacing=0.86, rough=0.3, metal=0.8)


def classic_b(s):
    body = [(321, 187), (331, 174), (345, 163.5), (364, 153), (388, 144.5), (415, 140), (436, 142), (450, 150), (458, 162), (460, 177), (454, 189), (442, 196), (420, 198.5), (390, 198.5), (355, 197.5), (334, 195.5), (323, 192)]
    s.line(body, GOLD, 1.2, 0.28, 0.85)
    s.line(shrink(body, 3.0), GOLD, 0.45, 0.28, 0.85)


def p_classic_b(s):
    pts = [(220, 256), (236, 246), (254, 239), (268, 235), (280, 236), (282, 250), (278, 270), (273, 287), (266, 291), (252, 281), (236, 268), (223, 260)]
    s.line(pts, GOLD, 0.9, 0.28, 0.85)


def hunter_b(s):
    s.area([(300, 120), (386, 120), (383, 143), (376, 160), (366, 182), (357, 215), (300, 215)], '#141517', 0.42, 0.0, smooth=False)
    s.line([(386, 120), (383, 143), (376, 160), (366, 182), (357, 215)], '#ece4d0', 1.8, 0.3, closed=False, smooth=False)
    s.ring(435, 164, 22.5, '#ece4d0', None, 0.35, 0.0)
    s.ring(435, 164, 21.5, '#141517', None, 0.4, 0.0)
    s.ring(435, 164, 13.5, '#ece4d0', 1.3, 0.35, 0.0)


def hunter_b_words(s):
    s.text('RE', 435, 164.5, 9.5, '#ece4d0', 'ROCKEB.TTF', 0.35, 0.0)
    s.text('ROYAL ENFIELD', 341, 181, 4.4, '#ece4d0', 'bahnschrift.ttf', 0.4, 0.0, slant=0.18)


def interceptor_b(s):
    panel = [(304, 181), (306, 170), (318, 155.5), (335, 145.5), (354, 140), (374, 139), (387, 143.5), (391, 155), (388, 171), (378, 181), (360, 185), (330, 185.5), (309, 184.5)]
    s.area(panel, CREAM, 0.22, 0.0)
    s.line(panel, GOLD, 1.0, 0.25, 0.85)


def hunter(s):
    s.area([(300, 120), (386, 120), (383, 143), (376, 160), (366, 182), (357, 215), (300, 215)], '#141517', 0.42, 0.0, smooth=False)
    s.line([(386, 120), (383, 143), (376, 160), (366, 182), (357, 215)], '#b3201c', 1.6, 0.3, closed=False, smooth=False)
    s.ring(435, 164, 22.5, '#aeb0b2', None, 0.35, 0.0)
    s.ring(435, 164, 21.5, '#141517', None, 0.4, 0.0)
    s.ring(435, 164, 13.5, '#c0231e', 1.5, 0.35, 0.0)


def hunter_words(s):
    s.text('RE', 435, 164.5, 9.5, '#c0231e', 'ROCKEB.TTF', 0.35, 0.0)
    s.text('ROYAL ENFIELD', 341, 181, 4.4, '#d7d8d6', 'bahnschrift.ttf', 0.4, 0.0, slant=0.18)


def himalayan(s):
    s.area([(300, 260), (300, 214), (330, 215), (380, 214), (432, 210), (480, 202), (490, 260)], '#2c2f33', 0.55, 0.0, smooth=False)
    s.area([(331, 195), (352, 192), (400, 194), (440, 199), (442, 207), (400, 212), (350, 212.5), (329, 208)], '#24272b', 0.4, 0.0, smooth=False)
    s.area([(327, 211), (380, 214), (440, 208.5), (440, 210.5), (380, 216.2), (326, 213)], '#c79a4b', 0.35, 0.5, smooth=False)
    s.area([(396, 172), (420, 150), (446, 144), (470, 160), (480, 178), (470, 192), (430, 194), (404, 188)], '#26292d', 0.5, 0.0)


def himalayan_words(s):
    s.text('HIMALAYAN', 372, 203, 7.6, '#e7e5df', 'bahnschrift.ttf', 0.4, 0.0, track=0.1)


def interceptor(s):
    panel = [(304, 181), (306, 170), (318, 155.5), (335, 145.5), (354, 140), (374, 139), (387, 143.5), (391, 155), (388, 171), (378, 181), (360, 185), (330, 185.5), (309, 184.5)]
    m = s.mask(panel)
    for (a, b), col in zip(((130, 146.5), (147.8, 153.6), (154.9, 160.6), (161.9, 170), (171.3, 190)), ('#b9bcc0', '#b1b4b8', '#b9a888', '#c2a266', '#c79a4b')):
        band = Image.new('L', s.c.size, 0)
        y0, y1 = s.xy(300, a)[1], s.xy(300, b)[1]
        ImageDraw.Draw(band).rectangle((0, y0, s.w, y1), fill=255)
        s.put(ImageChops.multiply(m, band), col, 0.24, 0.75)
    s.line(panel, '#0c0c0d', 0.9, 0.2)


def twin_words(s):
    s.text('ROYAL\nENFIELD', 427, 149, 7.0, '#eceae4', spacing=0.86, rough=0.3)


def gt(s):
    s.line([(313, 156), (330, 146), (360, 141), (394, 140.5)], '#7e080b', 0.8, 0.2, closed=False, smooth=False)


def gt_words(s):
    s.text('ROYAL\nENFIELD', 409, 162, 8.6, '#f4f2ee', spacing=0.86, rough=0.3)


def meteor(s):
    top = [(300, 218), (318, 196), (332, 184), (350, 174), (372, 165.5), (398, 160), (420, 159), (432, 163), (439, 173), (444, 183), (450, 184), (456, 176), (470, 168), (480, 120), (300, 120)]
    s.area(top, '#e9e2d2', 0.2, 0.0, smooth=False)
    s.line(top[:12], '#c9ccd0', 1.0, 0.15, 1.0, closed=False, smooth=False)
    s.ring(416, 176, 9.6, '#c9ccd0', None, 0.15, 1.0)
    s.ring(416, 176, 8.2, '#191b1e', None, 0.35, 0.2)


def meteor_words(s):
    s.text('ROYAL\nENFIELD', 416, 174.2, 2.7, '#e6e8ea', spacing=0.86, rough=0.25, metal=0.6)
    s.text('ROYAL ENFIELD', 372, 192, 4.6, '#d9dcdf', rough=0.25, metal=0.8, track=0.06)


# ---------------------------------------------------------------- side panels
def none(s):
    pass


def p_classic(s):
    s.area([(224, 260), (254, 259), (264, 262), (263, 268), (252, 269), (236, 266)], '#0b3b33', 0.25, 0.3, smooth=False)
    s.line([(224, 260), (254, 259), (264, 262), (263, 268), (252, 269), (236, 266)], '#c0662a', 0.7, 0.3, smooth=False)


def p_classic_w(s):
    s.text('CLASSIC 350', 246, 264, 3.0, '#ecebe6', rough=0.3, metal=0.0)


def p_bullet(s):
    pts = [(213, 252), (222, 245), (240, 239), (258, 236), (272, 239), (274, 250), (270, 268), (264, 284), (257, 292), (247, 289), (233, 277), (218, 262)]
    s.line(pts, GOLD, 1.0, 0.28, 0.85)
    s.line(shrink(pts, 2.6), GOLD, 0.4, 0.28, 0.85)


def p_bullet_w(s):
    s.text('BULLET', 247, 260, 6.6, '#e8c67d', 'ROCKEB.TTF', 0.28, 0.85, slant=0.12)
    s.text('350', 251, 270, 4.0, '#b7352c', 'ROCKB.TTF', 0.3, 0.1)


def p_hunter(s):
    s.ring(279, 245, 15, '#b3201c', 1.9, 0.4, 0.0)


def p_hunter_w(s):
    s.text('HUNTER', 279, 244, 6.4, '#e9e8e4', 'ROCKEB.TTF', 0.4, 0.0)
    s.text('350', 279, 252, 4.2, '#e9e8e4', 'ROCKB.TTF', 0.4, 0.0)


def p_inter_w(s):
    s.text('INTERCEPTOR', 252, 224, 5.2, '#e9e8e4', 'ROCKEB.TTF', 0.35, 0.0, slant=0.16)
    s.line([(230, 231), (274, 231)], GOLD, 1.0, 0.3, 0.8, closed=False, smooth=False)
    s.text('650', 252, 237, 5.0, GOLD, 'ROCKB.TTF', 0.3, 0.8)


def p_gt_w(s):
    s.ring(263, 217, 9.5, GOLD, 1.2, 0.3, 0.85)
    s.text('GT', 263, 217.5, 7.0, '#efeee9', 'ROCKEB.TTF', 0.35, 0.0)
    s.text('CONTINENTAL', 263, 234, 3.2, '#cfd0d0', 'ROCKB.TTF', 0.4, 0.0, track=0.06)


def p_meteor(s):
    s.line([(222, 296), (236, 303), (292, 303)], '#d9dcdf', 1.1, 0.25, 0.7, closed=False, smooth=False)


def p_meteor_w(s):
    s.text('SUPER METEOR', 262, 286, 3.9, '#e6e8ea', 'ROCKB.TTF', 0.25, 0.5, track=0.05)
    s.text('650', 271, 296.5, 8.6, '#e6e8ea', 'ROCKEB.TTF', 0.25, 0.5, slant=0.14)


# ---------------------------------------------------------------- tyre, leather, dial
def normal_from(h, strength):
    """A height picture (0..1, tiling) to a normal map."""
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength
    dy = (np.roll(h, 1, 0) - np.roll(h, -1, 0)) * strength
    n = np.stack([-dx, -dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).astype('uint8'))


def tread():
    """u runs round the tyre (one tile = 1/22 of the way), v across it from bead to bead."""
    w, h = 256, 512
    im = Image.new('L', (w * 2, h * 2), 255)
    d = ImageDraw.Draw(im)
    for k in (-1, 0, 1):
        x = k * w * 2
        for v0, v1, s0, s1, wd in ((0.30, 0.475, 0.05, 0.62, 13), (0.525, 0.70, 0.55, 1.12, 13), (0.27, 0.36, 0.62, 0.78, 10), (0.64, 0.73, 0.12, 0.28, 10)):
            d.line([(x + s0 * w * 2, v0 * h * 2), (x + (s0 * 0.45 + s1 * 0.55) * w * 2, (v0 * 0.62 + v1 * 0.38) * h * 2), (x + s1 * w * 2, v1 * h * 2)], fill=0, width=wd, joint='curve')
    for v in (0.455, 0.545):
        d.line([(0, v * h * 2), (w * 2, v * h * 2)], fill=0, width=9)
    im = im.resize((w, h), Image.LANCZOS).filter(ImageFilter.GaussianBlur(1.1))
    a = np.asarray(im, float) / 255
    rng = np.random.default_rng(4)
    grain = rng.normal(0, 0.03, a.shape)
    normal_from(a + grain * 0.35, 3.2).save(os.path.join(OUT, 'tread_n.png'))
    col = 0.35 + 0.65 * a
    base = np.array([47, 47, 49]) * col[..., None] * (1 + grain[..., None])
    Image.fromarray(np.clip(base, 0, 255).astype('uint8')).save(os.path.join(OUT, 'tread.png'))


def leather():
    """Pebbled hide from the borders between random cells, tiling."""
    n, cells = 512, 34
    rng = np.random.default_rng(9)
    gx, gy = np.meshgrid(np.arange(cells), np.arange(cells))
    pts = np.stack([(gx + rng.random(gx.shape) * 0.95) / cells, (gy + rng.random(gy.shape) * 0.95) / cells], -1).reshape(-1, 2)
    pts = np.vstack([pts + V for V in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1))])
    from scipy.spatial import cKDTree

    y, x = np.mgrid[0:n, 0:n] / n
    q = cKDTree(pts).query(np.stack([x.ravel(), y.ravel()], 1), k=2)[0].reshape(n, n, 2)
    e = np.clip((q[..., 1] - q[..., 0]) * cells * 1.7, 0, 1)
    hgt = e ** 0.55
    fine = np.asarray(Image.fromarray((rng.random((n, n)) * 255).astype('uint8')).filter(ImageFilter.GaussianBlur(1.2)), float) / 255 - 0.5
    normal_from(hgt * 0.8 + fine * 0.5, 1.5).save(os.path.join(OUT, 'leather_n.png'))


def gauge():
    n = 512
    im = Image.new('RGB', (n * 2, n * 2), '#0c0d0f')
    d = ImageDraw.Draw(im)
    c = n
    f = ImageFont.truetype(FONTS + 'bahnschrift.ttf', 74)
    g = ImageFont.truetype(FONTS + 'bahnschrift.ttf', 40)
    d.ellipse((30, 30, n * 2 - 30, n * 2 - 30), outline='#4a4d50', width=8)
    for i in range(33):
        a = math.radians(225 - i * 270 / 32)
        r0, r1 = (n * 0.86, n * 0.72) if i % 4 == 0 else (n * 0.86, n * 0.79)
        d.line([(c + r0 * math.cos(a), c - r0 * math.sin(a)), (c + r1 * math.cos(a), c - r1 * math.sin(a))], fill='#f1ede2', width=12 if i % 4 == 0 else 6)
        if i % 4 == 0:
            d.text((c + n * 0.57 * math.cos(a), c - n * 0.57 * math.sin(a)), str(i * 5), font=f, fill='#f1ede2', anchor='mm')
    d.text((c, c - n * 0.24), 'km/h', font=g, fill='#c9c4b6', anchor='mm')
    d.rounded_rectangle((c - 130, c + 150, c + 130, c + 250), 14, fill='#b9c2ae')
    d.text((c, c + 200), '000350', font=g, fill='#1b1d18', anchor='mm')
    a = math.radians(225)
    d.line([(c - 40 * math.cos(a), c + 40 * math.sin(a)), (c + n * 0.7 * math.cos(a), c - n * 0.7 * math.sin(a))], fill='#d8361f', width=14)
    d.ellipse((c - 34, c - 34, c + 34, c + 34), fill='#26282b')
    im.resize((n // 2, n // 2), Image.LANCZOS).save(os.path.join(OUT, 'gauge.png'))


if __name__ == '__main__':
    both('classic', classic, classic_words, base='#0b3b33', rough=0.2, metal=0.3)
    both('bullet', bullet, bullet_words, base='#0a0a0b', rough=0.15, metal=0.05)
    both('hunter', hunter, hunter_words, base='#dcdcd7', rough=0.24, metal=0.0)
    both('himalayan', himalayan, himalayan_words, base='#e1e2e0', rough=0.3, metal=0.0)
    both('interceptor', interceptor, twin_words, base='#0b0b0c', rough=0.15, metal=0.05)
    both('gt', gt, gt_words, base='#b10d11', rough=0.18, metal=0.0)
    both('meteor', meteor, meteor_words, base='#12284a', rough=0.18, metal=0.35)
    both('classic', classic_b, classic_words, tail='_b', base='#5d0f13', rough=0.18, metal=0.2)
    both('bullet', bullet, bullet_words, tail='_b', base='#3d0b10', rough=0.15, metal=0.2)
    both('hunter', hunter_b, hunter_b_words, tail='_b', base='#17467f', rough=0.2, metal=0.3)
    both('interceptor', interceptor_b, twin_words, tail='_b', base='#6f1213', rough=0.17, metal=0.2)
    P = dict(table=PANELS, w=512, h=512)
    both('classic', p_classic_b, p_classic_w, tail='_b', **P, base='#5d0f13', rough=0.18, metal=0.2)
    both('bullet', p_bullet, p_bullet_w, tail='_b', **P, base='#3d0b10', rough=0.15, metal=0.2)
    both('classic', p_classic, p_classic_w, **P, base='#e9ebed', rough=0.08, metal=1.0)
    both('bullet', p_bullet, p_bullet_w, **P, base='#0a0a0b', rough=0.15, metal=0.05)
    both('hunter', p_hunter, p_hunter_w, **P, base='#17181a', rough=0.42, metal=0.1)
    both('interceptor', none, p_inter_w, **P, base='#1b1c1e', rough=0.36, metal=0.2)
    both('gt', none, p_gt_w, **P, base='#1b1c1e', rough=0.4, metal=0.2)
    both('meteor', p_meteor, p_meteor_w, **P, base='#12284a', rough=0.18, metal=0.35)
    tread()
    leather()
    gauge()
    print(sorted(os.listdir(OUT)))
