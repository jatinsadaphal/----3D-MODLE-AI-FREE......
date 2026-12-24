// The three fit-outs. Same plan, same walking room, different finishes, furniture and light.
import * as THREE from 'three';
import { Kit, Stamps, mat4, dress } from '../lib/kit';
import { palette } from '../lib/materials';
import {
  PLAN,
  OPEN_ITEMS,
  CEIL,
  GAP,
  LEAN,
  DOOR_W,
  DOOR_H,
  RIBBON,
  STREET_WIN,
  glassAt,
  partitions,
} from '../lib/layout';
import { floorShade, PLATE } from '../lib/art';
import { gameDefs, gamesRoom } from './games';
import { styleDefs } from './styles';
import { make } from './furniture';

const HALF = Math.PI / 2;

// thin finish on one side of a wall, with holes [from, to, sill, head] for doors and windows; n = which way the room is
export function lining(k, role, ax, c, a0, a1, n, holes = [], y0 = 0, y1 = CEIL) {
  const T = 0.012,
    put = (p, q, u, v) => {
      if (q - p < 0.005 || v - u < 0.005) return;
      ax === 'x' ? k.span(role, p, u, c, q, v, c + n * T) : k.span(role, c, u, p, c + n * T, v, q);
    };
  let s = a0;
  for (const h of [...holes].sort((p, q) => p[0] - q[0])) {
    put(s, h[0], y0, y1);
    put(h[0], h[1], y0, h[2]);
    put(h[0], h[1], h[3], y1);
    s = h[1];
  }
  put(s, a1, y0, y1);
}
// the end of a wall that runs out to the leaning glass: x = where it stands, thick = how wide
export function fin(k, role, x, thick, from = 0) {
  const s = new THREE.Shape();
  s.moveTo(from, 0);
  s.lineTo(glassAt(0) - 0.02, 0);
  s.lineTo(glassAt(CEIL) - 0.02, CEIL);
  s.lineTo(from, CEIL);
  const g = new THREE.ExtrudeGeometry(s, { depth: thick, bevelEnabled: false })
    .rotateY(-HALF)
    .translate(x + thick / 2, 0, 0);
  return k.add(role, g, null, { uv: false });
}
export const doorHole = (p) => [p.doorX - DOOR_W / 2 - 0.05, p.doorX + DOOR_W / 2 + 0.05, 0, DOOR_H + 0.05];

// a flat floor carrying the soft contact shadows of the plan
export function floorPlane(rect, ts) {
  const [x0, z0, x1, z1] = rect,
    g = new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-HALF).translate((x0 + x1) / 2, 0, (z0 + z1) / 2);
  const pos = g.attributes.position,
    uv = [],
    uv1 = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i),
      z = pos.getZ(i);
    uv.push(x / ts, -z / ts);
    uv1.push((x - PLATE.x0) / (PLATE.x1 - PLATE.x0), 1 - (z - PLATE.z0) / (PLATE.z1 - PLATE.z0));
  }
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute('uv1', new THREE.Float32BufferAttribute(uv1, 2));
  return g;
}
export function shadeFloor(m) {
  if (!m.aoMap) {
    const t = floorShade();
    t.channel = 1;
    m.aoMap = t;
  }
  return m;
}

// one set of materials for each style, shared by everything drawn in it
const looks = {};
const look = (theme) => {
  if (!looks[theme]) {
    const D = styleDefs(theme);
    looks[theme] = { D, mat: palette(D, { theme, inside: true, walls: ['wall', 'accent'] }) };
    if (D.sign.selfGlow) looks[theme].mat('sign').emissiveMap = looks[theme].mat('sign').map;
  }
  return looks[theme];
};
const run = (k, role, ax, c, a, b, n) => {
  if (b - a > 0.02)
    ax === 'x' ? k.span(role, a, 0, c, b, 0.09, c + n * 0.024) : k.span(role, c, 0, a, c + n * 0.024, 0.09, b);
};
// the finish on a unit's walls; the side towards the glass stays open
function walls(k, p, skin) {
  const [x0, z0, x1, z1] = p.rect,
    door = doorHole(p);
  lining(k, skin, 'x', z0, x0, x1, 1, [door]);
  lining(k, skin, 'z', x0, z0, z1, 1, p.id === '102' ? [[...STREET_WIN, ...RIBBON]] : []);
  lining(k, skin, 'z', x1, z0, z1, -1);
  run(k, 'skirt', 'x', z0, x0, door[0], 1);
  run(k, 'skirt', 'x', z0, door[1], x1, 1);
  run(k, 'skirt', 'z', x0, z0, z1, 1);
  run(k, 'skirt', 'z', x1, z0, z1, -1);
}
const group = (name) => Object.assign(new THREE.Group(), { name });
const place = (items, theme, D, st, stC) => {
  for (const i of items) {
    if (i.kind === 'pendant' && theme === 'minimal') continue;
    const key = [i.kind, i.o.type, i.o.w, i.o.d, i.o.v, i.o.n].filter((v) => v !== undefined).join('_');
    const jig = i.kind === 'chair' ? (i.o.seed - 0.5) * 0.5 : 0; // chairs left at slightly different angles
    (i.kind === 'pendant' ? stC : st).put(key, () => make(i.kind, i.o, theme, D, CEIL), mat4(i.x, 0, i.z, i.ry + jig));
  }
};

