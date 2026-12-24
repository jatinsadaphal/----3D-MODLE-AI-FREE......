// AB Road and the neighbourhood: low houses, trees and open ground, with the wholesale store across the road. The plot itself
// (forecourt, walls, drive, planting) belongs to the building's own model.
import * as THREE from 'three';
import { Kit, Stamps, mat4, rng, dress } from '../lib/kit';
import { palette, tex, glows, canvasTex } from '../lib/materials';
import { pool } from '../lib/art';

const HALF = Math.PI / 2;
const lit = (f, col, rough = 0.85, metal = 0) => ({
  col,
  rough,
  metal,
  tex: f,
  em: '#ffffff',
  emap: tex(`${f}_e`),
  lit: [0, 1.1],
});
const D = () => ({
  asphalt: { col: '#8d8d90', rough: 0.95, tex: 'asphalt', ts: 7 },
  paving: { col: '#cfc8bd', rough: 0.85, tex: 'paving', ts: 4.8 },
  drive: { col: '#a7a39c', rough: 0.9, tex: 'concrete', ts: 6 },
  field: { col: '#ffffff', rough: 1, tex: 'field', ts: 60 },
  earth: { col: '#c6c3be', rough: 1, tex: 'earth', ts: 26 },
  grass: { col: '#dfe6cf', rough: 1, tex: 'grass', ts: 5 },
  mark: { col: '#e8e4da', rough: 0.8 },
  yellow: { col: '#d9a93a', rough: 0.8 },
  kerb: { col: '#bdb8ae', rough: 0.9 },
  wall: { col: '#d9d3c7', rough: 0.9 },
  roof: { col: '#b3aca0', rough: 0.95, tex: 'concrete', ts: 6 },
  tank: { col: '#26282b', rough: 0.6 },
  pole: { col: '#5b5f64', rough: 0.5, metal: 0.6 },
  lamp: { col: '#ffffff', em: '#ffd9a0', lit: [0, 6] },
  pool: { col: '#ffc680', add: [0, 0.42], map: pool() },
  shed: { col: '#6f8fae', rough: 0.45, metal: 0.4 },
  shedRoof: { col: '#c3c9cd', rough: 0.4, metal: 0.55 },
  shedBand: { col: '#27405e', rough: 0.5 },
  hedge: { col: '#54702f', rough: 1, tex: 'grass', ts: 1.5 },
  house_white: lit('house_white', '#ffffff'),
  house_ochre: lit('house_ochre', '#ffffff'),
  house_grey: lit('house_grey', '#ffffff'),
  block_glass: lit('block_glass', '#dfe8ee', 0.3, 0.35),
  trunk: { col: '#6b533c', rough: 1 },
  frond: { col: '#4f7038', rough: 0.8, two: true },
  rubber: { col: '#17181a', rough: 0.9 },
  carGlass: { col: '#1a2228', rough: 0.08, metal: 0.6 },
  chrome: { col: '#b9bcc0', rough: 0.3, metal: 0.9 },
  tail: { col: '#7a1a16', em: '#ff2a18', lit: [0.05, 2.6] },
  head: { col: '#e9edf0', em: '#fff2d8', lit: [0.1, 5] },
});
const Z = -20.5, // the road runs right past the forecourt
  ROAD = { z0: 36 + Z, m0: 47 + Z, m1: 49 + Z, z1: 60 + Z };

