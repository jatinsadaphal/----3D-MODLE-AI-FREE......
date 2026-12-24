// How the building's surfaces are drawn: walls and floors carry their light in two maps, small things at their corners, chairs
// and plants one reading each. The same shader as the showroom, with the building's own maps.
import * as THREE from 'three';
import { lightSet, patch } from '../showroom/surfaces';

export const light = lightSet();
light.uWarm.value = 0.8;

export function makeSurfaces(pictures, table, lite) {
  const made = new Map();
  const keep = (key, make) => {
    if (!made.has(key)) {
      const m = make();
      m.name = key;
      made.set(key, m);
    }
    return made.get(key);
  };
  const Glossy = lite ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial,
    coat = lite ? {} : { clearcoat: 1, clearcoatRoughness: 0.05 };
  const pictured = (name, opt) => {
    const d = table[name],
      orm = pictures[d.tex + '_orm'],
      n = pictures[d.tex + '_n'];
    const m = new THREE.MeshStandardMaterial({
      color: d.col,
      map: pictures[d.tex],
      roughness: orm ? 1 : d.rough,
      roughnessMap: orm || null,
      metalness: 0,
      normalMap: n || null,
    });
    if (n) m.normalScale.set(1, -1);
    return patch(m, opt);
  };
  return {
    all: () => [...made.values()],
    // where: map, corner, each (chairs and plants), or null for the office plates, which real lamps light
    fixed(kind, where) {
      return keep(`${where}-${kind}`, () => {
        const opt = { baked: where, from: light },
          ground = !lite && where === 'map' && /^(tile|deck|paving)$/.test(kind);
        if (table[kind]) return pictured(kind, { ...opt, mirror: ground && 'floor' });
        if (kind === 'coat') return patch(new Glossy({ vertexColors: true, ...coat }), { ...opt, palette: true });
        if (kind === 'leather')
          return patch(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.5 }), { ...opt, tint: true });
        if (kind === 'leaf')
          return patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
            ...opt,
            palette: true,
          });
        return patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { ...opt, palette: true });
      });
    },
    glow: () =>
      keep('glow', () => {
        const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
        m.onBeforeCompile = (s) => {
          s.uniforms.uGlow = light.uGlow;
          s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uGlow;')
            .replace('#include <color_fragment>', 'diffuseColor.rgb = vColor.rgb * vColor.rgb * 12.0 * uGlow;');
        };
        m.customProgramCacheKey = () => 'tower-glow';
        return m;
      }),
    glass: () =>
      keep('glass', () => {
        const m = new THREE.MeshStandardMaterial({
          color: '#b9cfcb',
          roughness: 0.04,
          transparent: true,
          opacity: 0.13,
          depthWrite: false,
          side: THREE.DoubleSide,
          envMapIntensity: 1.25,
        });
        m.userData.see = true;
        return m;
      }),
    // the leaning glass of the floor somebody is on: they see out, and anybody above sees in
    clear: () =>
      keep('clear', () => {
        const m = new THREE.MeshStandardMaterial({
          color: '#9fb4c4',
          roughness: 0.03,
          transparent: true,
          opacity: 0.1,
          depthWrite: false,
          side: THREE.DoubleSide,
          envMapIntensity: 1.1,
        });
        m.userData.see = true;
        return m;
      }),
    // the window bands of the office block: dark glass, some of it lit from inside after sunset
    pane: () =>
      keep('pane', () => {
        const m = new THREE.MeshStandardMaterial({
          color: '#0d131c',
          roughness: 0.06,
          metalness: 0.35,
          envMapIntensity: 1.1,
        });
        m.onBeforeCompile = (s) => {
          s.uniforms.uNight = light.uOut;
          s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vRoom;')
            .replace('#include <begin_vertex>', '#include <begin_vertex>\nvRoom = position;');
          s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vRoom; uniform float uNight;')
            .replace(
              '#include <emissivemap_fragment>',
              `float cell = floor((vRoom.x + vRoom.z) / 5.4), storey = floor(vRoom.y / 3.6);
              float lot = fract(sin(cell * 12.9898 + storey * 78.233) * 43758.5453);
              float up = fract((vRoom.y - 0.65 - 16.25 + 36.0) / 3.6);
              totalEmissiveRadiance += vec3(1.0, 0.76, 0.48) * step(0.58, lot) * (0.22 + 0.5 * smoothstep(0.02, 0.4, up)) * uNight * (0.5 + lot * 0.5);`,
            );
        };
        m.customProgramCacheKey = () => 'tower-pane';
        return m;
      }),
    // the leaning mirror glass. uSky = a picture of what it faces, drawn by PlaneMirror; without it the sky map does the work
    sheen: () =>
      keep('sheen', () => {
        const m = new THREE.MeshStandardMaterial({
          color: '#414a58',
          roughness: 0.045,
          metalness: 0.88,
          envMapIntensity: 1.0,
        });
        m.onBeforeCompile = (s) => {
          Object.assign(s.uniforms, sheen, { uDayS: light.uDay, uNight: light.uOut });
          s.vertexShader = s.vertexShader
            .replace('#include <common>', '#include <common>\nvarying vec3 vSh;')
            .replace(
              '#include <project_vertex>',
              '#include <project_vertex>\nvSh = (modelMatrix * vec4(transformed, 1.0)).xyz;',
            );
          s.fragmentShader = s.fragmentShader
            .replace(
              '#include <common>',
              '#include <common>\nvarying vec3 vSh; uniform sampler2D uShow; uniform mat4 uShowM; uniform float uShowK, uNight; uniform vec3 uDayS;',
            )
            .replace(
              '#include <opaque_fragment>',
              `// seen from above it mirrors lawns and paving, which the sky map knows nothing about
              vec3 down = inverseTransformDirection(reflect(-normalize(vViewPosition), normal), viewMatrix);
              outgoingLight += vec3(0.085, 0.108, 0.112) * uDayS * smoothstep(0.12, -0.35, down.y);
              // after sunset some offices are still at work: the ceiling lights show through, floor by floor
              float along = vSh.z - vSh.x * 0.6, storey = floor((vSh.y - 15.8) / 3.6);
              float room = floor(along / 6.9), lot = fract(sin(room * 41.31 + storey * 17.77) * 43758.5453);
              float up = fract((vSh.y - 15.8) / 3.6), bar = smoothstep(0.03, 0.06, fract(along / 1.73)) ;
              float lamps = 0.16 + 0.55 * smoothstep(0.35, 0.86, up) * (1.0 - smoothstep(0.9, 0.94, up));
              outgoingLight += vec3(1.0, 0.74, 0.44) * step(0.5, lot) * (0.45 + lot * 0.55) * lamps * bar * step(0.1, up) * uNight * 0.42;
              if (uShowK > 0.0 && abs(inverseTransformDirection(normal, viewMatrix).z) < 0.5) {
                vec4 q = uShowM * vec4(vSh, 1.0); vec2 at = q.xy / q.w; vec4 c = texture2D(uShow, at);
                float face = clamp(dot(normalize(vViewPosition), normal), 0.0, 1.0);
                vec3 tint = mix(vec3(0.3, 0.4, 0.62), vec3(0.85, 0.9, 0.97), pow(1.0 - face, 3.0));
                outgoingLight = mix(outgoingLight, c.rgb / max(c.a, 0.001) * tint, clamp(c.a, 0.0, 1.0) * uShowK * (1.0 - 0.45 * uNight));
              }
              #include <opaque_fragment>`,
            );
        };
        m.customProgramCacheKey = () => 'tower-sheen';
        return m;
      }),
  };
}
export const sheen = {
  uShow: { value: null },
  uShowM: { value: new THREE.Matrix4() },
  uShowK: { value: 0 },
};
