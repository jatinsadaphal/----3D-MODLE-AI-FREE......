# Turns stills and takes into the files the floor tour plays, and lines them all up so no cut jumps.
#
#   py tools/lock.py                 uses your AI files from film-work/incoming where they exist, our own 3D for the rest
#   py tools/lock.py --only a        only re-do one take (intro, a, b) or "stills"
#   py tools/lock.py --check         also writes film-work/check/*.jpg with the hover shapes and a ruler drawn on
#
# Put AI files in film-work/incoming with these names (any image or video type, any size, 16:9):
#   aerial  tower  plan  lounge  cabin  meeting   (images)      intro  a  b   (videos)
#
# LOCK: a still is warped onto the video frame it has to replace (tower -> first frame of A, plan -> last frame of A,
# lounge -> last frame of B) using ORB features and a partial affine: move, turn, scale. The hover shapes move with it.
import argparse, glob, json, os, subprocess, sys
import cv2
import numpy as np

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..")
WORK, OUT = os.path.join(ROOT, "film-work"), os.path.join(ROOT, "public", "tour")
W, H = 3840, 2160
PART = 20 * 1048576          # Cloudflare Pages refuses single files over 25 MB, so the 4K takes ship in 20 MB parts
ap = argparse.ArgumentParser(); ap.add_argument("--only", default=""); ap.add_argument("--check", action="store_true"); ap.add_argument("--incoming", default=os.path.join(WORK, "incoming")); ap.add_argument("--out", default=OUT)
A = ap.parse_args(); os.makedirs(A.out, exist_ok=True)


def mine(name, kinds):
    f = [p for p in glob.glob(os.path.join(A.incoming, name + ".*")) if p.rsplit(".", 1)[-1].lower() in kinds]
    return f[0] if f else None


IMG, VID = ("jpg", "jpeg", "png", "webp"), ("mp4", "mov", "webm", "mkv")


def fit(im):       # fill 3840 x 2160, trimming whatever is not 16:9
    h, w = im.shape[:2]; s = max(W / w, H / h); im = cv2.resize(im, (round(w * s), round(h * s)), interpolation=cv2.INTER_AREA if s < 1 else cv2.INTER_LANCZOS4)
    y, x = (im.shape[0] - H) // 2, (im.shape[1] - W) // 2; return im[y:y + H, x:x + W]


def still(name):
    p = mine(name, IMG); return fit(cv2.imread(p or os.path.join(WORK, "ref", name + ".jpg"))), bool(p)


def ends(take):    # first and last frame of a take
    p = mine(take, VID)
    if not p:
        f = sorted(glob.glob(os.path.join(WORK, "frames", take, "*.jpg"))); return cv2.imread(f[0]), cv2.imread(f[-1]), False
    v = cv2.VideoCapture(p); ok, first = v.read(); last = first
    while True:
        ok, f = v.read()
        if not ok: break
        last = f
    return fit(first), fit(last), True


def match(src, dst):   # 2x3 matrix that lays src over dst, how many points agree, and how far off they are
    g = [cv2.createCLAHE(2.5, (8, 8)).apply(cv2.cvtColor(cv2.resize(i, (1920, 1080)), cv2.COLOR_BGR2GRAY)) for i in (src, dst)]
    orb = cv2.ORB_create(9000, 1.2, 8, fastThreshold=8); (k0, d0), (k1, d1) = [orb.detectAndCompute(i, None) for i in g]
    if d0 is None or d1 is None: return np.float64([[1, 0, 0], [0, 1, 0]]), 0, 999.0
    good = [m for m, n in (p for p in cv2.BFMatcher(cv2.NORM_HAMMING).knnMatch(d0, d1, k=2) if len(p) == 2) if m.distance < 0.78 * n.distance]
    if len(good) < 12: return np.float64([[1, 0, 0], [0, 1, 0]]), len(good), 999.0
    a, b = np.float32([k0[m.queryIdx].pt for m in good]), np.float32([k1[m.trainIdx].pt for m in good])
    M, inl = cv2.estimateAffinePartial2D(a, b, method=cv2.RANSAC, ransacReprojThreshold=2.5, maxIters=8000, confidence=0.999)
    if M is None: return np.float64([[1, 0, 0], [0, 1, 0]]), 0, 999.0
    i = inl.ravel() == 1; err = float(np.linalg.norm(a[i] @ M[:, :2].T + M[:, 2] - b[i], axis=1).mean()) * 2
    M = M.copy(); M[:, 2] *= 2; return M, int(i.sum()), err          # back to 3840 wide