export function buildSite({ lite, film }) {
  const defs = D(),
    mat = palette(defs, { theme: 'site' }),
    R = rng(77),
    far = new Kit(defs),
    st = new Stamps();
  const around = new THREE.Group();
  around.name = 'Surroundings';
  const trees = [];

  // ---- AB Road
  far.span('asphalt', -420, -0.06, ROAD.z0, 420, 0.012, ROAD.m0);
  far.span('asphalt', -420, -0.06, ROAD.m1, 420, 0.012, ROAD.z1);
  far.span('kerb', -420, 0, ROAD.m0, 420, 0.25, ROAD.m0 + 0.3);
  far.span('kerb', -420, 0, ROAD.m1 - 0.3, 420, 0.25, ROAD.m1);
  far.span('grass', -420, 0, ROAD.m0 + 0.3, 420, 0.22, ROAD.m1 - 0.3);
  far.span('paving', -420, -0.05, 12.72, 420, 0.03, ROAD.z0);
  far.span('paving', -420, 0, 61 + Z, 420, 0.1, 64 + Z);
  for (const z of [ROAD.z0 + 0.35, ROAD.z1 - 0.35]) far.span('mark', -420, 0.012, z - 0.07, 420, 0.024, z + 0.07);
  for (const z of [ROAD.m0 - 0.4, ROAD.m1 + 0.4]) far.span('yellow', -420, 0.012, z - 0.07, 420, 0.024, z + 0.07);
  for (let x = -260; x < 260; x += 9)
    for (const z of [39.7, 43.3, 52.7, 56.3]) far.span('mark', x, 0.012, z + Z - 0.07, x + 3.4, 0.024, z + Z + 0.07);
  for (let x = -238; x < 240; x += 28) if (!film || Math.abs(x - 5) > 50) lampPost(far, x, 48 + Z, 9.5, true);
  for (let x = -260; x < 260; x += 10.5) {
    if (x < -26 || x > 28) trees.push([x + R() * 4, 10.6, 0.8 + R() * 0.6]);
    if (R() < 0.7 && Math.abs(x - 4) > 40) trees.push([x + R() * 5, 63.5 + Z + R() * 2, 0.8 + R() * 0.6]);
  }

  // ---- the wholesale store opposite, with its own car park
  far.span('drive', -26, -0.05, 65 + Z, 96, 0.03, 158 + Z);
  const s0 = -6,
    s1 = 84;
  far.span('shed', s0, 0, 92 + Z, s1, 8.6, 150 + Z);
  far.span('shedBand', s0 - 0.2, 6.6, 91.8 + Z, s1 + 0.2, 9.2, 92.3 + Z);
  far.span('shedRoof', s0, 8.6, 92 + Z, s1, 8.8, 150 + Z);
  for (let i = 0; i < 9; i++) far.span('shedRoof', s0 + 3 + i * 9.6, 8.8, 95 + Z, s0 + 9 + i * 9.6, 9.5, 147 + Z);
  far.span('wall', 20, 0, 89.5 + Z, 40, 5, 92 + Z);
  for (let r = 0; r < 2; r++)
    for (let i = 0; i < 26; i++) {
      const x = -18 + i * 2.7 + (i > 12 ? 6 : 0);
      far.span('mark', x - 0.05, 0.03, 69 + Z + r * 10, x + 0.05, 0.04, 74 + Z + r * 10);
      if (R() < 0.55) car(st, defs, x + 1.35, 71.5 + Z + r * 10, r ? Math.PI : 0, R);
    }

  // ---- houses in loose colonies, open ground between them
  // open where the plot is: its parking lies below the ground
  const hole = new THREE.Shape(
    [
      [-1200, -1200],
      [1200, -1200],
      [1200, 1200],
      [-1200, 1200],
    ].map(([x, z]) => new THREE.Vector2(x, z)),
  );
  hole.holes.push(
    new THREE.Path(
      [
        [-20.8, -12.9],
        [-20.8, 79.1],
        [22.9, 79.1],
        [22.9, -12.9],
      ].map(([x, z]) => new THREE.Vector2(x, z)),
    ),
  );
  const g = new THREE.ShapeGeometry(hole).rotateX(-HALF);
  g.attributes.uv.array.forEach((v, i, a) => (a[i] = v / 60));
  const ground = new THREE.Mesh(g, mat('field'));
  ground.name = 'ground';
  ground.position.y = -0.1;
  ground.receiveShadow = true;
  around.add(ground);
  // green ground on both sides of the plot, as in the architect's film
  far.span('grass', 22.9, -0.07, -96, 92, -0.03, 12.6);
  far.span('grass', -84, -0.07, -96, -20.8, -0.03, 12.6);
  far.span('earth', -160, -0.07, 62 + Z, -30, -0.02, 150 + Z);
  const free = (x, z, r) =>
    !(
      (x > -24 - r && x < 26 + r && z > -82 - r && z < 46 + r) ||
      (z > 11 - r && z < 46 + r) ||
      (x > -30 - r && x < 100 + r && z > 42 && z < 142 + r)
    );
  const lawn = (x, z) => x > -84 && x < 92 && z > -96 && z < 12;
  const H = lite ? 0.55 : 1;
  for (let cx = -14; cx <= 14; cx++)
    for (let cz = -14; cz <= 14; cz++) {
      const x = cx * 27 + R() * 5,
        z = cz * 25 + R() * 5,
        dist = Math.hypot(x, z);
      if (dist > 370 || !free(x, z, 13) || lawn(x, z)) continue;
      const dense = Math.sin(cx * 0.7 + 1.3) * Math.cos(cz * 0.6) + (cx < 0 ? 0.35 : -0.05);
      if (R() * 1.5 - 0.25 > dense + 0.55) {
        if (R() < 0.8)
          for (let i = 0; i < 3 * H; i++) trees.push([x + R() * 20 - 10, z + R() * 20 - 10, 0.8 + R() * 0.9]);
        continue;
      }
      for (let q = 0; q < 2; q++) {
        const w = 8 + R() * 4,
          d = 9 + R() * 6,
          hx = x - 6.5 + q * 13,
          fl = R() < 0.08 && dist > 120 ? 5 + ((R() * 4) | 0) : 1 + ((R() * 3) | 0);
        house(
          far,
          hx,
          z,
          w,
          d,
          fl * 3.2 + 0.4,
          fl > 4 ? 'block_glass' : ['house_white', 'house_ochre', 'house_grey'][(R() * 2.7) | 0],
          R,
        );
      }
      if (R() < 0.75) trees.push([x + 13 + R() * 2, z + 6 - R() * 10, 0.7 + R() * 0.7]);
    }
  for (let i = 0; i < 46 * H; i++) {
    const a = R() * 6.28,
      r = 400 + R() * 420,
      h = 14 + R() ** 2 * 46,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (Math.abs(z - 27) < 30) continue;
    house(
      far,
      x,
      z,
      16 + R() * 16,
      16 + R() * 14,
      h,
      R() < 0.35 ? 'block_glass' : R() < 0.6 ? 'house_white' : 'house_grey',
      R,
    );
  }
  for (let i = 0; i < 260 * H; i++) {
    const a = R() * 6.28,
      r = 60 + R() * 330,
      x = Math.cos(a) * r,
      z = Math.sin(a) * r;
    if (free(x, z, 2)) trees.push([x, z, 0.7 + R() * 1.1]);
  }
  // woodland close to the walls, thinner where the garden looks out
  for (let i = 0; i < 230 * H; i++) {
    const left = i % 5 < 3,
      x = left ? -26 - R() * 54 : 31 + R() * 58,
      z = 4 - R() * 98;
    if (left || R() < 0.7 || x > 48) trees.push([x, z, (left ? 0.8 : 0.6) + R() * 0.8]);
  }

  far.build(mat, { into: around, name: 'area_', shadow: false });
  around.traverse((o) => {
    if (/asphalt|paving|drive|earth/.test(o.name)) o.receiveShadow = true;
  });
  st.build((r) => mat(r), around, 'park_');
  plantTrees(around, trees, R, lite);
  const cars = traffic(defs, mat, R, lite, film);
  around.add(cars);
  return { around, cars };
}

