// The camera's jobs: circle the building, look into a level that has opened, drop into a place, walk about on that floor, ride
// the moving stairs, and circle one motorcycle.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import CameraControls from 'camera-controls';
import gsap from 'gsap';
import { useApp, camera as api, LINK } from '../../state/store';
import { rig } from '../lib/materials';
import plan from '../showroom/plan.json';
import { FLOOR } from '../showroom/info';
import { EYE, levelOf, linkOf, officeOf } from './data';
import { frameOf } from './offices';
import { world } from './World';

// the name plates beside the motorcycles, and how far one stands from the line between two points (on the floor)
const PLATES = plan.blocks.filter((q) => q.w < 0.4 && q.d < 0.4);
const offLine = (q, a, b) => {
  const x = b.x - a.x,
    z = b.z - a.z,
    t = Math.min(1, Math.max(0, ((q.x - a.x) * x + (q.z - a.z) * z) / (x * x + z * z)));
  return Math.hypot(a.x + x * t - q.x, a.z + z * t - q.z);
};

CameraControls.install({ THREE });
const D = Math.PI / 180,
  clamp = THREE.MathUtils.clamp,
  ss = THREE.MathUtils.smoothstep,
  V = (x, y, z) => new THREE.Vector3(x, y, z);
const turn = (d) => {
  d = (d + Math.PI) % (2 * Math.PI);
  return (d < 0 ? d + 2 * Math.PI : d) - Math.PI;
};
const SPEED = 2.7;

// from which side and how high the camera looks at the whole building and at each open level, and the corners that have to fit
// into the picture: [across, up, z]. How far it stands follows from the window.
const block = (x0, x1, y0, y1, z0, z1) =>
  [x0, x1].flatMap((x) => [y0, y1].flatMap((y) => [z0, z1].map((z) => [x, y, z])));
const HOME = { az: 43, po: 73, fit: [...block(-14.5, 15.5, 0, 37.6, -75.4, 1.8), ...block(-14, 21, 0, 4, -75, 3)] };
const VIEW = {
  roof: { az: 38, po: 52, fit: block(-14.5, 0, 34, 36.5, -24, 1.8) },
  l3: { az: 44, po: 50, fit: block(-14.5, 16.5, 12, 21, -32, 0.5) },
  l2: { az: 52, po: 44, fit: block(-14.5, 15, 8.5, 11.5, -75, 1.5) },
  l1: { az: 54, po: 45, fit: block(-14.2, 16.2, 5.5, 8.5, -64.5, -21) },
  g: { az: 50, po: 43, fit: [...block(-14, 16, 2, 5, -75, 3), ...block(-14, 21, 2, 3, -60, -36)] },
  park: { az: 52, po: 38, fit: block(-14.5, 18, -1, 1.5, -75, 0) },
};
const viewOf = (level) => {
  const n = officeOf(level);
  if (!n) return VIEW[level];
  const f = frameOf(n),
    y = [f.y, f.y + 3];
  return {
    az: 54,
    po: 44,
    fit: [...block(-14.5, f.x + 0.8, ...y, -75.4, 1.8), ...block(-14.5, f.wing + 0.5, ...y, -75.4, -65)],
  };
};

