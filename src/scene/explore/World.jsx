// Puts the building and its neighbourhood on screen, opens its levels, and keeps its lamps and daylight in step with the hour.
import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { useApp, LINK } from '../../state/store';
import { glows, initTextures, rig, texturesDone } from '../lib/materials';
import { buildSite } from '../procedural/site';
import { LITE } from '../lib/device';
import { loadBuilding } from './load';
import { makeContract } from './contract';
import { LEVELS, linkOf, officeOf } from './data';
import { light } from './surfaces';
import { PlaneMirror } from './mirrors';
import { warmReflections } from '../Showroom';

const pause = () => new Promise((r) => setTimeout(r, 0));
const C = new THREE.Color();
// from the ground up: what has to rise when a level opens
const STACK = ['park', 'g', 'l1', 'l2', 'l3', 'o4', 'o5', 'o6', 'o7', 'o8', 'roof'];
const RISE = 34;

export const world = {
  modules: null,
  office: null, // filled in by Office.jsx
  stand: () => {},
  shut: () => {},
  open: () => {},
  run: () => {},
  isOpen: () => false,
  set: () => {}, // a level and how far it is open, at once
  // the film stage moves everything itself: the cars by the clock, and one floor alone when solo
  film: false,
  solo: false,
  time: 0,
};

export default function World() {
  const { gl, scene, camera } = useThree(),
    [parts, setParts] = useState(null),
    warm = useRef(-1),
    cars = useRef(null),
    mirror = useRef(null);

  useEffect(() => {
    let live = true;
    const set = useApp.setState;
    (async () => {
      glows.length = 0;
      initTextures(gl, () => {});
      const onProgress = (v) => live && v * 0.78 - useApp.getState().progress > 0.012 && set({ progress: v * 0.78 });
      const load = loadBuilding({ gl, lite: LITE, onProgress });
      await pause();
      const site = buildSite({ lite: LITE, film: world.film });
      cars.current = site.cars;
      const b = await load;
      for (let t = 0; !texturesDone() && t < 160; t++) await new Promise((r) => setTimeout(r, 50));
      if (!live) return;
      const contract = makeContract(b.things);
      world.modules = b.modules;
      world.root = b.root;
      set({ contract, progress: 0.86 });
      for (const t of b.pictures) {
        gl.initTexture(t);
        await pause();
      }
      site.around.updateMatrixWorld(true);
      site.around.updateMatrixWorld = () => {};
      setParts({ root: b.root, around: site.around });
      if (!LITE && !new URLSearchParams(location.search).has('lite')) mirror.current = new PlaneMirror(b.root, scene);
      warm.current = 0;
      if (new URLSearchParams(location.search).has('debug')) window.__world = { ...b, light, world, scene, gl };
    })().catch((e) => {
      console.error('[Prisma] could not build the scene:', e);
      set({ broken: 'load' });
    });
    return () => {
      live = false;
    };
  }, [gl, scene]);

  // prepare every shader behind the loading screen, so nothing stutters on the first look
  useFrame((_, dt) => {
    if (world.film) cars.current?.userData.at(world.time);
    else cars.current?.userData.step(Math.min(dt, 0.05));
    if (warm.current < 0 || !parts) return;
    warm.current++;
    if (warm.current === 1) parts.root.visible = parts.around.visible = false;
    if (warm.current === 4) {
      warm.current = -1;
      (async () => {
        parts.root.visible = parts.around.visible = true;
        const rt =
          gl.toneMapping === THREE.NoToneMapping
            ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType })
            : null;
        gl.setRenderTarget(rt);
        const done = gl.compileAsync(scene, camera);
        gl.setRenderTarget(null);
        parts.root.visible = parts.around.visible = false;
        useApp.setState({ progress: 0.95 });
        await done;
        rt?.dispose();
        if (!LITE) warmReflections(gl);
        parts.root.visible = parts.around.visible = true;
        rig.dirtyShadow = rig.dirtyEnv = true;
        // the first picture draws everything, also what lies behind the camera: turning round later costs nothing extra
        const kept = [];
        scene.traverse((o) => o.isMesh && o.frustumCulled && kept.push(o));
        for (const o of kept) o.frustumCulled = false;
        // the loading screen goes once the pictures come quickly
        let n = 0,
          last = performance.now();
        const settle = (t) => {
          const took = t - last;
          last = t;
          if (++n === 3) for (const o of kept) o.frustumCulled = true;
          if (n < 5 || (took > 45 && n < 16)) requestAnimationFrame(settle);
          else useApp.setState({ ready: true, progress: 1, furnishing: !!officeOf(linkOf(LINK).level) });
        };
        requestAnimationFrame(settle);
      })();
    }
  });

  return (
    parts && (
      <>
        <primitive object={parts.root} />
        <primitive object={parts.around} />
        <Levels />
        <Hours mirror={mirror} />
      </>
    )
  );
}

