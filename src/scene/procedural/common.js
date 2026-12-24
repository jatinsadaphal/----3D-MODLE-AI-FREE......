// What the example suites share on an office floor: the walls between them, their doors and numbers, the frame of the leaning
// glass, the corridor by the lifts, and the inside of the building's own walls.
import * as THREE from 'three';
import { Kit, Stamps, mat4 } from '../lib/kit';
import { palette } from '../lib/materials';
import { CEIL, DOOR_H, DOOR_W, END, GAP, PLAN, POSTS, POST_R, RIBBON, T, glassAt } from '../lib/layout';
import { signTex } from '../lib/art';
import { SHELL, frameOf } from '../explore/offices';
import { fin, lining, doorHole } from './interiors';
import { styleDefs } from './styles';
import { make } from './furniture';

const HALF = Math.PI / 2;
const UNITS = Object.values(PLAN).sort((a, b) => a.x - b.x);
const plate = { col: '#ffffff', rough: 0.45, em: '#ffffff', lit: [0.12, 0.4] };

let D, mat;
function kitOf() {
  if (!D) {
    const blank = signTex('', '#f0dcb4', { w: 64, h: 32, bg: '#1b1a19' });
    D = {
      ...styleDefs('warm'),
      cwall: { col: '#ece5da', rough: 0.88 },
      cceil: { col: '#f6f3ee', rough: 0.95 },
      cut: { col: '#2b2f38', rough: 0.8 },
      stone: { col: '#4a4540', rough: 0.24, tex: 'concrete', ts: 1.6 },
      post: { col: '#e8e2d8', rough: 0.7 },
      gold: { col: '#c7a05c', rough: 0.28, metal: 0.95 },
      dark: { col: '#23252a', rough: 0.42, metal: 0.5 },
      steel: { col: '#b9bbbe', rough: 0.3, metal: 0.92 },
      panel: { col: '#8c6b48', rough: 0.42, tex: 'walnut', ts: 1.2, grain: true },
      light: { col: '#ffffff', em: '#fff2df', lit: [2.0, 2.6] },
      floorsign: { ...plate, map: blank, emap: blank },
      ...Object.fromEntries(UNITS.map((p) => [`no${p.id}`, { ...plate, map: blank, emap: blank }])),
    };
    mat = palette(D, { theme: 'none', inside: true, walls: ['cwall'] });
  }
  return new Kit(D);
}
const pictures = {};
const picture = (key, make2) => (pictures[key] ??= make2());

// the numbers beside the doors follow the floor
export function numberDoors(n) {
  for (const p of UNITS) {
    const code = `${n}${p.id.slice(1)}`,
      m = mat(`no${p.id}`);
    m.map = m.emissiveMap = picture(code, () =>
      signTex(code, '#f0dcb4', { w: 512, h: 256, size: 138, space: 6, weight: 600, bg: '#1b1a19' }),
    );
  }
  const f = mat('floorsign');
  f.map = f.emissiveMap = picture(`f${n}`, () =>
    signTex(String(n), '#f0dcb4', { w: 512, h: 640, size: 330, space: 0, weight: 500, bg: '#1b1a19', sub: `FLOOR` }),
  );
}

