// A small geometry kit: collects parts by material role, then merges them so each role is one draw call.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const _m = new THREE.Matrix4(),
  _q = new THREE.Quaternion(),
  _e = new THREE.Euler(),
  _p = new THREE.Vector3(),
  _s = new THREE.Vector3(1, 1, 1);
export const mat4 = (x, y, z, ry = 0, rx = 0, rz = 0, s = 1) => {
  _e.set(rx, ry, rz, 'YXZ');
  _q.setFromEuler(_e);
  _p.set(x, y, z);
  Array.isArray(s) ? _s.set(...s) : _s.set(s, s, s);
  return new THREE.Matrix4().compose(_p, _q, _s);
};

// Texture coordinates in real metres, straight onto each face. grain = the axis (0 x, 1 y, 2 z) the wood runs along.
export function projectUV(g, ts, grain = -1) {
  const p = g.attributes.position,
    n = g.attributes.normal,
    uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) {
    const c = [p.getX(i), p.getY(i), p.getZ(i)],
      ax = Math.abs(n.getX(i)),
      ay = Math.abs(n.getY(i)),
      az = Math.abs(n.getZ(i));
    let [a, b] = ay >= ax && ay >= az ? [0, 2] : ax >= az ? [2, 1] : [0, 1];
    if (grain >= 0 && b === grain) [a, b] = [b, a];
    uv[i * 2] = c[a] / ts;
    uv[i * 2 + 1] = c[b] / ts;
  }
  g.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  return g;
}

export class Kit {
  constructor(roles = {}) {
    this.roles = roles;
    this.b = new Map();
    this.stack = [new THREE.Matrix4()];
  }
  push(x, y, z, ry = 0) {
    this.stack.push(
      this.stack
        .at(-1)
        .clone()
        .multiply(mat4(x, y, z, ry)),
    );
    return this;
  }
  pop() {
    this.stack.pop();
    return this;
  }
  at(x, y, z, ry, fn) {
    this.push(x, y, z, ry);
    fn(this);
    this.pop();
    return this;
  }
  add(role, g, m, { uv = true, grain } = {}) {
    const d = this.roles[role] || {};
    if (uv && d.ts) projectUV(g, d.ts, grain);
    if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
    g.morphAttributes = {};
    if (m) g.applyMatrix4(m);
    g.applyMatrix4(this.stack.at(-1));
    if (!this.b.has(role)) this.b.set(role, []);
    this.b.get(role).push(g);
    return this;
  }
  // centre + size. r rounds the edges.
  box(role, x, y, z, w, h, d, { r = 0, seg = 2, ry = 0, rx = 0, rz = 0 } = {}) {
    const g = r
      ? new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2, h / 2, d / 2) * 0.999)
      : new THREE.BoxGeometry(w, h, d);
    const grain = this.roles[role]?.grain ? (w >= h && w >= d ? 0 : h >= d ? 1 : 2) : -1;
    return this.add(role, g, mat4(x, y, z, ry, rx, rz), { grain });
  }
  // corner to corner
  span(role, x0, y0, z0, x1, y1, z1, o) {
    return this.box(
      role,
      (x0 + x1) / 2,
      (y0 + y1) / 2,
      (z0 + z1) / 2,
      Math.abs(x1 - x0),
      Math.abs(y1 - y0),
      Math.abs(z1 - z0),
      o,
    );
  }
  cyl(
    role,
    x,
    y,
    z,
    r,
    h,
    { r2 = r, seg = r > 0.25 ? 36 : r > 0.06 ? 20 : 10, rx = 0, rz = 0, ry = 0, open = false } = {},
  ) {
    return this.add(role, new THREE.CylinderGeometry(r2, r, h, seg, 1, open), mat4(x, y, z, ry, rx, rz));
  }
  ball(role, x, y, z, r, s = 1, seg = 14) {
    return this.add(role, new THREE.SphereGeometry(r, seg, Math.ceil(seg * 0.7)), mat4(x, y, z, 0, 0, 0, s));
  }
  // flat picture facing +z (screens, signs, glows): keeps its own 0..1 coordinates
  plane(role, x, y, z, w, h, { ry = 0, rx = 0, rz = 0 } = {}) {
    return this.add(role, new THREE.PlaneGeometry(w, h), mat4(x, y, z, ry, rx, rz), { uv: false });
  }
  // a bar between two points
  bar(role, a, b, r, seg = 8) {
    const A = new THREE.Vector3(...a),
      B = new THREE.Vector3(...b),
      d = B.clone().sub(A),
      L = d.length();
    const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize());
    return this.add(
      role,
      new THREE.CylinderGeometry(r, r, L, seg),
      new THREE.Matrix4().compose(A.add(B).multiplyScalar(0.5), q, new THREE.Vector3(1, 1, 1)),
    );
  }
  merged() {
    const o = {};
    for (const [k, v] of this.b) {
      o[k] = mergeGeometries(v, false);
      v.forEach((g) => g.dispose());
    }
    return o;
  }
  build(matFor, { into = new THREE.Group(), name = '', shadow = true } = {}) {
    const geos = this.merged();
    for (const [role, g] of Object.entries(geos))
      into.add(dress(new THREE.Mesh(g, matFor(role)), `${name}${role}`, shadow));
    return into;
  }
  // the same with a pause after each material, for things made while somebody is looking round
  async buildIn(step, matFor, { into = new THREE.Group(), name = '', shadow = true } = {}) {
    for (const [role, v] of this.b) {
      const g = mergeGeometries(v, false);
      v.forEach((x) => x.dispose());
      into.add(dress(new THREE.Mesh(g, matFor(role)), `${name}${role}`, shadow));
      await step();
    }
    return into;
  }
}

export function dress(mesh, name, shadow = true) {
  const m = mesh.material,
    solid = !m.transparent && !m.userData.glow;
  mesh.name = name;
  mesh.castShadow = shadow && solid;
  mesh.receiveShadow = shadow && !m.userData.glow && !m.isMeshBasicMaterial;
  return mesh;
}

// Repeated furniture: draw one prototype many times
export class Stamps {
  constructor() {
    this.m = new Map();
  }
  put(key, make, m) {
    if (!this.m.has(key)) this.m.set(key, { make, list: [] });
    this.m.get(key).list.push(m);
  }
  one(key, { make, list }, matFor, into, name) {
    for (const [role, g] of Object.entries(make().merged())) {
      const im = new THREE.InstancedMesh(g, matFor(role), list.length);
      list.forEach((m, i) => im.setMatrixAt(i, m));
      im.computeBoundingSphere();
      im.computeBoundingBox();
      into.add(dress(im, `${name}${key}_${role}`));
    }
  }
  build(matFor, into, name = '') {
    for (const [key, x] of this.m) this.one(key, x, matFor, into, name);
    return into;
  }
  async buildIn(step, matFor, into, name = '') {
    for (const [key, x] of this.m) {
      this.one(key, x, matFor, into, name);
      await step();
    }
    return into;
  }
}

export function rng(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