// Suites in one style. ids: the units to draw, and 'open' for the rest of the floor. Returns the rooms and, apart, what hangs
// from their ceilings, so a floor seen from above can go without. step() pauses the work when it has taken long enough.
export async function buildSuites(theme, ids, step) {
  const { D, mat } = look(theme),
    root = group(`Suites_${theme}`),
    ceil = group(`Ceiling_${theme}`),
    k = new Kit(D),
    c = new Kit(D),
    st = new Stamps(),
    stC = new Stamps();
  for (const id of ids) {
    if (id === 'open') {
      place(OPEN_ITEMS, theme, D, st, stC);
      continue;
    }
    const p = PLAN[id],
      [x0, z0, x1, z1] = p.rect;
    const f = dress(
      new THREE.Mesh(floorPlane([x0, z0, x1, z1 + GAP - 0.03], D.floor.ts), shadeFloor(mat('floor'))),
      `Floor_${theme}_${id}`,
    );
    f.castShadow = false;
    f.position.y = 0.004;
    root.add(f);
    walls(k, p, 'wall');
    for (const q of partitions(p)) glassWall(k, p, q);
    feature(k, theme, p);
    cabinWall(k, theme, p);
    ceilings(c, theme, p);
    place(p.items, theme, D, st, stC);
    await step();
  }
  await finish({ k, c, st, stC, mat, root, ceil, name: theme, step });
  return { root, ceil };
}
// the games room of floor 7, in the largest unit
export async function buildGames(step) {
  const D = { ...styleDefs('dark'), ...gameDefs() },
    mat = palette(D, { theme: 'none', inside: true, walls: ['gameWall'] }),
    root = group('Games_room'),
    ceil = group('Ceiling_games'),
    k = new Kit(D),
    c = new Kit(D);
  mat('gameSign').emissiveMap = mat('gameSign').map;
  walls(k, PLAN[104], 'gameWall');
  await step();
  gamesRoom(k, c, PLAN[104], CEIL);
  await step();
  await finish({ k, c, mat, root, ceil, name: 'games', step });
  return { root, ceil };
}
async function finish({ k, c, st, stC, mat, root, ceil, name, step }) {
  await k.buildIn(step, mat, { into: root, name: `${name}_` });
  await c.buildIn(step, mat, { into: ceil, name: `${name}_ceiling_` });
  await st?.buildIn(step, mat, root, `${name}_`);
  await stC?.buildIn(step, mat, ceil, `${name}_`);
  ceil.traverse((o) => {
    if (o.isMesh) o.castShadow = false;
  });
}

