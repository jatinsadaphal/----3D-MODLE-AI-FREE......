// Office furniture, each piece built once in real metres facing +z, with its feet at y = 0.
// "Facing" for a desk means the way the person sitting at it looks.
import * as THREE from 'three';
import { Kit, rng } from '../lib/kit';

const PI = Math.PI;

export function chair(k, type) {
  if (type === 'guest') {
    for (const s of [-1, 1]) {
      // sled base
      k.bar('chairMetal', [s * 0.24, 0.015, 0.24], [s * 0.24, 0.015, -0.24], 0.012);
      k.bar('chairMetal', [s * 0.24, 0.015, 0.23], [s * 0.24, 0.66, 0.16], 0.012);
      k.bar('chairMetal', [s * 0.24, 0.015, -0.23], [s * 0.24, 0.66, -0.2], 0.012);
      k.box('chairMetal', s * 0.24, 0.665, -0.02, 0.045, 0.025, 0.36, { r: 0.012 });
    }
    k.box('chair', 0, 0.45, 0.02, 0.46, 0.07, 0.46, { r: 0.03, seg: 3 });
    k.box('chair', 0, 0.71, -0.215, 0.45, 0.44, 0.055, { r: 0.027, seg: 3, rx: -0.13 });
    return;
  }
  const boss = type === 'boss';
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * PI * 2 + 0.3;
    k.bar('chairMetal', [0, 0.1, 0], [Math.sin(a) * 0.3, 0.065, Math.cos(a) * 0.3], 0.017);
    k.ball('chairMetal', Math.sin(a) * 0.3, 0.03, Math.cos(a) * 0.3, 0.03, 1, 8);
  }
  k.cyl('chairMetal', 0, 0.25, 0, 0.026, 0.32);
  k.cyl('chairMetal', 0, 0.1, 0, 0.045, 0.06);
  k.box('chairMetal', 0, 0.415, -0.02, 0.2, 0.035, 0.26);
  k.box('chair', 0, 0.47, 0.02, 0.5, 0.085, 0.49, { r: 0.04, seg: 3 });
  const bh = boss ? 0.74 : 0.56;
  k.box('chair', 0, 0.58 + bh / 2, -0.245, 0.47, bh, boss ? 0.085 : 0.055, { r: 0.04, seg: 3, rx: -0.12 });
  if (boss) k.box('chair', 0, 0.58 + bh + 0.06, -0.325, 0.3, 0.17, 0.075, { r: 0.035, seg: 3, rx: -0.12 });
  k.bar('chairMetal', [0, 0.41, -0.12], [0, 0.72, -0.27], 0.02);
  for (const s of [-1, 1]) {
    k.bar('chairMetal', [s * 0.27, 0.45, -0.04], [s * 0.28, 0.67, -0.05], 0.014);
    k.box('chairMetal', s * 0.28, 0.68, 0.0, 0.07, 0.028, 0.26, { r: 0.013 });
  }
}

