// Pictures drawn in code: screens, signs, soft-light shapes, the floor shading, lit windows.
import { canvasTex } from './materials';
import { END, PLAN, blockers } from './layout';
import { rng } from './kit';

const F = '"Hanken Grotesk Variable", "Segoe UI", Arial, sans-serif';
const once = (f) => {
  let v;
  return () => (v ??= f());
};

export const tower = (g, x, y, h, col, bg) => {
  // the building's own silhouette, used as a small mark
  const w = h * 0.62;
  g.fillStyle = col;
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(x + w * 0.62, y);
  g.lineTo(x + w, y + h);
  g.lineTo(x, y + h);
  g.fill();
  g.fillStyle = bg;
  for (let i = 1; i < 6; i++) g.fillRect(x + w * 0.1, y + (h * i) / 6.4, w * (0.46 + i * 0.045), h * 0.055);
};
const rr = (g, x, y, w, h, r) => {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
};

export const screenA = once(() =>
  canvasTex(512, 290, (g, w, h) => {
    g.fillStyle = '#eef1f5';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1d2836';
    g.fillRect(0, 0, 74, h);
    g.fillStyle = '#c9a25c';
    g.fillRect(18, 18, 38, 8);
    g.fillStyle = '#516074';
    for (let i = 0; i < 7; i++) g.fillRect(18, 52 + i * 26, 30 + (i % 3) * 6, 6);
    g.fillStyle = '#fff';
    for (const [x, y, a, b] of [
      [90, 16, 128, 62],
      [228, 16, 128, 62],
      [366, 16, 130, 62],
      [90, 92, 266, 182],
      [370, 92, 126, 182],
    ])
      rr(g, x, y, a, b, 6);
    g.fillStyle = '#26364a';
    g.font = `700 24px ${F}`;
    ['₹4.2 Cr', '86%', '1,284'].forEach((t, i) => g.fillText(t, 102 + i * 138, 56));
    g.strokeStyle = '#2f7dd1';
    g.lineWidth = 4;
    g.beginPath();
    for (let i = 0; i <= 24; i++) g.lineTo(104 + i * 10, 220 - i * 3 - Math.sin(i * 0.8) * 18);
    g.stroke();
    g.fillStyle = 'rgba(47,125,209,.15)';
    g.lineTo(344, 262);
    g.lineTo(104, 262);
    g.fill();
    for (let i = 0; i < 6; i++) {
      g.fillStyle = i % 2 ? '#c9a25c' : '#8fa3b8';
      const b = 40 + ((i * 53) % 90);
      g.fillRect(384 + i * 18, 262 - b, 11, b);
    }
  }),
);
export const screenB = once(() =>
  canvasTex(512, 290, (g, w, h) => {
    g.fillStyle = '#14181f';
    g.fillRect(0, 0, w, h);
    g.strokeStyle = '#2a3442';
    g.lineWidth = 1;
    for (let i = 0; i < 32; i++) {
      g.strokeRect(i * 16, 0, 16, h);
      if (i < 19) g.strokeRect(0, i * 16, w, 16);
    }
    g.strokeStyle = '#7fd0ff';
    g.lineWidth = 3;
    g.strokeRect(70, 50, 290, 190);
    g.beginPath();
    g.moveTo(70, 150);
    g.lineTo(190, 150);
    g.moveTo(190, 50);
    g.lineTo(190, 110);
    g.moveTo(250, 240);
    g.lineTo(250, 160);
    g.lineTo(360, 160);
    g.stroke();
    g.strokeStyle = '#ffc56b';
    g.lineWidth = 2;
    for (const [x, y] of [
      [100, 80],
      [130, 190],
      [290, 90],
      [310, 200],
      [215, 190],
    ])
      g.strokeRect(x, y, 34, 22);
    g.fillStyle = '#1e2530';
    g.fillRect(400, 0, 112, h);
    g.fillStyle = '#5b6b80';
    for (let i = 0; i < 11; i++) g.fillRect(414, 20 + i * 24, 40 + ((i * 31) % 44), 6);
  }),
);
const slide = (bg0, bg1, fg, mark) =>
  canvasTex(1024, 578, (g, w, h) => {
    const G = g.createLinearGradient(0, 0, w, h);
    G.addColorStop(0, bg0);
    G.addColorStop(1, bg1);
    g.fillStyle = G;
    g.fillRect(0, 0, w, h);
    g.globalAlpha = 0.16;
    tower(g, 610, 60, 560, mark, bg1);
    g.globalAlpha = 1;
    tower(g, 92, 120, 92, mark, bg0);
    g.fillStyle = fg;
    g.font = `800 92px ${F}`;
    g.letterSpacing = '10px';
    g.fillText('PRISMA', 88, 330);
    g.font = `500 34px ${F}`;
    g.letterSpacing = '7px';
    g.fillText('BUSINESS CENTRE', 92, 384);
    g.fillStyle = mark;
    g.fillRect(92, 418, 120, 4);
    g.letterSpacing = '1px';
    g.fillStyle = fg;
    g.globalAlpha = 0.75;
    g.font = `500 26px ${F}`;
    g.fillText('AB Road, Indore', 92, 466);
  });