// glass cabin walls: channels, posts, panes and a parked sliding door
function glassWall(k, p, q) {
  const [ax, az] = q.ax === 'v' ? p.at(q.at, q.a) : p.at(q.a, q.at),
    [bx, bz] = q.ax === 'v' ? p.at(q.at, q.b) : p.at(q.b, q.at);
  const L = q.b - q.a,
    H = CEIL - 0.02,
    g = q.gap ? [q.gap[0] - q.a, q.gap[1] - q.a] : null;
  k.at(ax, 0, az, Math.atan2(-(bz - az), bx - ax), () => {
    k.span('frame', 0, H - 0.05, -0.03, L, H, 0.03);
    for (const [a, b] of g
      ? [
          [0, g[0]],
          [g[1], L],
        ]
      : [[0, L]]) {
      if (b - a < 0.05) continue;
      k.span('frame', a, 0, -0.028, b, 0.05, 0.028);
      k.span('glass', a, 0.05, -0.006, b, H - 0.05, 0.006);
      k.span('frost', a, 0.98, -0.009, b, 1.2, -0.007);
      const n = Math.max(1, Math.round((b - a) / 1.15));
      for (let i = 0; i <= n; i++)
        k.box('frame', a + ((b - a) * i) / n + (i === 0 ? 0.015 : i === n ? -0.015 : 0), H / 2, 0, 0.03, H, 0.05);
    }
    if (q.ax === 'v') {
      // the last piece follows the glass outside
      k.at(L, 0, 0, HALF, () => fin(k, 'glass', 0, 0.01));
      k.bar('frame', [L + glassAt(0) - 0.05, 0.02, 0], [L + glassAt(H) - 0.05, H, 0], 0.02, 4);
      k.span('frame', L, 0, -0.028, L + glassAt(0) - 0.04, 0.05, 0.028);
    }
    if (!g) return;
    const w = g[1] - g[0],
      z = 0.07,
      o = g[1] - 0.06;
    k.span('frame', g[0], 2.3, -0.028, g[1], 2.35, 0.028);
    k.span('glass', g[0], 2.35, -0.006, g[1], H - 0.05, 0.006);
    k.span('glass', o, 0.02, z - 0.006, o + w, 2.3, z + 0.006);
    for (const x of [o + 0.02, o + w - 0.02]) k.box('frame', x, 1.16, z, 0.04, 2.28, 0.032);
    for (const y of [0.03, 2.29]) k.box('frame', o + w / 2, y, z, w, 0.04, 0.032);
    k.box('brass', o + 0.09, 1.05, z + 0.035, 0.02, 0.34, 0.02);
  });
}

function tvSet(k, y = 1.5, w = 1.95) {
  const h = w * 0.565;
  k.box('gear', 0, y, 0.075, w, h, 0.045, { r: 0.01 });
  k.plane('tv', 0, y, 0.0985, w - 0.03, h - 0.03);
}
function picture(k, x, y, w, h) {
  k.box('art', x, y, 0.062, w, h, 0.025);
  for (const [a, b, ww, hh] of [
    [0, h / 2 + 0.01, w + 0.04, 0.02],
    [0, -h / 2 - 0.01, w + 0.04, 0.02],
    [w / 2 + 0.01, 0, 0.02, h + 0.04],
    [-w / 2 - 0.01, 0, 0.02, h + 0.04],
  ])
    k.box('frame', x + a, y + b, 0.066, ww, hh, 0.034);
}