function monitor(k, x, z, ry, screen, w = 0.61) {
  const h = w * 0.565;
  k.at(x, 0, z, ry, () => {
    k.box('gear', 0, 0.755, 0.0, 0.24, 0.012, 0.18, { r: 0.005 });
    k.box('gear', 0, 0.89, 0.035, 0.045, 0.28, 0.02);
    k.box('gear', 0, 1.06, 0.012, w, h + 0.025, 0.022, { r: 0.008 });
    k.plane(screen, 0, 1.063, -0.0005, w - 0.018, h, { ry: PI });
  });
}
function deskTop(k, w, d, x = 0, z = 0) {
  k.box('desk', x, 0.735, z, w, 0.028, d, { r: 0.006, seg: 1 });
}
function legsA(k, x, d) {
  for (const s of [-1, 1]) k.box('deskLeg', x, 0.36, s * (d / 2 - 0.06), 0.04, 0.72, 0.04);
  k.box('deskLeg', x, 0.7, 0, 0.04, 0.04, d - 0.1);
}
function clutter(k, seed) {
  const R = rng(seed * 997 + 3);
  k.box('gear', 0, 0.757, -0.16, 0.42, 0.014, 0.13, { r: 0.006 });
  k.box('gear', 0.32, 0.762, -0.15, 0.06, 0.028, 0.1, { r: 0.013, seg: 3 });
  if (R() < 0.7) k.box('paper', -0.46, 0.751, -0.08, 0.21, 0.005, 0.297, { ry: 0.15 + R() * 0.4 });
  if (R() < 0.6) {
    k.cyl('mug', 0.5, 0.795, 0.02, 0.038, 0.09);
  }
  if (R() < 0.5) {
    for (let i = 0; i < 3; i++)
      k.box(i % 2 ? 'paper' : 'book', -0.5, 0.762 + i * 0.024, 0.2, 0.2 - i * 0.01, 0.022, 0.26, { ry: i * 0.08 });
  }
}

