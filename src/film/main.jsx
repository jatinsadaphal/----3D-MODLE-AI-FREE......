// Film stage: plays the floor tour in the site's own building, one exact frame at a time, so tools/film.mjs can save it. The
// home page's pictures, the unit sheets and the hover shapes come from here too. Not linked from the site, not in the build.
import { useEffect, useRef } from 'react';
import { createRoot } from 'react-dom/client';
import * as THREE from 'three';
import { Canvas, useThree } from '@react-three/fiber';
import { Bloom, EffectComposer, N8AO, ToneMapping } from '@react-three/postprocessing';
import { ToneMappingMode } from 'postprocessing';
import '@fontsource-variable/hanken-grotesk';
import World, { world } from '../scene/explore/World';
import Office from '../scene/explore/Office';
import Showroom from '../scene/Showroom';
import LightingRig from '../scene/LightingRig';
import { useApp } from '../state/store';
import { GAMES_FLOOR } from '../config/site';
import { rig, uAO } from '../scene/lib/materials';
import { CEIL, END, PLAN, T } from '../scene/lib/layout';
import { SHELL, frameOf, toWorld } from '../scene/explore/offices';
import { EYE, LEVELS, areaById, spec } from '../scene/explore/data';

const Q = new URLSearchParams(location.search);
const SLOT = +(Q.get('slot') || 6); // the office floor that opens
const THEME = Q.get('theme') || 'warm';
const LEVEL = `o${SLOT}`,
  F = frameOf(SLOT);
world.film = true;

const V = (x, y, z) => new THREE.Vector3(x, y, z),
  D = Math.PI / 180,
  mix = THREE.MathUtils.lerp,
  ss = THREE.MathUtils.smootherstep;
const HOUR = 19.15;
const NAVY = new THREE.Color(0.0125, 0.0215, 0.0475); // round a floor that floats on its own

// ---- camera poses: position, the point looked at, lens angle, and lens shift (keeps the building's sides upright)
const tower = { p: V(43, 9.5, 58), t: V(3.2, 9.5, -16), fov: 37, sx: -0.075, sy: 0.35 };
const sph = (r, polar, az, c) =>
  V(c.x + r * Math.sin(polar) * Math.sin(az), c.y + r * Math.cos(polar), c.z + r * Math.sin(polar) * Math.cos(az));
const C = V(F.x - 2.5, F.y + 0.6, -36.8);
const plan = { p: sph(124, 37 * D, 84 * D, C), t: C, fov: 22.4, sx: 0, sy: 0 };
const P4 = PLAN[104],
  at = (u, v, h) => {
    const [x, z] = toWorld(SLOT, ...P4.at(u, v));
    return V(x, F.y + h, z);
  };
const rooms = {
  lounge: { p: at(10.55, 1.35, 1.62), t: at(15.2, 4.05, 1.18), fov: 52, sx: 0, sy: 0 },
  cabin: { p: at(13.72, 5.28, 1.6), t: at(16.0, 7.75, 1.12), fov: 60, sx: 0, sy: 0 },
  meeting: { p: at(4.0, 4.78, 1.62), t: at(1.35, 7.75, 0.98), fov: 58, sx: 0, sy: 0 },
  // floor 7
  games: { p: at(11.1, 2.5, 1.74), t: at(3.9, 5.0, 0.72), fov: 64, sx: 0, sy: 0 },
  play: { p: at(11.1, 5.7, 1.66), t: at(16.4, 4.35, 1.0), fov: 66, sx: 0, sy: 0 },
};
// a stop of the explorer as a camera pose
const stop = (id, name, fov = 60) => {
  const a = areaById(id),
    [x, z, lx, ly, lz] = a.stops[name][1];
  return { p: V(x, a.y + EYE, z), t: V(lx, a.y + ly, lz), fov, sx: 0, sy: 0 };
};
const places = {
  showroom: stop('showroom', 'main', 58),
  cafe: stop('cafe', 'main', 62),
};

