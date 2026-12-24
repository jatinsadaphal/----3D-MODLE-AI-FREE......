# The three engines: the 350 single, the 650 twin and the liquid-cooled 450.
import math

import numpy as np
from kit import R, S, T, V, ellipse, frame, inset, lerp, look, resample, rpoly, side, spline, unit
from parts import SLAB, fins, p3, pipe, ring_bolts, ringed


def rrect(w, h, r, cx=0.0, cy=0.0, seg=5):
    return rpoly([(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)], r, seg)


def side_text(k, mat, s, size, x, yz, sg=1, depth=0.0016, font=SLAB, space=1.02, line=0.82):
    """Letters standing on a cover, readable from that side."""
    M = frame((x, *yz), (0, 1, 0), (0, 0, 1), (1, 0, 0)) if sg > 0 else frame((x, *yz), (0, -1, 0), (0, 0, 1), (-1, 0, 0))
    k.text(mat, s, size, M, depth, font, space, 0.0004, line=line)


def footpeg(k, x0, x1, c, r=0.0125, mat='rubber'):
    k.bar('black_satin', (x0, *c), (x0 + (x1 - x0) * 0.35, *c), 0.008, 10)
    a, b = lerp(x0, x1, 0.25), x1
    prof = [(0, 0), (r * 0.8, 0)]
    n = 9
    L = abs(b - a)
    for i in range(n):
        t = i / n * L
        prof += [(r * 0.86, t + L * 0.012), (r, t + L * 0.03), (r, t + L * 0.08), (r * 0.86, t + L * 0.1)]
    prof += [(r * 1.12, L * 0.985), (r * 1.05, L), (0, L)]
    k.lathe(mat, prof, (a, *c), (math.copysign(1, b - a), 0, 0), 16, sharp=60)