export default function Rig() {
  const { camera, gl } = useThree(),
    contract = useApp((s) => s.contract),
    ring = useRef(),
    dot = useRef();
  const r = useRef({
    yaw: 0,
    pitch: 0,
    ty: 0,
    tp: 0,
    keys: new Set(),
    vel: [0, 0],
    fov: 38,
    idle: true,
    tween: null,
    steer: false,
    pointer: null,
    hot: false,
    zoom: 0,
    bob: 0,
  }).current;

  useEffect(() => {
    if (!contract) return;
    const set = useApp.setState,
      get = useApp.getState,
      el = gl.domElement,
      ctl = new CameraControls(camera, el),
      c = contract,
      ray = new THREE.Raycaster(),
      ndc = new THREE.Vector2(),
      euler = new THREE.Euler();
    r.ctl = ctl;
    el.style.touchAction = 'none';
    Object.assign(ctl, { draggingSmoothTime: 0.12, dollySpeed: 0.75 });
    const free = { minAzimuthAngle: -Infinity, maxAzimuthAngle: Infinity };
    const posts = plan.posts.map(([x, z, w, d, h]) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial());
      m.position.set(x, FLOOR + h / 2, z);
      m.updateMatrixWorld(true);
      return m;
    });
    const rules = (how, at) => {
      ctl.colliderMeshes = [];
      ctl.touches.two = how === 'bike' ? CameraControls.ACTION.TOUCH_DOLLY : CameraControls.ACTION.TOUCH_DOLLY_TRUCK;
      if (how === 'bike') {
        // close to a motorcycle: all the way round, never through a column or a wall
        Object.assign(ctl, free, {
          minPolarAngle: 24 * D,
          maxPolarAngle: 93 * D,
          minDistance: 1.15,
          maxDistance: 4.6,
          smoothTime: 0.42,
          dollyToCursor: false,
        });
        ctl.setBoundary(new THREE.Box3(at.clone().addScalar(-0.45), at.clone().addScalar(0.45)));
        ctl.colliderMeshes = posts;
        return;
      }
      Object.assign(ctl, free, {
        minPolarAngle: 8 * D,
        maxPolarAngle: (how === 'building' ? 88 : 80) * D,
        minDistance: how === 'building' ? 26 : 14,
        maxDistance: 320,
        smoothTime: 0.36,
        dollyToCursor: true,
      });
      const y = how === 'building' ? 17 : levelOf(how).y;
      ctl.setBoundary(
        new THREE.Box3(V(-20, y - (how === 'building' ? 13 : 3), -78), V(26, y + (how === 'building' ? 20 : 4), 8)),
      );
    };
    rules('building');
    ctl.mouseButtons.right = ctl.mouseButtons.middle = CameraControls.ACTION.NONE;
    ctl.touches.three = CameraControls.ACTION.NONE;

    // what the panels leave free of the window, in -1..1 across and up
    const open = (mode) => {
      const w = el.clientWidth,
        h = el.clientHeight,
        x = (px) => (2 * px) / w,
        y = (px) => (2 * px) / h;
      if (w >= 1024)
        return mode === 'level'
          ? [-1 + x(228), 1 - x(362), -1 + y(92), 1 - y(26)]
          : [-1 + x(236), 1 - x(40), -1 + y(96), 1 - y(34)];
      return mode === 'level' // between the buttons above and the list below
        ? [-1 + x(10), 1 - x(10), -1 + y(h * 0.44 + 12), 1 - y(122)]
        : [-1 + x(w < 700 ? 64 : 80), 1 - x(14), -1 + y(90), 1 - y(80)];
    };
    // the nearest stand from which every corner is in that space: orbit round the middle of them, a step aside to centre it
    const stand = (v, mode = get().mode) => {
      const box = new THREE.Box3().setFromPoints(v.fit.map((p) => V(...p))),
        t = box.getCenter(V()),
        back = V().setFromSphericalCoords(1, v.po * D, v.az * D),
        right = V(Math.cos(v.az * D), 0, -Math.sin(v.az * D)),
        over = back.clone().cross(right),
        [x0, x1, y0, y1] = open(mode),
        a = el.clientWidth / Math.max(1, el.clientHeight),
        ky = Math.tan(((a < 0.8 ? 46 : 38) * D) / 2),
        kx = ky * a;
      const pts = v.fit.map((p) => {
        const q = V(...p).sub(t);
        return [q.dot(right), q.dot(over), -q.dot(back)];
      });
      const span = (d, i, k, lo, hi) => [
        Math.max(...pts.map((p) => p[i] - hi * (d + p[2]) * k)),
        Math.min(...pts.map((p) => p[i] - lo * (d + p[2]) * k)),
      ];
      let near = 12,
        far = 400;
      for (let i = 0; i < 24; i++) {
        const d = (near + far) / 2,
          X = span(d, 0, kx, x0, x1),
          Y = span(d, 1, ky, y0, y1);
        if (X[0] <= X[1] && Y[0] <= Y[1]) far = d;
        else near = d;
      }
      const d = far,
        X = span(d, 0, kx, x0, x1),
        Y = span(d, 1, ky, y0, y1),
        side = [(X[0] + X[1]) / 2, (Y[0] + Y[1]) / 2];
      return {
        t,
        p: back.multiplyScalar(d).add(t),
        side,
        step: right.multiplyScalar(side[0]).addScaledVector(over, side[1]),
      };
    };
    const goHome = (smooth) => {
      const { p, t, side } = stand(get().level ? viewOf(get().level) : HOME),
        d = p.distanceTo(t);
      ctl.setLookAt(p.x, p.y, p.z, t.x, t.y, t.z, smooth);
      r.asideTo = [side[0] / d, -side[1] / d];
      if (!smooth || !r.aside) r.aside = [...r.asideTo];
      r.beside(0);
    };
    // the step aside that keeps the building clear of the panels: the same share of the picture from near and from far
    r.beside = (dt) => {
      const k = 1 - Math.exp(-dt * 5.5);
      r.aside = r.aside.map((v, i) => v + (r.asideTo[i] - v) * k);
      const [x, y] = r.aside.map((v) => v * ctl.distance);
      if (Math.abs(x - (r.set?.[0] ?? 1e9)) + Math.abs(y - (r.set?.[1] ?? 1e9)) < 1e-3) return;
      r.set = [x, y];
      ctl.setFocalOffset(x, y, 0, false);
    };
    // one motorcycle: beside its card on a wide screen, above it on a phone
    r.shift = (smooth) => {
      if (get().mode !== 'bike') return;
      const wide = el.clientWidth >= 1024,
        half = Math.tan(((camera.aspect < 0.8 ? 54 : 36) * D) / 2) * 3;
      ctl.setFocalOffset(wide ? half * camera.aspect * (336 / el.clientWidth) : 0, wide ? 0 : half * 0.3, 0, smooth);
    };
    goHome(false);
    ctl.update(0);
    ctl.addEventListener('controlstart', () => (r.idle = false));

    const lookFrom = (p, t) => {
      const x = t[0] - p[0],
        y = t[1] - p[1],
        z = t[2] - p[2];
      return [Math.atan2(-x, -z), Math.atan2(y, Math.hypot(x, z))];
    };
    const apply = () => camera.rotation.set(r.pitch, r.yaw, 0, 'YXZ');
    const hold = () => {
      euler.setFromQuaternion(camera.quaternion, 'YXZ');
      r.yaw = r.ty = euler.y;
      r.pitch = r.tp = euler.x;
      ctl.enabled = false;
    };
    const release = (how) => {
      rules(how);
      goHome(false);
      ctl.update(0);
      ctl.enabled = true;
    };

    // From above into a room and back out: a swing round the place itself, so it never leaves the picture. aim = the point the
    // flight ends looking at, far = how far from it. roof = height at which the building closes round the visitor
    const ahead = (y, p) => V(-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p));
    const swing = ({ from, aim, far, yaw, pitch, secs, roof, onEnd }) => {
      const y0 = r.yaw,
        p0 = r.pitch,
        dy = turn(yaw - y0),
        t0 = camera.position.clone().addScaledVector(ahead(y0, p0), from),
        at = V(),
        s = { t: 0 };
      let under = null;
      r.tween?.kill();
      r.tween = gsap.to(s, {
        t: 1,
        duration: secs,
        ease: 'power2.inOut',
        onUpdate: () => {
          const { t } = s,
            out = far > from, // on the way out the view widens late, on the way in it closes early
            k = out ? t ** 1.35 : 1 - (1 - t) ** 2;
          r.yaw = r.ty = y0 + dy * ss(t, 0.02, 0.86);
          r.pitch = r.tp =
            t < 0.5
              ? THREE.MathUtils.lerp(p0, -60 * D, ss(t, 0, 0.5))
              : THREE.MathUtils.lerp(-60 * D, pitch, ss(t, 0.5, 1));
          at.lerpVectors(t0, aim, ss(t, out ? 0.2 : 0, out ? 1 : 0.7));
          camera.position.copy(at).addScaledVector(ahead(r.yaw, r.pitch), -from * (far / from) ** k);
          apply();
          const h = camera.position.y - roof,
            now = h < 0;
          rig.dim = 0.15 + 0.85 * clamp(Math.abs(h) / (h > 0 ? 5 : 0.9), 0, 1);
          if (now !== under) {
            under = now;
            if (now) world.shut();
            else world.open(get().level);
          }
        },
        onComplete: () => {
          rig.dim = 1;
          r.tween = null;
          onEnd();
        },
      });
    };
    // in through an open side, always looking at the place itself
    const glideIn = (pts, secs, aim, onStep, onEnd) => {
      const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal'),
        s = { t: 0 },
        y0 = r.yaw,
        p0 = r.pitch;
      let off = null;
      r.tween?.kill();
      rig.dim = 1;
      r.tween = gsap.to(s, {
        t: 1,
        duration: secs,
        ease: 'power2.inOut',
        onUpdate: () => {
          curve.getPoint(s.t, camera.position);
          const [y, p] = lookFrom(camera.position.toArray(), aim(s.t)),
            w = ss(s.t, 0, 0.4);
          let o = turn(y - y0);
          if (off !== null) {
            while (o - off > Math.PI) o -= 2 * Math.PI;
            while (o - off < -Math.PI) o += 2 * Math.PI;
          }
          off = o;
          r.yaw = r.ty = y0 + o * w;
          r.pitch = r.tp = p0 + (p - p0) * w;
          apply();
          onStep?.(s.t);
        },
        onComplete: () => {
          r.tween = null;
          onEnd();
        },
      });
    };

    // ---- levels
    api.open = (level, pick = null) => {
      const S = get();
      if (!S.ready || S.mode === 'flying' || S.mode === 'bike') return;
      if (S.mode === 'inside') return api.lift(level);
      if (S.level === level) return set({ pick });
      r.idle = false;
      set({ mode: 'level', level, pick, hover: null });
      rules(level);
      goHome(true);
      if (level === 'g' && S.hall === 'off') set({ hall: 'asked' });
    };
    api.close = () => {
      const S = get();
      if (S.mode !== 'level') return;
      set({ mode: 'building', level: null, pick: null, hover: null });
      rules('building');
      goHome(true);
    };
    const arrive = (p, spot) => {
      // a phone shows the room itself; its panel opens at a touch
      set({ mode: 'inside', place: p.id, on: p.floor, spot, pick: null, ...(innerWidth < 1024 && { panel: false }) });
      r.vel = [0, 0];
    };
    // an office floor is furnished in small steps; nobody walks into an empty one
    const furnished = async (n, id, most = 12) => {
      const end = performance.now() + most * 1000;
      while (n && !world.office?.ready(n, get().theme, id) && performance.now() < end)
        await new Promise((ok) => setTimeout(ok, 80));
    };
    r.furnished = furnished;
    // from the air into a place. The box over the terrace has a roof of its own, so there the way in is through its open side
    api.enter = (id, spot = 'main') => {
      const S = get(),
        p = c.places[id];
      if (!p || !S.ready || S.mode === 'flying' || S.mode === 'bike') return;
      if (S.mode === 'inside') return S.on === p.floor ? api.goTo(spot, id) : api.lift(p.level, id, spot);
      if (id === 'showroom' && S.hall !== 'ready') {
        r.after = [id, spot];
        if (S.hall === 'off' || S.hall === 'failed') set({ hall: 'asked' });
        return api.open('g', 'showroom');
      }
      const n = officeOf(p.level);
      if (n && !world.office?.ready(n, S.theme, id) && S.hold !== id) {
        api.open(p.level, id);
        set({ hold: id });
        furnished(n, id).then(() => {
          const now = get();
          if (now.hold !== id) return;
          if (now.mode === 'level' && now.pick === id) api.enter(id, spot);
          set({ hold: null });
        });
        return;
      }
      const was = S.level;
      hold();
      r.idle = false;
      set({ mode: 'flying', level: p.level, place: id, pick: null, hover: null, spot, info: false });
      const v = p.spots[spot] || p.spots.main,
        E = V(...v.pos),
        [y1, p1] = lookFrom(v.pos, v.look);
      if (id === 'cafe') {
        const b = p.box;
        if (was !== p.level) world.run(p.level, 0.9);
        return glideIn(
          [camera.position.clone(), V(34, 24, -20), V(b.max.x + 3, p.floorY + 2.4, (b.min.z + b.max.z) / 2), E],
          was === p.level ? 2.6 : 3.2,
          (t) => (t < 0.7 ? [b.min.x, p.floorY + 1.6, (b.min.z + b.max.z) / 2] : v.look),
          (t) => t > 0.62 && !r.shut && ((r.shut = true), world.shut()),
          () => {
            r.shut = false;
            arrive(p, spot);
          },
        );
      }
      if (was !== p.level) world.run(p.level, 0.85);
      swing({
        from: ctl.distance,
        aim: V(...v.look),
        far: E.distanceTo(V(...v.look)),
        yaw: y1,
        pitch: p1,
        secs: was === p.level ? 2.1 : 2.8,
        roof: p.floorY + Math.min(p.h, 3.4),
        onEnd: () => arrive(p, spot),
      });
    };
    // back up to the open level, or out to the whole building
    api.exit = () => {
      const S = get();
      if (S.mode === 'level') return api.close();
      if (S.mode !== 'inside') return;
      const p = c.places[S.place] || Object.values(c.places).find((x) => x.floor === S.on),
        view = stand(viewOf(S.level), 'level'),
        from = camera.position.clone(),
        [y1, p1] = lookFrom(view.p.toArray(), view.t.toArray()),
        end = () => {
          set({ mode: 'level', place: null, on: null, spot: null, pick: null });
          release(S.level);
        };
      view.p.add(view.step);
      view.t.add(view.step);
      hold();
      r.steer = false;
      set({ mode: 'flying', spot: null });
      if (S.on === 'lounge')
        return glideIn(
          [from, V(20, 20.4, -15), V(34, 25, -18), view.p],
          2.4,
          (t) => (t < 0.3 ? [28, 17, -26] : view.t.toArray()),
          (t) => t > 0.4 && !r.shut && ((r.shut = true), world.run(S.level, 0.9)),
          () => {
            r.shut = false;
            end();
          },
        );
      swing({
        from: 5,
        aim: view.t,
        far: view.p.distanceTo(view.t),
        yaw: y1,
        pitch: p1,
        secs: 2.0,
        roof: p.floorY + Math.min(p.h, 3.4),
        onEnd: end,
      });
    };
    // straight there: used by the lifts and by links
    r.jump = (id, spot = 'main') => {
      const p = c.places[id],
        v = p?.spots[spot] || p?.spots.main;
      if (!v) return false;
      r.tween?.kill();
      r.tween = null;
      ctl.enabled = false;
      r.idle = false;
      camera.position.set(...v.pos);
      [r.yaw, r.pitch] = lookFrom(v.pos, v.look);
      r.ty = r.yaw;
      r.tp = r.pitch;
      apply();
      rig.inside = 1;
      rig.dirtyShadow = rig.dirtyEnv = true;
      set({ level: p.level, bike: null });
      if (p.level === 'g' && get().hall === 'off') set({ hall: 'asked' });
      world.open(p.level);
      world.shut();
      arrive(p, spot);
      return true;
    };
    // the lift: the picture goes dark for a moment while the doors are shut
    api.lift = (level, id, spot = 'main') => {
      const S = get(),
        to =
          id ||
          (officeOf(level)
            ? `lifts-${officeOf(level)}`
            : { g: 'lobby', l1: 'gallery', l2: 'dining', l3: 'terrace', roof: 'roofgarden', park: 'parking' }[level]);
      if (S.mode !== 'inside' || S.riding || !c.places[to]) return;
      if (to === 'showroom' && S.hall !== 'ready') return;
      set({ riding: levelOf(level).name });
      gsap.delayedCall(0.42, () => {
        r.jump(to, id ? spot : c.places[to].spots.lifts ? 'lifts' : 'main');
        furnished(officeOf(c.places[to].level), to).then(() => gsap.delayedCall(0.35, () => set({ riding: null })));
      });
    };

    // ---- walking
    const navNow = () => c.navOf(get().on);
    const floorNow = () =>
      get().on ? (c.places[get().place]?.floor === get().on ? c.places[get().place].floorY : levelY(get().on)) : 0;
    const levelY = (key) =>
      key === 'lounge' ? c.places.cafe.floorY : key === 'roof' ? c.places.roofgarden.floorY : levelOf(key).y;
    r.floorNow = floorNow;
    const glide = (path, look, spot) => {
      r.tween?.kill();
      r.vel = [0, 0];
      if (path.len < 0.05 && !look) return;
      const s = { d: 0, t: 0 },
        y0 = r.yaw,
        p0 = r.pitch,
        bent = path.length > 2 && !navNow().sees(...path[0], ...path.at(-1)),
        walk = clamp(path.len / (path.len > 22 ? 5.2 : SPEED), look ? 0.9 : 0.45, 9);
      let off = 0,
        y1 = y0,
        p1 = p0;
      if (look) [y1, p1] = lookFrom([path.at(-1)[0], camera.position.y, path.at(-1)[1]], look);
      else if (bent) {
        const a = path.sample(Math.max(0, path.len - 0.8)),
          b = path.at(-1);
        y1 = Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
        p1 = -0.06;
      }
      r.steer = !!look || bent;
      const dy = turn(y1 - y0),
        secs = r.steer ? Math.max(walk, Math.abs(dy) / 1.7) : walk;
      r.tween = gsap.to(s, {
        d: path.len,
        t: 1,
        duration: secs,
        ease: path.len > 5 ? 'power1.inOut' : 'sine.inOut',
        onUpdate: () => {
          const [x, z] = path.sample(s.d);
          camera.position.x = x;
          camera.position.z = z;
          if (!r.steer) return;
          const base = y0 + dy * ss(s.t, 0, 1),
            a = path.sample(Math.min(path.len, s.d + 1.1)),
            w = ss(s.t, 0, 0.3) * (1 - ss(s.t, 0.68, 1)) * clamp((path.len - 1.2) / 2, 0, 1);
          if (Math.hypot(a[0] - x, a[1] - z) > 0.3) {
            let o = turn(Math.atan2(-(a[0] - x), -(a[1] - z)) - base);
            while (o - off > Math.PI) o -= 2 * Math.PI;
            while (o - off < -Math.PI) o += 2 * Math.PI;
            off = o;
          }
          r.ty = base + off * w;
          r.tp = THREE.MathUtils.lerp(p0 + (p1 - p0) * ss(s.t, 0, 1), -0.05, w * 0.7);
        },
        onComplete: () => {
          r.tween = null;
          r.steer = false;
        },
      });
      if (spot !== undefined) set({ spot });
    };
    const route = (x, z) => navNow().path(camera.position.x, camera.position.z, x, z);
    api.goTo = (name, id) => {
      if (get().mode === 'bike') {
        api.leave();
        r.tween?.progress(1);
      }
      const S = get(),
        p = c.places[id || S.place];
      if (S.mode !== 'inside' || !p) return;
      if (p.floor !== S.on) return api.lift(p.level, p.id, name);
      const v = p.spots[name],
        way = v && route(v.pos[0], v.pos[2]);
      if (way) {
        glide(way, v.look, name);
        if (id && id !== S.place) set({ place: id });
      } else if (v) api.lift(p.level, p.id, name);
    };
    // the moving stairs carry the visitor from one floor to the next
    api.ride = (i) => {
      const S = get(),
        q = c.rides[i];
      if (S.mode !== 'inside' || !q) return;
      const up = S.on === q.a[0],
        from = up ? q.a : q.b,
        to = up ? q.b : q.a,
        y0 = levelY(from[0]) + EYE,
        y1 = levelY(to[0]) + EYE,
        [za, zb] = up ? [-q.y[0], -q.y[1]] : [-q.y[1], -q.y[0]],
        way = route(from[1], from[2]);
      if (S.on !== from[0]) return;
      const go = () => {
        const p0 = camera.position.clone(),
          pts = [p0, V(q.x, y0, za), V(q.x, y1, zb), V(to[1], y1, to[2])],
          L = pts.slice(1).map((p, k) => p.distanceTo(pts[k])),
          all = L.reduce((a, b) => a + b, 0),
          s = { d: 0 },
          yaw = Math.atan2(0, -(zb - za));
        r.vel = [0, 0];
        r.steer = true;
        set({ mode: 'inside', riding: false, spot: null });
        r.onStairs = true;
        const yS = r.yaw,
          dY = turn(yaw - yS);
        r.tween = gsap.to(s, {
          d: all,
          duration: all / 1.9,
          ease: 'sine.inOut',
          onUpdate: () => {
            let d = s.d,
              k = 0;
            while (k < L.length - 1 && d > L[k]) d -= L[k++];
            camera.position.lerpVectors(pts[k], pts[k + 1], Math.min(1, d / Math.max(L[k], 1e-4)));
            const t = s.d / all;
            r.ty = yS + dY * ss(t, 0, 0.3);
            r.tp = THREE.MathUtils.lerp(0, up ? 0.1 : -0.16, ss(t, 0.05, 0.3) * (1 - ss(t, 0.75, 1)));
          },
          onComplete: () => {
            r.tween = null;
            r.steer = false;
            r.onStairs = false;
            const lv = c.levels.find((l) => l.id === to[0]).id;
            const w = c.whereIs(to[0], camera.position.x, camera.position.z);
            set({ on: to[0], level: lv, place: w?.id || Object.values(c.places).find((p) => p.floor === to[0]).id });
            world.open(lv);
            world.shut();
          },
        });
      };
      if (way && way.len > 0.4) {
        glide(way, [q.x, y0 - 0.2, zb], null);
        r.tween?.eventCallback('onComplete', () => {
          r.tween = null;
          r.steer = false;
          go();
        });
      } else go();
    };

    // ---- one motorcycle
    api.look = (id) => {
      const S = get(),
        b = plan.bikes.find((x) => x.id === id);
      if (!b || S.on !== 'g' || (S.mode !== 'inside' && S.mode !== 'bike') || S.hall !== 'ready') return;
      r.tween?.kill();
      r.tween = null;
      r.vel = [0, 0];
      const f = V(-Math.sin(b.ry), 0, -Math.cos(b.ry)),
        side = V(Math.cos(b.ry), 0, -Math.sin(b.ry)),
        at = V(b.x, FLOOR + b.y + 0.56, b.z).addScaledVector(f, 0.02);
      // three quarters from the front, standing where the floor is open and nothing comes between
      const far = camera.aspect < 0.8 ? 3.7 : 3.05,
        floor = c.navOf('g'),
        from = (a, d) =>
          at
            .clone()
            .addScaledVector(f, Math.cos(a * D) * d)
            .addScaledVector(side, Math.sin(a * D) * d),
        // open floor all the way to the stand, so never through a wall or from behind the glass
        open = ([a, d]) => {
          for (let k = d; k > 2.2; k -= 0.3) {
            const q = from(a, k);
            if (!floor.nearest(q.x, q.z, 0.15)) return false;
          }
          return true;
        },
        ends = [1, 0.5, 0, -0.5, -1].map((k) => at.clone().addScaledVector(f, k)),
        clear = ([a, d]) => ends.every((e) => PLATES.every((q) => offLine(q, from(a, d), e) > 0.32)),
        // seen from the side it is longer, so a narrow window stands further off
        wide = (a) => (Math.abs(a) > 60 && camera.aspect < 0.8 ? 1.2 : 1),
        tries = [far, 3.05, 2.7].flatMap((d) => [40, -40, 28, -28, 56, -56, 66, -66].map((a) => [a, d * wide(a)])),
        p = from(...(tries.find((t) => open(t) && clear(t)) || tries.find(open) || tries[0]));
      p.y += 0.46;
      if (S.mode === 'inside') {
        // carry on from exactly where the visitor stands
        const e = V(0, 0, -1).applyQuaternion(camera.quaternion).multiplyScalar(2.4).add(camera.position);
        rules('bike', at);
        ctl.setBoundary(undefined);
        r.set = null;
        ctl.setFocalOffset(0, 0, 0, false);
        ctl.setLookAt(...camera.position.toArray(), ...e.toArray(), false);
        ctl.update(0);
      } else rules('bike', at);
      ctl.enabled = true;
      set({ mode: 'bike', place: 'showroom', bike: id, spot: null, overBike: null, info: false });
      ctl.setLookAt(...p.toArray(), ...at.toArray(), true);
      r.shift(true);
    };
    api.leave = () => {
      const S = get();
      if (S.mode !== 'bike') return;
      const nav = c.navOf('g'),
        home = c.places.showroom.spots.main.pos,
        to = nav.nearest(camera.position.x, camera.position.z, 4) || [home[0], home[2]],
        b = plan.bikes.find((x) => x.id === S.bike),
        from = camera.position.clone(),
        end = V(to[0], FLOOR + EYE, to[1]);
      hold();
      r.set = null;
      ctl.setFocalOffset(0, 0, 0, false);
      set({ mode: 'inside', bike: null });
      const [y1, p1] = lookFrom(end.toArray(), [b.x, FLOOR + 1.1, b.z]),
        y0 = r.yaw,
        p0 = r.pitch,
        dy = turn(y1 - y0),
        s = { t: 0 };
      r.vel = [0, 0];
      r.steer = true;
      r.tween = gsap.to(s, {
        t: 1,
        duration: 0.85,
        ease: 'power2.inOut',
        onUpdate: () => {
          camera.position.lerpVectors(from, end, s.t);
          r.ty = r.yaw = y0 + dy * s.t;
          r.tp = r.pitch = p0 + (p1 - p0) * s.t;
        },
        onComplete: () => {
          r.tween = null;
          r.steer = false;
        },
      });
    };

    api.busy = () => !!r.tween || !!r.onStairs;
    api.zoom = (d) => {
      const S = get();
      if (S.mode === 'inside') r.zoom = clamp(r.zoom - d * 9, -42, 22);
      else if (S.mode === 'bike' || S.mode === 'building' || S.mode === 'level') {
        r.idle = false;
        // quick presses add up instead of starting again from wherever the camera has got to
        const now = performance.now(),
          from = now - (r.zoomed?.t || 0) < 700 ? r.zoomed.d : ctl.distance;
        r.zoomed = { t: now, d: clamp(from * (d > 0 ? 0.72 : 1.38), ctl.minDistance, ctl.maxDistance) };
        ctl.dollyTo(r.zoomed.d, true);
      }
    };
    api.unzoom = () => {
      r.zoom = 0;
      if (get().mode === 'building' || get().mode === 'level') goHome(true);
      else if (get().mode === 'bike') api.look(get().bike);
    };

    // ---- pointer
    const cast = (e) => {
      const b = el.getBoundingClientRect();
      ndc.set(((e.clientX - b.left) / b.width) * 2 - 1, -((e.clientY - b.top) / b.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
    };
    // pointing at the building picks a level; at an open level, a place
    const slabs = [
      ['g', 0.2, 5.6, [-15.5, -75.4, 21.5, 3]],
      ['l1', 5.6, 8.7, [-14.5, -64.7, 16.4, -21]],
      ['l2', 8.7, 12.2, [-14.5, -75.4, 15.5, 1.9]],
      ['l3', 12.2, 15.8, [-14.5, -75.4, 14.5, 0]],
      ...[4, 5, 6, 7, 8].map((n) => [
        `o${n}`,
        15.8 + (n - 4) * 3.6,
        15.8 + (n - 3) * 3.6,
        [-14.5, -75.4, 3.4 - (n - 4) * 0.8, 1.8],
      ]),
      ['roof', 33.8, 36, [-14.5, -75.4, 0.2, 1.8]],
    ].map(([id, y0, y1, [x0, z0, x1, z1]]) => ({ id, box: new THREE.Box3(V(x0, y0, z0), V(x1, y1, z1)) }));
    const far = V(0, 0, 0);
    // however near one comes, and whichever way the building is turned, the camera stays a few metres outside its walls
    const [aim, off, hit, step, line] = [V(), V(), V(), V(), new THREE.Ray()],
      walls = [...slabs.map((s) => s.box), c.places.cafe.box];
    r.keepOut = () => {
      if (ctl.distance > 130) return;
      let need = 14,
        wall = 0;
      const stepped = ctl.getPosition(step, false).sub(camera.position).negate();
      // from where it is now and from where the turn will end, so it backs away in time
      for (const end of [false, true]) {
        ctl.getTarget(aim, end);
        ctl.getPosition(off, end).sub(aim);
        const d = off.length();
        off.normalize();
        // coming in from far away along the line it stands on: where does that meet a wall?
        line.origin
          .copy(aim)
          .add(stepped)
          .addScaledVector(off, d + 200);
        line.direction.copy(off).negate();
        for (const box of walls) {
          if (!line.intersectBox(box, hit)) continue;
          const at = d + 200 - hit.distanceTo(line.origin);
          need = Math.max(need, at + 5);
          if (!end) wall = Math.max(wall, at + 0.8);
        }
      }
      ctl.minDistance = need;
      // a quick turn round a corner: at the wall itself it stops at once
      if (ctl.distance < wall) {
        ctl.dollyTo(wall, false);
        ctl.update(0);
      }
      if (ctl.distance < need) ctl.dollyTo(need, true);
    };
    const levelAt = (e) => {
      cast(e);
      let best = null,
        near = Infinity;
      for (const s of slabs) {
        if (!ray.ray.intersectBox(s.box, far)) continue;
        const d = far.distanceTo(ray.ray.origin);
        if (d < near) {
          near = d;
          best = s.id;
        }
      }
      return best;
    };
    const placeAt = (e) => {
      cast(e);
      const S = get();
      let best = null,
        size = Infinity;
      for (const p of Object.values(c.places)) {
        if (p.level !== S.level) continue;
        const b = p.id === 'cafe' ? p.box : new THREE.Box3(p.box.min, p.box.max.clone().setY(p.floorY + 1.4));
        if (!ray.ray.intersectBox(b, far)) continue;
        const v = b.getSize(V()),
          a = v.x * v.z;
        if (a < size) {
          size = a;
          best = p.id;
        }
      }
      return best;
    };
    const boxes = plan.bikes.map((b) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.72, 1.15, 2.15), new THREE.MeshBasicMaterial());
      m.position.set(b.x, FLOOR + b.y + 0.575, b.z);
      m.rotation.y = b.ry;
      m.updateMatrixWorld(true);
      m.userData.bike = b.id;
      return m;
    });
    const bikeAt = (e) => {
      if (get().on !== 'g' || get().hall !== 'ready') return null;
      const p = camera.position;
      if (p.x < -14 || p.x > 9 || p.z < -21.2 || p.z > 3) return null;
      cast(e);
      const h = ray.intersectObjects(boxes, false)[0];
      return h && h.distance < 15 ? h.object.userData.bike : null;
    };
    const stairsAt = (e) => {
      const S = get();
      cast(e);
      for (const [i, q] of c.rides.entries()) {
        if (q.a[0] !== S.on && q.b[0] !== S.on) continue;
        const ya = levelY(q.a[0]),
          yb = levelY(q.b[0]);
        const b = new THREE.Box3(
          V(q.x - 0.8, Math.min(ya, yb) - 0.2, -Math.max(...q.y) - 0.9),
          V(q.x + 0.8, Math.max(ya, yb) + 1, -Math.min(...q.y) + 0.9),
        );
        if (ray.ray.intersectBox(b, far) && far.distanceTo(ray.ray.origin) < 13) return i;
      }
      return null;
    };
    const floorAt = (e) => {
      cast(e);
      const nav = navNow(),
        h = ray.intersectObjects(nav.walk, false)[0];
      if (!h || h.distance > 26 || !nav.clear(camera.position.x, camera.position.z, h.point.x, h.point.z)) return null;
      return nav.nearest(h.point.x, h.point.z, 1.2);
    };
    const fingers = new Map();
    const down = (e) => {
      if (e.button > 0) return;
      if (e.pointerType === 'touch') fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (fingers.size > 1) {
        r.pointer = null;
        return;
      }
      r.pointer = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        lx: e.clientX,
        ly: e.clientY,
        t: performance.now(),
        drag: false,
      };
    };
    const move = (e) => {
      const p = r.pointer,
        mode = get().mode,
        was = fingers.get(e.pointerId);
      if (was && fingers.size === 2 && mode === 'inside') {
        const o = [...fingers].find(([id]) => id !== e.pointerId)[1],
          a = Math.hypot(was[0] - o[0], was[1] - o[1]),
          b = Math.hypot(e.clientX - o[0], e.clientY - o[1]);
        r.zoom = clamp(r.zoom - (b - a) * 0.16, -42, 22);
      }
      if (was) fingers.set(e.pointerId, [e.clientX, e.clientY]);
      if (p && p.id === e.pointerId) {
        if (Math.hypot(e.clientX - p.x, e.clientY - p.y) > 6) p.drag = true;
        if (mode === 'inside' && p.drag) {
          r.steer = false;
          const k = ((camera.fov * D) / el.clientHeight) * 1.25;
          r.ty += (e.clientX - p.lx) * k;
          r.tp = clamp(r.tp + (e.clientY - p.ly) * k, -1.25, 1.2);
        }
        p.lx = e.clientX;
        p.ly = e.clientY;
        r.hot = false;
      } else if (e.pointerType === 'mouse') r.last = e;
      if (mode !== 'inside') r.hot = false;
    };
    const up = (e) => {
      fingers.delete(e.pointerId);
      const p = r.pointer;
      r.pointer = null;
      if (!p || p.drag || performance.now() - p.t > 600 || e.target !== el) return;
      const mode = get().mode;
      if (mode === 'building') {
        const id = levelAt(e);
        if (id) api.open(id);
      } else if (mode === 'level') {
        const id = placeAt(e);
        set({ pick: id });
      } else if ((mode === 'inside' || mode === 'bike') && bikeAt(e)) {
        if (bikeAt(e) !== get().bike) api.look(bikeAt(e));
      } else if (mode === 'inside' && !r.onStairs) {
        const s = stairsAt(e);
        if (s !== null) return api.ride(s);
        const t = floorAt(e),
          path = t && route(...t);
        if (path) {
          glide(path, null, null);
          pulse(t);
        }
      }
    };
    const pulse = ([x, z]) => {
      const d = dot.current;
      d.position.set(x, floorNow() + 0.034, z);
      gsap.killTweensOf([d.scale, d.material]);
      d.visible = true;
      gsap.fromTo(d.scale, { x: 0.35, y: 0.35 }, { x: 1.35, y: 1.35, duration: 0.7, ease: 'power2.out' });
      gsap.fromTo(
        d.material,
        { opacity: 0.95 },
        { opacity: 0, duration: 0.7, ease: 'power1.in', onComplete: () => (d.visible = false) },
      );
    };
    r.hoverStep = () => {
      const e = r.last,
        mode = get().mode;
      if (!e) return;
      r.last = null;
      if (mode === 'building' || mode === 'level') {
        const id = e.target === el ? (mode === 'building' ? levelAt(e) : placeAt(e)) : get().hover;
        if (id !== get().hover) set({ hover: id });
        el.style.cursor = id ? 'pointer' : 'grab';
      } else if (mode === 'inside') {
        const free2 = e.target === el && !r.tween,
          on = free2 ? bikeAt(e) : e.target === el ? null : get().overBike;
        if (on !== get().overBike) set({ overBike: on });
        const s = free2 && !on ? stairsAt(e) : null,
          t = free2 && !on && s === null ? floorAt(e) : null;
        r.hot = !!t;
        if (t) ring.current.position.set(t[0], floorNow() + 0.032, t[1]);
        el.style.cursor = t || on || s !== null ? 'pointer' : 'grab';
      } else if (mode === 'bike') el.style.cursor = 'grab';
    };
    const leave = () => {
      r.hot = false;
      if (get().hover) set({ hover: null });
    };
    const wheel = (e) => {
      if (get().mode === 'inside') {
        e.preventDefault();
        r.zoom = clamp(r.zoom + e.deltaY * 0.03, -42, 22);
      }
    };
    const typing = (e) => /INPUT|TEXTAREA|SELECT/.test(e.target.tagName),
      used = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright', 'shift'];
    const kd = (e) => {
      const k = e.key.toLowerCase(),
        S = get();
      if (k === 'escape' && !S.info && !typing(e)) {
        if (S.mode === 'bike') return api.leave();
        if (S.mode === 'level') return S.pick ? set({ pick: null }) : api.close();
      }
      if (typing(e) || S.mode !== 'inside' || S.info || r.onStairs || !used.includes(k)) return;
      if (k !== 'shift') {
        r.tween?.kill();
        r.tween = null;
        r.steer = false;
        if (k.startsWith('arrow')) e.preventDefault();
      }
      r.keys.add(k);
    };
    const ku = (e) => r.keys.delete(e.key.toLowerCase()),
      blur = () => r.keys.clear();
    const on = [
      [el, 'pointerdown', down],
      [window, 'pointermove', move],
      [window, 'pointerup', up],
      [
        window,
        'pointercancel',
        (e) => {
          fingers.delete(e.pointerId);
          r.pointer = null;
        },
      ],
      [el, 'pointerleave', leave],
      [el, 'wheel', wheel, { passive: false }],
      [window, 'keydown', kd],
      [window, 'keyup', ku],
      [window, 'blur', blur],
    ];
    on.forEach(([t, n, f, o]) => t.addEventListener(n, f, o));
    r.resize = () => {
      const m = get().mode;
      if (m === 'level' || (m === 'building' && r.idle)) goHome(false);
      else r.shift(false);
    };
    if (new URLSearchParams(location.search).has('debug'))
      window.__prisma = { r, api, store: useApp, camera, ctl, contract: c, rig, gl, world, gsap };
    return () => {
      on.forEach(([t, n, f, o]) => t.removeEventListener(n, f, o));
      r.tween?.kill();
      ctl.dispose();
    };
  }, [contract, camera, gl, r]);

  // links such as ?place=garden&spot=stairs&time=20 or ?level=l3 open straight there
  const ready = useApp((s) => s.ready),
    hall = useApp((s) => s.hall);
  useEffect(() => {
    if (!ready) return;
    const { id, level } = linkOf(LINK);
    if (id === 'showroom') {
      r.after = ['showroom', LINK.get('spot') || 'main'];
      useApp.setState({ hall: 'asked' });
      if (LINK.get('stay') === null) r.direct = true;
      api.open('g', 'showroom');
    } else if (id) r.jump(id, LINK.get('spot') || 'main');
    else if (levelOf(level)) api.open(level);
    if (officeOf(level))
      r.furnished(officeOf(level), id).then(async () => {
        // the first pictures send the furniture to the graphics card: they stay behind the loading screen too
        for (let i = 0; i < 4; i++) await new Promise((ok) => requestAnimationFrame(ok));
        useApp.setState({ furnishing: false });
      });
  }, [ready, r]);
  // whoever came to walk in goes in as soon as the hall has arrived
  useEffect(() => {
    const S = useApp.getState();
    if (hall !== 'ready' || !r.after || S.mode !== 'level') return;
    const [id, spot] = r.after;
    r.after = null;
    if (r.direct || S.pick === 'showroom') api.enter(id, spot);
    r.direct = false;
  }, [hall, r]);
  const { width, height } = useThree((s) => s.size);
  useEffect(() => r.resize?.(), [width, height, r]);

  useFrame((_, delta) => {
    if (!r.ctl) return;
    const dt = Math.min(delta, 0.05),
      S = useApp.getState(),
      c = S.contract,
      tall = camera.aspect < 0.8,
      inside =
        S.mode === 'inside' || (S.mode === 'flying' && camera.position.y < (S.level ? levelOf(S.level).y + 4 : 0));
    r.hoverStep?.();
    // left alone, the building sways slowly between its front and its garden side
    if (S.mode === 'building' && r.idle && S.ready && !S.hover && !S.info) {
      r.sway = (r.sway || 0) + dt;
      r.ctl.azimuthAngle += Math.cos(r.sway * 0.09) * dt * 0.026;
    }
    if (S.mode === 'building' || S.mode === 'level') r.beside?.(dt);
    if (S.mode === 'building' || S.mode === 'level' || S.mode === 'bike') r.ctl.update(dt);
    if (S.mode === 'building') r.keepOut?.();
    if (S.mode === 'inside') {
      const K = r.keys,
        f = (K.has('w') || K.has('arrowup') ? 1 : 0) - (K.has('s') || K.has('arrowdown') ? 1 : 0),
        s = (K.has('d') ? 1 : 0) - (K.has('a') ? 1 : 0);
      r.ty += ((K.has('arrowleft') ? 1 : 0) - (K.has('arrowright') ? 1 : 0)) * dt * 1.7;
      const n = Math.hypot(f, s) || 1,
        v = SPEED * (K.has('shift') ? 1.8 : 1),
        sy = Math.sin(r.yaw),
        cy = Math.cos(r.yaw),
        wx = ((-sy * f + cy * s) / n) * v,
        wz = ((-cy * f - sy * s) / n) * v,
        a = 1 - Math.exp(-dt * 9);
      r.vel[0] += (wx - r.vel[0]) * a;
      r.vel[1] += (wz - r.vel[1]) * a;
      if (!r.tween && Math.hypot(...r.vel) > 0.01) {
        const p = camera.position,
          [x, z] = c.navOf(S.on).slide(p.x, p.z, p.x + r.vel[0] * dt, p.z + r.vel[1] * dt);
        if (x === p.x) r.vel[0] = 0;
        if (z === p.z) r.vel[1] = 0;
        p.x = x;
        p.z = z;
        if (S.spot) useApp.setState({ spot: null });
      }
      const b = 1 - Math.exp(-dt * (r.steer ? 9 : 16));
      r.yaw += (r.ty - r.yaw) * b;
      r.pitch += (r.tp - r.pitch) * b;
      camera.rotation.set(r.pitch, r.yaw, 0, 'YXZ');
      if (!r.onStairs) camera.position.y += (r.floorNow() + EYE - camera.position.y) * Math.min(1, dt * 8);
      // walking into another place makes it the current one
      r.tick = (r.tick || 0) + dt;
      if (r.tick > 0.25 && !r.onStairs) {
        r.tick = 0;
        const w = c.whereIs(S.on, camera.position.x, camera.position.z);
        if (w && w.id !== S.place) {
          useApp.setState({ place: w.id });
          rig.dirtyEnv = true;
        }
      }
    }
    const m = ring.current.material;
    m.opacity += ((r.hot && S.mode === 'inside' ? 0.85 : 0) - m.opacity) * Math.min(1, dt * 14);
    ring.current.visible = m.opacity > 0.01;
    const want = S.mode === 'bike' ? (tall ? 54 : 36) : inside ? (tall ? 80 : 64) + r.zoom : tall ? 46 : 38;
    if (!inside) r.zoom = 0;
    r.fov += (want - r.fov) * (1 - Math.exp(-dt * 6));
    const near = inside || S.mode === 'bike' ? 0.06 : S.mode === 'flying' ? 0.15 : 1;
    if (Math.abs(camera.fov - r.fov) > 0.01 || Math.abs(camera.near - near) > 0.002) {
      camera.fov = r.fov;
      camera.near = near;
      camera.updateProjectionMatrix();
    }
  }, -1);

  return (
    <>
      <mesh ref={ring} rotation-x={-Math.PI / 2} visible={false} renderOrder={5}>
        <ringGeometry args={[0.17, 0.205, 48]} />
        <meshBasicMaterial color="#ffd28a" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <mesh ref={dot} rotation-x={-Math.PI / 2} visible={false} renderOrder={5}>
        <ringGeometry args={[0.2, 0.26, 48]} />
        <meshBasicMaterial color="#ffd28a" transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
    </>
  );
}