export const tv = {
  minimal: once(() => slide('#f6f6f4', '#d9dbdf', '#17191d', '#17191d')),
  warm: once(() => slide('#2b1d14', '#5b3b24', '#fbeedb', '#e0b26a')),
  dark: once(() => slide('#150608', '#7a1117', '#ffffff', '#ff5147')),
};
export const signTex = (text, col, { w = 1024, h = 256, size = 150, sub, weight = 800, space = 14, bg } = {}) =>
  canvasTex(w, h, (g) => {
    g.clearRect(0, 0, w, h);
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, w, h);
    }
    g.fillStyle = col;
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.font = `${weight} ${size}px ${F}`;
    g.letterSpacing = `${space}px`;
    g.fillText(text, w / 2 + space / 2, sub ? h * 0.42 : h / 2 + 4);
    if (sub) {
      g.font = `600 ${size * 0.3}px ${F}`;
      g.letterSpacing = `${space * 0.9}px`;
      g.fillText(sub, w / 2, h * 0.82);
    }
  });

// soft light: strongest at the top edge, fading down; sides feathered
const field = (w, h, f) =>
  once(() =>
    canvasTex(
      w,
      h,
      (g) => {
        const d = g.createImageData(w, h);
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) {
            const c = 255 * f(x / (w - 1), y / (h - 1));
            d.data.set([c, c, c, 255], (y * w + x) * 4);
          }
        g.putImageData(d, 0, 0);
      },
      { srgb: false },
    ),
  );
export const wash = field(64, 256, (x, y) => Math.exp(-y * 4.2) * (1 - y ** 3) * Math.min(1, Math.min(x, 1 - x) * 9));
export const scallop = field(128, 256, (x, t) => {
  const c = (x - 0.5) * 2,
    W = 0.12 + Math.sqrt(t) * 0.8;
  return Math.max(0, 1 - (c / W) ** 2) ** 1.4 * Math.exp(-t * 2.6) * Math.min(1, t * 9) * (1 - t ** 4);
});
export const pool = field(128, 128, (x, y) => {
  const r = Math.hypot(x - 0.5, y - 0.5) * 2;
  return r < 1 ? (1 - r) ** 2 * (1 - r * 0.4) : 0;
});

// Soft contact shadows for the office suites, worked out from the plan: under furniture and along every wall.
export const PLATE = { x0: -0.3, x1: END + 0.3, z0: -10.9, z1: 0.9 };
export const floorShade = once(() =>
  canvasTex(
    4096,
    1024,
    (g, W, H) => {
      const sx = W / (PLATE.x1 - PLATE.x0),
        sz = H / (PLATE.z1 - PLATE.z0),
        X = (x) => (x - PLATE.x0) * sx,
        Z = (z) => (z - PLATE.z0) * sz,
        OFF = 6000;
      g.fillStyle = '#fff';
      g.fillRect(0, 0, W, H);
      // draw off the page and let only the blurred shadow land on it (works in every browser)
      const soft = (alpha, blur, draw) => {
        g.save();
        g.shadowColor = `rgba(0,0,0,${alpha})`;
        g.shadowBlur = blur * sx;
        g.shadowOffsetX = OFF;
        g.fillStyle = g.strokeStyle = '#000';
        g.translate(-OFF, 0);
        draw();
        g.restore();
      };
      for (const b of blockers().filter((q) => q.x < END))
        for (const [a, r, gr] of [
          [b.shade * 0.75, 0.16, 0],
          [b.shade * 0.5, 0.5, 0.08],
        ])
          soft(a, r, () => {
            g.translate(X(b.x), Z(b.z));
            g.scale(1, sz / sx);
            g.rotate(-b.ry);
            g.fillRect(-(b.w / 2 + gr) * sx, -(b.d / 2 + gr) * sx, (b.w + gr * 2) * sx, (b.d + gr * 2) * sx);
          });
      g.lineJoin = 'miter';
      const room = (a, b, c, d, layers) => {
        g.save();
        g.beginPath();
        g.rect(X(a), Z(b), X(c) - X(a), Z(d) - Z(b));
        g.clip();
        for (const [al, r] of layers)
          soft(al, r, () => {
            g.lineWidth = 0.12 * sx;
            g.strokeRect(X(a), Z(b), X(c) - X(a), Z(d) - Z(b));
          });
        g.restore();
      };
      for (const p of Object.values(PLAN))
        // open to the glass: no wall there, so no shade either
        room(p.rect[0], p.rect[1], p.rect[2], 3, [
          [0.5, 0.18],
          [0.38, 0.7],
        ]);
    },
    { srgb: false },
  ),
);
