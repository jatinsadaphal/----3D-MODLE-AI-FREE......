import * as THREE from 'three';
import { CEIL } from './layout';

// ---- shared values that change through the day; every glowing material reads them (see LightingRig)
export const rig = {
  hours: 9,
  sunDir: new THREE.Vector3(0.4, 0.7, 0.5),
  sunColor: new THREE.Color(),
  sunPower: 3,
  day: 1,
  lamps: 0,
  night: 0,
  zenith: new THREE.Color(),
  horizon: new THREE.Color(),
  seen: new THREE.Color(), // the horizon one looks at: bluer than the light at night
  glow: new THREE.Color(),
  inside: 0,
  dim: 1, // 0 in the building view, 1 inside a unit; dim dips the sun while the ceiling closes
  dirtyEnv: true,
  dirtyShadow: true,
  quality: 2, // the step the picture is drawn at, see SceneCanvas
  glowK: 1, // painted light is added after tone mapping on phones, so it needs less there
};
export const glows = []; // { m, day, night }: emissive strength by day and by night

// ---- textures
let manager,
  loader,
  aniso = 4;
export function initTextures(gl, onProgress) {
  manager = new THREE.LoadingManager();
  loader = new THREE.TextureLoader(manager);
  aniso = Math.min(8, gl.capabilities.getMaxAnisotropy());
  manager.onProgress = (_, a, b) => onProgress(a / b);
}
const cache = new Map();
export function tex(file, { srgb = true, rot = 0 } = {}) {
  const key = file + srgb + rot;
  if (!cache.has(key)) {
    const t = loader.load(`/tex/${file}.jpg`);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = aniso;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    if (rot) t.rotation = rot;
    cache.set(key, t);
  }
  return cache.get(key);
}
export const texturesDone = () => [...cache.values()].every((t) => t.image);
export function canvasTex(w, h, draw, { srgb = true } = {}) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c);
  t.anisotropy = aniso;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// ---- the interior swap: a new style spreads out from where you stand while the old one is wiped away.
// dir +1 = show inside the circle (arriving), -1 = show outside it (leaving), 0 = off
const mk = () => ({ uWipe: { value: new THREE.Vector4(0, 0, 0, 1) }, uDir: { value: 0 } });
export const wipes = { minimal: mk(), warm: mk(), dark: mk(), none: mk() };
export const uFloorY = { value: 0 }; // the floor somebody is on, for the soft shade at the foot of its walls
export const uAO = { value: 1 };

// part: wall = darker towards floor and ceiling; ceil = the lamps just below it leave no burnt patch
export function patchInterior(m, theme = 'none', part = '') {
  const wall = part === 'wall';
  const w = wipes[theme];
  m.onBeforeCompile = (s) => {
    s.uniforms.uWipe = w.uWipe;
    s.uniforms.uDir = w.uDir;
    s.uniforms.uFloorY = uFloorY;
    s.uniforms.uAOk = uAO;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWp;').replace(
      '#include <project_vertex>',
      `#include <project_vertex>
        vec4 wpI = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpI = instanceMatrix * wpI;
        #endif
        vWp = (modelMatrix * wpI).xyz;`,
    );
    s.fragmentShader = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWp; uniform vec4 uWipe; uniform float uDir, uFloorY, uAOk;`,
      )
      .replace(
        '#include <clipping_planes_fragment>',
        `#include <clipping_planes_fragment>
        float wEdge = 9.0;
        if (uDir != 0.0) {
          float wn = fract(sin(dot(floor(vWp * 26.0), vec3(12.9898, 78.233, 37.719))) * 43758.5453);
          wEdge = uWipe.w - distance(vWp, uWipe.xyz) - wn * 0.3;
          if (wEdge * uDir < 0.0) discard;
        }`,
      )
      .replace(
        '#include <opaque_fragment>',
        `
        if (uDir > 0.0) outgoingLight += vec3(1.0, 0.72, 0.36) * smoothstep(0.32, 0.0, wEdge) * 1.6;
        #include <opaque_fragment>`,
      );
    if (wall)
      s.fragmentShader = s.fragmentShader.replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        float hy = vWp.y - uFloorY;
        float wao = mix(0.66, 1.0, smoothstep(0.0, 0.55, hy)) * mix(0.8, 1.0, smoothstep(0.0, 0.4, ${CEIL.toFixed(2)} - hy));
        reflectedLight.indirectDiffuse *= mix(1.0, wao, uAOk);`,
      );
  };
  if (part === 'ceil') {
    const before = m.onBeforeCompile;
    m.onBeforeCompile = (s) => {
      before(s);
      s.fragmentShader = s.fragmentShader.replace(
        '#include <aomap_fragment>',
        `#include <aomap_fragment>
        reflectedLight.directDiffuse *= 0.22;
        reflectedLight.directSpecular *= 0.0;`,
      );
    };
  }
  m.customProgramCacheKey = () => `prisma-${part || 'in'}`;
  return m;
}

// ---- materials from short descriptions
export function makeMat(d) {
  const o = { color: d.col ?? '#ffffff', roughness: d.rough ?? 0.7, metalness: d.metal ?? 0 };
  let m;
  if (d.add) {
    // soft light painted on a surface
    m = new THREE.MeshBasicMaterial({
      color: d.col,
      map: d.map,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
      fog: false,
    });
    m.userData = { glow: true };
    glows.push({ m, day: d.add[0], night: d.add[1], base: new THREE.Color(d.col) });
    return m;
  }
  m = d.coat
    ? new THREE.MeshPhysicalMaterial({ ...o, clearcoat: d.coat, clearcoatRoughness: 0.12 })
    : new THREE.MeshStandardMaterial(o);
  if (d.tex) m.map = tex(d.tex, { rot: d.rot });
  if (d.map) m.map = d.map;
  if (d.nor) {
    m.normalMap = tex(d.nor, { srgb: false, rot: d.rot });
    m.normalScale.setScalar(d.nk ?? 0.6);
  }
  if (d.glass) {
    m.transparent = true;
    m.opacity = d.glass;
    m.depthWrite = false;
    m.side = THREE.DoubleSide;
  }
  if (d.alpha) {
    m.transparent = true;
    m.depthWrite = false;
    m.polygonOffset = true;
    m.polygonOffsetFactor = -2;
  }
  if (d.two) m.side = THREE.DoubleSide;
  if (d.lit) {
    // [by day, by night]
    m.emissive = new THREE.Color(d.em ?? d.col);
    if (d.emap) m.emissiveMap = d.emap;
    glows.push({ m, day: d.lit[0], night: d.lit[1] });
    if (d.lit[1] > 1.2 && !d.emap) m.userData.glow = true;
  }
  if (d.env !== undefined) m.envMapIntensity = d.env;
  return m;
}
export const insideMats = new Set(); // everything lit by the room's own reflections instead of the sky's
export const roomEnv = { map: null };
export function insideMat(m) {
  m.userData.inside = true;
  m.envMap = roomEnv.map;
  insideMats.add(m);
  return m;
}
export function palette(defs, { theme, inside = false, walls = [] } = {}) {
  const c = {};
  const get = (role) => {
    if (c[role]) return c[role];
    if (!defs[role]) throw new Error(`no material for "${role}"`);
    const m = makeMat(defs[role]);
    m.name = `${theme || 'site'}_${role}`;
    if (inside) {
      patchInterior(m, theme, walls.includes(role) ? 'wall' : /ceil/i.test(role) ? 'ceil' : '');
      if (m.isMeshStandardMaterial) insideMat(m);
    }
    return (c[role] = m);
  };
  get.all = c;
  return get;
}