function house(k, x, z, w, d, h, role, R) {
  const ts = 6.4,
    x0 = x - w / 2,
    x1 = x + w / 2,
    z0 = z - d / 2,
    z1 = z + d / 2;
  const side = (len, ry, px, pz) => {
    const g = new THREE.PlaneGeometry(len, h),
      uv = g.attributes.uv,
      o = Math.floor(R() * 4) / 4;
    for (let i = 0; i < 4; i++)
      uv.setXY(i, (uv.getX(i) * Math.max(1, Math.round((len / ts) * 4))) / 4 + o, (uv.getY(i) * h) / ts);
    k.add(role, g, mat4(px, h / 2, pz, ry), { uv: false });
  };
  side(w, 0, x, z1);
  side(w, Math.PI, x, z0);
  side(d, HALF, x1, z);
  side(d, -HALF, x0, z);
  k.span('roof', x0, h - 0.02, z0, x1, h + 0.12, z1);
  for (const [a, b, c, e] of [
    [x0, z0, x1, z0 + 0.2],
    [x0, z1 - 0.2, x1, z1],
    [x0, z0, x0 + 0.2, z1],
    [x1 - 0.2, z0, x1, z1],
  ])
    k.span('wall', a, h, b, c, h + 0.85, e);
  if (R() < 0.8) k.cyl('tank', x0 + 1.4 + R() * 2, h + 1.0, z0 + 1.4 + R() * 2, 0.62, 1.5, { seg: 10 });
  if (R() < 0.6) k.span('wall', x1 - 3.4, h, z0 + 0.4, x1 - 0.6, h + 2.5, z0 + 3.6);
}
function lampPost(k, x, z, h, twin) {
  k.cyl('pole', x, h / 2, z, 0.07, h, { r2: 0.045, seg: 8 });
  for (const s of twin ? [-1, 1] : [1]) {
    const r = twin ? 1.7 : 0.7;
    k.bar('pole', [x, h - 0.1, z], [x, h + 0.15, z + s * r], 0.035, 6);
    k.box('pole', x, h + 0.17, z + s * (r + 0.25), 0.2, 0.07, 0.6);
    k.box('lamp', x, h + 0.13, z + s * (r + 0.25), 0.15, 0.02, 0.48);
    const p = twin ? 17 : 9;
    k.plane('pool', x, 0.05 + (twin ? 0.005 : 0), z + s * (r + (twin ? 4 : 0.3)), p, p * (twin ? 0.8 : 1), {
      rx: -HALF,
    });
  }
}