def single(k, o, case='case', cover='case', barrel='black_satin', head='black_satin', edge='steel', bolt='steel', words='ink', pipe_x=0.035):
    """The 350: o = centre of the round clutch cover in the side view."""
    s = 0.003117

    def e(px, py):
        return V(o[0] + (px - 353) * s, o[1] + (313 - py) * s)

    def E(*pts):
        return np.array([e(*p) for p in pts])

    # crankcase halves
    core = spline(E((324, 288), (333, 281), (352, 277), (372, 274), (396, 274), (417, 275), (426, 284), (433, 296), (438, 306), (436, 319), (429, 333), (420, 345), (405, 356), (385, 359), (355, 358), (332, 352), (321, 338), (316, 318), (317, 301)), 72, True)
    k.prism(case, core, -0.067, 0.066, 0.004, side(), 2)
    k.prism(case, inset(core, 0.006), -0.004, 0.0035, 0.0, side())
    # right: flange, cover, the two round lids and the timing bulge
    cov = spline(E((329, 297), (338, 288), (352, 284), (367, 285), (380, 287), (394, 290), (408, 295), (420, 304), (427, 315), (428, 327), (421, 336), (409, 340), (396, 340), (384, 342), (371, 346), (357, 347), (342, 343), (331, 334), (325, 322), (324, 308)), 80, True)
    k.prism(case, inset(cov, -0.004), 0.06, 0.0725, 0.0015, side(), 1)
    k.dome(cover, cov, 0.072, 0.034, 0.02, 0.004, 1, seg=5, rings=3, wall=0.006, centre=e(376, 316))
    ring_bolts(k, inset(cov, -0.0005), 0.0745, 1, 0.047, 0.0036, 0.005, bolt)
    c = e(353, 313)
    k.lathe(cover, [(0.0735, 0), (0.0735, 0.03), (0.0715, 0.036), (0.067, 0.039), (0.0655, 0.0405), (0.03, 0.0425), (0, 0.043)], (0.092, *c), (1, 0, 0), 56, sharp=30)
    side_text(k, words, 'ROYAL\nENFIELD', 0.026, 0.1346, c)
    c = e(393, 305)
    k.lathe(cover, [(0.036, 0), (0.036, 0.022), (0.0335, 0.0255), (0.0315, 0.026), (0, 0.0275)], (0.09, *c), (1, 0, 0), 40, sharp=30)
    for a in (40, 160, 280):
        q = c + 0.041 * V(math.cos(math.radians(a)), math.sin(math.radians(a)))
        k.pin(cover, (0.09, *q), (0.111, *q), 0.0075, seg=12)
        k.bolt(bolt, (0.111, *q), (1, 0, 0), 0.0036, 0.004, False)
    k.dome(cover, ellipse(*e(409, 320), 0.05, 0.046, 40), 0.085, 0.035, 0.026, 0.005, 1, seg=5, rings=3)
    # sump with cooling ribs, drain
    k.rbox(case, (0.0, *e(384, 353)), (0.125, 0.13, 0.05), 0.012, 2)
    for i in range(6):
        k.rbox(case, (0.0, *e(359 + i * 9, 362)), (0.12, 0.006, 0.018), 0.002, 1)
    k.bolt(bolt, (0.0, *e(384, 367.5)), (0, 0, -1), 0.009, 0.008)
    # clutch arm, starter, breather
    a = e(350, 292)
    k.lathe(case, [(0.0145, 0), (0.0145, 0.02), (0.012, 0.024), (0.0095, 0.032), (0.0095, 0.042), (0, 0.042)], (0.1, *a), (0, 0, 1), 20)
    k.rbox('steel', (0.1, *(a + V(0.012, 0.046))), (0.014, 0.05, 0.005), 0.002, 1)
    k.tube('rubber', [(0.1, *(a + V(0.034, 0.047))), (0.098, *e(380, 277)), (0.085, *e(420, 279)), (0.06, *e(447, 277)), (0.04, *e(462, 240)), (0.045, *e(470, 190))], 0.0032, 7)
    st = e(352, 271)
    k.lathe(case, [(0.0, -0.075), (0.027, -0.072), (0.0295, -0.06), (0.0295, 0.055), (0.0275, 0.066), (0.02, 0.074), (0, 0.077)], (0, *st), (1, 0, 0), 32, sharp=60)
    for q in (-0.03, 0.01, 0.045):
        ringed(k, case, (q, *st), 0.0295, 0.0015, 32)
    # left: generator cover, sprocket cover, gear lever
    c = e(388, 318)
    k.prism(case, spline(E((330, 292), (352, 285), (385, 286), (412, 295), (424, 312), (420, 334), (402, 348), (372, 350), (345, 346), (328, 332), (322, 312)), 64, True), -0.074, -0.06, 0.002, side(), 1)
    k.lathe(cover, [(0.084, 0), (0.084, 0.022), (0.08, 0.033), (0.071, 0.0405), (0.06, 0.043), (0.058, 0.0415), (0.044, 0.0425), (0.042, 0.045), (0, 0.047)], (-0.072, *c), (-1, 0, 0), 56, sharp=30)
    side_text(k, words, 'ROYAL\nENFIELD', 0.017, -0.1192, c, -1)
    ring_bolts(k, ellipse(*c, 0.092, None, 40), -0.0745, -1, 0.07, 0.0036, 0.005, bolt)
    k.dome(cover, spline(E((322, 300), (340, 293), (356, 298), (362, 315), (357, 336), (340, 343), (324, 335), (317, 317)), 48, True), -0.072, 0.026, 0.014, 0.003, -1, wall=0.006)
    # barrel: base, core, fins
    cy = (e(391, 0)[0], 0)
    core_r = rrect(0.128, 0.13, 0.03, 0, cy[0])
    z = lambda py: e(0, py)[1]  # noqa: E731
    k.prism(case, rrect(0.172, 0.156, 0.024, 0, cy[0]), z(284), z(273), 0.002)
    k.prism(case, rrect(0.158, 0.146, 0.024, 0, cy[0]), z(273), z(270), 0.001)
    k.prism(barrel, core_r, z(272), z(212), 0.0)
    fins(k, barrel, rrect(0.19, 0.172, 0.03, 0, cy[0]), [z(269.5 - i * 3.15) for i in range(7)], 0.0034)
    # head: broader fins, machined edges
    H = rrect(0.212, 0.194, 0.026, 0, e(389.5, 0)[0])
    for i in range(8):
        w = 1.0 if i < 5 else 1 - (i - 4) * 0.028
        P = (H - H.mean(0)) * w + H.mean(0)
        zz = z(245 - i * 4.2)
        k.prism(head, P, zz - 0.0024, zz + 0.0024, 0.0007, None, 1)
        if edge:
            ed = np.vstack([inset(P, -0.00025)])
            k.skin(edge, [np.c_[ed, np.full(len(ed), zz - 0.0017)], np.c_[ed, np.full(len(ed), zz + 0.0017)]], caps=(False, False))
    k.prism(head, rrect(0.15, 0.15, 0.03, 0, cy[0]), z(247), z(213), 0.0)
    for sg in (1, -1):
        k.rbox(head, (sg * 0.1, *e(391.5, 226)), (0.026, 0.036, 0.08), 0.006, 2)
        k.pin(bolt, (sg * 0.112, *e(391.5, 218)), (sg * 0.1155, *e(391.5, 218)), 0.007, seg=14)
    # rocker cover
    y0, y1 = e(364, 0)[0], e(426, 0)[0]
    ro = rpoly(E((363, 215), (365, 208), (374, 204.5), (412, 204.5), (424, 209), (427, 216)), 0.012, 4)
    m = np.array([[x, 0, 0] for x in (0, 0)])
    k.prism(head, ro, -0.074, 0.074, 0.012, side(), 4)
    for x in (-0.04, 0.0, 0.04):
        k.rbox(head, (x, *e(395, 204.2)), (0.008, 0.15, 0.006), 0.002, 1)
    for x in (-0.06, 0.06):
        for px in (370, 419):
            k.bolt(bolt, (x, *e(px, 205)), (0, 0, 1), 0.0045, 0.006)
    # inlet: rubber, throttle body, sensor
    a, b = e(362, 231), e(341, 232)
    k.lathe('rubber', [(0.021, 0), (0.025, 0.004), (0.025, 0.012), (0.022, 0.014), (0.022, 0.03), (0.026, 0.032), (0.026, 0.042), (0.022, 0.044)], (0.01, *a), (0, -1, 0), 24)
    k.rbox('black_satin', (0.01, *(a + V(-0.05, 0))), (0.066, 0.032, 0.056), 0.008, 2)
    k.pin('alloy', (0.043, *(a + V(-0.05, 0))), (0.062, *(a + V(-0.05, 0))), 0.017, seg=20)
    # exhaust port: finned clamp with two studs
    c = V(pipe_x, *e(421, 234))
    d = unit(V(0.12, 1, -0.05))
    k.lathe(edge or head, [(0.02, 0), (0.031, 0), (0.0325, 0.004), (0.0325, 0.012), (0.03, 0.016), (0.0245, 0.018), (0.0245, 0.026), (0.02, 0.026)], c, d, 32, sharp=30)
    for q in range(12):
        m = look(c, d) @ R('z', q / 12 * math.tau)
        with k.at(m):
            k.rbox(edge or head, (0.032, 0, 0.0085), (0.008, 0.0045, 0.013), 0.0012, 1)
    for sg in (-1, 1):
        q = c + V(sg * 0.03, 0.004, sg * 0.018)
        k.bar('steel', q, q + d * 0.03, 0.004, 8)
        k.bolt('steel', q + d * 0.018, d, 0.007, 0.007)
    # spark plug and lead on the left
    q = V(-0.1, *e(404, 230))
    k.bar('rubber', q, q + V(-0.03, 0.012, 0.012), 0.0085, 12)
    k.tube('rubber', [q + V(-0.03, 0.012, 0.012), q + V(-0.045, 0.0, 0.04), q + V(-0.03, -0.03, 0.07)], 0.0038, 8)
    # engine mounts
    for sg in (-1, 1):
        k.prism('black_satin', rpoly(E((424, 292), (452, 280), (454, 290), (438, 306)), 0.006), 0.0, 0.005, 0.001, side(sg * 0.036), 1)
    return e