// Look at a part of the frame (zoom > 1) or beyond its edges (zoom < 1) from exactly the same spot, so the pieces fit together
const cut = { k: 1, x: 0, y: 0 }; // x, y = middle of the part, in -1..1 of the normal frame
function crop(e) {
  const { k, x, y } = cut;
  for (const i of [0, 4, 8, 12]) {
    e[i] *= k;
    e[i + 1] *= k;
  }
  e[8] += k * x;
  e[9] += k * y;
}
function pose(cam, a) {
  cam.position.copy(a.p);
  cam.up.set(0, 1, 0);
  if (a.up) cam.up.copy(a.up);
  cam.lookAt(a.t);
  cam.fov = a.fov;
  cam.near = a.near ?? 0.6;
  cam.far = 1700;
  cam.updateProjectionMatrix();
  cam.projectionMatrix.elements[8] += a.sx;
  cam.projectionMatrix.elements[9] += a.sy;
  crop(cam.projectionMatrix.elements);
  cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert();
  cam.updateMatrixWorld();
}
// from one pose to another by swinging round the point looked at, over a steep look down in the middle
function swing(a, b, k, { dip = null, near = 1 } = {}) {
  const polar = (o) => {
    const d = o.p.clone().sub(o.t),
      r = d.length();
    return [r, Math.acos(d.y / r), Math.atan2(d.x, d.z)];
  };
  const [r0, p0, a0] = polar(a),
    [r1, p1, a1] = polar(b);
  let da = a1 - a0;
  if (da > Math.PI) da -= 2 * Math.PI;
  if (da < -Math.PI) da += 2 * Math.PI;
  const po =
    dip === null ? mix(p0, p1, ss(k, 0, 1)) : k < 0.5 ? mix(p0, dip, ss(k, 0, 0.5)) : mix(dip, p1, ss(k, 0.5, 1));
  const t = a.t.clone().lerp(b.t, ss(k, 0, 0.85));
  return {
    p: sph(r0 * (r1 / r0) ** ss(k, 0, 1), po, a0 + da * ss(k, 0, 0.92), t),
    t,
    fov: mix(a.fov, b.fov, ss(k, 0.1, 0.95)),
    sx: mix(a.sx, b.sx, ss(k, 0, 0.7)),
    sy: mix(a.sy, b.sy, ss(k, 0, 0.7)),
    near,
  };
}

// what is on show: level = the open floor, t = how far the floors above have lifted, solo = that floor on plain navy
const SHUT = { level: null, t: 0, solo: false, mode: 'building', place: null };
const OPEN = (t, solo = false) => ({ level: LEVEL, t, solo, mode: 'flying', place: null });
const INSIDE = { level: LEVEL, t: 0, solo: false, mode: 'inside', place: `${SLOT}04` };