// ---- vehicles: a side outline pushed across the width, softened at the edges
const PAINT = ['#f3f3f1', '#e9e9e8', '#b9bdc1', '#3b3f45', '#8c2020', '#1f3a5c', '#d8d3c8', '#6a6e73'];
function carKit(defs, low = false) {
  const k = new Kit(defs),
    ex = (role, pts, w, b) => {
      const s = new THREE.Shape();
      pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y)));
      const g = new THREE.ExtrudeGeometry(s, {
        depth: w - b * 2,
        bevelEnabled: true,
        bevelSize: b,
        bevelThickness: b,
        bevelSegments: low ? 1 : 2,
        curveSegments: 4,
      })
        .translate(0, 0, -(w / 2 - b))
        .rotateY(-HALF);
      k.add(role, g);
    };
  ex(
    'paint',
    [
      [-1.98, 0.36],
      [-1.95, 0.74],
      [-1.15, 0.93],
      [1.5, 0.95],
      [1.95, 0.86],
      [2.0, 0.4],
      [1.6, 0.26],
      [-1.6, 0.26],
    ],
    1.72,
    0.07,
  );
  ex(
    'carGlass',
    [
      [-1.0, 0.9],
      [-0.42, 1.38],
      [1.0, 1.4],
      [1.62, 0.94],
    ],
    1.5,
    0.08,
  );
  ex(
    'paint',
    [
      [-0.36, 1.385],
      [0.96, 1.4],
      [0.9, 1.45],
      [-0.26, 1.44],
    ],
    1.36,
    0.03,
  );
  for (const z of [-1.28, 1.3])
    for (const s of [-1, 1]) {
      k.cyl('rubber', s * 0.78, 0.32, -z, 0.32, 0.2, { rz: HALF, seg: 18 });
      k.cyl('chrome', s * 0.885, 0.32, -z, 0.19, 0.012, { rz: HALF, seg: 14 });
    }
  for (const s of [-1, 1]) {
    k.box('head', s * 0.62, 0.68, 2.0 * -1 * -1, 0.34, 0.11, 0.05);
    k.box('tail', s * 0.66, 0.76, -2.0, 0.26, 0.12, 0.05);
  }
  return k;
}
const paints = new Map();
function car(st, defs, x, z, ry, R) {
  const c = (R() * PAINT.length) | 0;
  defs[`paint${c}`] ??= { col: PAINT[c], rough: 0.28, metal: 0.25 };
  st.put(
    `car${c}`,
    () => {
      const k = carKit(defs),
        b = k.b.get('paint');
      k.b.delete('paint');
      k.b.set(`paint${c}`, b);
      return k;
    },
    mat4(x + (R() - 0.5) * 0.25, 0.03, z + (R() - 0.5) * 0.5, ry),
  );
  paints.set(c, 1);
}
function traffic(defs, mat, R, lite, film) {
  const n = lite ? 10 : 20,
    group = new THREE.Group();
  group.name = 'traffic';
  const list = [];
  for (let i = 0; i < n; i++) {
    const near = i % 2 === 0;
    list.push({
      z: Z + (near ? [38, 41.5, 45][((i / 2) % 3) | 0] : [51, 54.5, 58][(((i - 1) / 2) % 3) | 0]),
      dir: near ? -1 : 1,
      x: R() * 480 - 240,
      v: 9 + R() * 7,
    });
  }
  const col = new THREE.Color(),
    geos = carKit(defs, true).merged();
  for (const [role, g] of Object.entries(geos)) {
    const m = role === 'paint' ? new THREE.MeshStandardMaterial({ roughness: 0.28, metalness: 0.25 }) : mat(role),
      im = new THREE.InstancedMesh(g, m, n);
    im.frustumCulled = false;
    dress(im, `traffic_${role}`, false);
    if (role === 'paint') list.forEach((_, i) => im.setColorAt(i, col.set(PAINT[(i * 5) % PAINT.length])));
    group.add(im);
  }
  const m = new THREE.Matrix4();
  group.userData.step = (dt) => {
    list.forEach((c, i) => {
      c.x += c.dir * c.v * dt;
      if (c.x > 250) c.x = -250;
      if (c.x < -250) c.x = 250;
      m.makeRotationY(c.dir > 0 ? HALF : -HALF).setPosition(c.x, film && c.z > 50 + Z ? -40 : 0.02, c.z); // none right in front of the film camera
      group.children.forEach((im) => im.setMatrixAt(i, m));
    });
    group.children.forEach((im) => (im.instanceMatrix.needsUpdate = true));
  };
  group.userData.step(0);
  const home = list.map((c) => c.x);
  group.userData.at = (t) => {
    list.forEach((c, i) => {
      c.x = ((((home[i] + c.dir * c.v * t + 250) % 500) + 500) % 500) - 250;
    });
    group.userData.step(0);
  };
  return group;
}

