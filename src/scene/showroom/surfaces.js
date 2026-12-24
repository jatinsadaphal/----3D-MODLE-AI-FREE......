// How the showroom's surfaces are drawn. Its light was worked out beforehand (blender/bake.py): walls, floor and furniture carry
// it in two light maps, smaller things at every corner, so nothing here needs real lamps. The motorcycles are lit by a picture
// of the hall itself plus a few lamps over the aisle.
import * as THREE from 'three';

// one set of maps and strengths for each thing that was lit on its own: the showroom, the building round it
export const lightSet = () => ({
  uLampMap: { value: null },
  uDayMap: { value: null },
  uTop: { value: new THREE.Vector4(1, 1, 1, 1) }, // brightest value kept: lamp map, day map, lamp at corners, day at corners
  uLamp: { value: 1 },
  uWarm: { value: 0.72 }, // how much of the lamps' colour is kept: eyes and cameras get used to warm light
  uDay: { value: new THREE.Color(0, 0, 0) },
  uGlow: { value: 1 },
  uBoxMin: { value: new THREE.Vector3() },
  uBoxMax: { value: new THREE.Vector3() },
  uProbe: { value: new THREE.Vector3() },
  uMirror: { value: null },
  uMirrorM: { value: new THREE.Matrix4() },
  uMirrorK: { value: 0 }, // 1 while the floor mirrors the hall
  uTopK: { value: 0 }, // 1 while the stand under a motorcycle does
  uCut: { value: 1e5 }, // nothing is drawn above this height
  uOut: { value: 1 }, // lamps under the open sky go off by day; those indoors stay on
});
export const light = lightSet();

const begin = THREE.ShaderChunk.lights_fragment_begin
  .replace(/NUM_POINT_LIGHTS/g, '0')
  .replace(/NUM_SPOT_LIGHTS/g, '0')
  .replace(/NUM_SPOT_LIGHT_SHADOWS/g, '0');

// rays bounce inside the real hall, not in a picture infinitely far away
const boxed = THREE.ShaderChunk.envmap_physical_pars_fragment
  .replace(
    'vec3 getIBLRadiance(',
    'vec3 hallRay(vec3 r) {\n vec3 a = (uBoxMax - vWp) / r, b = (uBoxMin - vWp) / r, f = max(a, b);\n return vWp + r * min(min(f.x, f.y), f.z) - uProbe;\n}\nvec3 getIBLRadiance(',
  )
  .replace(
    'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',
    'reflectVec = normalize(hallRay(inverseTransformDirection( reflectVec, viewMatrix )));',
  );

const BAKED = {
  map: `vec3 bl = texture2D(uLampMap, vLm).rgb; float bd = texture2D(uDayMap, vLm).r;
    vec3 baked = lampOf(bl * bl) * uTop.x * uLamp * away(bd * bd * uTop.y) + bd * bd * uTop.y * uDay;`,
  corner: `float bd = vCorner.a * vCorner.a * uTop.w;
    vec3 baked = lampOf(vCorner.rgb * vCorner.rgb) * uTop.z * uLamp * away(bd) + bd * uDay;`,
  // one reading for the whole chair or plant, a little brighter on what faces up
  each: `float lift = 0.72 + 0.4 * inverseTransformDirection(normal, viewMatrix).y;
    vec3 baked = (lampOf(vCorner.rgb) * uLamp * away(vCorner.a) + vCorner.a * uDay) * lift;`,
};