// A level opens when everything above it lifts away. world.shut() puts it all back at once, for the moment the camera has
// dropped below the ceiling and the building closes round the visitor.
function Levels() {
  const level = useApp((s) => s.level),
    s = useRef({ t: 0, level: null, tween: null }).current;
  useEffect(() => {
    const put = () => {
      const from = STACK.indexOf(s.level === null ? 'roof' : s.level),
        m = world.modules;
      for (const [i, id] of STACK.entries()) {
        const k = i > from ? s.t : 0,
          lag = Math.min(1, Math.max(0, k * (1 + (i - from) * 0.05)));
        for (const g of [m[id], m[`f${officeOf(id)}`]]) {
          if (!g) continue;
          g.group.position.y = lag * lag * RISE;
          g.group.visible = lag < 0.995;
        }
      }
      // the open level loses its ceiling, and the shell of an open office floor stays round it as a rim
      for (const id of STACK) {
        const open = id === s.level && s.t > 0.02;
        m[id].ceiling.visible = !open;
        for (const g of [m[id], m[`f${officeOf(id)}`]]) if (g?.cut) g.cut.visible = open;
      }
      world.office?.open(s.t > 0.02);
      rig.dirtyShadow = true;
    };
    // the offices stand on the floor that is open, and somebody inside looks out through clear glass
    const stand = (to) => {
      const n = officeOf(to);
      world.office?.at(n);
      for (const id of STACK)
        for (const g of m0(id).glass || []) {
          const clear = id === to;
          g.material = clear ? g.userData.clear : g.userData.shine;
          g.castShadow = !clear;
        }
    };
    const m0 = (id) => world.modules[id] || {};
    world.stand = stand;
    world.shut = () => {
      s.tween?.kill();
      s.t = 0;
      put();
    };
    world.open = (to) => {
      s.tween?.kill();
      s.level = to ?? s.level;
      s.t = 1;
      stand(s.level);
      put();
    };
    world.set = (level, t) => {
      s.tween?.kill();
      if (s.level !== level) stand(level);
      s.level = level;
      s.t = t;
      put();
    };
    world.isOpen = () => s.t > 0.02 && s.level !== null;
    world.run = (to, secs = 1.15) => {
      s.tween?.kill();
      const go = () => {
        s.level = to;
        stand(to);
        s.tween = gsap.to(s, { t: 1, duration: secs, ease: 'power2.inOut', onUpdate: put });
      };
      if (to === null)
        s.tween = gsap.to(s, {
          t: 0,
          duration: secs,
          ease: 'power2.inOut',
          onUpdate: put,
          onComplete: () => stand(null),
        });
      else if (s.t > 0.02 && s.level !== to)
        s.tween = gsap.to(s, { t: 0, duration: 0.55, ease: 'power2.inOut', onUpdate: put, onComplete: go });
      else go();
    };
    s.level ??= null;
    put();
  }, [s]);
  useEffect(() => {
    const m = useApp.getState().mode;
    if (world.film) return;
    if (m === 'building' || m === 'level') world.run(level);
  }, [level]);
  return null;
}

// the building's own lamps and the light of the sky, and what the leaning glass shows
function Hours({ mirror }) {
  useFrame(({ gl, scene, camera }) => {
    const S = useApp.getState();
    // the same sky that lights everything else: its average colour, as strong as the reflection map draws it
    C.copy(rig.horizon).lerp(rig.zenith, 0.42);
    light.uDay.value
      .copy(C)
      .multiplyScalar((0.62 + rig.ambient * 0.42) * (0.25 + 0.75 * Math.min(1, rig.ambient)) * 1.35);
    light.uLamp.value = 2.1;
    light.uOut.value = rig.lamps;
    light.uGlow.value = (LITE ? 0.4 : 0.5) + rig.lamps * 0.35;
    const m = mirror.current;
    if (m)
      m.draw(
        gl,
        scene,
        camera,
        rig.quality > 1.4 && (S.mode === 'building' || S.mode === 'level' || S.mode === 'flying'),
      );
  }, -0.6);
  return null;
}
export { LEVELS };