// ---- trees: crowns of leaf cards shaded as one round volume, darker underneath; palms beside the neighbouring house
const leafCard = () =>
  canvasTex(256, 256, (g, w, h) => {
    const R = rng(4);
    g.clearRect(0, 0, w, h);
    for (let i = 0; i < 210; i++) {
      const a = R() * 6.28,
        r = Math.sqrt(R()) * 104,
        x = 128 + Math.cos(a) * r,
        y = 128 + Math.sin(a) * r,
        l = 150 + R() * 105;
      g.save();
      g.translate(x, y);
      g.rotate(R() * 6.28);
      g.fillStyle = `rgb(${l},${l},${l * 0.9})`;
      g.beginPath();
      g.ellipse(0, 0, 15 + R() * 7, 5.5 + R() * 3, 0, 0, 7);
      g.fill();
      g.restore();
    }
  });
function crown(R, n, size) {
  const P = [],
    N = [],
    U = [],
    C = [],
    I = [],
    q = new THREE.Quaternion(),
    e = new THREE.Euler(),
    v = new THREE.Vector3(),
    c = new THREE.Vector3(),
    nn = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const a = i * 2.4 + R(),
      y = 1 - (2 * (i + 0.5)) / n,
      k = Math.sqrt(1 - y * y),
      d = 0.55 + R() * 0.5;
    c.set(Math.cos(a) * k * 1.75 * d, 4.7 + y * 1.45 * d, Math.sin(a) * k * 1.75 * d);
    e.set(R() * 1.2 - 0.6, R() * 6.28, R() * 6.28);
    q.setFromEuler(e);
    const s = size * (0.8 + R() * 0.45),
      b = P.length / 3;
    for (const [x, z] of [
      [-1, -1],
      [1, -1],
      [1, 1],
      [-1, 1],
    ]) {
      v.set((x * s) / 2, (z * s) / 2, 0)
        .applyQuaternion(q)
        .add(c);
      P.push(v.x, v.y, v.z);
      nn.set(v.x, (v.y - 4.1) * 1.1, v.z).normalize();
      N.push(nn.x, nn.y, nn.z);
      U.push((x + 1) / 2, (z + 1) / 2);
      const t = 0.5 + 0.62 * THREE.MathUtils.clamp((v.y - 3.1) / 3.2, 0, 1) * (0.7 + 0.3 * d);
      C.push(t, t, t);
    }
    I.push(b, b + 1, b + 2, b, b + 2, b + 3);
  }
  const g = new THREE.BufferGeometry();
  for (const [k, a, z] of [
    ['position', P, 3],
    ['normal', N, 3],
    ['uv', U, 2],
    ['color', C, 3],
  ])
    g.setAttribute(k, new THREE.Float32BufferAttribute(a, z));
  g.setIndex(I);
  return g;
}
function plantTrees(root, list, R, lite) {
  const near = list.filter(([x, z]) => Math.hypot(x, z - 15) < 85),
    farT = list.filter(([x, z]) => Math.hypot(x, z - 15) >= 85),
    col = new THREE.Color();
  const bark = new THREE.MeshStandardMaterial({ color: '#6a5440', roughness: 1 }),
    leaf = new THREE.MeshStandardMaterial({
      color: '#ffffff',
      map: leafCard(),
      alphaTest: 0.45,
      vertexColors: true,
      roughness: 0.9,
      side: THREE.DoubleSide,
    });
  leaf.onBeforeCompile = (s) => {
    s.fragmentShader = s.fragmentShader.replace(
      '#include <normal_fragment_begin>',
      'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;',
    );
  };
  const put = (L, n, size, shadow) => {
    for (let kind = 0; kind < 3; kind++) {
      const items = L.filter((_, i) => i % 3 === kind);
      if (!items.length) continue;
      const a = new THREE.InstancedMesh(crown(R, n, size), leaf, items.length),
        b = new THREE.InstancedMesh(
          new THREE.CylinderGeometry(0.09, 0.2, 4.2, 6).translate(0, 2.1, 0),
          bark,
          items.length,
        );
      items.forEach(([x, z, s], i) => {
        const m = mat4(x, 0, z, R() * 6.28, 0, 0, [s, s * (0.88 + R() * 0.35), s]);
        a.setMatrixAt(i, m);
        b.setMatrixAt(i, m);
        a.setColorAt(i, col.setHSL(0.21 + R() * 0.075, 0.36 + R() * 0.16, 0.27 + R() * 0.1));
      });
      a.name = 'trees';
      b.name = 'trunks';
      a.castShadow = b.castShadow = shadow;
      a.receiveShadow = shadow;
      root.add(a, b);
    }
  };
  put(near, lite ? 46 : 80, lite ? 1.75 : 1.5, true);
  put(farT, lite ? 12 : 20, 2.5, false);
}
function palm(st, defs, x, z, s, v) {
  st.put(
    `palm${v % 2}`,
    () => {
      const k = new Kit(defs),
        R = rng(v + 3);
      for (let i = 0; i < 7; i++)
        k.cyl('trunk', Math.sin(i * 0.25) * 0.12, 0.55 + i * 1.08, 0, 0.17 - i * 0.008, 1.12, {
          r2: 0.15 - i * 0.008,
          seg: 8,
        });
      for (let i = 0; i < 15; i++) {
        const P = [],
          I = [],
          a = (i / 15) * 6.28 + R() * 0.3,
          L = 2.5 + R() * 0.7,
          up = 0.75 - (i % 3) * 0.38;
        for (let q = 0; q <= 7; q++) {
          const t = q / 7,
            r = L * t,
            y = up * r - 0.34 * r * r * (0.55 + (i % 3) * 0.12),
            w = 0.4 * Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.08));
          for (const e of [-1, 0, 1]) P.push(e * w, y - Math.abs(e) * 0.22 * w, r);
          if (q < 7) {
            const b = q * 3;
            I.push(b, b + 3, b + 1, b + 1, b + 3, b + 4, b + 1, b + 4, b + 2, b + 2, b + 4, b + 5);
          }
        }
        const g = new THREE.BufferGeometry();
        g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
        g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((P.length / 3) * 2), 2));
        g.setIndex(I);
        g.computeVertexNormals();
        k.add('frond', g, new THREE.Matrix4().makeRotationY(a).setPosition(0.12, 7.65, 0), { uv: false });
      }
      return k;
    },
    mat4(x, 0, z, v * 1.3, 0, 0, s),
  );
}
export { glows };