def twin(k, o, case='case', cover='case', barrel='black_satin', head='black_satin', edge=None, bolt='steel', words=None, badge=False):
    """The 650 parallel twin: o = centre of the long oval cover."""
    s = 0.003006

    def e(px, py):
        return V(o[0] + (px - 355) * s, o[1] + (316 - py) * s)

    def E(*pts):
        return np.array([e(*p) for p in pts])

    core = spline(E((292, 300), (305, 286), (330, 277), (360, 274), (392, 276), (414, 288), (424, 305), (424, 325), (416, 342), (400, 354), (370, 359), (330, 359), (302, 352), (290, 335), (287, 317)), 72, True)
    k.prism(case, core, -0.105, 0.105, 0.006, side(), 2)
    k.prism(case, inset(core, -0.003), -0.0035, 0.0035, 0.001, side(), 1)
    # right cover: a long soft oval with a raised rim and bolts
    ov = spline(E((294, 312), (300, 296), (316, 284), (340, 279), (366, 281), (392, 288), (411, 301), (418, 318), (412, 334), (396, 346), (372, 353), (344, 355), (318, 351), (301, 340), (293, 326)), 88, True)
    k.prism(case, inset(ov, -0.006), 0.1, 0.113, 0.002, side(), 1)
    k.dome(cover, ov, 0.111, 0.046, 0.034, 0.006, 1, seg=6, rings=4, wall=0.004, centre=e(352, 314))
    k.dome(cover, ellipse(*e(352, 311), 0.112, 0.044, 56), 0.146, 0.0175, 0.016, 0.0015, 1, seg=4, rings=3)
    ring_bolts(k, inset(ov, -0.0015), 0.1145, 1, 0.052, 0.0038, 0.005, bolt)
    c = e(348, 346.5)
    k.lathe('alloy', [(0.0135, 0), (0.0135, 0.008), (0.011, 0.011), (0, 0.012)], (0.139, *c), (1, 0, 0), 24)
    k.lathe('gold', [(0.0085, 0.0112), (0, 0.0128)], (0.139, *c), (1, 0, 0), 20)
    if badge:
        c = e(334, 312)
        k.lathe('steel', [(0.034, 0), (0.034, 0.006), (0.032, 0.0075), (0, 0.0085)], (0.158, *c), (1, 0, 0), 40)
        side_text(k, 'ink', 'RE', 0.034, 0.1672, c, 1, 0.001)
    # clutch arm on top of the cover, starter behind the barrels
    a = e(325, 296)
    k.lathe(case, [(0.0135, -0.004), (0.0135, 0.03), (0.0115, 0.034), (0.0095, 0.052), (0, 0.054)], (0.128, *a), (0, 0, 1), 20)
    k.rbox('steel', (0.128, *(a + V(0.015, 0.056))), (0.013, 0.046, 0.005), 0.002, 1)
    k.tube('rubber', [(0.128, *(a + V(0.036, 0.057))), (0.125, *e(370, 273)), (0.1, *e(415, 276)), (0.06, *e(436, 270)), (0.035, *e(447, 235))], 0.0032, 7)
    st = e(341, 270)
    k.lathe(case, [(0, -0.08), (0.03, -0.077), (0.0325, -0.065), (0.0325, 0.07), (0.029, 0.082), (0.018, 0.088), (0, 0.09)], (0, *st), (1, 0, 0), 32, sharp=60)
    # left cover: round generator lid and sprocket guard
    k.prism(case, spline(E((292, 306), (308, 289), (340, 281), (380, 283), (408, 297), (418, 318), (408, 340), (380, 353), (335, 355), (304, 345), (291, 326)), 72, True), -0.113, -0.1, 0.002, side(), 1)
    c = e(376, 318)
    k.lathe(cover, [(0.088, 0), (0.088, 0.02), (0.083, 0.032), (0.072, 0.04), (0.058, 0.0435), (0.056, 0.0415), (0, 0.0445)], (-0.111, *c), (-1, 0, 0), 56, sharp=30)
    ring_bolts(k, ellipse(*c, 0.096, None, 40), -0.1145, -1, 0.075, 0.0038, 0.005, bolt)
    k.dome(cover, spline(E((294, 306), (312, 294), (334, 300), (344, 320), (336, 342), (314, 349), (296, 336), (290, 320)), 48, True), -0.111, 0.03, 0.018, 0.003, -1, wall=0.006)
    # sump
    k.rbox(case, (0, *e(352, 360)), (0.17, 0.2, 0.034), 0.01, 2)
    for i in range(8):
        k.rbox(case, (0, *e(324 + i * 8, 366)), (0.165, 0.006, 0.014), 0.002, 1)
    # barrels and head lean forward a little
    piv = e(385, 274)
    M = T(0, *piv) @ R('x', -math.radians(7.5))
    with k.at(M):
        W = 0.335
        k.prism(barrel, rrect(W * 0.86, 0.15, 0.03), -0.012, 0.165, 0.002)
        n = 17
        for i in range(n):
            t = i / (n - 1)
            z = 0.012 + i * 0.0096
            d = lerp(0.158, 0.236, min(t * 1.35, 1) ** 0.8)
            w = lerp(W * 0.93, W * 1.03, min(t * 1.35, 1))
            P = rrect(w, d, 0.028)
            k.prism(head if i > 8 else barrel, P, z - 0.0021, z + 0.0021, 0.0006, None, 1)
            if edge and i > 8:
                P = inset(P, -0.00025)
                k.skin(edge, [np.c_[P, np.full(len(P), z - 0.0015)], np.c_[P, np.full(len(P), z + 0.0015)]], caps=(False, False))
        # rocker cover: a dome over each cylinder joined by a saddle
        for sg in (-1, 1):
            rings = []
            for u in np.linspace(0, 1, 9):
                a = u * math.pi / 2
                sc = math.cos(a) ** 0.55
                z = 0.172 + 0.066 * math.sin(a) ** 0.9
                P = rrect(0.158 * max(sc, 0.12), 0.216 * max(sc, 0.12) * lerp(1, 0.96, u), 0.05 * max(sc, 0.12), sg * 0.083, 0, 7)
                rings.append(np.c_[P, np.full(len(P), z)])
            k.skin(head, rings, sharp=60)
            for y in (-0.034, 0.034):
                k.tube(head, [(sg * 0.083 + x, y, 0.172 + 0.071 * math.cos(x / 0.083 * math.pi / 2) ** 0.62) for x in np.linspace(-0.079, 0.079, 13)], 0.0045, 7)
            for y in (-0.082, 0.082):
                k.bolt(bolt, (sg * 0.15, y, 0.186), (0, 0, 1), 0.005, 0.007)
        k.rbox(head, (0, 0, 0.18), (0.05, 0.15, 0.05), 0.012, 2)
        # side pillar between the fins, plugs
        for sg in (-1, 1):
            k.rbox(head, (sg * (W * 0.515), 0.012, 0.12), (0.014, 0.034, 0.1), 0.005, 2)
            q = V(sg * 0.12, 0.112, 0.15)
            k.bar('rubber', q, q + V(0, 0.03, 0.02), 0.0085, 12)
            k.tube('rubber', [q + V(0, 0.03, 0.02), q + V(-sg * 0.01, 0.04, 0.06), q + V(-sg * 0.05, 0.0, 0.1)], 0.0036, 8)
    # throttle bodies with their bright lids, stubs to the air box
    for sg in (-1, 1):
        c = V(sg * 0.075, *e(338, 223))
        k.lathe('rubber', [(0.02, -0.03), (0.024, -0.026), (0.024, 0.026), (0.02, 0.03)], c, (0, 1, 0), 22)
        k.rbox('black_satin', c, (0.06, 0.036, 0.07), 0.008, 2)
        m = T(sg * 0.118, *e(338, 223)) @ R('x', math.radians(-6))
        with k.at(m):
            k.rbox('alloy', (0, 0, 0), (0.026, 0.064, 0.1), 0.011, 3)
            k.rbox('steel', (sg * 0.0125, 0, 0), (0.004, 0.046, 0.078), 0.006, 2)
            for y, z in ((-0.02, 0.036), (0.02, -0.036)):
                k.bolt(bolt, (sg * 0.014, y, z), (sg, 0, 0), 0.0036, 0.003, False)
    # vent hose
    k.tube('rubber', [(0.05, *e(325, 268)), (0.052, *e(323, 256)), (0.05, *e(315, 251)), (0.03, *e(303, 250))], 0.0072, 10)
    return e