// the presentation wall in the lounge: x along the wall, z out into the room
function feature(k, theme, p) {
  const [x, z] = p.at(p.W, (p.tv.v0 + p.tv.v1) / 2),
    L = p.tv.v1 - p.tv.v0;
  k.at(x, 0, z, p.face(-HALF), () => {
    if (theme === 'minimal') {
      k.box('accent', 0, 1.49, 0.03, L, 2.96, 0.04);
      for (const s of [-1, 1]) k.box('artInk', s * (L / 2 + 0.006), 1.49, 0.02, 0.012, 2.96, 0.03);
      tvSet(k);
      k.box('desk', 0, 0.42, 0.24, 2.7, 0.24, 0.4, { r: 0.006, seg: 1 });
      k.box('storageTop', 0, 0.55, 0.24, 2.72, 0.02, 0.42);
      for (const s of [-1, 1]) {
        const px = s * (L / 2 - 0.55);
        if (L > 4) {
          picture(k, px, 1.55, 0.6, 0.86);
          k.box('artInk', px, 1.55 + s * 0.08, 0.077, 0.28, 0.28, 0.004, { rz: 0.785 });
        }
      }
      k.box('paper', -0.9, 0.585, 0.25, 0.2, 0.05, 0.26);
      k.cyl('pot', 1.05, 0.63, 0.25, 0.07, 0.16);
      for (let i = -1; i <= 1; i++) k.plane('glowSpot', i * (L / 3.1), 1.72, 0.0525, 1.3, 2.4);
    }
    if (theme === 'warm') {
      k.box('accent', 0, 1.49, 0.02, L, 2.96, 0.03);
      const n = Math.round(L / 0.072);
      for (let i = 0; i < n; i++) {
        const xx = -L / 2 + (i + 0.5) * (L / n);
        if (Math.abs(xx) < 1.12) {
          k.box('slat', xx, 2.5, 0.055, 0.036, 0.94, 0.045);
          k.box('slat', xx, 0.44, 0.055, 0.036, 0.86, 0.045);
        } else k.box('slat', xx, 1.49, 0.055, 0.036, 2.96, 0.045);
      }
      k.box('counter', 0, 1.45, 0.045, 2.24, 1.16, 0.03);
      tvSet(k, 1.45);
      k.box('table', 0, 0.44, 0.26, 3.0, 0.26, 0.4, { r: 0.008, seg: 1 });
      k.box('brass', 0, 0.3, 0.46, 3.0, 0.012, 0.012);
      for (const s of [-1, 1]) {
        k.box('led', s * (L / 2 + 0.012), 1.49, 0.03, 0.014, 2.94, 0.02);
        k.plane('glowWash', s * (L / 2 + 0.36), 1.49, 0.016, 2.94, 0.7, { rz: s * HALF });
      }
      k.box('led', 0, 0.295, 0.2, 2.9, 0.012, 0.02);
      k.plane('glowWash', 0, 0.15, 0.083, 3.1, 0.3);
      k.cyl('pot', -1.15, 0.67, 0.27, 0.08, 0.2, { r2: 0.05 });
      k.box('book', 1.05, 0.6, 0.27, 0.3, 0.06, 0.22);
      k.ball('brass', 1.05, 0.675, 0.27, 0.045);
    }
    if (theme === 'dark') {
      k.box('accent', 0, 1.49, 0.03, L, 2.96, 0.04);
      const cols = Math.round(L / 0.62),
        w = L / cols;
      for (let i = 0; i < cols; i++)
        for (let j = 0; j < 5; j++) {
          const cx = -L / 2 + (i + 0.5) * w,
            cy = 0.3 + j * 0.59;
          if (Math.abs(cx) < 1.25 && j > 0 && j < 4) continue;
          k.box('foam', cx, cy, 0.062, w - 0.03, 0.56, (i + j) % 2 ? 0.05 : 0.03, { r: 0.012, seg: 1 });
        }
      tvSet(k, 1.55, 2.1);
      const a = 1.2,
        b = 0.74;
      for (const [cx, cy, ww, hh] of [
        [0, 1.55 + b, a * 2, 0.014],
        [0, 1.55 - b, a * 2, 0.014],
        [-a, 1.55, 0.014, b * 2],
        [a, 1.55, 0.014, b * 2],
      ])
        k.box('led', cx, cy, 0.062, ww, hh, 0.016);
      k.plane('glowWash', 0, 1.55 - b - 0.3, 0.09, a * 2.1, 0.6);
      k.plane('glowWash', 0, 1.55 + b + 0.3, 0.09, a * 2.1, 0.6, { rz: Math.PI });
      k.box('storage', 0, 0.36, 0.26, 3.1, 0.26, 0.42, { r: 0.006, seg: 1 });
      k.box('led', 0, 0.222, 0.4, 3.0, 0.01, 0.014);
      k.plane('glowWash', 0, 0.018, 0.62, 3.2, 0.8, { rx: -HALF });
      for (const s of [-1, 1]) {
        k.box('gear', s * 1.3, 0.66, 0.26, 0.19, 0.34, 0.22, { r: 0.012 });
        k.cyl('chairMetal', s * 1.3, 0.69, 0.372, 0.062, 0.006, { rx: HALF });
      }
    }
  });
}

