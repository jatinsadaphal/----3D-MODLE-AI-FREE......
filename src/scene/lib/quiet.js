// Getting things ready ahead of time without disturbing anybody: the work waits while somebody turns the building, walks or
// flies, and is done in small pieces, never more than one in a drawn frame. urgent() = somebody is waiting for this, go on.
import * as THREE from 'three';
import { useApp, camera as cam } from '../../state/store';

let touched = -1e9;
const touch = (e) => {
  if (e.type !== 'pointermove' || e.buttons) touched = performance.now();
};
if (typeof window !== 'undefined')
  for (const e of ['pointerdown', 'pointermove', 'wheel', 'keydown'])
    addEventListener(e, touch, { passive: true, capture: true });
const moving = () => performance.now() - touched < 450 || !!cam.busy?.();

// behind the loading screen nobody sees a pause, so there everything goes as fast as it can
const rush = () => useApp.getState().furnishing;

const line = [];
let going = false;
const tick = () => {
  const first = line.findIndex((w) => w.urgent?.()),
    at = first >= 0 ? first : moving() ? -1 : 0;
  if (at >= 0) setTimeout(line.splice(at, 1)[0].ok, 0); // once this frame has been drawn
  if (line.length) requestAnimationFrame(tick);
  else going = false;
};
export const quiet = (urgent) =>
  new Promise((ok) => {
    if (rush()) return void setTimeout(ok, 0);
    line.push({ ok, urgent });
    if (going) return;
    going = true;
    requestAnimationFrame(tick);
  });

// for long calculations: await step() between the parts, and it pauses whenever a few milliseconds have gone
export const pacer = (urgent) => {
  let t = performance.now();
  return async () => {
    if (rush() || performance.now() - t < (urgent?.() ? 12 : 5)) return;
    await quiet(urgent);
    t = performance.now();
  };
};

// pictures go to the graphics card one by one; a large one gets a frame more to itself. tell() hears how far it is, 0 to 1
export async function sendPictures(gl, list, urgent, tell) {
  for (const [i, t] of list.entries()) {
    await quiet(urgent);
    gl.initTexture(t);
    tell?.((i + 1) / list.length);
    if ((t.image?.width || 0) * (t.image?.height || 0) > 1.2e6) await quiet(urgent);
  }
}

// the effects draw into a picture of their own, plain rendering goes straight to the screen: shaders are made for one or the other
const target = (gl) =>
  gl.toneMapping === THREE.NoToneMapping ? new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }) : null;

// makes the shaders of root for this scene, three at a time: all at once would keep the whole processor busy
export async function makeShaders({ gl, scene, camera, root, urgent, tell }) {
  const rt = target(gl),
    seen = new Set(),
    list = [];
  root.traverse((o) => {
    const key = o.isMesh && `${o.material.uuid}${!!o.isInstancedMesh}`;
    if (!key || seen.has(key)) return;
    seen.add(key);
    list.push(o);
  });
  const compile = (o) => {
    gl.setRenderTarget(rt);
    const done = gl.compileAsync(o, camera, scene);
    gl.setRenderTarget(null);
    return done;
  };
  let had = gl.info.programs.length,
    wait = [];
  for (const [i, o] of list.entries()) {
    await quiet(urgent);
    wait.push(compile(o));
    tell?.((i + 1) / list.length);
    if (gl.info.programs.length - had < 3) continue;
    if (!urgent?.()) await Promise.all(wait);
    had = gl.info.programs.length;
    wait = [];
  }
  await compile(root);
  rt?.dispose();
}

// Draws root once into a tiny picture nobody sees, a few meshes at a time. After that its shapes are on the graphics card too,
// and showing it costs no more than any other frame. Only where the effects are on: phones load a place when it is asked for.
export async function rehearse({ gl, scene, camera, root, urgent }) {
  const rt = target(gl);
  if (!rt || rush()) return void rt?.dispose();
  const meshes = [];
  root.traverse((o) => o.isMesh && meshes.push(o));
  const hasLight = (o) => {
    let is = false;
    o.traverse((x) => (is ||= x.isLight));
    return is;
  };
  for (let i = 0, n = 1; i < meshes.length;) {
    await quiet(urgent);
    const part = new Set(),
      t = performance.now(),
      undo = [],
      set = (o, k, v) => {
        undo.push([o, k, o[k]]);
        o[k] = v;
      };
    for (let points = 0; i < meshes.length && part.size < n && points < 9e4; i++) {
      part.add(meshes[i]);
      points += meshes[i].geometry.attributes.position.count;
    }
    // everything else steps aside for this one picture; the lamps stay, or the shaders would be the wrong ones
    for (const o of scene.children) if (o !== root && !hasLight(o)) set(o, 'visible', false);
    const home = root.parent;
    if (!home) scene.add(root);
    for (let o = root; o && o !== scene; o = o.parent) set(o, 'visible', true);
    root.traverse((o) => {
      if (o.isMesh) {
        set(o, 'visible', part.has(o));
        set(o, 'frustumCulled', false);
      } else if (o !== root) set(o, 'visible', true);
    });
    set(gl.shadowMap, 'needsUpdate', false);
    gl.setRenderTarget(rt);
    gl.render(scene, camera);
    gl.setRenderTarget(null);
    for (const [o, k, v] of undo.reverse()) o[k] = v;
    if (!home) scene.remove(root);
    const took = performance.now() - t;
    n = took < 5 ? Math.min(12, n * 2) : took > 12 ? 1 : n;
  }
  rt.dispose();
}