def oil_cooler(k, top, bottom, w=0.2, depth=0.032, mat='black_satin'):
    a, b = V(0, *top), V(0, *bottom)
    d = unit(b - a)
    L = np.linalg.norm(b - a)
    M = look((a + b) / 2, d, (1, 0, 0))  # x, y across, z along the drop
    fwd = unit(np.cross(d, V(1, 0, 0)))
    F = frame((a + b) / 2, (1, 0, 0), -fwd if fwd[1] < 0 else fwd, d)
    with k.at(F):
        for s in (-1, 1):
            k.rbox(mat, (s * w / 2, 0, 0), (0.02, depth, L), 0.006, 2)
        n = int(L / 0.0105)
        for i in range(n):
            z = -L / 2 + (i + 0.5) * L / n
            k.rbox(mat, (0, 0, z), (w, depth * 0.8, 0.0032), 0.001, 1)
        k.rbox('grille', (0, 0, 0), (w * 0.97, depth * 0.45, L * 0.97), 0.001, 1)


def sherpa(k, o, case='case_black', cover='case_black', bolt='steel'):
    """The 450: o = centre of the clutch lid."""
    s = 0.003275

    def e(px, py):
        return V(o[0] + (px - 343) * s, o[1] + (310 - py) * s)

    def E(*pts):
        return np.array([e(*p) for p in pts])

    core = rpoly(E((308, 330), (312, 306), (326, 290), (346, 283), (372, 286), (392, 298), (404, 318), (402, 338), (388, 352), (352, 360), (324, 354), (310, 344)), 0.03)
    k.prism(case, core, -0.1, 0.1, 0.006, side(), 2)
    cov = spline(E((311, 326), (316, 306), (328, 292), (345, 286), (362, 289), (380, 296), (392, 309), (395, 324), (388, 340), (370, 349), (346, 352), (326, 347), (314, 338)), 80, True)
    k.prism(case, inset(cov, -0.006), 0.095, 0.108, 0.002, side(), 1)
    k.dome(cover, cov, 0.106, 0.032, 0.022, 0.003, 1, seg=5, wall=0.006, centre=e(350, 320))
    ring_bolts(k, inset(cov, -0.001), 0.1095, 1, 0.05, 0.0038, 0.005, bolt)
    for (px, py), r, h in (((343, 310), 0.056, 0.018), ((374, 314), 0.032, 0.014)):
        c = e(px, py)
        k.lathe(cover, [(r + 0.004, 0), (r + 0.004, h * 0.7), (r, h), (r - 0.004, h), (r - 0.006, h - 0.003), (0, h - 0.002)], (0.132, *c), (1, 0, 0), 48, sharp=30)
    k.dome(case, spline(E((330, 300), (356, 290), (386, 300), (396, 320), (384, 342), (352, 350), (326, 340), (318, 320)), 64, True), -0.1, 0.036, 0.022, 0.003, -1, wall=0.008)
    c = e(370, 318)
    k.lathe(cover, [(0.07, 0), (0.07, 0.012), (0.064, 0.018), (0.052, 0.0195), (0.05, 0.017), (0, 0.0185)], (-0.134, *c), (-1, 0, 0), 48, sharp=30)
    # barrel and head lean forward, ribbed for the water jacket
    a, b = e(391, 297), e(405, 234)
    d = unit(b - a)
    ang = math.atan2(d[0], d[1])
    L = np.linalg.norm(b - a)
    with k.at(T(0, *a) @ R('x', -ang)):
        k.prism(case, rrect(0.152, 0.118, 0.022), -0.03, L * 0.52, 0.003)
        for i in range(5):
            y = -0.045 + i * 0.0225
            for sg in (-1, 1):
                k.rbox(case, (sg * 0.076, y, L * 0.22), (0.012, 0.008, L * 0.42), 0.003, 1)
        k.prism(case, rrect(0.182, 0.148, 0.02), L * 0.5, L * 0.56, 0.002)
        k.prism(case, rrect(0.172, 0.138, 0.018), L * 0.56, L * 0.9, 0.003)
        for i in range(4):
            y = -0.05 + i * 0.033
            for sg in (-1, 1):
                k.rbox(case, (sg * 0.088, y, L * 0.74), (0.009, 0.01, L * 0.3), 0.003, 1)
        k.prism(case, rrect(0.168, 0.15, 0.026), L * 0.9, L * 1.1, 0.012, None, 4)
        for x in (-0.07, 0.07):
            for y in (-0.06, 0.06):
                k.bolt(bolt, (x, y, L * 1.1), (0, 0, 1), 0.005, 0.006)
        for sg in (-1, 1):
            k.pin(bolt, (sg * 0.092, 0.0, L * 0.7), (sg * 0.1, 0.0, L * 0.7), 0.0105, seg=18)
    # water pump and hose
    c = e(398, 332)
    k.lathe(case, [(0, 0.03), (0.03, 0.03), (0.034, 0.024), (0.034, 0)], (0.1, *c), (1, 0, 0), 28)
    pipe(k, 'rubber', [(0.115, *e(405, 330)), (0.112, *e(417, 318)), (0.1, *e(424, 300)), (0.07, *e(430, 282))], 0.0125, 14)
    st = e(338, 279)
    k.lathe(case, [(0, -0.07), (0.028, -0.067), (0.03, -0.055), (0.03, 0.055), (0.027, 0.066), (0, 0.07)], (0, *st), (1, 0, 0), 28, sharp=60)
    return e