// in the floor's own frame: x along the glass, z towards it
export async function buildShared(step) {
  const k = kitOf(),
    root = new THREE.Group();
  root.name = 'Office_walls';
  const low = UNITS.map((p) => -p.D - T);
  const wall = (x0, z0, x1, z1, y0 = 0) => {
    k.span('cwall', x0, y0, z0, x1, CEIL, z1);
    k.span('cut', x0 - 0.012, CEIL, z0 - 0.012, x1 + 0.012, CEIL + 0.012, z1 + 0.012);
  };
  UNITS.forEach((p, i) => {
    const [x0, z0, x1] = p.rect,
      z = low[i],
      [d0, d1, , dh] = doorHole(p);
    wall(x0, z, d0, z0);
    wall(d1, z, x1, z0);
    wall(d0, z, d1, z0, dh);
    // the wall to the next unit, and its last piece out to the glass
    wall(x1, Math.min(z, low[i + 1] ?? z), x1 + T, 0);
    fin(k, 'cwall', x1 + T / 2, T);
    k.bar('dark', [x1 + T / 2, 0, GAP - 0.03], [x1 + T / 2, CEIL, glassAt(CEIL) - 0.03], 0.09, 4);
    k.span('skirt', x0, 0, z - 0.02, d0, 0.09, z);
    k.span('skirt', d1, 0, z - 0.02, x1 + T, 0.09, z);
    k.span('gold', x0, 2.52, z - 0.008, d0, 2.54, z);
    k.span('gold', d1, 2.52, z - 0.008, x1 + T, 2.54, z);

    // the door: a dark frame, a glass leaf standing open into the room, a panel with the number beside it
    const zm = z + T / 2,
      w = DOOR_W / 2;
    for (const q of [-1, 1]) k.box('dark', p.doorX + q * (w + 0.022), DOOR_H / 2, zm, 0.045, DOOR_H, 0.21);
    k.box('dark', p.doorX, DOOR_H + 0.022, zm, DOOR_W + 0.09, 0.045, 0.21);
    const hx = p.at(p.door - w + 0.03, 0)[0],
      zl = z0 + 0.02,
      L = DOOR_W - 0.04,
      zc = zl + L / 2;
    k.box('glass', hx, DOOR_H / 2, zc, 0.012, DOOR_H - 0.06, L - 0.06);
    for (const e of [0.025, L - 0.025]) k.box('dark', hx, DOOR_H / 2, zl + e, 0.04, DOOR_H - 0.02, 0.05);
    for (const y of [0.05, DOOR_H - 0.03]) k.box('dark', hx, y, zc, 0.04, 0.07, L);
    for (const q of [-1, 1]) k.box('gold', hx + q * 0.035, 1.08, zl + L - 0.12, 0.02, 0.5, 0.02);
    const side = p.doorX + (p.door < p.W / 2 !== !!p.mirror ? 1 : -1) * (w + 0.52);
    k.box('panel', side, 1.24, z - 0.02, 0.76, 2.48, 0.04);
    k.box('dark', side, 1.62, z - 0.045, 0.46, 0.24, 0.02);
    k.plane(`no${p.id}`, side, 1.62, z - 0.057, 0.44, 0.22, { ry: Math.PI });
  });
  // the step in the corridor wall beside the largest unit
  k.span('skirt', PLAN[104].x, 0, low[1], PLAN[104].x + 0.02, 0.09, low[2]);
  // the number of the floor, facing the lifts
  const b = PLAN[104];
  k.box('panel', b.x + 5.4, 1.5, low[2] - 0.02, 2.1, 3.0, 0.04);
  k.plane('floorsign', b.x + 5.4, 1.62, low[2] - 0.046, 1.0, 1.25, { ry: Math.PI });
  // the frame of the leaning glass, a rail to lean on and the sill at its foot
  const far = SHELL.wing - 0.05,
    n = Math.round(far / 1.75),
    solid = UNITS.map((p) => p.rect[2] + T / 2);
  for (let i = 0; i <= n; i++) {
    const x = 0.04 + ((far - 0.04) * i) / n;
    if (solid.some((q) => Math.abs(q - x) < 0.45)) continue;
    k.bar('dark', [x, 0.03, GAP - 0.05], [x, CEIL, glassAt(CEIL) - 0.05], 0.03, 4);
  }
  k.span('dark', 0, 0, GAP - 0.1, far, 0.08, GAP - 0.03);
  k.bar('gold', [0, 1.02, glassAt(1.02) - 0.085], [far, 1.02, glassAt(1.02) - 0.085], 0.013, 8);
  for (const [x, z] of POSTS) {
    k.cyl('post', x, CEIL / 2, z, POST_R, CEIL, { seg: 40 });
    k.cyl('dark', x, 0.05, z, POST_R + 0.012, 0.1, { seg: 40 });
    k.cyl('cut', x, CEIL + 0.006, z, POST_R, 0.012, { seg: 40 });
  }
  await step();
  await k.buildIn(step, mat, { into: root, name: 'walls_' });
  return root;
}

// four boards round a window opening in a wall along x or z; n = which way the room is
function trim(k, ax, c, a, b, n) {
  const [y0, y1] = RIBBON,
    p = c - n * 0.13,
    q = c + n * 0.03;
  const put = (u0, v0, u1, v1) =>
    ax === 'x' ? k.span('dark', u0, v0, p, u1, v1, q) : k.span('dark', p, v0, u0, q, v1, u1);
  put(a - 0.03, y0 - 0.03, b + 0.03, y0);
  put(a - 0.03, y1, b + 0.03, y1 + 0.03);
  put(a - 0.03, y0, a, y1);
  put(b, y0, b + 0.03, y1);
}

// the blank side of the building, the same on every office floor: the wall with its window band, seats and plants along it
export async function buildSide(step) {
  const k = kitOf(),
    st = new Stamps(),
    root = new THREE.Group(),
    { left: X, z0, z1, core } = SHELL;
  root.name = 'Office_side';
  for (const [a, b] of [
    [z1, core[0] - 0.02],
    [core[1] + 0.02, z0],
  ]) {
    lining(k, 'cwall', 'z', X, a, b, 1, [[a + 0.35, b - 0.35, ...RIBBON]]);
    trim(k, 'z', X, a + 0.35, b - 0.35, 1);
    k.span('skirt', X, 0, a, X + 0.024, 0.09, b);
  }
  k.span('cut', X - 0.48, 3.12, z1 - 0.47, X, 3.15, z0 + 0.52);
  const put = (kind, o, x, z, ry) =>
    st.put(kind + JSON.stringify(o), () => make(kind, o, 'warm', D, CEIL), mat4(x, 0, z, ry));
  for (const z of [-4.6, -13.4, -37.6]) {
    put('sofa', { w: 2.2 }, X + 0.62, z, HALF);
    put('plant', { v: 0 }, X + 0.42, z + 1.75, 0);
  }
  for (const z of [-8.4, -9.6]) put('arm', {}, X + 0.58, z, HALF);
  for (const z of [-17.6, -20.2, -33.6]) put('plant', { v: 2 }, X + 0.42, z, 0.7);
  await step();
  await k.buildIn(step, mat, { into: root, name: 'side_' });
  await st.buildIn(step, mat, root, 'side_');
  return root;
}