// palette = colour at the corners, roughness and metal in the first texture layer; share = open-sky share in the colour's alpha
export function patch(
  m,
  { palette = false, tint = false, share = false, baked = null, box = false, mirror = false, from = light } = {},
) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, from);
    s.vertexShader = s.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWp; varying vec2 vMr;
        ${baked === 'map' ? 'attribute vec2 uv1; varying vec2 vLm;' : ''}
        ${baked === 'corner' ? 'attribute vec4 color_1; varying vec4 vCorner;' : ''}
        ${baked === 'each' ? 'attribute vec4 aLight; varying vec4 vCorner;' : ''}`,
      )
      .replace(
        '#include <project_vertex>',
        `#include <project_vertex>
        vec4 wpA = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wpA = instanceMatrix * wpA;
        #endif
        vWp = (modelMatrix * wpA).xyz; vMr = uv;
        ${baked === 'map' ? 'vLm = uv1;' : ''} ${baked === 'corner' ? 'vCorner = color_1;' : ''} ${baked === 'each' ? 'vCorner = aLight;' : ''}`,
      );
    let f = s.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vWp; varying vec2 vMr;
        ${baked === 'map' ? 'varying vec2 vLm;' : ''} ${baked === 'corner' || baked === 'each' ? 'varying vec4 vCorner;' : ''}
        uniform sampler2D uLampMap, uDayMap, uMirror; uniform vec4 uTop; uniform float uLamp, uMirrorK, uTopK, uWarm, uOut, uCut;
        uniform vec3 uDay, uBoxMin, uBoxMax, uProbe; uniform mat4 uMirrorM;
        vec3 lampOf(vec3 c) { return mix(vec3(dot(c, vec3(0.35, 0.5, 0.15))), c, uWarm); }
        float away(float sky) { return mix(1.0, uOut, smoothstep(0.1, 0.42, sky)); }`,
      )
      .replace('#include <clipping_planes_fragment>', 'if (vWp.y > uCut) discard;\n#include <clipping_planes_fragment>')
      .replace(
        '#include <color_fragment>',
        palette || tint
          ? `diffuseColor.rgb *= vColor.rgb * vColor.rgb${share ? ' * vColor.a' : ''};`
          : share
            ? 'diffuseColor.rgb *= vColor.a;'
            : '',
      );
    if (palette)
      f = f
        .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vMr.x;')
        .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = 1.0 - vMr.y;');
    if (box) f = f.replace('#include <envmap_physical_pars_fragment>', boxed);
    if (baked)
      f = f
        .replace(
          '#include <lights_fragment_end>',
          '#include <lights_fragment_end>\n reflectedLight.directSpecular = min(reflectedLight.directSpecular * 0.3, vec3(0.9));',
        )
        .replace('#include <lights_fragment_begin>', begin)
        .replace(
          '#include <lights_fragment_maps>',
          `${BAKED[baked]}
        #if defined( RE_IndirectDiffuse )
          irradiance += baked * PI;
        #endif
        #if defined( USE_ENVMAP ) && defined( RE_IndirectSpecular )
          float open = clamp(dot(baked, vec3(0.3, 0.5, 0.2)) * 1.5 + 0.16, 0.0, 1.0);
          vec3 seen = min(getIBLRadiance(geometryViewDir, geometryNormal, material.roughness), vec3(2.2)); // a lamp seen in polished steel, not a flare
          ${
            mirror
              ? `vec4 mp = uMirrorM * vec4(vWp, 1.0); vec2 mu = mp.xy / mp.w;
          float lod = material.roughness * 9.0, mk = ${mirror === 'floor' ? 'uMirrorK' : 'uTopK'} * step(0.9, inverseTransformDirection(geometryNormal, viewMatrix).y);
          vec4 mc = textureLod(uMirror, mu, lod) * 0.5 + (textureLod(uMirror, mu + vec2(0.004, 0.002), lod) + textureLod(uMirror, mu - vec2(0.004, 0.002), lod)) * 0.25;
          seen = mix(seen, mc.rgb / max(mc.a, 0.001), clamp(mc.a, 0.0, 1.0) * mk); open = mix(open, 1.0, 0.6 * mk);`
              : ''
          }
          radiance += seen * open;
          #ifdef USE_CLEARCOAT
            clearcoatRadiance += getIBLRadiance(geometryViewDir, geometryClearcoatNormal, material.clearcoatRoughness) * open;
          #endif
        #endif`,
        );
    else if (share)
      // small lamps on chrome make points brighter than any screen; keep them to a sparkle
      f = f.replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
        reflectedLight.directSpecular = min(reflectedLight.directSpecular, vec3(1.6));
        #ifdef USE_CLEARCOAT
          clearcoatSpecularDirect = min(clearcoatSpecularDirect, vec3(1.6));
        #endif`,
      );
    if (share && !baked)
      f = f.replace(
        '#include <lights_fragment_maps>',
        THREE.ShaderChunk.lights_fragment_maps
          .replace('material.roughness );\n\n\t#endif', 'material.roughness ) * mix(1.0, vColor.a, 0.8);\n\n\t#endif')
          .replace('material.clearcoatRoughness );', 'material.clearcoatRoughness ) * mix(1.0, vColor.a, 0.75);'),
      );
    s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `room-${palette}-${tint}-${share}-${baked}-${box}-${mirror}`;
  return m;
}

