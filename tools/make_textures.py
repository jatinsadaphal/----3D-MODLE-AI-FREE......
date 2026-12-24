# Makes every texture the viewer uses, in code (no downloads). All repeat seamlessly.
# Run:  python tools/make_textures.py      -> public/tex/*.jpg     (*_n.jpg = normal maps, *_e.jpg = lit windows)
import os, math
import numpy as np
from PIL import Image

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "public", "tex")
os.makedirs(OUT, exist_ok=True)
R = np.random.default_rng(21)


def save(name, a, q=88):
    a = np.clip(a, 0, 255).astype(np.uint8)
    Image.fromarray(a).save(os.path.join(OUT, name), quality=q, subsampling=0 if name.endswith("_n.jpg") else 2)
    print(name, a.shape[1], "x", a.shape[0], os.path.getsize(os.path.join(OUT, name)) // 1024, "KB")


def vnoise(H, W, gy, gx):
    g = R.random((gy, gx))
    def ax(n, k):
        t = np.arange(n) * k / n
        i = np.floor(t).astype(int); f = t - i
        return i % k, (i + 1) % k, f * f * (3 - 2 * f)
    y0, y1, fy = ax(H, gy); x0, x1, fx = ax(W, gx)
    fx, fy = fx[None, :], fy[:, None]
    return (g[np.ix_(y0, x0)] * (1 - fx) + g[np.ix_(y0, x1)] * fx) * (1 - fy) + (g[np.ix_(y1, x0)] * (1 - fx) + g[np.ix_(y1, x1)] * fx) * fy


def fbm(H, W, gy, gx, o=5, gain=0.5):
    s, a, t = 0, 1.0, 0
    for _ in range(o):
        s = s + a * vnoise(H, W, min(gy, H), min(gx, W)); t += a; a *= gain; gy *= 2; gx *= 2
    return s / t


def mix(a, b, t):
    a, b = np.array(a, float), np.array(b, float)
    return a + (b - a) * np.clip(t, 0, 1)[..., None]


def normal(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * k
    dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * k
    n = np.stack([-dx, dy, np.ones_like(h)], -1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return (n * 0.5 + 0.5) * 255


def grain(H, W, cath=1.0):
    """Wood figure running along x, 0..1: slow colour bands, fine fibres, short dark pores."""
    warp = fbm(H, W, 5, 2, 4)
    y = np.arange(H)[:, None] / H
    rings = np.sin((y * 9 + warp * 2.6 * cath) * 2 * math.pi) * 0.5 + 0.5
    fib = fbm(H, W, 150, 4, 3, 0.6)
    fine = vnoise(H, W, H // 2, 10)
    pores = (vnoise(H, W, H // 2, 40) > 0.86) * vnoise(H, W, 40, 12)
    return np.clip(0.28 * rings ** 1.5 + 0.36 * fib + 0.2 * fine + 0.28 * warp * 0.6 + pores * 0.22, 0, 1)


S = 1024
# ---- walnut veneer: fine, even, for desks and slats
g = grain(S, S, 0.8)
save("walnut.jpg", mix([132, 92, 62], [66, 42, 27], g * 1.15 - 0.05))
# ---- pale oak planks: 6 rows, staggered joints (2.4 m x 1.2 m... repeats every 2.2 m)
img, hgt = np.zeros((S, S, 3)), np.ones((S, S))
rows = 8; rh = S // rows
big = grain(S, S, 1.0)
for r in range(rows):
    cut = int(R.integers(0, S))
    for k, (a, b) in enumerate(((0, S * 6 // 10), (S * 6 // 10, S))):
        xs = (np.arange(a, b) + cut) % S
        src = np.roll(big, (int(R.integers(0, S)), int(R.integers(0, S))), (0, 1))[r * rh:(r + 1) * rh][:, xs]
        tone = R.uniform(-0.12, 0.12)
        img[r * rh:(r + 1) * rh, xs] = mix([201, 170, 132], [146, 112, 78], src + tone)
        hgt[r * rh:(r + 1) * rh, xs[:2]] = 0
    hgt[r * rh:r * rh + 2] = 0
img[hgt == 0] *= 0.6
save("oak_floor.jpg", img); save("oak_floor_n.jpg", normal(hgt, 1.2))

# ---- herringbone, smoked oak (6:1 blocks in a 12 x 12 cell repeat)
N, cell = 6, 86
Pp = 2 * N * cell
yy, xx = np.mgrid[0:Pp, 0:Pp] / cell
cx, cy = np.floor(xx).astype(int), np.floor(yy).astype(int)
d = cx - cy; m = np.mod(d, 2 * N); c = np.floor_divide(d, 2 * N); hz = m < N
pid = np.where(hz, (cy + c * N) * 7919 + c * 104729, (cx - N - c * N) * 7919 + c * 104729 + 50000)
al = np.where(hz, xx - (cy + 2 * c * N), yy - (cx - 2 * N - 2 * c * N + 1)); ac = np.where(hz, yy - cy, xx - cx)
al = np.mod(al, N)
h = (np.sin((np.mod(pid, 9973)) * 12.9898) * 43758.5453) % 1.0
gx, gy = grain(Pp, Pp, 0.7), grain(Pp, Pp, 0.7).T
gr = np.where(hz, gx, gy)
img = mix([128, 98, 72], [58, 40, 28], gr * 0.85 + (h - 0.5) * 0.55 + 0.05)
e = (ac < 0.022) | (ac > 0.978)
seam = np.zeros_like(e)
seam[:, 1:] |= (np.diff(pid, axis=1) != 0); seam[1:, :] |= (np.diff(pid, axis=0) != 0)
img[e | seam] *= 0.45
hh = np.where(e | seam, 0.0, 1.0) + (h - 0.5) * 0.25
save("herringbone.jpg", img); save("herringbone_n.jpg", normal(hh, 0.9))

# ---- vitrified tile, 1.2 m x 1.2 m: 2 x 1 tiles of 600 x 1200, soft stone clouds, hairline joint
cl = fbm(S, S, 3, 3, 6); v = np.abs(np.sin((fbm(S, S, 4, 4, 5) * 5) * math.pi)); vein = (1 - v) ** 14
img = mix([226, 225, 222], [205, 204, 201], cl) - vein[..., None] * 9
img[:, :S // 2] -= 2.2
j = np.ones((S, S)); j[:2] = 0; j[:, :2] = 0; j[:, S // 2:S // 2 + 2] = 0
img[j == 0] = [168, 167, 164]
save("tile.jpg", img); save("tile_n.jpg", normal(j, 0.5), 80)

# ---- warm grey loop carpet
s = 512
loops = vnoise(s, s, 128, 128) * 0.6 + vnoise(s, s, 256, 256) * 0.4
save("carpet.jpg", mix([176, 160, 140], [132, 116, 98], loops * 0.8 + fbm(s, s, 6, 6, 3) * 0.3)); save("carpet_n.jpg", normal(loops, 2.0), 80)

# ---- fabric weave (tinted by the material colour)
y, x = np.mgrid[0:s, 0:s]
w = 0.5 + 0.5 * np.sin(x * 2 * math.pi / 8) * np.sign(np.sin(y * 2 * math.pi / 16)) ; w2 = 0.5 + 0.5 * np.sin(y * 2 * math.pi / 8)
f = 0.6 * w + 0.4 * w2
save("fabric.jpg", mix([255, 255, 255], [205, 205, 205], f * 0.7 + fbm(s, s, 40, 40, 2) * 0.4)); save("fabric_n.jpg", normal(f + vnoise(s, s, 128, 128) * 0.5, 0.8), 80)

# ---- outside: facade panel, concrete, paving, asphalt, dry earth, grass
save("panel.jpg", mix([240, 237, 231], [226, 223, 216], fbm(s, s, 4, 4, 5)))
save("concrete.jpg", mix([176, 173, 167], [138, 135, 130], fbm(s, s, 5, 5, 6) * 1.1 - 0.05) + R.normal(0, 3, (s, s, 1)))
p = mix([196, 188, 176], [168, 160, 148], fbm(s, s, 10, 10, 5)); t = s // 4
for i in range(4):
    for k in range(4): p[i * t:(i + 1) * t, k * t:(k + 1) * t] += R.uniform(-7, 7)
    p[i * t:i * t + 3] = [140, 133, 122]; p[:, i * t:i * t + 3] = [140, 133, 122]
save("paving.jpg", p)
save("asphalt.jpg", mix([88, 88, 90], [66, 66, 69], fbm(s, s, 6, 6, 6)) + R.normal(0, 7, (s, s, 1)))
e1 = fbm(S, S, 5, 5, 7)
save("earth.jpg", mix([166, 136, 102], [118, 92, 66], e1) * (0.92 + 0.16 * fbm(S, S, 60, 60, 3))[..., None])
gmask = np.clip((fbm(S, S, 6, 6, 6) - 0.47) * 6, 0, 1)
save("field.jpg", mix([158, 134, 98], [110, 118, 64], gmask) * (0.86 + 0.28 * fbm(S, S, 90, 90, 3))[..., None])
save("grass.jpg", mix([104, 128, 66], [70, 92, 44], fbm(s, s, 14, 14, 5)) * (0.82 + 0.36 * vnoise(s, s, 256, 256))[..., None])


# ---- neighbouring buildings: 4 bays x 2 floors (6.4 m x 6.4 m), day map + which windows are lit at night
def facade(name, wall, win, frame, kind):
    H = 512; img = mix(wall, [c * 0.88 for c in wall], fbm(H, H, 6, 6, 5)); em = np.zeros((H, H, 3)); bay, fl = H // 4, H // 2
    for b in range(4):
        for f in range(2):
            x0, y0 = b * bay, f * fl
            if kind == "glass": wx0, wx1, wy0, wy1 = x0 + 3, x0 + bay, y0 + 26, y0 + fl - 30
            elif kind == "balcony": wx0, wx1, wy0, wy1 = (x0 + 18, x0 + bay - 18, y0 + 66, y0 + fl - 22) if b % 2 else (x0 + 34, x0 + bay - 34, y0 + 78, y0 + fl - 86)
            else: wx0, wx1, wy0, wy1 = x0 + 26, x0 + bay - 26, y0 + 62, y0 + fl - 66
            g = np.linspace(1.35, 0.8, wy1 - wy0)[:, None, None]
            img[wy0:wy1, wx0:wx1] = np.array(win, float) * g * R.uniform(0.85, 1.15)
            for a in ((slice(wy0, wy1), slice(wx0, wx0 + 3)), (slice(wy0, wy1), slice(wx1 - 3, wx1)), (slice(wy0, wy0 + 3), slice(wx0, wx1)), (slice(wy1 - 3, wy1), slice(wx0, wx1)), (slice(wy0, wy1), slice((wx0 + wx1) // 2 - 1, (wx0 + wx1) // 2 + 2))): img[a] = frame
            if kind != "glass": img[wy0 - 12:wy0 - 6, wx0 - 8:wx1 + 8] = [c * 0.7 for c in wall]
            if R.random() < 0.5:
                warm = np.array([255, 196, 120], float) if R.random() < 0.75 else np.array([210, 226, 255], float)
                em[wy0 + 3:wy1 - 3, wx0 + 3:wx1 - 3] = warm * np.linspace(1, 0.6, wy1 - wy0 - 6)[:, None, None] * R.uniform(0.45, 1)
                em[wy0:wy1, (wx0 + wx1) // 2 - 1:(wx0 + wx1) // 2 + 2] = 0
    save(f"{name}.jpg", img); save(f"{name}_e.jpg", em, 80)


facade("house_white", [232, 226, 214], [62, 72, 82], [60, 56, 52], "win")
facade("house_ochre", [222, 190, 140], [58, 62, 66], [82, 60, 44], "balcony")
facade("house_grey", [186, 184, 180], [66, 80, 94], [48, 48, 50], "win")
facade("block_glass", [150, 160, 168], [86, 110, 130], [40, 44, 48], "glass")