// the wall behind the cabin desk
function cabinWall(k, theme, p) {
  const cb = p.cabin,
    [x, z] = p.at(p.W, (cb.v0 + p.D) / 2),
    L = p.D - cb.v0;
  k.at(x, 0, z, p.face(-HALF), () => {
    if (theme === 'minimal') {
      picture(k, 0, 1.75, 1.5, 0.95);
      k.cyl('artInk', -0.25, 1.78, 0.077, 0.26, 0.004, { rx: HALF });
      k.box('screenFab', 0.3, 1.69, 0.077, 0.62, 0.34, 0.004);
      k.plane('glowSpot', 0, 1.75, 0.02, 2.1, 2.3);
    }
    if (theme === 'warm') {
      for (let i = 0; i < 4; i++) {
        const w = (L - 0.2) / 4;
        k.box('accent', -L / 2 + 0.1 + (i + 0.5) * w, 1.49, 0.02, w - 0.016, 2.88, 0.024);
      }
      for (const y of [1.3, 1.75, 2.2]) {
        k.box('table', 0, y, 0.16, 1.9, 0.03, 0.26);
        k.box('led', 0, y - 0.02, 0.05, 1.86, 0.008, 0.012);
        k.plane('glowWash', 0, y - 0.18, 0.036, 1.9, 0.32);
        for (let i = 0; i < 5; i++) {
          if (i % 2) k.cyl(i === 1 ? 'brass' : 'pot', -0.75 + i * 0.38, y + 0.1, 0.17, 0.05, 0.17, { r2: 0.03 });
          else
            for (let q = 0; q < 4; q++)
              k.box(
                q % 2 ? 'book' : 'paper',
                -0.75 + i * 0.38 + q * 0.035,
                y + 0.13,
                0.17,
                0.028,
                0.2 + (q % 3) * 0.025,
                0.17,
              );
        }
      }
    }
    if (theme === 'dark') {
      const n = Math.floor((L - 0.1) / 0.5);
      for (let i = 0; i < n; i++)
        for (let j = 0; j < 4; j++)
          for (let r = 0; r < 5; r++)
            k.box('foam', -((n - 1) / 2) * 0.5 + i * 0.5, 1.02 + j * 0.5 + (r - 2) * 0.095, 0.035, 0.485, 0.05, 0.045, {
              rx: 0.5,
            });
      k.box('led', 0, 2.86, 0.06, L - 0.1, 0.014, 0.02);
      k.plane('glowWash', 0, 2.44, 0.075, L - 0.1, 0.8);
      k.box('gear', 0, 2.0, 0.1, 0.62, 0.22, 0.05, { r: 0.012 }); // recording light
      k.box('artInk', 0, 2.09, 0.128, 0.54, 0.012, 0.006);
      k.box('artInk', 0, 1.91, 0.128, 0.54, 0.012, 0.006);
      k.ball('artInk', -0.2, 2.0, 0.12, 0.03);
      for (let i = 0; i < 3; i++) k.box('artInk', i * 0.1, 2.0, 0.128, 0.06, 0.05, 0.006);
    }
  });
}