def say(M): return f"moved {np.hypot(*(M @ [W / 2, H / 2, 1] - [W / 2, H / 2])):.1f} px, scale {np.hypot(M[0, 0], M[1, 0]):.4f}, turn {np.degrees(np.arctan2(M[1, 0], M[0, 0])):.2f} deg"


def lay(src, M, under):    # warp, and let the video frame show through where the still does not reach
    out = cv2.warpAffine(src, M, (W, H), flags=cv2.INTER_LANCZOS4, borderMode=cv2.BORDER_REPLICATE); mask = cv2.warpAffine(np.full((H, W), 255, np.uint8), M, (W, H))
    if (mask < 250).any(): m = cv2.GaussianBlur(cv2.erode(mask, np.ones((25, 25))), (0, 0), 9)[..., None] / 255.0; out = (out * m + under * (1 - m)).astype(np.uint8)
    return out


def move(pts, M): p = np.float64(pts) * [W, H]; q = p @ M[:, :2].T + M[:, 2]; return [[round(float(x / W), 5), round(float(y / H), 5)] for x, y in q]


def stills():
    maps = json.load(open(os.path.join(WORK, "ref", "maps.json"))); a0, a1, a_mine = ends("a"); _, b1, b_mine = ends("b"); done = {}
    for name, frame, clip in (("tower", a0, a_mine), ("plan", a1, a_mine), ("lounge", b1, b_mine)):
        im, own = still(name); M = np.float64([[1, 0, 0], [0, 1, 0]])
        if own or clip:
            M, n, err = match(im, frame); trust = n >= 40 and 0.85 < np.hypot(M[0, 0], M[1, 0]) < 1.18
            print(f"lock {name}: {n} points agree, {err:.1f} px apart on average, {say(M)}" + ("" if trust else "  -> TOO DIFFERENT, using the video frame itself"))
            im = lay(im, M, frame) if trust else frame.copy()
        done[name] = im
        if name in ("tower", "plan"):      # the shapes were measured on our own render, so follow that picture to the locked one
            ref = cv2.imread(os.path.join(WORK, "ref", name + ".jpg")); G = np.float64([[1, 0, 0], [0, 1, 0]])
            if own or clip:
                G, n, err = match(ref, im); ok = n >= 30 and 0.7 < np.hypot(G[0, 0], G[1, 0]) < 1.4; print(f"  hover shapes: {n} points agree, {say(G)}" + ("" if ok else "  -> NOT RELIABLE, check film-work/check and adjust by hand"));
                if not ok: G = np.float64([[1, 0, 0], [0, 1, 0]])
            for o in maps["floors" if name == "tower" else "rooms"]:
                o["pts"] = move(o["pts"], G)
                if "at" in o: o["at"] = move([o["at"]], G)[0]
            if name == "plan": b = maps["planBox"]; c = np.float64(move([[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], G)); maps["planBox"] = [*c.min(0).tolist(), *c.max(0).tolist()]
    for name in ("cabin", "meeting", "aerial", "showroom", "cafe", "plan7", "games", "play"): done[name] = still(name)[0]
    b, g, r = [int(v) for v in np.median(np.concatenate([done["plan"][:40, -400:].reshape(-1, 3), done["plan"][-40:, -400:].reshape(-1, 3)]), 0)]; maps["navy"] = f"#{r:02x}{g:02x}{b:02x}"
    for n, im in done.items():
        cv2.imwrite(os.path.join(A.out, f"{n}_3840.jpg"), im, [cv2.IMWRITE_JPEG_QUALITY, 93, cv2.IMWRITE_JPEG_PROGRESSIVE, 1]); cv2.imwrite(os.path.join(A.out, f"{n}_1920.jpg"), cv2.resize(im, (1920, 1080), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 88, cv2.IMWRITE_JPEG_PROGRESSIVE, 1])
    extras(maps, {n: bool(mine(n, IMG)) or c for n, c in (("tower", a_mine), ("plan", a_mine), ("lounge", b_mine), ("cabin", False), ("meeting", False), ("showroom", False), ("cafe", False), ("plan7", False), ("games", False), ("play", False))})
    maps["rooms7"] = json.load(open(os.path.join(WORK, "ref7", "maps.json")))["rooms"]
    maps["films"] = [] if a_mine else [f for f in range(4, 9) if f != maps["slot"] and os.path.exists(os.path.join(A.out, f"a{f}_1920.mp4"))]
    json.dump(maps, open(os.path.join(A.out, "maps.json"), "w")); json.dump(maps, open(os.path.join(ROOT, "src", "config", "maps.json"), "w")); print("stills and hover shapes written, plan background", maps["navy"])
    if A.check: check(done, maps)


def extras(maps, used):     # sharper pieces (zoom in) and wider views (zoom out). Only for stills that are still our own 3D
    Z = os.path.join(WORK, "zoom"); maps["zoom"] = {}
    for n in ("tower", "plan", "lounge", "cabin", "meeting", "showroom", "cafe", "plan7", "games", "play"):
        [os.remove(f) for f in glob.glob(os.path.join(A.out, n + "_hd*.jpg")) + glob.glob(os.path.join(A.out, n + "_wide*.jpg"))]
        if used.get(n) or not os.path.exists(os.path.join(Z, n + "_hd0.jpg")): maps["zoom"][n] = {}; continue
        fw, fh, ox, oy = 6720, 3780, 2880, 1620; full, wt = np.zeros((fh, fw, 3), np.float32), np.zeros((fh, fw, 1), np.float32)
        rx, ry = [np.clip(np.arange(z) / o, 0, 1).astype(np.float32) for z, o in ((3840, 960), (2160, 540))]
        for i in range(4):       # blend the overlaps so no seam shows
            x, y = i % 2, i // 2; m = (ry[::-1] if y == 0 else ry)[:, None] * (rx[::-1] if x == 0 else rx)[None, :]; m = np.maximum(m, 1e-4)[..., None]; s = np.s_[y * oy:y * oy + 2160, x * ox:x * ox + 3840]; full[s] += cv2.imread(os.path.join(Z, f"{n}_hd{i}.jpg")).astype(np.float32) * m; wt[s] += m
        full = np.clip(full / wt, 0, 255).astype(np.uint8)
        for i in range(4): x, y = i % 2 * 3360, i // 2 * 1890; cv2.imwrite(os.path.join(A.out, f"{n}_hd{i}.jpg"), full[y:y + 1890, x:x + 3360], [cv2.IMWRITE_JPEG_QUALITY, 90])
        maps["zoom"][n] = {"hd": 4}; w = os.path.join(Z, n + "_wide.jpg")
        if os.path.exists(w):
            im = cv2.imread(w); maps["zoom"][n]["wide"] = 1.8 if n == "tower" else 1.6
            for size in (3840, 1920): cv2.imwrite(os.path.join(A.out, f"{n}_wide_{size}.jpg"), cv2.resize(im, (size, size * 9 // 16), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_JPEG_QUALITY, 88])


def check(done, maps):     # a ruler every 1/20 of the frame, floor lines and room outlines, to read by eye
    d = os.path.join(WORK, "check"); os.makedirs(d, exist_ok=True)
    for name, key in (("tower", "floors"), ("plan", "rooms")):
        im = done[name].copy()
        for i in range(1, 20):
            y, x = H * i // 20, W * i // 20; cv2.line(im, (0, y), (60 if i % 5 else 120, y), (255, 255, 255), 3); cv2.line(im, (x, 0), (x, 60 if i % 5 else 120), (255, 255, 255), 3); cv2.putText(im, str(y), (130, y + 12), 0, 1.1, (255, 255, 255), 2); cv2.putText(im, str(x), (x - 30, 160), 0, 1.1, (255, 255, 255), 2)
        for o in maps[key]:
            p = np.int32(np.float64(o["pts"]) * [W, H]); cv2.polylines(im, [p], True, (80, 200, 255), 4); cv2.putText(im, str(o.get("level", o.get("id"))), tuple(int(v) for v in (p[3] + [14, 44])), 0, 1.3, (80, 200, 255), 3)
        cv2.imwrite(os.path.join(d, name + ".jpg"), im, [cv2.IMWRITE_JPEG_QUALITY, 88])


def frames(name):   # numbered 4K frames of a take, and its speed. A clip of yours is unpacked first
    p = mine(name, VID)
    if not p: return sorted(glob.glob(os.path.join(WORK, "frames", name, "*.jpg"))), 30.0, False
    d = os.path.join(WORK, "frames_ai", name); os.makedirs(d, exist_ok=True); [os.remove(f) for f in glob.glob(os.path.join(d, "*.jpg"))]
    subprocess.run(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-i", p, "-vf", "scale=3840:2160:force_original_aspect_ratio=increase:flags=lanczos,crop=3840:2160", "-q:v", "1", os.path.join(d, "%04d.jpg")], check=True)
    v = cv2.VideoCapture(p); return sorted(glob.glob(os.path.join(d, "*.jpg"))), v.get(cv2.CAP_PROP_FPS) or 30.0, True


def encode(files, fps, out, w, crf, preset):    # frames are fed in one by one, so playing backwards needs no extra memory
    vf = f"scale={w}:{w * 9 // 16}:flags=lanczos:out_color_matrix=bt709:out_range=tv,format=yuv420p"
    f = subprocess.Popen(["ffmpeg", "-hide_banner", "-loglevel", "error", "-y", "-f", "image2pipe", "-c:v", "mjpeg", "-framerate", f"{fps:.4f}", "-i", "-", "-an", "-vf", vf, "-c:v", "libx264", "-preset", preset, "-crf", str(crf), "-profile:v", "high", "-g", str(round(fps)), "-colorspace", "bt709", "-color_primaries", "bt709", "-color_trc", "bt709", "-color_range", "tv", "-movflags", "+faststart", out], stdin=subprocess.PIPE)
    for x in files: f.stdin.write(open(x, "rb").read())
    f.stdin.close(); f.wait() and sys.exit("ffmpeg failed on " + out)


def split(master):          # and note how many parts there are, for the page to fetch
    base = os.path.basename(master); [os.remove(f) for f in glob.glob(os.path.join(A.out, base + ".*"))]; data = open(master, "rb").read(); n = -(-len(data) // PART)
    for i in range(n): open(os.path.join(A.out, f"{base}.{i}"), "wb").write(data[i * PART:(i + 1) * PART])
    p = os.path.join(A.out, "parts.json"); m = json.load(open(p)) if os.path.exists(p) else {}; m[base] = n; json.dump(m, open(p, "w"))


def take(name):
    files, fps, own = frames(name)
    for way in ("",) if name == "intro" else ("", "_back"):
        seq = files[::-1] if way else files
        if name[-1].isdigit(): encode(seq, fps, os.path.join(A.out, f"{name}{way}_1920.mp4"), 1920, 19, "slow"); continue      # the other floors ship in one size
        master = os.path.join(WORK, "masters", f"{name}{way}_3840.mp4"); os.makedirs(os.path.dirname(master), exist_ok=True); encode(seq, fps, master, 3840, 12, "medium"); split(master); encode(seq, fps, os.path.join(A.out, f"{name}{way}_1920.mp4"), 1920, 19, "slow")
    print(name, len(files), "frames from", "your clip" if own else "our 3D", {os.path.basename(f): f"{os.path.getsize(f) / 1048576:.1f} MB" for d in (os.path.join(WORK, "masters"), A.out) for f in sorted(glob.glob(os.path.join(d, name + "_*.mp4")))}, flush=True)


for t in ("intro", "a", "b", "a4", "a5", "a7", "a8", "shop1", "cafe1"):
    if A.only in ("", t) or (A.only == "floors" and t[-1].isdigit() and t[0] == "a"): take(t)
if A.only in ("", "stills"): stills()          # last, because it notes which floors have a film