// what changes from floor to floor because the glass leans in: the end walls, the ceilings and their lights
export async function buildEnds(n, step) {
  const k = kitOf(),
    c = kitOf(),
    root = new THREE.Group(),
    ceil = new THREE.Group(),
    f = frameOf(n),
    { left: X, z0, z1, wingZ, wingWin } = SHELL;
  root.name = `Office_ends_${n}`;
  ceil.name = `Office_ceiling_${n}`;
  const deep = f.x - PLAN[102].D - T,
    near = f.x - PLAN[104].D - T,
    glass = f.x + GAP;
  // towards AB Road, beside the first suite
  lining(k, 'cwall', 'x', z0, X, deep, -1, [[X + 0.3, deep - 0.35, ...RIBBON]]);
  trim(k, 'x', z0, X + 0.3, deep - 0.35, -1);
  k.span('skirt', X, 0, z0 - 0.024, deep, 0.09, z0);
  // the far end and the end of the wing
  lining(k, 'cwall', 'x', z1, X, f.wing, 1, [[X + 0.3, f.wing - 0.35, ...RIBBON]]);
  trim(k, 'x', z1, X + 0.3, f.wing - 0.35, 1);
  k.span('skirt', X, 0, z1, f.wing, 0.09, z1 + 0.024);
  lining(k, 'cwall', 'z', f.wing, z1, wingZ, -1, [[z1 + 0.3, wingWin, ...RIBBON]]);
  trim(k, 'z', f.wing, z1 + 0.3, wingWin, -1);
  k.span('skirt', f.wing - 0.024, 0, z1, f.wing, 0.09, wingZ);
  // tops of the outer walls, for the floor seen from above
  k.span('cut', X - 0.48, 3.12, z0, f.glassTop, 3.15, z0 + 0.52);
  k.span('cut', X - 0.48, 3.12, z1 - 0.47, f.wingTop, 3.15, z1);
  k.span('cut', f.wing, 3.12, z1, f.wingTop, 3.15, wingZ + 0.46);
  // the wing's upright glass, looking back along the building
  const m = Math.round((f.wing - glass) / 1.6);
  for (let i = 0; i <= m; i++)
    k.box('dark', glass + ((f.wing - glass) * i) / m, CEIL / 2, wingZ - 0.05, 0.05, CEIL, 0.06);
  k.span('dark', glass, 0, wingZ - 0.09, f.wing, 0.08, wingZ - 0.02);
  k.bar('gold', [glass, 1.02, wingZ - 0.1], [f.wing, 1.02, wingZ - 0.1], 0.013, 8);

  // ceilings
  const top = (x0, a, x1, b) => c.span('cceil', x0, CEIL, a, x1, CEIL + 0.02, b);
  const Z = (x) => f.z - x,
    a = PLAN[104].x - T,
    e = END + T;
  top(X, Z(a), deep + T, z0);
  top(X, Z(e), near + T, Z(a));
  top(X, wingZ, glass - 0.67, Z(e));
  top(X, z1, f.wing, wingZ);
  const line = (x0, q0, x1, q1) => c.span('light', x0, CEIL - 0.016, q0, x1, CEIL, q1);
  const mid = (X + deep) / 2 + 0.1,
    mid2 = (SHELL.core[2] + near) / 2;
  for (let z = z0 - 1.4; z > Z(a) + 1; z -= 3.2) line(mid - 0.035, z - 1.7, mid + 0.035, z);
  // timber over the lift lobby
  for (let x = SHELL.core[2] + 0.12; x < near - 0.06; x += 0.16)
    c.span('panel', x, CEIL - 0.09, SHELL.core[0] - 0.3, x + 0.05, CEIL - 0.005, SHELL.core[1] + 0.3);
  for (let z = SHELL.core[1] - 0.8; z > SHELL.core[0]; z -= 2.2) line(mid2 - 0.035, z - 1.5, mid2 + 0.035, z);
  for (let z = SHELL.core[0] - 1; z > Z(e) + 0.8; z -= 3.2) line(mid - 0.035, z - 1.7, mid + 0.035, z);
  // long lines over the open floor and the wing
  for (let x = glass - 2.4; x > X + 1.2; x -= 2.6) line(x - 0.03, wingZ + 0.8, x + 0.03, Z(e) - 1.0);
  for (const z of [wingZ - 2.4, z1 + 2.4]) line(X + 1.2, z - 0.03, f.wing - 1.2, z + 0.03);
  await step();
  await k.buildIn(step, mat, { into: root, name: 'ends_' });
  await c.buildIn(step, mat, { into: ceil, name: 'ends_ceiling_' });
  ceil.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });
  return { root, ceil };
}
