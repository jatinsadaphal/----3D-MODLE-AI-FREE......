// The walk map: a fine grid of where a person can stand, grown from the Walk_Floor mesh (yours or the placeholder's).
// It keeps the camera off walls and furniture, and finds a way round corners when you click somewhere far off.
import * as THREE from 'three';

const CELL = 0.08,
  BODY = 0.24;

export class Nav {
  constructor(meshes, blocks = []) {
    const box = new THREE.Box3();
    meshes.forEach((m) => {
      m.updateWorldMatrix(true, false);
      box.expandByObject(m);
    });
    this.x0 = box.min.x - 0.4;
    this.z0 = box.min.z - 0.4;
    this.y = box.max.y;
    this.w = Math.ceil((box.max.x - box.min.x + 0.8) / CELL);
    this.h = Math.ceil((box.max.z - box.min.z + 0.8) / CELL);
    const open = new Uint8Array(this.w * this.h);
    const a = new THREE.Vector3(),
      b = new THREE.Vector3(),
      c = new THREE.Vector3();
    for (const m of meshes) {
      const p = m.geometry.attributes.position,
        ix = m.geometry.index,
        n = ix ? ix.count : p.count;
      for (let i = 0; i < n; i += 3) {
        const at = (k, o) => o.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k).applyMatrix4(m.matrixWorld);
        this.fill(open, at(0, a), at(1, b), at(2, c));
      }
    }
    this.floor = open.slice(); // floor before furniture is taken out: gaps in it are walls
    for (const o of blocks) this.cut(open, o);
    // shrink by a body's radius, so the eye never gets closer than that to anything
    const far = this.distance(open);
    this.free = new Uint8Array(open.length);
    for (let i = 0; i < open.length; i++) this.free[i] = far[i] * CELL > BODY ? 1 : 0;
    this.room = far;
    // routes keep one cell further out than keyboard walking, so a rounded corner never brushes anything
    this.wide = new Uint8Array(open.length);
    for (let i = 0; i < open.length; i++) this.wide[i] = far[i] * CELL > BODY + CELL * 1.3 ? 1 : 0;
  }
  ix(x) {
    return Math.floor((x - this.x0) / CELL);
  }
  iz(z) {
    return Math.floor((z - this.z0) / CELL);
  }
  px(i) {
    return this.x0 + (i + 0.5) * CELL;
  }
  pz(j) {
    return this.z0 + (j + 0.5) * CELL;
  }
  fill(g, a, b, c) {
    const i0 = Math.max(0, this.ix(Math.min(a.x, b.x, c.x))),
      i1 = Math.min(this.w - 1, this.ix(Math.max(a.x, b.x, c.x)));
    const j0 = Math.max(0, this.iz(Math.min(a.z, b.z, c.z))),
      j1 = Math.min(this.h - 1, this.iz(Math.max(a.z, b.z, c.z)));
    const e = (p, q, x, z) => (q.x - p.x) * (z - p.z) - (q.z - p.z) * (x - p.x);
    for (let j = j0; j <= j1; j++)
      for (let i = i0; i <= i1; i++) {
        const x = this.px(i),
          z = this.pz(j),
          s = e(a, b, x, z),
          t = e(b, c, x, z),
          u = e(c, a, x, z);
        if ((s >= -1e-6 && t >= -1e-6 && u >= -1e-6) || (s <= 1e-6 && t <= 1e-6 && u <= 1e-6)) g[j * this.w + i] = 1;
      }
  }
  cut(g, { x, z, w, d, ry }) {
    const R = Math.hypot(w, d) / 2,
      c = Math.cos(ry),
      s = Math.sin(ry);
    for (let j = this.iz(z - R); j <= this.iz(z + R); j++)
      for (let i = this.ix(x - R); i <= this.ix(x + R); i++) {
        const dx = this.px(i) - x,
          dz = this.pz(j) - z;
        if (Math.abs(dx * c - dz * s) <= w / 2 && Math.abs(dx * s + dz * c) <= d / 2) g[j * this.w + i] = 0;
      }
  }
  distance(g) {
    // two-pass distance to the nearest blocked cell, in cells
    const { w, h } = this,
      D = new Float32Array(w * h),
      S = Math.SQRT2;
    for (let k = 0; k < D.length; k++) D[k] = g[k] ? 1e6 : 0;
    const v = (i, j) => (i < 0 || j < 0 || i >= w || j >= h ? 0 : D[j * w + i]);
    for (let j = 0; j < h; j++)
      for (let i = 0; i < w; i++) {
        const k = j * w + i;
        if (D[k]) D[k] = Math.min(D[k], v(i - 1, j) + 1, v(i, j - 1) + 1, v(i - 1, j - 1) + S, v(i + 1, j - 1) + S);
      }
    for (let j = h - 1; j >= 0; j--)
      for (let i = w - 1; i >= 0; i--) {
        const k = j * w + i;
        if (D[k]) D[k] = Math.min(D[k], v(i + 1, j) + 1, v(i, j + 1) + 1, v(i + 1, j + 1) + S, v(i - 1, j + 1) + S);
      }
    return D;
  }
  ok(x, z, g = this.free) {
    const i = this.ix(x),
      j = this.iz(z);
    return i >= 0 && j >= 0 && i < this.w && j < this.h && g[j * this.w + i] === 1;
  }
  nearest(x, z, max = 2.5) {
    if (this.ok(x, z)) return [x, z];
    const i0 = this.ix(x),
      j0 = this.iz(z),
      R = Math.ceil(max / CELL);
    let best = null,
      bd = 1e9;
    for (let j = j0 - R; j <= j0 + R; j++)
      for (let i = i0 - R; i <= i0 + R; i++) {
        if (i < 0 || j < 0 || i >= this.w || j >= this.h || !this.free[j * this.w + i]) continue;
        const d = (i - i0) ** 2 + (j - j0) ** 2;
        if (d < bd) {
          bd = d;
          best = [this.px(i), this.pz(j)];
        }
      }
    return best;
  }
  // keyboard walking: slide along whatever is in the way
  slide(x, z, nx, nz) {
    if (this.ok(nx, nz)) return [nx, nz];
    if (this.ok(nx, z)) return [nx, z];
    if (this.ok(x, nz)) return [x, nz];
    return [x, z];
  }
  sees(ax, az, bx, bz, g = this.free) {
    const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / (CELL * 0.2)));
    for (let k = 0; k <= n; k++) if (!this.ok(ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n, g)) return false;
    return true;
  }

  // is there open floor all the way from a to b (glass and furniture allowed, walls not)?
  clear(ax, az, bx, bz) {
    const n = Math.ceil(Math.hypot(bx - ax, bz - az) / CELL);
    for (let k = 0; k <= n; k++) {
      const i = this.ix(ax + ((bx - ax) * k) / n),
        j = this.iz(az + ((bz - az) * k) / n);
      if (!this.floor[j * this.w + i]) return false;
    }
    return true;
  }

  // A* over the grid, then pulled tight and smoothed. Returns points [[x, z], ...] or null when there is no way.
  path(ax, az, bx, bz) {
    const s = this.nearest(ax, az),
      t = this.nearest(bx, bz);
    if (!s || !t) return null;
    if (this.sees(...s, ...t)) return this.soften([[ax, az], t], this.free);
    const near = this.wide.slice(),
      R = Math.ceil(0.45 / CELL); // close to both ends the tighter map is allowed
    for (const e of [s, t])
      for (let j = this.iz(e[1]) - R; j <= this.iz(e[1]) + R; j++)
        for (let i = this.ix(e[0]) - R; i <= this.ix(e[0]) + R; i++)
          if (this.free[j * this.w + i]) near[j * this.w + i] = 1;
    return this.search(ax, az, s, t, near) || this.search(ax, az, s, t, this.free);
  }
  search(ax, az, s, t, free) {
    const { w, h, room } = this,
      S = this.iz(s[1]) * w + this.ix(s[0]),
      T = this.iz(t[1]) * w + this.ix(t[0]);
    const G = new Float32Array(w * h).fill(1e9),
      from = new Int32Array(w * h).fill(-1),
      done = new Uint8Array(w * h);
    const tx = T % w,
      tz = (T / w) | 0,
      H = (k) => {
        const dx = Math.abs((k % w) - tx),
          dz = Math.abs(((k / w) | 0) - tz);
        return Math.max(dx, dz) + 0.414 * Math.min(dx, dz);
      };
    const q = [[H(S), S]];
    G[S] = 0;
    const up = (i) => {
      while (i) {
        const p = (i - 1) >> 1;
        if (q[p][0] <= q[i][0]) break;
        [q[p], q[i]] = [q[i], q[p]];
        i = p;
      }
    };
    const down = () => {
      let i = 0;
      for (;;) {
        let m = i;
        const l = 2 * i + 1,
          r = l + 1;
        if (l < q.length && q[l][0] < q[m][0]) m = l;
        if (r < q.length && q[r][0] < q[m][0]) m = r;
        if (m === i) break;
        [q[m], q[i]] = [q[i], q[m]];
        i = m;
      }
    };
    while (q.length) {
      const [, k] = q[0],
        last = q.pop();
      if (q.length) {
        q[0] = last;
        down();
      }
      if (done[k]) continue;
      done[k] = 1;
      if (k === T) break;
      const i = k % w,
        j = (k / w) | 0;
      for (let dj = -1; dj <= 1; dj++)
        for (let di = -1; di <= 1; di++) {
          if (!di && !dj) continue;
          const ni = i + di,
            nj = j + dj,
            n = nj * w + ni;
          if (ni < 0 || nj < 0 || ni >= w || nj >= h || !free[n] || done[n]) continue;
          if (di && dj && (!free[j * w + ni] || !free[nj * w + i])) continue;
          const hug = Math.max(0, 6 - room[n]) * 0.12; // prefer the middle of a gap to brushing a wall
          const g = G[k] + (di && dj ? Math.SQRT2 : 1) * (1 + hug);
          if (g < G[n]) {
            G[n] = g;
            from[n] = k;
            q.push([g + H(n), n]);
            up(q.length - 1);
          }
        }
    }
    if (!done[T]) return null;
    const raw = [];
    for (let k = T; k !== -1; k = from[k]) raw.push([this.px(k % w), this.pz((k / w) | 0)]);
    raw.reverse();
    raw[0] = [ax, az];
    raw[raw.length - 1] = t;
    const out = [raw[0]];
    let i = 0;
    while (i < raw.length - 1) {
      let j = raw.length - 1;
      while (j > i + 1 && !this.sees(...raw[i], ...raw[j], free)) j = i + Math.max(1, ((j - i) * 0.85) | 0);
      out.push(raw[j]);
      i = j;
    }
    return this.soften(out, free);
  }
  soften(pts, g) {
    const d = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]],
        n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 0.06));
      for (let k = 0; k < n; k++) d.push([a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n]);
    }
    d.push(pts.at(-1));
    if (pts.length > 2)
      for (let it = 0; it < 70; it++)
        for (let i = 1; i < d.length - 1; i++) {
          const x = (d[i - 1][0] + d[i + 1][0]) / 2,
            z = (d[i - 1][1] + d[i + 1][1]) / 2;
          if (this.sees(...d[i - 1], x, z, g) && this.sees(x, z, ...d[i + 1], g)) d[i] = [x, z];
        }
    const L = [0];
    for (let i = 1; i < d.length; i++) L.push(L[i - 1] + Math.hypot(d[i][0] - d[i - 1][0], d[i][1] - d[i - 1][1]));
    d.len = L.at(-1);
    d.L = L;
    d.sample = (s) => {
      let lo = 0,
        hi = L.length - 1;
      while (hi - lo > 1) {
        const m = (lo + hi) >> 1;
        L[m] <= s ? (lo = m) : (hi = m);
      }
      const f = Math.min(1, Math.max(0, (s - L[lo]) / (L[hi] - L[lo] || 1)));
      return [d[lo][0] + (d[hi][0] - d[lo][0]) * f, d[lo][1] + (d[hi][1] - d[lo][1]) * f];
    };
    return d;
  }
}