function ceilings(k, theme, p) {
  const [x0, z0, x1, z1] = p.rect,
    { W, D } = p,
    cb = p.cabin;
  k.span('ceiling', x0, CEIL, z0, x1, CEIL + 0.02, z1 + GAP - LEAN * CEIL);
  if (theme === 'minimal') {
    const desks =
      W > 12
        ? [
            [2.4, 1, D - 0.6],
            [6.45, 1.2, D - 0.7],
            [9.75, 1.6, D - 0.7],
          ]
        : W > 10
          ? [
              [2.0, 1.4, D - 0.7],
              [4.95, 1.4, D - 0.7],
            ]
          : W > 8
            ? [[2.1, 1.3, D - 0.7]]
            : [[1.2, 1.0, D - 0.6]];
    for (const [u, v0, v1] of [
      [W - 1.25, p.tv.v0 + 0.2, p.tv.v1 - 0.1],
      ...desks,
      [(cb.u0 + W) / 2, cb.v0 + 0.4, D - 0.5],
    ]) {
      const [cx, a] = p.at(u, v0),
        [, b] = p.at(u, v1),
        L = Math.abs(b - a),
        cz = (a + b) / 2;
      k.box('frame', cx, 2.94, cz, 0.035, 0.03, L);
      for (const s of [-1, 1]) k.box('frame', cx, 2.975, cz + s * (L / 2 - 0.3), 0.012, 0.05, 0.012);
      const n = Math.max(2, Math.round(L / 0.95)),
        dir = Math.sign(p.at(W, 0)[0] - cx) || 1;
      for (let i = 0; i < n; i++) {
        const z = Math.min(a, b) + ((i + 0.5) * L) / n;
        k.bar('frame', [cx, 2.93, z], [cx, 2.86, z], 0.009);
        k.bar('frame', [cx - dir * 0.02, 2.87, z], [cx + dir * 0.06, 2.75, z], 0.034, 16);
        k.bar('lamp', [cx + dir * 0.0595, 2.751, z], [cx + dir * 0.0615, 2.748, z], 0.028, 16);
      }
    }
  }
  if (theme === 'warm') {
    const zones =
      W > 12
        ? [
            [0.02, 0.02, 4.28, 4.38, 0.45],
            [4.4, 0.02, 11.9, D - 0.02, 0.6],
            [11.95, 0.02, W - 0.02, 4.65, 0.5],
            [13.25, 4.75, W - 0.02, D - 0.02, 0.45],
          ]
        : [
            [cb.u0 + 0.05, 0.02, W - 0.02, cb.v0 - 0.05, 0.5],
            [0.02, 0.02, cb.u0 - 0.03, D - 0.02, 0.5],
            [cb.u0 + 0.05, cb.v0 + 0.05, W - 0.02, D - 0.02, 0.4],
          ];
    for (const z of zones) cove(k, p, ...z);
  }
  if (theme === 'dark') {
    const E = 0.03;
    for (const [a, b, c, d] of [
      [x0, z0, x1, z0 + E],
      [x0, z1 - E, x1, z1],
      [x0, z0, x0 + E, z1],
      [x1 - E, z0, x1, z1],
    ])
      k.span('led', a, 2.955, b, c, 2.97, d);
    k.plane('glowWash', x0 + 0.016, 2.5, (z0 + z1) / 2, z1 - z0, 0.95, { ry: HALF });
    k.plane('glowWash', (x0 + x1) / 2, 2.55, z0 + 0.016, x1 - x0, 0.85);
    const line = (u0, v0, u1, v1) => {
      const [a, b] = p.at(u0, v0),
        [c, d] = p.at(u1, v1);
      k.bar('ledWhite', [a, 2.985, b], [c, 2.985, d], 0.013, 4);
    };
    const U = W > 12 ? 13.1 : cb.u0,
      n = Math.max(2, Math.round(U / 2.1)),
      w = U / n;
    for (let i = 0; i < n; i++) {
      const u = (i + 0.25) * w;
      line(u, 0.8, u + w * 0.5, 2.2);
      line(u + w * 0.5, 2.2, u + w * 0.5, D * 0.62);
      line(u + w * 0.5, D * 0.62, u, D - 0.7);
    }
    const cu = (cb.u0 + W) / 2,
      va = cb.v0 + 0.6,
      vb = D - 0.6;
    line(cu - 0.9, va, cu + 0.9, va);
    line(cu + 0.9, va, cu + 0.9, vb);
    line(cu + 0.9, vb, cu - 0.9, vb);
    line(cu - 0.9, vb, cu - 0.9, va);
  }
}
// dropped ceiling border with light hidden behind it
function cove(k, p, u0, v0, u1, v1, bw) {
  const [a, b] = p.at(u0, v0),
    [c, d] = p.at(u1, v1),
    X0 = Math.min(a, c),
    X1 = Math.max(a, c),
    Z0 = Math.min(b, d),
    Z1 = Math.max(b, d),
    y0 = 2.78,
    y1 = 2.84;
  for (const [q0, r0, q1, r1] of [
    [X0, Z0, X1, Z0 + bw],
    [X0, Z1 - bw, X1, Z1],
    [X0, Z0 + bw, X0 + bw, Z1 - bw],
    [X1 - bw, Z0 + bw, X1, Z1 - bw],
  ])
    k.span('ceiling', q0, y0, r0, q1, y1, r1);
  const ix0 = X0 + bw,
    ix1 = X1 - bw,
    iz0 = Z0 + bw,
    iz1 = Z1 - bw,
    w = ix1 - ix0,
    h = iz1 - iz0,
    m = (ix0 + ix1) / 2,
    n = (iz0 + iz1) / 2,
    g = Math.min(1.15, w / 2, h / 2),
    y = CEIL - 0.006;
  k.box('led', m, y1 + 0.012, iz0 - 0.06, w, 0.014, 0.02);
  k.box('led', m, y1 + 0.012, iz1 + 0.06, w, 0.014, 0.02);
  k.box('led', ix0 - 0.06, y1 + 0.012, n, 0.02, 0.014, h);
  k.box('led', ix1 + 0.06, y1 + 0.012, n, 0.02, 0.014, h);
  // light washing across the raised ceiling, brightest at the border
  const strip = (len, turn, x, z) =>
    k.add('glowWash', new THREE.PlaneGeometry(len, g).rotateX(HALF).rotateY(turn).translate(x, y, z), null, {
      uv: false,
    });
  strip(w + 0.1, Math.PI, m, iz0 + g / 2 - 0.05);
  strip(w + 0.1, 0, m, iz1 - g / 2 + 0.05);
  strip(h + 0.1, -HALF, ix0 + g / 2 - 0.05, n);
  strip(h + 0.1, HALF, ix1 - g / 2 + 0.05, n);
  const nx = Math.max(2, Math.round((X1 - X0) / 1.5));
  for (let i = 0; i < nx; i++)
    for (const z of [Z0 + bw / 2, Z1 - bw / 2])
      k.cyl('lamp', X0 + ((i + 0.5) * (X1 - X0)) / nx, y0 - 0.001, z, 0.04, 0.006);
}
