// The Royal Enfield showroom on the street floor. It is fetched when it is first wanted (computers fetch it quietly once the
// building is up), then lit by its own light maps. Also the markers over the motorcycles and the close-up models.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useApp, camera as cam } from '../state/store';
import { rig } from './lib/materials';
import { FLOOR, MODELS } from './showroom/info';
import { Mirror } from './showroom/mirror';
import plan from './showroom/plan.json';
import { light } from './showroom/surfaces';
import { world } from './explore/World';
import { LITE } from './lib/device';
import { makeShaders, quiet, rehearse, sendPictures } from './lib/quiet';

const C = new THREE.Color(),
  P = new THREE.Vector3();

// One maker of reflections for the hall. Its shader takes most of a second to build, so computers do that behind the loading
// screen (warmReflections) and not while somebody is already turning the building.
const SHARP = LITE ? 128 : 256;
let maker = null;
const reflections = (gl) => (maker ??= new THREE.PMREMGenerator(gl));
export const warmReflections = (gl) =>
  reflections(gl).fromScene(new THREE.Scene(), 0, 0.1, 20, { size: SHARP }).dispose();

// what chrome reflects: the hall by lamp light plus the hall by daylight, mixed again whenever the day moves on
export function mixer(gl, probes) {
  const pm = reflections(gl),
    scene = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: {
      a: { value: probes.lamp },
      b: { value: probes.day },
      ka: { value: 1 },
      kb: { value: new THREE.Color() },
      top: { value: new THREE.Vector2(plan.light.probeLamp, plan.light.probeDay) },
    },
    vertexShader:
      'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; uniform sampler2D a, b; uniform float ka; uniform vec3 kb; uniform vec2 top;
      vec3 back(vec3 v, float t) { return (exp2(v * log2(1.0 + 32.0 * t)) - 1.0) / 32.0; } // stored as logarithms
      void main(){ vec3 d = normalize(vD); vec2 q = vec2(atan(d.z, d.x) * 0.15915494 + 0.5, 0.5 - asin(clamp(d.y, -1.0, 1.0)) * 0.31830989);
      vec3 lamps = back(textureLod(a, q, 0.0).rgb, top.x);
      lamps = mix(vec3(dot(lamps, vec3(0.35, 0.5, 0.15))), lamps, 0.55); // black paint should look black, not brown
      gl_FragColor = vec4(lamps * ka + back(textureLod(b, q, 0.0).rgb, top.y) * kb, 1.0); }`,
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(5, 48, 24), m));
  let last = null;
  const mix = (materials, ka, kb) => {
    m.uniforms.ka.value = ka;
    m.uniforms.kb.value.copy(kb);
    const next = pm.fromScene(scene, 0, 0.1, 20, { size: SHARP });
    for (const x of materials) x.envMap = next.texture;
    last?.dispose();
    last = next;
  };
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType });
  gl.setRenderTarget(rt);
  mix.ready = gl.compileAsync(scene, new THREE.PerspectiveCamera(90, 1, 0.1, 20)).then(() => rt.dispose());
  gl.setRenderTarget(null);
  return mix;
}

// Daylight through the street glass follows the hour; the lamps stay on. e = { mix, day, t }
export function daylight(room, e, now) {
  C.copy(rig.horizon).lerp(rig.zenith, 0.3);
  light.uDay.value.copy(C).multiplyScalar((0.1 + rig.ambient * 0.9) * 0.62);
  light.uLamp.value = 2.35 + rig.night * 0.25;
  light.uGlow.value = LITE ? 0.42 : 0.8 + rig.night * 0.1;
  const d = light.uDay.value.r + light.uDay.value.g + light.uDay.value.b;
  if (Math.abs(d - e.day) > 0.045 && now - e.t > 0.18) {
    e.day = d;
    e.t = now;
    e.mix(room.surfaces.all, light.uLamp.value * 0.72, light.uDay.value);
  }
}

export default function Showroom() {
  const { gl, scene, camera } = useThree(),
    ready = useApp((s) => s.ready),
    wanted = useApp((s) => s.hall),
    bike = useApp((s) => s.bike),
    [room, setRoom] = useState(null),
    env = useRef({ mix: null, day: -1, t: 0, mirror: null, at: 0 }),
    busy = useRef(false);

  // computers have it ready before anybody asks; phones and data savers wait for the tap
  useEffect(() => {
    if (!ready || LITE || navigator.connection?.saveData) return;
    // after the first office floor, which most people open first
    const t0 = performance.now(),
      look = () => {
        if (useApp.getState().hall !== 'off') return clearInterval(t);
        if (!world.office?.ready(8, useApp.getState().theme) && performance.now() - t0 < 9000) return;
        clearInterval(t);
        quiet().then(() => useApp.getState().hall === 'off' && useApp.setState({ hall: 'asked' }));
      },
      t = setInterval(look, 300);
    return () => clearInterval(t);
  }, [ready]);

  useEffect(() => {
    if (wanted !== 'asked' || busy.current || !ready) return;
    busy.current = true;
    const set = useApp.setState,
      // with the ground floor open or underfoot the empty hall is in sight, and the guide is on its way there: nothing waits
      urgent = () => {
        const { level, on, guide } = useApp.getState();
        return level === 'g' || on === 'g' || !!guide;
      };
    set({ hall: 'loading', hallAt: 0 });
    (async () => {
      const { loadShowroom } = await import('./showroom/load');
      // told in a few steps and only to somebody who is waiting: every one of them draws the panels again
      const told = (from, to) => (v) => {
        const at = (env.current.at = from + (to - from) * v);
        if (urgent() && at - useApp.getState().hallAt > 0.04) set({ hallAt: at });
      };
      const r = await loadShowroom({ gl, lite: LITE, onProgress: told(0, 0.7) });
      // every picture, shader and shape is prepared before the hall is shown, so the first look does not stutter
      await quiet(urgent);
      env.current.mix = mixer(gl, r.probes);
      await env.current.mix.ready;
      await quiet(urgent);
      env.current.mix(r.surfaces.all, 1, C.set(0, 0, 0));
      await sendPictures(gl, [r.lamp, r.day, ...Object.values(r.pictures)], urgent, told(0.7, 0.85));
      await makeShaders({ gl, scene, camera, root: r.root, urgent, tell: told(0.85, 0.99) });
      await rehearse({ gl, scene, camera, root: r.root, urgent });
      await quiet(urgent);
      if (!LITE && !new URLSearchParams(location.search).has('lite'))
        env.current.mirror = new Mirror(r.root, scene, FLOOR);
      setRoom(r);
      cam.bikes = r.bikes;
      set({ hall: 'ready', hallAt: 1 });
      if (new URLSearchParams(location.search).has('debug')) window.__room = { ...r, light };
    })().catch((e) => {
      console.error('[Prisma] the showroom could not be loaded:', e);
      busy.current = false;
      set({ hall: 'failed' });
    });
  }, [wanted, ready, gl, scene, camera]);

  // somebody opens the ground floor while it is on its way: show how far it is
  const level = useApp((s) => s.level);
  useEffect(() => {
    if (level === 'g' && useApp.getState().hall === 'loading') useApp.setState({ hallAt: env.current.at });
  }, [level]);

  // the motorcycle being looked at gets its full model
  useEffect(() => {
    if (!room || !bike) return;
    const b = room.bikes[bike];
    let live = true;
    (async () => {
      const { closeUp, dressBike } = await import('./showroom/load');
      if (!b.close) {
        const src = await closeUp(b.model, LITE);
        b.close ??= dressBike(src, room.surfaces, b.model, b.paint).children.slice();
        for (const m of b.close) m.visible = false;
        b.group.add(...b.close);
        b.group.updateMatrixWorld(true);
        gl.compile(b.group, camera, scene);
      }
      if (!live) return;
      for (const m of b.close) m.visible = true;
      for (const m of b.far) m.visible = false;
    })().catch(() => {}); // the lighter model simply stays
    return () => {
      live = false;
      if (!b.close) return;
      for (const m of b.close) m.visible = false;
      for (const m of b.far) m.visible = true;
    };
  }, [bike, room, gl, camera, scene]);

  useFrame((state) => {
    const { clock } = state;
    if (!room) return;
    const S = useApp.getState(),
      here = S.on === 'g' && (S.mode === 'inside' || S.mode === 'bike');
    if (world.solo) {
      room.root.visible = false;
      return;
    }
    // behind its own street glass: drawn from the front, from the open ground floor and by whoever walks there
    room.root.visible =
      here || S.level === 'g' || (S.mode !== 'inside' && S.level !== 'park' && camera.position.z > -30);
    if (!room.root.visible) return;
    // with the ground floor open, everything over the lamps is cut away
    light.uCut.value = S.level === 'g' && !here && world.isOpen() ? FLOOR + 3.6 : 1e5;
    const e = env.current;
    daylight(room, e, clock.elapsedTime);
    // the polished floor: only while it is in sight, and only on machines that keep up
    if (e.mirror) {
      const b = S.mode === 'bike' && room.bikes[S.bike],
        p = state.camera.position,
        on = rig.quality > 1.4 && here && p.x < 9 && p.z > -21.2;
      e.mirror.draw(gl, scene, state.camera, on ? FLOOR + (b && b.model !== 'himalayan' ? b.y + 0.001 : 0) : null);
    }
  }, -0.5);

  return room && <primitive object={room.root} />;
}

// a small round marker over every motorcycle nearby; pointing at it or at the machine shows the name
export function BikeMarks() {
  const mode = useApp((s) => s.mode),
    place = useApp((s) => s.place),
    hall = useApp((s) => s.hall),
    over = useApp((s) => s.overBike),
    tags = useRef({}),
    ready = useApp((s) => !!s.contract);
  const on = mode === 'inside' && place === 'showroom' && hall === 'ready';
  useFrame(({ camera }) => {
    if (!on) return;
    for (const b of Object.values(cam.bikes)) {
      const el = tags.current[b.id];
      if (!el) continue;
      const d = Math.hypot(b.x - camera.position.x, b.z - camera.position.z);
      P.set(b.x, FLOOR + 1.1, b.z).sub(camera.position);
      const ahead = P.dot(camera.getWorldDirection(new THREE.Vector3())) > 0.4;
      el.style.display = ahead && d < 8.5 && d > 1.2 ? '' : 'none';
      el.style.opacity = d > 7 ? String((8.5 - d) / 1.5) : '1';
    }
  });
  if (!on || !ready) return null;
  return Object.values(cam.bikes).map((b) => (
    <Html
      key={b.id}
      position={[b.x, FLOOR + b.y + 1.42, b.z]}
      center
      zIndexRange={[19, 5]}
      style={{ pointerEvents: 'none' }}
    >
      <button
        type="button"
        ref={(o) => (tags.current[b.id] = o)}
        onClick={() => cam.look(b.id)}
        onPointerEnter={() => useApp.setState({ overBike: b.id })}
        onPointerLeave={() => useApp.setState({ overBike: null })}
        aria-label={`Look closer at the ${MODELS[b.model].name}`}
        className={`bike-mark ${over === b.id ? 'bike-mark-on' : ''}`}
      >
        <i aria-hidden="true" />
        <span>{MODELS[b.model].name}</span>
      </button>
    </Html>
  ));
}