export function desk(k, v = 0) {
  deskTop(k, 1.34, 0.7);
  for (const s of [-1, 1]) legsA(k, s * 0.62, 0.7);
  k.box('deskPanel', 0, 0.5, 0.32, 1.18, 0.34, 0.016);
  monitor(k, 0, 0.12, 0, v % 2 ? 'screenB' : 'screenA');
  clutter(k, v + 1);
  k.box('storage', 0.42, 0.33, 0.04, 0.38, 0.56, 0.5, { r: 0.006, seg: 1 });
  k.box('underGlow', 0, 0.712, 0.3, 1.16, 0.012, 0.012);
}
export function bench(k, n) {
  // two rows of desks, back to back, long side along x
  const L = n * 1.4;
  for (const s of [-1, 1])
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * 1.4;
      k.at(x, 0, s * 0.37, s > 0 ? PI : 0, () => {
        deskTop(k, 1.385, 0.71);
        monitor(k, 0, 0.1, 0, (i + (s > 0)) % 2 ? 'screenB' : 'screenA');
        clutter(k, i * 3 + s + 5);
      });
    }
  for (let i = 0; i <= n; i++) legsA(k, (i - n / 2) * 1.4 * 0.985, 1.42);
  k.box('screenFab', 0, 0.99, 0, L - 0.08, 0.42, 0.028, { r: 0.01, seg: 1 });
  k.box('deskLeg', 0, 0.62, 0, L - 0.1, 0.09, 0.2);
  for (const s of [-1, 1]) k.box('underGlow', 0, 0.712, s * 0.66, L - 0.1, 0.012, 0.012);
}
export function exec(k, theme) {
  k.box('desk', 0, 0.74, 0, 1.95, 0.05, 0.88, { r: 0.012 });
  if (theme === 'warm') {
    for (const s of [-1, 1]) k.box('desk', s * 0.88, 0.36, 0, 0.05, 0.71, 0.8);
    k.box('desk', 0, 0.42, 0.33, 1.7, 0.56, 0.03);
    k.box('brass', 0, 0.7, 0.35, 1.7, 0.014, 0.012);
  } else {
    for (const s of [-1, 1]) legsA(k, s * 0.86, 0.84);
    k.box('deskPanel', 0, 0.48, 0.34, 1.66, 0.4, 0.02);
  }
  k.box('underGlow', 0, 0.708, 0.38, 1.8, 0.014, 0.014);
  // laptop, notebook, pen, lamp
  k.box('laptop', -0.05, 0.773, -0.1, 0.33, 0.014, 0.23, { r: 0.005 });
  k.box('laptop', -0.05, 0.885, 0.045, 0.33, 0.215, 0.009, { rx: 0.28 });
  k.plane('screenB', -0.05, 0.886, 0.039, 0.31, 0.195, { ry: PI, rx: -0.28 });
  k.box('book', 0.42, 0.777, -0.14, 0.17, 0.02, 0.24, { ry: -0.2 });
  k.bar('brass', [0.36, 0.794, -0.2], [0.45, 0.794, -0.07], 0.005);
  if (theme === 'dark') {
    // studio desk: two microphones on arms and a wide screen
    monitor(k, -0.62, 0.05, 0.35, 'screenA', 0.74);
    for (const s of [-1, 1]) {
      const x = s * 0.72;
      k.bar('gear', [x, 0.76, 0.32], [x - s * 0.06, 1.18, 0.26], 0.011);
      k.bar('gear', [x - s * 0.06, 1.18, 0.26], [x - s * 0.36, 1.1, 0.06], 0.01);
      k.cyl('gear', x - s * 0.38, 1.06, 0.03, 0.034, 0.17, { rx: 0.5 });
      k.cyl('chairMetal', x - s * 0.38, 1.0, -0.005, 0.036, 0.05, { rx: 0.5 });
    }
  } else {
    k.cyl('brass', 0.78, 0.775, 0.22, 0.075, 0.02);
    k.bar('brass', [0.78, 0.78, 0.22], [0.78, 1.16, 0.22], 0.008);
    k.bar('brass', [0.78, 1.16, 0.22], [0.6, 1.2, 0.12], 0.007);
    k.cyl('shade', 0.58, 1.16, 0.11, 0.09, 0.1, { r2: 0.045 });
    k.cyl('lamp', 0.58, 1.108, 0.11, 0.075, 0.006);
  }
}
export function sofa(k, W) {
  const D = 0.88;
  for (const x of [-1, 1])
    for (const z of [-1, 1]) k.cyl('sofaLeg', x * (W / 2 - 0.12), 0.06, z * (D / 2 - 0.1), 0.017, 0.12);
  k.box('sofa', 0, 0.22, 0, W, 0.2, D, { r: 0.045, seg: 3 });
  const n = W > 2.05 ? 3 : 2,
    cw = (W - 0.36) / n;
  for (let i = 0; i < n; i++) {
    const x = -W / 2 + 0.18 + cw * (i + 0.5);
    k.box('sofa', x, 0.385, 0.08, cw - 0.012, 0.17, D - 0.24, { r: 0.055, seg: 4 });
    k.box('sofa', x, 0.63, -D / 2 + 0.25, cw - 0.02, 0.42, 0.19, { r: 0.075, seg: 4, rx: -0.16 });
  }
  k.box('sofa', 0, 0.5, -D / 2 + 0.09, W, 0.6, 0.18, { r: 0.06, seg: 3 });
  for (const s of [-1, 1]) k.box('sofa', s * (W / 2 - 0.085), 0.41, 0, 0.17, 0.4, D, { r: 0.055, seg: 3 });
  k.box('cushion', -W / 2 + 0.42, 0.63, -D / 2 + 0.42, 0.42, 0.42, 0.13, { r: 0.06, seg: 4, rx: -0.38, ry: 0.15 });
  k.box('cushion2', W / 2 - 0.44, 0.62, -D / 2 + 0.42, 0.4, 0.4, 0.13, { r: 0.06, seg: 4, rx: -0.38, ry: -0.2 });
}
export function arm(k) {
  for (const s of [-1, 1]) {
    k.bar('sofaLeg', [s * 0.3, 0.01, 0.28], [s * 0.26, 0.28, 0.22], 0.014);
    k.bar('sofaLeg', [s * 0.3, 0.01, -0.3], [s * 0.24, 0.28, -0.22], 0.014);
  }
  k.box('arm', 0, 0.34, 0.03, 0.62, 0.15, 0.62, { r: 0.06, seg: 4 });
  k.box('arm', 0, 0.62, -0.28, 0.66, 0.56, 0.12, { r: 0.055, seg: 4, rx: -0.2 });
  for (const s of [-1, 1]) k.box('arm', s * 0.335, 0.47, -0.02, 0.09, 0.32, 0.58, { r: 0.04, seg: 4 });
}
export function coffee(k, theme) {
  // long side along x
  if (theme === 'warm') {
    k.cyl('marble', -0.18, 0.35, 0, 0.36, 0.03);
    k.cyl('brass', -0.18, 0.17, 0, 0.16, 0.34, { r2: 0.05 });
    k.cyl('table', 0.3, 0.27, 0.05, 0.26, 0.03);
    k.cyl('brass', 0.3, 0.13, 0.05, 0.12, 0.26, { r2: 0.035 });
  } else {
    k.box('table', 0, 0.34, 0, 1.1, 0.035, 0.58, { r: 0.01, seg: 1 });
    for (const x of [-1, 1]) for (const z of [-1, 1]) k.box('deskLeg', x * 0.51, 0.16, z * 0.25, 0.025, 0.33, 0.025);
    k.box('deskLeg', 0, 0.09, 0, 1.0, 0.018, 0.5);
  }
  k.box('book', -0.2, 0.378, 0.05, 0.27, 0.03, 0.2, { ry: 0.2 });
  k.box('paper', -0.2, 0.402, 0.05, 0.23, 0.02, 0.17, { ry: -0.1 });
  k.cyl('mug', 0.3, 0.38 - (theme === 'warm' ? 0.08 : 0), 0.05, 0.06, 0.05, { r2: 0.09 });
}
export function round(k, theme) {
  k.cyl(theme === 'warm' ? 'marble' : 'table', 0, 0.735, 0, 0.6, 0.03, { seg: 56 });
  k.cyl(theme === 'warm' ? 'brass' : 'deskLeg', 0, 0.37, 0, 0.045, 0.72);
  k.cyl(theme === 'warm' ? 'brass' : 'deskLeg', 0, 0.012, 0, 0.32, 0.024, { seg: 40 });
  k.box('laptop', 0.18, 0.757, 0.2, 0.3, 0.012, 0.21, { r: 0.005, ry: 0.6 });
  k.box('paper', -0.22, 0.753, -0.1, 0.21, 0.004, 0.297, { ry: 0.7 });
  k.cyl('mug', -0.05, 0.795, -0.3, 0.038, 0.09);
}
export function table(k, w, d) {
  k.box('table', 0, 0.735, 0, w, 0.036, d, { r: 0.015, seg: 1 });
  for (const s of [-1, 1]) {
    k.box('deskLeg', 0, 0.36, s * (d / 2 - 0.5), 0.62, 0.7, 0.05);
    k.box('deskLeg', 0, 0.015, s * (d / 2 - 0.5), 0.74, 0.03, 0.12);
  }
  k.box('gear', 0, 0.757, 0, 0.16, 0.012, 0.5, { r: 0.005 });
  for (const s of [-1, 1])
    for (const z of [-0.85, 0, 0.85])
      if (z + s !== 1) k.box('paper', s * (w / 2 - 0.22), 0.755, z, 0.297, 0.004, 0.21, { ry: 0.05 * s });
}
export function cred(k, W, theme) {
  k.box('storage', 0, 0.42, 0, W, 0.62, 0.42, { r: 0.006, seg: 1 });
  k.box('storageTop', 0, 0.742, 0, W + 0.02, 0.026, 0.44, { r: 0.006, seg: 1 });
  const n = Math.round(W / 0.55);
  for (let i = 1; i < n; i++) k.box('seam', -W / 2 + (W * i) / n, 0.42, 0.2105, 0.005, 0.6, 0.002);
  for (const s of [-1, 1]) k.box('deskLeg', s * (W / 2 - 0.12), 0.055, 0, 0.03, 0.11, 0.36);
  for (let i = 0; i < 6; i++)
    k.box(i % 3 ? 'book' : 'paper', -W / 2 + 0.2 + i * 0.036, 0.865, 0.0, 0.03, 0.2 + (i % 2) * 0.035, 0.16);
  k.cyl(theme === 'warm' ? 'brass' : 'pot', W / 2 - 0.3, 0.86, 0, 0.07, 0.21, { r2: 0.045 });
  k.ball('pot', W / 2 - 0.56, 0.82, 0.02, 0.065);
}
export function reception(k, theme) {
  // counter facing +z, long side along x
  const W = 2.2;
  k.box('counter', 0, 0.54, 0.22, W, 1.08, 0.09, { r: 0.01, seg: 1 });
  k.box('counterTop', 0, 1.095, 0.17, W + 0.06, 0.035, 0.34, { r: 0.01, seg: 1 });
  for (const s of [-1, 1]) k.box('counter', s * (W / 2 - 0.035), 0.54, -0.08, 0.07, 1.08, 0.6);
  k.box('desk', 0, 0.735, -0.08, W - 0.16, 0.03, 0.56);
  monitor(k, 0.3, 0.0, 0, 'screenA', 0.54);
  k.box('counterGlow', 0, 0.03, 0.272, W - 0.06, 0.018, 0.008);
  k.plane('sign', 0, 0.68, 0.268, 1.15, 0.29);
  if (theme === 'warm')
    for (let i = 0; i < 34; i++) k.box('slat', -W / 2 + 0.05 + i * 0.0637, 0.27, 0.273, 0.034, 0.46, 0.014);
}
function leaf(L, w, bend, seg = 6) {
  const P = [],
    N = [],
    U = [],
    I = [];
  for (let i = 0; i <= seg; i++) {
    const t = i / seg,
      a = -bend * t * t,
      r = L * t,
      ww = w * Math.sin(PI * Math.min(1, t * 0.96 + 0.04)) ** 0.75;
    const y = Math.sin(0.5 + a) * r,
      z = Math.cos(0.5 + a) * r;
    for (const s of [-1, 0, 1]) {
      P.push(s * ww, y + Math.abs(s) * ww * 0.32, z);
      N.push(-s * 0.35, 0.86, -0.3);
      U.push(s * 0.5 + 0.5, t);
    }
    if (i < seg) {
      const k = i * 3;
      I.push(k, k + 3, k + 1, k + 1, k + 3, k + 4, k + 1, k + 4, k + 2, k + 2, k + 4, k + 5);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  g.setIndex(I);
  return g;
}
export function plant(k, v = 0) {
  const R = rng(v * 71 + 5);
  if (v === 1) {
    // tall fiddle-leaf
    k.cyl('pot', 0, 0.19, 0, 0.15, 0.38, { r2: 0.19 });
    k.cyl('soil', 0, 0.372, 0, 0.17, 0.01);
    k.bar('stem', [0, 0.36, 0], [0.05, 1.7, 0.03], 0.014);
    for (let i = 0; i < 26; i++) {
      const t = i / 26,
        a = i * 2.4;
      k.add(
        'leaf',
        leaf(0.27 + R() * 0.1, 0.085 + R() * 0.03, 0.9),
        new THREE.Matrix4().makeRotationY(a).setPosition(0.05 * t, 0.75 + t * 0.98, 0.03 * t),
        { uv: false },
      );
    }
  } else {
    // broad leaves on long stems / slim snake plant
    k.cyl('pot', 0, 0.2, 0, 0.17, 0.4, { r2: 0.2 });
    k.cyl('soil', 0, 0.392, 0, 0.18, 0.01);
    const n = v === 2 ? 20 : 17;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + R(),
        t = 0.5 + R() * 0.5;
      if (v === 2) {
        const g = leaf(0.6 + R() * 0.4, 0.036, 0.12, 5);
        k.add(
          'leaf',
          g,
          new THREE.Matrix4()
            .makeRotationY(a)
            .multiply(new THREE.Matrix4().makeRotationX(-0.75 + R() * 0.2))
            .setPosition(Math.sin(a) * 0.06, 0.38, Math.cos(a) * 0.06),
          { uv: false },
        );
      } else {
        const h = 0.55 + t * 0.62,
          r = 0.06 + (1 - t) * 0.2;
        k.bar('stem', [Math.sin(a) * 0.04, 0.38, Math.cos(a) * 0.04], [Math.sin(a) * r, h, Math.cos(a) * r], 0.007, 5);
        k.add(
          'leaf',
          leaf(0.31 + R() * 0.08, 0.115 + R() * 0.035, 1.35),
          new THREE.Matrix4().makeRotationY(a).setPosition(Math.sin(a) * r, h, Math.cos(a) * r),
          { uv: false },
        );
      }
    }
  }
}
export function corner(k, theme) {
  // the free corner of the cabin: plant, floor lamp or studio light
  if (theme === 'minimal') return plant(k, 1);
  if (theme === 'warm') {
    k.cyl('brass', 0, 0.012, 0, 0.16, 0.024);
    k.bar('brass', [0, 0, 0], [0, 1.55, 0], 0.011);
    k.cyl('shade', 0, 1.62, 0, 0.21, 0.28, { r2: 0.16, open: true });
    k.ball('lamp', 0, 1.6, 0, 0.055);
    return;
  }
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * PI * 2;
    k.bar('gear', [0, 0.75, 0], [Math.sin(a) * 0.33, 0, Math.cos(a) * 0.33], 0.011);
  }
  k.bar('gear', [0, 0.7, 0], [0, 1.85, 0], 0.013);
  k.box('gear', 0, 1.9, 0.02, 0.46, 0.62, 0.09, { r: 0.012, rx: 0.28 });
  k.box('softbox', 0, 1.885, 0.07, 0.42, 0.58, 0.012, { rx: 0.28 });
}
export function pendant(k, theme, H) {
  // hangs from the ceiling, y measured from the floor
  if (theme === 'warm')
    for (const [x, z, h] of [
      [-0.22, 0.1, 1.95],
      [0.2, 0.16, 2.12],
      [0.02, -0.2, 1.82],
    ]) {
      k.bar('gear', [x, h + 0.1, z], [x, H, z], 0.004, 5);
      k.cyl('brass', x, h + 0.035, z, 0.11, 0.15, { r2: 0.03, open: true, seg: 28 });
      k.ball('lamp', x, h - 0.01, z, 0.042);
      k.cyl('brass', x, H - 0.01, z, 0.045, 0.02);
    }
  if (theme === 'dark') {
    const s = 0.62;
    for (const [a, b] of [
      [
        [-s, -s],
        [s, -s],
      ],
      [
        [s, -s],
        [s, s],
      ],
      [
        [s, s],
        [-s, s],
      ],
      [
        [-s, s],
        [-s, -s],
      ],
    ])
      k.bar('ledWhite', [a[0], 2.55, a[1]], [b[0], 2.55, b[1]], 0.014);
    for (const [x, z] of [
      [-s, -s],
      [s, s],
      [-s, s],
      [s, -s],
    ])
      k.bar('gear', [x, 2.55, z], [x * 0.3, H, z * 0.3], 0.003, 4);
  }
}

export function make(kind, o, theme, roles, H) {
  const k = new Kit(roles);
  ({
    chair: () => chair(k, o.type),
    desk: () => desk(k, 0),
    bench: () => bench(k, o.n),
    exec: () => exec(k, theme),
    sofa: () => sofa(k, o.w),
    arm: () => arm(k),
    coffee: () => coffee(k, theme),
    round: () => round(k, theme),
    table: () => table(k, o.w, o.d),
    cred: () => cred(k, o.w, theme),
    reception: () => reception(k, theme),
    plant: () => plant(k, o.v),
    corner: () => corner(k, theme),
    pendant: () => pendant(k, theme, H),
    rug: () => k.box('rug', 0, 0.008, 0, o.w, 0.016, o.d, { r: 0.006, seg: 1 }),
  })[kind]();
  return k;
}
