// The time of day: sun, sky, reflections, and the room lights that fade on after six in the evening.
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { useApp } from '../state/store';
import { rig, glows, insideMats, roomEnv } from './lib/materials';
import { updateRig } from './lib/sun';
import { LITE } from './lib/device';
import { levelOf, officeOf } from './explore/data';

const SKY = {
  vertexShader:
    'varying vec3 vD; void main(){ vD = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.0); gl_Position = p.xyww; }',
  fragmentShader: `
    varying vec3 vD; uniform vec3 uZ, uH, uSunC, uSun, uG; uniform float uNight, uSunK, uPower, uCloud, uAfter, uSoft;
    float h(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
    float n(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.0-2.0*f); return mix(mix(h(i), h(i+vec2(1,0)), f.x), mix(h(i+vec2(0,1)), h(i+vec2(1,1)), f.x), f.y); }
    float fbm(vec2 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 5; i++) { s += a * n(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
    void main(){
      vec3 d = normalize(vD); float y = d.y, sd = max(dot(d, uSun), 0.0);
      vec3 c = mix(uH, uZ, 1.0 - exp(-max(y, 0.0) * mix(3.4, 4.6, uAfter * 2.9)));
      c.g = max(c.g, (c.r + c.b) * 0.5); // where evening gold and blue meet the sky is grey, not violet
      // haze hides the glow right at the horizon, so sky, haze and far ground meet without a line
      float up = mix(1.0, smoothstep(0.0, 0.085, y), uSoft);
      c += uSunC * (pow(sd, 6.0) * 0.16 + pow(sd, 60.0) * 0.4) * uSunK * up;
      if (y > 0.015 && uCloud > 0.0) {
        vec2 p = d.xz / (y + 0.14) * 1.15; float k = smoothstep(0.5, 0.82, fbm(p + 3.0)) * smoothstep(0.015, 0.16, y);
        k *= 1.0 - 0.72 * clamp(uAfter * 3.0, 0.0, 1.0); vec3 lit = mix(uH * 1.1, vec3(1.0), 0.55 * (1.0 - uNight)) * mix(1.0, 0.14, uNight) + uSunC * pow(sd, 5.0) * 0.45 * uSunK; c = mix(c, lit, k * 0.72 * uCloud);
      }
      vec2 h1 = normalize(d.xz + 1e-5), h2 = normalize(uSun.xz + 1e-5);
      c += vec3(1.0, 0.58, 0.3) * pow(max(dot(h1, h2) * 0.5 + 0.5, 0.0), 5.0) * exp(-max(y, 0.0) * 6.0) * uAfter * up;
      c += uSunC * smoothstep(0.99955, 0.99985, sd) * 14.0 * uSunK * step(0.0, y + 0.02) * up;
      if (y < 0.0) c = mix(uH, uG, smoothstep(-0.1 * uSoft, -0.09 - 0.41 * uSoft, y));
      gl_FragColor = vec4(c * uPower, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
// three's ACES curve, for one colour
const IN = new THREE.Matrix3(0.59719, 0.35458, 0.04823, 0.076, 0.90834, 0.01566, 0.0284, 0.13383, 0.83777),
  OUT = new THREE.Matrix3(1.60475, -0.53108, -0.07367, -0.10208, 1.10813, -0.00605, -0.00327, -0.07276, 1.07602),
  tone = new THREE.Vector3();
function filmic(c, exposure) {
  const fit = (v) => (v * (v + 0.0245786) - 0.000090537) / (v * (0.983729 * v + 0.432951) + 0.238081);
  tone
    .setFromColor(c)
    .multiplyScalar(exposure / 0.6)
    .applyMatrix3(IN);
  tone.set(fit(tone.x), fit(tone.y), fit(tone.z)).applyMatrix3(OUT);
  c.setRGB(...tone.toArray().map((v) => THREE.MathUtils.clamp(v, 0, 1)));
}
const skyMat = () =>
  new THREE.ShaderMaterial({
    ...SKY,
    side: THREE.BackSide,
    depthWrite: false,
    depthTest: true,
    uniforms: {
      uZ: { value: new THREE.Color() },
      uH: { value: new THREE.Color() },
      uSunC: { value: new THREE.Color() },
      uSun: { value: new THREE.Vector3() },
      uG: { value: new THREE.Color('#8a7a63') },
      uNight: { value: 0 },
      uSunK: { value: 1 },
      uPower: { value: 1 },
      uCloud: { value: 1 },
      uAfter: { value: 0 },
      uSoft: { value: 1 }, // 0 for the copy used in reflections
    },
  });

// what each interior bounces back into the room
const BOUNCE = {
  minimal: {
    wall: new THREE.Color('#f3f1ed'),
    floor: new THREE.Color('#dad8d4'),
    ceil: new THREE.Color('#f7f6f3'),
    tint: new THREE.Color('#ffe6c8'),
    accent: new THREE.Color('#ffe6c8'),
    k: 1.04,
    exp: 1.08,
    lamp: 1,
    idle: 0,
  },
  warm: {
    wall: new THREE.Color('#e2cfb2'),
    floor: new THREE.Color('#b08a62'),
    ceil: new THREE.Color('#f3e6d2'),
    tint: new THREE.Color('#ffc98c'),
    accent: new THREE.Color('#ffb768'),
    k: 1.04,
    exp: 1.08,
    lamp: 0.95,
    idle: 0.15,
  },
  dark: {
    wall: new THREE.Color('#6a6c72'),
    floor: new THREE.Color('#62493a'),
    ceil: new THREE.Color('#4b4c52'),
    tint: new THREE.Color('#ffd9b8'),
    accent: new THREE.Color('#ff3426'),
    k: 1.5,
    exp: 1.62,
    lamp: 0.95,
    idle: 0.45,
  },
};
const mixNow = {
  wall: BOUNCE.minimal.wall.clone(),
  floor: BOUNCE.minimal.floor.clone(),
  ceil: BOUNCE.minimal.ceil.clone(),
  tint: BOUNCE.minimal.tint.clone(),
  accent: BOUNCE.minimal.accent.clone(),
  k: 1.04,
  exp: 1.08,
  lamp: 1,
  idle: 0,
};

// a tiny room rendered into a reflection map: it stands in for the light bouncing around an office
function roomProbe() {
  const s = new THREE.Scene(),
    face = () => new THREE.MeshBasicMaterial({ side: THREE.BackSide }),
    m = { px: face(), nx: face(), py: face(), ny: face(), pz: face(), nz: face() };
  s.add(new THREE.Mesh(new THREE.BoxGeometry(9, 3, 9), [m.px, m.nx, m.py, m.ny, m.pz, m.nz]));
  const win = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    lamp = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }),
    w = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.9), win);
  w.position.set(0, 0.2, 4.4);
  const pivot = new THREE.Group();
  pivot.add(w);
  s.add(pivot);
  for (const x of [-2.6, 0, 2.6])
    for (const z of [-2, 1.4]) {
      const l = new THREE.Mesh(new THREE.PlaneGeometry(0.9, 0.5).rotateX(Math.PI / 2), lamp);
      l.position.set(x, 1.46, z);
      s.add(l);
    }
  return { s, m, win, lamp, pivot };
}

export default function LightingRig() {
  const { gl, scene } = useThree(),
    sun = useRef(),
    target = useRef(),
    spot = useRef(),
    spotT = useRef(),
    dots = useRef([]),
    sky = useMemo(skyMat, []);
  const kit = useMemo(() => {
    const p = new THREE.PMREMGenerator(gl),
      p2 = new THREE.PMREMGenerator(gl),
      probe = roomProbe(),
      out = new THREE.Scene(),
      m = skyMat();
    m.uniforms.uCloud.value = 0.5;
    m.uniforms.uSoft.value = 0;
    const dome = new THREE.Mesh(new THREE.SphereGeometry(40, 32, 20), m);
    dome.frustumCulled = false;
    out.add(dome);
    return { p, p2, probe, out, m, last: -1, sky: null, room: null };
  }, [gl]);

  useEffect(() => {
    gl.shadowMap.autoUpdate = false;
    sun.current.target = target.current;
    spot.current.target = spotT.current;
    scene.fog = new THREE.Fog('#d5e2ee', 170, 900);
    updateRig(useApp.getState().hours);
    rig.dirtyEnv = rig.dirtyShadow = true;
  }, [gl, scene]);

  useFrame((state, delta) => {
    const dt = Math.min(delta, 0.05),
      S = useApp.getState(),
      c = S.contract;
    if (!c) return;
    // glide to the chosen time, so a tap on the slider or a key press never jumps
    const h =
      Math.abs(S.hours - rig.hours) < 0.002
        ? S.hours
        : THREE.MathUtils.lerp(rig.hours, S.hours, 1 - Math.exp(-dt * 13));
    if (h !== rig.hours || kit.last < 0) {
      updateRig(h);
      rig.dirtyEnv = rig.dirtyShadow = true;
    }
    const B = BOUNCE[S.theme],
      a = 1 - Math.exp(-dt * 5);
    let moved =
      Math.abs(mixNow.k - B.k) +
        Math.abs(mixNow.wall.r - B.wall.r) +
        Math.abs(mixNow.floor.r - B.floor.r) +
        Math.abs(mixNow.accent.g - B.accent.g) >
      0.004;
    for (const q of ['wall', 'floor', 'ceil', 'tint', 'accent']) mixNow[q].lerp(B[q], a);
    for (const q of ['k', 'exp', 'lamp', 'idle']) mixNow[q] += (B[q] - mixNow[q]) * a;
    const cam3 = state.camera.position,
      inTo = S.mode === 'inside' || S.mode === 'bike' ? 1 : 0,
      was = rig.inside;
    rig.inside += (inTo - rig.inside) * (1 - Math.exp(-dt * 6));
    if (Math.abs(rig.inside - inTo) < 0.002) rig.inside = inTo;
    if (was !== rig.inside) moved = true;
    if (moved) rig.dirtyEnv = true;

    // sky, haze, sun. The plain picture on phones comes out lighter, so its night sky starts darker
    const plain = gl.toneMapping === THREE.ACESFilmicToneMapping,
      air = (0.62 + rig.ambient * 0.42) * (plain ? 1 - 0.5 * rig.night : 1);
    for (const m of [sky, kit.m]) {
      const u = m.uniforms;
      u.uZ.value.copy(rig.zenith);
      if (m === kit.m) {
        // the light falling from the evening sky is balanced towards grey, as a camera does, so stone does not turn blue
        const g = 0.2126 * rig.zenith.r + 0.7152 * rig.zenith.g + 0.0722 * rig.zenith.b;
        u.uZ.value.lerp(C.setRGB(g, g, g), 0.42 * THREE.MathUtils.smoothstep(rig.hours, 17.6, 19));
      }
      u.uH.value.copy(m === sky ? rig.seen : rig.horizon);
      u.uSunC.value.copy(rig.sunColor);
      u.uSun.value.copy(rig.trueSun);
      u.uNight.value = rig.night;
      u.uAfter.value =
        0.34 *
        THREE.MathUtils.smoothstep(rig.elevation, -11, -1) *
        (1 - THREE.MathUtils.smoothstep(rig.elevation, 3, 14));
      u.uSunK.value = THREE.MathUtils.smoothstep(rig.elevation, -3, 4);
      u.uPower.value = m === sky ? air : 0.62 + rig.ambient * 0.42;
      u.uG.value.set('#8a7a63').multiplyScalar(0.12 + rig.ambient * 0.75);
    }
    sky.uniforms.uCloud.value = 1;
    kit.m.uniforms.uCloud.value = 0.5;
    scene.fog.color.copy(rig.seen).multiplyScalar(air);
    // without effects the haze is mixed in after the tone curve, so it needs that curve itself to meet the sky without a line
    if (plain) filmic(scene.fog.color, gl.toneMappingExposure);
    // shadows: the whole building, the open floor, or the ground round a visitor
    const L = sun.current,
      V = (S.place && c.places[S.place]) || null,
      near = rig.inside > 0.5,
      lv = S.level && levelOf(S.level);
    const R = near ? (LITE ? 20 : 26) : lv ? 50 : 62;
    F.set(near ? cam3.x : lv ? 3 : 3, near ? cam3.y - 1 : lv ? lv.y : 13, near ? cam3.z : lv ? -36 : -34);
    if (near && F.distanceTo(target.current.position) < 7) F.copy(target.current.position);
    if (!F.equals(target.current.position)) {
      target.current.position.copy(F);
      target.current.updateMatrixWorld();
      rig.dirtyShadow = true;
    }
    L.position.copy(F).addScaledVector(rig.sunDir, 110);
    L.color.copy(rig.sunColor);
    L.intensity = rig.sunPower * rig.dim;
    const cam = L.shadow.camera;
    if (cam.right !== R) {
      cam.left = cam.bottom = -R;
      cam.right = cam.top = R;
      cam.near = 5;
      cam.far = 260;
      cam.updateProjectionMatrix();
      L.shadow.normalBias = near ? 0.035 : 0.09;
      rig.dirtyShadow = true;
    }

    // lamps that move with the visitor: over the motorcycles, or in the office suite they stand in
    const lampsOn = rig.lamps,
      on = Math.max(lampsOn, mixNow.idle),
      P = dots.current,
      put = (i, x, y, z, k, col, d) => {
        const l = P[i];
        if (!l) return;
        l.position.set(x, y, z);
        l.intensity = k;
        l.color.copy(col);
        l.distance = d;
      };
    const office = officeOf(S.level);
    if (office) {
      if (near && V?.suite) {
        const { at } = V,
          y = V.floorY + 2.25,
          k = 9 * mixNow.lamp * Math.sqrt(V.W / 9);
        const q = (i, u, v, h, power, col, d) => put(i, ...at(u * V.W, h ?? y, v * V.D), power, col, d);
        q(0, 0.27, 0.5, null, k * on, mixNow.tint, 11);
        q(1, 0.74, 0.32, null, k * on, mixNow.tint, 11);
        q(2, 0.78, 0.72, null, k * 0.8 * on, mixNow.tint, 8);
        q(3, 0.8, 0.3, V.floorY + 1.5, S.theme === 'dark' ? 1.4 + on * 3.2 : on * 1.5, mixNow.accent, 6);
        spot.current.position.set(...at(V.W * 0.5, V.floorY + 2.95, V.D * 0.46));
        spotT.current.position.set(...at(V.W * 0.5, V.floorY, V.D * 0.5));
        spotT.current.updateMatrixWorld();
        spot.current.color.copy(mixNow.tint);
        spot.current.intensity = 26 * on * mixNow.lamp;
        put(4, V.hall[0], y, V.hall[1], 3.2 + on * 1.6, warm, 9);
        P[5].intensity = 0;
      } else {
        const key = `${office}${near ? S.place : ''}`;
        if (kit.lampKey !== key) {
          kit.lampKey = key;
          kit.lamps = c.lamps(office, near ? S.place : null);
        }
        const list = kit.lamps;
        for (let i = 0; i < 6; i++) {
          const q = list[i];
          if (q) put(i, q[0], q[1], q[2], q[3] * Math.max(0.35, on), mixNow.tint, q[4]);
          else P[i].intensity = 0;
        }
        spot.current.intensity = 0;
      }
    } else {
      const bikes = S.hall === 'ready' && (S.level === 'g' || S.mode === 'building');
      for (let i = 0; i < 6; i++) {
        const q = BIKE_LAMPS[i];
        if (bikes) put(i, q[0], q[1], q[2], 34 * (0.55 + lampsOn * 0.45), soft, 7);
        else P[i].intensity = 0;
      }
      spot.current.intensity = 0;
    }
    for (const g of glows) {
      const v = g.day + (g.night - g.day) * lampsOn;
      if (g.base)
        g.m.color
          .copy(g.base)
          .lerp(white, rig.glowK < 1 ? 0.45 : 0)
          .multiplyScalar(v * rig.glowK);
      else g.m.emissiveIntensity = v;
    }

    // reflections: redrawn only while something changes, at most ten times a second
    const t = state.clock.elapsedTime;
    if (rig.dirtyEnv && t - kit.last > (LITE ? 0.16 : 0.1)) {
      bake(kit, gl, scene);
      kit.last = t;
      rig.dirtyEnv = false;
    }
    if (rig.dirtyShadow) {
      gl.shadowMap.needsUpdate = true;
      rig.dirtyShadow = false;
    }
    // eyes get used to the light: wide open in the parking by day, half shut on a sunny lawn
    const outside = 0.9 + rig.night * 0.62 + (1 - Math.min(1, rig.ambient)) * 0.5,
      room = V?.suite ? mixNow.exp * (1 + rig.night * 0.12) : V ? (V.eye ?? 1.02) * (1 + rig.night * 0.06) : 1,
      want = THREE.MathUtils.lerp(outside, V && !V.eye && !V.suite && V.open ? outside : room, rig.inside);
    gl.toneMappingExposure += (want - gl.toneMappingExposure) * (1 - Math.exp(-dt * 5));
  });

  return (
    <>
      <mesh frustumCulled={false} renderOrder={-10} material={sky}>
        <sphereGeometry args={[60, 48, 32]} />
      </mesh>
      <directionalLight
        ref={sun}
        castShadow
        shadow-mapSize={LITE ? [2048, 2048] : [4096, 4096]}
        shadow-bias={-0.0002}
      />
      <object3D ref={target} />
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <pointLight key={i} ref={(o) => (dots.current[i] = o)} intensity={0} decay={2} />
      ))}
      <spotLight
        ref={spot}
        intensity={0}
        angle={1.25}
        penumbra={1}
        decay={2}
        distance={14}
        castShadow={!LITE}
        shadow-mapSize={[1024, 1024]}
        shadow-bias={-0.0006}
        shadow-normalBias={0.02}
        shadow-radius={5}
      />
      <object3D ref={spotT} />
    </>
  );
}
// over the motorcycles of the showroom
const BIKE_LAMPS = [
  [-3.0, 5.66, -9.4],
  [-3.9, 5.66, -4.2],
  [0.9, 5.66, -5.8],
  [0.9, 5.66, -10.6],
  [-6.4, 5.66, -8.0],
  [-9.2, 5.66, -14.8],
];
const F = new THREE.Vector3(),
  warm = new THREE.Color('#ffe3bf'),
  soft = new THREE.Color('#fff4e8'),
  C = new THREE.Color();

function bake(kit, gl, scene) {
  const old = [kit.sky, kit.room],
    day = rig.ambient * rig.dim ** 0.25,
    on = rig.lamps,
    p = kit.probe,
    M = mixNow,
    open = 1 - rig.inside;
  kit.sky = kit.p.fromScene(kit.out, 0, 0.1, 100, { size: LITE ? 64 : 128 });
  const set = (m, col, d, l) => {
    m.color
      .copy(col)
      .multiply(C.copy(rig.horizon).lerp(white, 0.72))
      .multiplyScalar(d * day * M.k);
    m.color.add(
      C.copy(col)
        .multiply(M.tint)
        .multiplyScalar(l * on * M.lamp),
    );
  };
  for (const w of ['px', 'nx', 'pz', 'nz']) set(p.m[w], M.wall, 0.6, 0.42);
  set(p.m.ny, M.floor, 0.56, 0.36);
  set(p.m.py, M.ceil, 0.74, 0.46);
  p.m.py.color.lerp(
    C.copy(rig.zenith)
      .lerp(rig.horizon, 0.6)
      .multiplyScalar(1.15 * day + 0.05),
    open,
  ); // no ceiling in the cut-away view
  p.win.color
    .copy(rig.horizon)
    .lerp(rig.zenith, 0.3)
    .multiplyScalar(day * 2.3 * (1 - open * 0.5));
  p.lamp.color.copy(M.tint).multiplyScalar(on * 2.6 * M.lamp * (1 - open));
  p.pivot.rotation.y = Math.PI / 2; // the suites all look towards +x
  kit.room = kit.p2.fromScene(p.s, 0, 0.05, 30, { size: 64 });
  scene.environment = kit.sky.texture;
  scene.environmentIntensity = 0.95;
  roomEnv.map = kit.room.texture;
  for (const m of insideMats) m.envMap = kit.room.texture;
  old.forEach((t) => t?.dispose());
}
const white = new THREE.Color('#ffffff');
