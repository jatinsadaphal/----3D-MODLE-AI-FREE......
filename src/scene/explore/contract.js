// The facts the camera and the interface share: every place, where its stops are, and the walk map of the floor it is on.
import * as THREE from 'three';
import data from '../building/data.json';
import { Nav } from '../lib/nav';
import { AREAS, EYE, FEET, LEVELS, RIDES, floorKey, floorOf, levelOf } from './data';
import { officeLamps } from './offices';

const v3 = (x, y, z) => new THREE.Vector3(x, y, z);

export function makeContract(things) {
  const navs = {};
  // built when somebody first walks there: the largest floors take a moment
  const navOf = (key) => {
    if (navs[key]) return navs[key];
    const f = floorOf(key),
      blocks = [...f.blocks],
      mod = key === 'lounge' ? 'l3' : key;
    for (const [type, rows] of Object.entries(things)) {
      const foot = FEET[type];
      if (!foot) continue;
      for (const r of rows)
        if (r[0] === mod && Math.abs(r[2] - f.y) < 1.2)
          blocks.push({ x: r[1], z: r[3], w: foot[0], d: foot[1], ry: r[4] });
    }
    const walk = f.rects.map(([x0, z0, x1, z1]) => {
      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(x1 - x0, z1 - z0).rotateX(-Math.PI / 2).translate((x0 + x1) / 2, f.y, (z0 + z1) / 2),
      );
      m.updateMatrixWorld();
      return m;
    });
    navs[key] = new Nav(walk, blocks);
    navs[key].walk = walk;
    return navs[key];
  };
  const places = {};
  for (const a of AREAS) {
    const [x0, z0, x1, z1] = a.box,
      box = new THREE.Box3(v3(x0, a.y, z0), v3(x1, a.y + a.h, z1));
    places[a.id] = {
      ...a,
      floor: floorKey(a),
      box,
      center: box.getCenter(v3()),
      floorY: a.y,
      tag: v3(a.tag[0], a.y + a.tag[1], a.tag[2]),
      get nav() {
        return navOf(floorKey(a));
      },
      get spots() {
        const n = navOf(floorKey(a)),
          out = {};
        for (const [k, [, [x, z, lx, ly, lz]]] of Object.entries(a.stops)) {
          const p = n.nearest(x, z, 2.5) || [x, z];
          out[k] = { pos: [p[0], a.y + EYE, p[1]], look: [lx, a.y + ly, lz] };
        }
        return out;
      },
    };
  }
  // which place somebody at (x, z) on a floor is in; the smallest one wins
  const whereIs = (key, x, z) => {
    let best = null,
      size = Infinity;
    for (const p of Object.values(places)) {
      if (p.floor !== key) continue;
      const { min, max } = p.box;
      // also = the open ways round it, which count as the place when no other claims them
      for (const [i, [x0, z0, x1, z1]] of [[min.x, min.z, max.x, max.z], ...(p.also || [])].entries()) {
        const s = (x1 - x0) * (z1 - z0) + (i ? 1e4 : 0);
        if (x > x0 && x < x1 && z > z0 && z < z1 && s < size) {
          best = p;
          size = s;
        }
      }
    }
    return best;
  };
  return {
    places,
    navOf,
    whereIs,
    rides: RIDES,
    levels: LEVELS,
    levelOf,
    lamps: officeLamps,
    spec: data.spec,
    target: v3(4, 14, -34),
  };
}