// the same cut for the plain materials
const cut = (s) => {
  s.uniforms.uCut = light.uCut;
  s.vertexShader = s.vertexShader
    .replace('#include <common>', '#include <common>\nvarying float vHigh;')
    .replace(
      '#include <project_vertex>',
      '#include <project_vertex>\nvHigh = (modelMatrix * vec4(transformed, 1.0)).y;',
    );
  s.fragmentShader = s.fragmentShader
    .replace('#include <common>', '#include <common>\nvarying float vHigh; uniform float uCut;')
    .replace('#include <clipping_planes_fragment>', 'if (vHigh > uCut) discard;\n#include <clipping_planes_fragment>');
};

// pictures: name to texture; table: the same list Blender used
export function makeSurfaces(pictures, table, lite) {
  const made = new Map(),
    all = [];
  const Glossy = lite ? THREE.MeshStandardMaterial : THREE.MeshPhysicalMaterial;
  const keep = (key, make) => {
    if (!made.has(key)) {
      const m = make();
      m.name = key;
      made.set(key, m);
      if (m.isMeshStandardMaterial) all.push(m);
    }
    return made.get(key);
  };
  const coat = lite ? {} : { clearcoat: 1, clearcoatRoughness: 0.05 };
  const lin = (hex) => new THREE.Color(hex);

  // something with a picture
  const pictured = (name, opt, extra = {}) => {
    const d = table[name],
      t = d.tex,
      orm = pictures[t + '_orm'],
      n = pictures[t + '_n'],
      Kind = d.coat && !lite ? THREE.MeshPhysicalMaterial : THREE.MeshStandardMaterial;
    const m = new Kind({
      color: lin(d.col),
      map: pictures[t] || null,
      roughness: orm ? 1 : d.rough,
      metalness: d.metal,
      roughnessMap: orm || null,
      metalnessMap: orm && d.metal === 1 ? orm : null,
      normalMap: n || null,
      ...(d.coat ? coat : {}),
      ...extra,
    });
    if (n) m.normalScale.set(1, -1);
    return patch(m, opt);
  };

  return {
    all,
    // walls, floor, furniture (where = 'map') and loose things (where = 'corner')
    fixed(kind, where) {
      return keep(`${where}-${kind}`, () => {
        const opt = { baked: where, box: where === 'map' };
        if (kind === 'solid')
          return patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { ...opt, palette: true });
        if (kind === 'tops')
          return patch(new THREE.MeshStandardMaterial({ vertexColors: true }), {
            ...opt,
            palette: true,
            mirror: where === 'map' && !lite && 'tops',
          });
        if (kind === 'coat') return patch(new Glossy({ vertexColors: true, ...coat }), { ...opt, palette: true });
        if (kind === 'leather')
          return patch(
            new THREE.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.47,
              normalMap: pictures.leather_n,
              normalScale: new THREE.Vector2(0.8, -0.8),
            }),
            { ...opt, tint: true },
          );
        if (kind === 'leaf')
          return patch(new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide }), {
            ...opt,
            palette: true,
          });
        if (kind.startsWith('screen'))
          return new THREE.MeshBasicMaterial({ map: pictures[kind], color: lin('#ffffff').multiplyScalar(0.9) });
        if (kind === 'plaque')
          return pictured(kind, opt, {
            emissive: lin('#ffffff'),
            emissiveMap: pictures[kind],
            emissiveIntensity: 0.25,
          });
        return pictured(kind, { ...opt, mirror: kind === 'floor' && !lite && 'floor' });
      });
    },
    glow: () =>
      keep('glow', () => {
        const m = new THREE.MeshBasicMaterial({ vertexColors: true, fog: false });
        m.onBeforeCompile = (s) => {
          s.uniforms.uGlow = light.uGlow;
          cut(s);
          s.fragmentShader = s.fragmentShader
            .replace('#include <common>', '#include <common>\nuniform float uGlow;')
            .replace('#include <color_fragment>', 'diffuseColor.rgb = vColor.rgb * vColor.rgb * 12.0 * uGlow;');
        };
        m.customProgramCacheKey = () => 'room-glow';
        return m;
      }),
    glass: (kind) =>
      keep('glass-' + kind, () => {
        const m = new THREE.MeshStandardMaterial({
          color: kind === 'smoke' ? '#2a2d31' : '#dfe9e6',
          roughness: 0.03,
          transparent: true,
          opacity: kind === 'smoke' ? 0.42 : kind === 'lens' ? 0.14 : 0.09,
          depthWrite: false,
          side: kind === 'lens' ? THREE.FrontSide : THREE.DoubleSide,
        });
        m.userData.see = true;
        return m;
      }),
    // the motorcycles
    moto(kind, model, paint) {
      const m = this.motoOf(kind, model, paint);
      m.envMapIntensity = 1.7;
      return m;
    },
    motoOf(kind, model, paint) {
      const alt = paint === 'b' ? '_b' : '';
      const pic = kind.endsWith('_tank') || kind.endsWith('_panel') ? (table[kind + alt] ? kind + alt : kind) : null;
      if (pic) return keep('moto-' + pic, () => pictured(pic, { share: true }, { vertexColors: true }));
      if (kind === 'tyre' || kind === 'gauge')
        return keep('moto-' + kind, () =>
          pictured(
            kind,
            { share: true },
            {
              vertexColors: true,
              ...(kind === 'gauge'
                ? { emissive: lin('#ffffff'), emissiveMap: pictures.gauge, emissiveIntensity: 0.5 }
                : {}),
            },
          ),
        );
      if (kind === 'paint' || kind === 'guard') {
        const n = kind === 'guard' ? 'classic_guard' : `${model}_a`,
          d = table[n + alt] || table[n];
        return keep(`moto-${n}${alt}`, () =>
          patch(
            new (d.coat ? Glossy : THREE.MeshStandardMaterial)({
              color: lin(d.col),
              roughness: d.rough,
              metalness: d.metal,
              vertexColors: true,
              ...(d.coat ? coat : {}),
            }),
            { share: true },
          ),
        );
      }
      if (kind === 'leather')
        return keep('moto-leather', () =>
          patch(
            new THREE.MeshStandardMaterial({
              vertexColors: true,
              roughness: 0.5,
              normalMap: pictures.leather_n,
              normalScale: new THREE.Vector2(0.7, -0.7),
            }),
            { tint: true, share: true },
          ),
        );
      if (kind === 'coat')
        return keep('moto-coat', () =>
          patch(new Glossy({ vertexColors: true, ...coat }), { palette: true, share: true }),
        );
      return keep('moto-solid', () =>
        patch(new THREE.MeshStandardMaterial({ vertexColors: true }), { palette: true, share: true }),
      );
    },
  };
}