// ---- the takes, x runs 0..1. Each gives the camera, one state of the building, and a second one to melt into by k
const fly = (to, way, look, state, door) => ({
  secs: 5,
  at(x) {
    const e = places[to],
      path = new THREE.CatmullRomCurve3([tower.p, ...way, e.p], false, 'centripetal'),
      t = tower.t
        .clone()
        .lerp(look, ss(x, 0, 0.5))
        .lerp(e.t, ss(x, 0.55, 1));
    return {
      cam: {
        p: path.getPoint(ss(x, 0, 1)),
        t,
        fov: mix(tower.fov, e.fov, ss(x, 0.2, 0.95)),
        sx: 0,
        sy: tower.sy * (1 - ss(x, 0, 0.6)),
        near: mix(1, 0.08, ss(x, 0.5, 0.75)),
      },
      a: x < door ? SHUT : state,
      time: x * 5,
    };
  },
});
const TAKES = {
  intro: {
    secs: 6,
    at(x) {
      const from = { p: V(34, 118, 26), t: V(2, 20, -36), fov: 40, sx: 0, sy: 0 },
        s = swing(from, tower, 1 - (1 - x) ** 1.2);
      return { cam: { ...s, near: 2 }, a: SHUT, time: (x - 1) * 6, hour: mix(18.3, HOUR, ss(x, 0, 0.92)) };
    },
  },
  a: {
    secs: 6,
    at(x) {
      const cam = swing(tower, plan, ss(x, 0.1, 1)),
        lift = ss(x, 0.08, 0.52),
        clear = ss(x, 0, 0.08), // the floor's mirror glass turns clear first
        dark = ss(x, 0.42, 0.78);
      const [a, b, k] = clear < 1 ? [SHUT, OPEN(0.021), clear] : [OPEN(Math.max(0.021, lift)), OPEN(1, true), dark];
      return { cam, a, b, k, time: x * 6 };
    },
  },
  b: {
    secs: 5,
    at(x) {
      const cam = swing(plan, rooms.lounge, x, { dip: 26 * D, near: x > 0.5 ? 0.08 : 1 }),
        light = ss(x, 0.3, 0.62);
      return { cam, a: OPEN(1, true), b: x > 0.45 ? { ...INSIDE, t: 1 } : OPEN(1), k: light, roof: true, time: 6 };
    },
  },
};
TAKES.shop1 = fly(
  'showroom',
  [V(20, 7.4, 34), V(6.6, 4.7, 12), V(2.75, 4.0, 2.6), V(2.35, 3.92, 0.9)],
  V(1.2, 4.0, -6),
  { level: 'g', t: 0, solo: false, mode: 'inside', place: 'showroom' },
  0.72,
);
TAKES.cafe1 = fly(
  'cafe',
  [V(42, 22, 26), V(30, 22.6, -6)],
  V(9, 20.2, -14.6),
  { level: 'l3', t: 0, solo: false, mode: 'inside', place: 'cafe' },
  0.66,
);
const room = (n) => () => ({ cam: { ...rooms[n], near: 0.08 }, a: INSIDE, time: 6 });
const spot = (id, name, fov, hour) => () => {
  const a = areaById(id);
  return {
    cam: { ...stop(id, name, fov), near: 0.08 },
    a: { level: a.level, t: 0, solo: false, mode: 'inside', place: id },
    time: 0,
    hour,
  };
};
const STILLS = {
  showroom: () => TAKES.shop1.at(1),
  cafe: () => TAKES.cafe1.at(1),
  aerial: () => TAKES.intro.at(0),
  tower: () => TAKES.a.at(0),
  plan: () => TAKES.a.at(1),
  plan7: () => TAKES.a.at(1),
  lounge: () => TAKES.b.at(1),
  ...Object.fromEntries(['cabin', 'meeting', 'games', 'play'].map((n) => [n, room(n)])),
  garden: spot('garden', 'stairs', 62, 9.6),
  // the whole building by day, from the garden side
  day: () => ({
    cam: { p: V(66, 17, 34), t: V(2, 15, -30), fov: 36, sx: 0, sy: 0.02, near: 1 },
    a: SHUT,
    time: 2,
    hour: 9.6,
  }),
};

function Stage() {
  const { gl, scene, camera, advance } = useThree(),
    begun = useRef(false);
  useEffect(() => {
    if (begun.current) return;
    begun.current = true;
    uAO.value = 0.55;
    rig.glowK = 1;
    rig.quality = 2;
    useApp.setState({ hours: HOUR, theme: THEME, mode: 'building', level: null });
    let clock = 0;
    const step = (dt = 1 / 30) => {
      clock += dt;
      rig.dirtyShadow = true;
      advance(clock);
    };
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const until = async (ok) => {
      for (let i = 0; !ok(); i++) {
        step();
        await wait(30);
        if (i > 4000) throw new Error('the stage did not get ready');
      }
    };
    let hidden = [];
    const show = (s) => {
      const S = useApp.getState();
      if (S.mode !== s.mode || S.place !== s.place || S.level !== s.level)
        useApp.setState({ mode: s.mode, place: s.place, level: s.level, on: s.level === 'g' ? 'g' : null });
      world.solo = s.solo;
      for (const o of hidden) o.visible = true;
      hidden = [];
      world.set(s.level, s.t);
      scene.background = s.solo ? NAVY : null;
      if (!s.solo) return;
      const keep = new Set([world.modules[LEVEL].group, world.modules[`f${SLOT}`].group, world.office.root]);
      for (const o of [...scene.children, ...world.root.children])
        if (!o.isLight && o !== world.root && !keep.has(o) && o.visible) {
          o.visible = false;
          hidden.push(o);
        }
    };
    const page = document.createElement('canvas'),
      g = page.getContext('2d');
    let under = 0;
    // one frame: the first state, and the second melted over it
    const draw = (f, dt, q) => {
      useApp.setState({ hours: f.hour ?? HOUR });
      world.time = f.time ?? 0;
      pose(camera, f.cam);
      const two = f.b && f.k > 0;
      show(two && f.k >= 1 ? f.b : f.a);
      step(dt);
      if (!two || f.k >= 1) return q === undefined ? null : gl.domElement.toDataURL('image/jpeg', q);
      page.width = gl.domElement.width;
      page.height = gl.domElement.height;
      g.globalAlpha = 1;
      g.drawImage(gl.domElement, 0, 0);
      show(f.b);
      pose(camera, f.cam);
      step(0);
      g.globalAlpha = f.k;
      g.drawImage(gl.domElement, 0, 0);
      return q === undefined ? null : page.toDataURL('image/jpeg', q);
    };
    // in the swoop the ceiling closes with a short blend just after the camera has passed below it
    const closing = (f, i) => {
      if (!f.roof) return f;
      if (i === 0) under = 0;
      if (camera.position.y > F.y + CEIL - 0.1 && f.cam.p.y > F.y + CEIL - 0.1) return f;
      under = Math.min(8, under + 1);
      const k = under / 8;
      return { ...f, a: { ...INSIDE, t: 1 }, b: INSIDE, k: k * k * (3 - 2 * k) };
    };
    const px = (v) => {
      const p = v.clone().project(camera);
      return [+((p.x + 1) / 2).toFixed(5), +((1 - p.y) / 2).toFixed(5)];
    };

    window.__film = {
      scene,
      world,
      secs: Object.fromEntries(Object.entries(TAKES).map(([k, t]) => [k, t.secs])),
      // settle the lights at the start of a take, then ask for frames in order
      begin(name) {
        under = 0;
        for (let i = 0; i < 90; i++) draw(TAKES[name].at(0), 1 / 30);
        return true;
      },
      frame(name, i, n, q = 0.97) {
        const x = n > 1 ? i / (n - 1) : 0;
        return draw(closing(TAKES[name].at(x), i), TAKES[name].secs / (n - 1), q);
      },
      still(name, q = 0.98, part) {
        Object.assign(cut, { k: 1, x: 0, y: 0 }, part);
        try {
          const f = STILLS[name]();
          for (let i = 0; i < 100; i++) draw(f.roof ? { ...f, a: INSIDE, b: null } : f, 1 / 30);
          return draw(f.roof ? { ...f, a: INSIDE, b: null } : f, 1 / 30, q);
        } finally {
          Object.assign(cut, { k: 1, x: 0, y: 0 });
        }
      },
      // one frame described from outside, blurred over its own sub-frames: list = [{ p, t, fov, sx, sy, near, state, hour, time }]
      free(list, dt, q = 0.97) {
        const out = list.length > 1 ? page : gl.domElement;
        list.forEach((f, i) => {
          const s = { level: null, t: 0, solo: false, mode: 'building', place: null, ...f.state };
          draw(
            {
              cam: { ...f, p: V(...f.p), t: V(...f.t), sx: f.sx || 0, sy: f.sy || 0 },
              a: s,
              hour: f.hour,
              time: f.time,
            },
            dt / list.length,
          );
          if (list.length < 2) return;
          if (!i) Object.assign(page, { width: gl.domElement.width, height: gl.domElement.height });
          g.globalAlpha = 1 / (i + 1);
          g.drawImage(gl.domElement, 0, 0);
        });
        return q ? out.toDataURL('image/jpeg', q) : null;
      },
      // any view of the building: metres, hour of the day
      view(p, t, fov, hour = HOUR, q = 0.9, sy = 0) {
        const f = { cam: { p: V(...p), t: V(...t), fov, sx: 0, sy, near: 1 }, a: SHUT, time: 0, hour };
        for (let i = 0; i < 90; i++) draw(f, 1 / 30);
        return draw(f, 1 / 30, q);
      },
      // one open level from straight above, for the unit sheets, and where each of its units is in the picture
      level(id, q = 0.92) {
        const office = /^o/.test(id),
          y = LEVELS.find((l) => l.id === id).y,
          [z0, z1] = id === 'l1' ? [-66, -14] : id === 'l3' ? [-34, 3] : [-76.5, 3],
          c = V(office ? F.x - 3 : 1.5, y, (z0 + z1) / 2),
          a = camera.aspect,
          fov = 20,
          wide = (z1 - z0) * 1.03,
          deep = (office ? 31 : 39) * 1.02,
          r = Math.max(wide / a, deep) / 2 / Math.tan((fov * D) / 2) + 2,
          f = {
            cam: { p: sph(r, 20 * D, 90 * D, c), t: c, fov, sx: 0, sy: 0, near: 2 },
            a: { level: id, t: 1, solo: false, mode: 'level', place: null },
            time: 0,
            hour: 10.4,
          };
        for (let i = 0; i < 60; i++) draw(f, 1 / 30);
        const pic = draw(f, 1 / 30, q),
          places = {};
        for (const p of Object.values(useApp.getState().contract.places)) {
          if (p.level !== id || !p.code) continue;
          const { min, max } = p.box;
          places[p.code] = [
            [min.x, max.z],
            [max.x, max.z],
            [max.x, min.z],
            [min.x, min.z],
          ].map(([x, z]) => px(V(x, p.floorY + 0.02, z)));
        }
        return { pic, places };
      },
      // hover shapes, measured straight from the geometry
      maps() {
        for (let i = 0; i < 3; i++) draw(STILLS.tower(), 1 / 30);
        // each level's front and garden side as one outline: along the bottom edge and back along the top
        const lean = (y) => 3.65 - 0.2233 * (y - spec.BELLY),
          wing = (y) => 11.25 + 0.2033 * (y - spec.BELLY),
          near = 1.8,
          far = -spec.WING0;
        const office = (y) => [V(-14.5, y, near), V(lean(y), y, near), V(lean(y) - 0.6, y, far), V(wing(y), y, far)];
        const lower = {
          3: [12.15, 15.7, (y) => [V(-14.5, y, 0.2), V(14.6, y, 0.2), V(14.6, y, -32), V(10.7, y, far)]],
          2: [7.95, 12.1, (y) => [V(-14.5, y, 1.9), V(15.7, y, 1.9), V(15.7, y, -32), V(10.1, y, far)]],
          1: [5.0, 7.95, (y) => [V(4.8, y, -27.4), V(16.4, y, -27.4), V(16.4, y, -32)]],
          0: [0.2, 7.9, (y) => [V(-14.5, y, 1.2), V(15.3, y, 1.2), V(17.6, y > 3 ? 5 : 0.6, -32)]],
        };
        const floors = LEVELS.filter((l) => /^(o\d|l[123]|g)$/.test(l.id)).map(({ id }) => {
          const n = id === 'g' ? 0 : +id[1],
            y0 = n > 3 ? frameOf(n).y - 0.45 : lower[n][0],
            y1 = n > 3 ? y0 + 3.6 : lower[n][1],
            edge = n > 3 ? office : lower[n][2],
            a = px(V(-14.5, y0, near)),
            b = px(V(-14.5, y1, near)),
            end = edge((y0 + y1) / 2).at(-1);
          return {
            level: n,
            pts: [...edge(y0), ...edge(y1).reverse()].map(px),
            left: [a[0], a[1], b[1]],
            right: px(end),
          };
        });
        const pins = [
          { id: 'showroom', at: px(V(-3.5, 5.3, 1.2)) },
          { id: 'cafe', at: px(V(16.2, 21.4, -15)) },
        ];
        for (let i = 0; i < 3; i++) draw(STILLS.plan(), 1 / 30);
        const w = (x, z, y = 0.02) => {
          const [a, b] = toWorld(SLOT, x, z);
          return px(V(a, F.y + y, b));
        };
        const area = (id, [x0, z0, x1, z1]) => ({
          id,
          pts: [w(x0, z1), w(x1, z1), w(x1, z0), w(x0, z0)],
          at: w((x0 + x1) / 2, (z0 + z1) / 2, 0.9),
        });
        const u4 = (a, b, c, d) => [...P4.at(a, b), ...P4.at(c, d)],
          whole = [101, 102, 103].map((id) => area(String(id), PLAN[id].rect)),
          rest = [
            area('open', [END + T, -(F.x + 13.9), SHELL.wing, 0.6]),
            area('wing', [SHELL.wing, -(F.x + 13.9), 76.1, F.wing - F.x]),
          ];
        const list =
          SLOT === GAMES_FLOOR
            ? { games: u4(0, 0, 12, 9), play: u4(12.05, 0, 17.03, 9) }
            : {
                lounge: u4(11.2, 0, 17.03, 4.62),
                cabin: u4(13.25, 4.75, 17.03, 9),
                meeting: u4(0, 4.45, 4.25, 9),
                work: u4(4.35, 4.45, 13.15, 9),
                reception: u4(4.4, 0, 11.1, 4.4),
                corner: u4(0, 0, 4.3, 4.4),
              };
        // the frame the page starts with: the suites, and enough of the open floor to see that it goes on
        const box = [
          [0, -12.5],
          [57, -12.5],
          [57, 0.7],
          [0, 0.7],
        ].flatMap(([x, z]) => [w(x, z, -0.3), w(x, z, CEIL)]);
        return {
          slot: SLOT,
          floors,
          places: pins,
          rooms: [...Object.entries(list).map(([id, r]) => area(id, r)), ...whole, ...rest],
          planBox: [
            Math.min(...box.map((p) => p[0])),
            Math.min(...box.map((p) => p[1])),
            Math.max(...box.map((p) => p[0])),
            Math.max(...box.map((p) => p[1])),
          ],
        };
      },
    };
    (async () => {
      await until(() => useApp.getState().ready);
      useApp.setState({ hall: useApp.getState().hall === 'off' ? 'asked' : useApp.getState().hall, level: LEVEL });
      await until(() => useApp.getState().hall === 'ready' && world.office.ready(SLOT, THEME));
      useApp.setState({ level: null });
      for (const s of ['tower', 'plan', 'lounge']) {
        window.__film.still(s, 0.5);
        await wait(30);
      }
      window.__filmReady = true;
    })();
  }, [advance, camera, gl, scene]);
  return null;
}

createRoot(document.getElementById('root')).render(
  <Canvas
    frameloop="never"
    shadows="percentage"
    dpr={1}
    gl={{
      antialias: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: true,
      toneMapping: THREE.ACESFilmicToneMapping,
    }}
    camera={{ fov: 40, near: 0.5, far: 1700 }}
    style={{ position: 'fixed', inset: 0 }}
  >
    <World />
    <Office />
    <Showroom />
    <LightingRig />
    <Stage />
    <EffectComposer multisampling={+(Q.get('ms') ?? 4)} enableNormalPass={false} frameBufferType={THREE.HalfFloatType}>
      <N8AO
        aoRadius={0.75}
        distanceFalloff={0.6}
        intensity={2.3}
        aoSamples={16}
        denoiseSamples={8}
        denoiseRadius={10}
      />
      <Bloom mipmapBlur luminanceThreshold={1.15} luminanceSmoothing={0.25} intensity={0.55} radius={0.62} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
    </EffectComposer>
  </Canvas>,
);
