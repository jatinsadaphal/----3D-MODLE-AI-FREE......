// Fetches the showroom when somebody wants to see it, and puts it together. Computers get the full version; phones get lighter
// models and half-size light maps.
import * as THREE from 'three';
import plan from './plan.json';
import table from './materials.json';
import { assets, kindOf } from '../lib/assets';
import { FLOOR, HALL } from './info';
import { light, makeSurfaces } from './surfaces';

const AT = '/models/showroom/';

// one motorcycle: its parts share geometry with every other of the same model
export function dressBike(scene, surfaces, model, paint) {
  const g = new THREE.Group();
  scene.traverse((o) => {
    if (!o.isMesh) return;
    const kind = kindOf(o);
    const m = new THREE.Mesh(
      o.geometry,
      kind === 'glow'
        ? surfaces.glow()
        : kind === 'glass' || kind === 'smoke'
          ? surfaces.glass(kind === 'smoke' ? 'smoke' : 'lens')
          : surfaces.moto(kind, model, paint),
    );
    m.name = kind;
    if (kind === 'glass' || kind === 'smoke') m.renderOrder = 4;
    g.add(m);
  });
  return g;
}
export const closeUp = (id, lite) => assets(AT, plan.files).model(`${id}${lite ? '-mid' : ''}.glb`);

// up = how far the whole building is raised, only while filming the tour
export async function loadShowroom({ gl, lite, onProgress, up = 0 }) {
  const models = [...new Set(plan.bikes.map((b) => b.model))],
    tail = lite ? '-lite' : '-mid',
    half = lite ? '-lite' : '',
    aniso = Math.min(lite ? 2 : 8, gl.capabilities.getMaxAnisotropy());
  const names = new Set(),
    maps = [];
  for (const d of Object.values(table)) if (d.tex) names.add(d.tex);
  for (const n of names)
    for (const t of ['', '_orm', '_n']) if (plan.files[`${n}${t}.webp`]) maps.push([n + t, t === '' && n !== 'x']);
  const { model, picture } = assets(AT, plan.files, onProgress);
  const pictures = {};
  const [hall, props, lamp, day, probeLamp, probeDay, ...rest] = await Promise.all([
    model('hall.glb'),
    model(`props${half}.glb`),
    picture(`lamp${half}`, { srgb: false, repeat: false, aniso: 2 }),
    picture(`day${half}`, { srgb: false, repeat: false }),
    picture('probe-lamp', { srgb: false, flat: true }),
    picture('probe-day', { srgb: false, flat: true }),
    ...models.map((m) => model(`${m}${tail}.glb`)),
    ...maps.map(async ([n, srgb]) => {
      const once = /^(print|screen|plaque|gauge|rug)|_tank|_panel/.test(n);
      pictures[n] = await picture(n, { srgb, repeat: !once, aniso });
    }),
  ]);

  light.uLampMap.value = lamp;
  light.uDayMap.value = day;
  light.uTop.value.set(plan.light.lamp, plan.light.day, plan.light.cornerLamp, plan.light.cornerDay);
  light.uBoxMin.value.set(HALL.x0, FLOOR + up, HALL.z0);
  light.uBoxMax.value.set(HALL.x1, FLOOR + up + HALL.h, HALL.z1 + 0.1);
  light.uProbe.value.set(-1, FLOOR + up + 1.35, -9.4);

  const surfaces = makeSurfaces(pictures, table, lite),
    root = new THREE.Group();
  root.name = 'Showroom';
  for (const [src, where] of [
    [hall, 'map'],
    [props, 'corner'],
  ])
    for (const o of [...src.children]) {
      o.traverse((m) => {
        if (!m.isMesh) return;
        const kind = kindOf(m);
        if (kind === 'glow') m.material = surfaces.glow();
        else if (kind === 'glass') {
          m.material = surfaces.glass('room');
          m.renderOrder = 3;
        } else m.material = surfaces.fixed(kind, where);
        m.userData.loose = where === 'corner';
        m.userData.floor = kind === 'floor' || kind === 'rug' || kind === 'tops';
        m.castShadow = where === 'map' && kind !== 'glow' && kind !== 'glass' && kind !== 'floor';
        m.receiveShadow = kind !== 'glow' && kind !== 'glass' && !kind.startsWith('screen');
      });
      root.add(o);
    }
  const bikes = {};
  plan.bikes.forEach((b) => {
    const g = dressBike(rest[models.indexOf(b.model)], surfaces, b.model, b.paint);
    g.position.set(b.x, FLOOR + b.y, b.z);
    g.rotation.y = b.ry;
    g.name = 'Bike_' + b.id;
    g.traverse((m) => {
      if (m.isMesh) m.receiveShadow = m.castShadow = !m.material.transparent && !m.material.isMeshBasicMaterial;
    });
    root.add(g);
    bikes[b.id] = { ...b, group: g, far: g.children.slice() };
  });
  root.updateMatrixWorld(true);
  return { root, bikes, surfaces, probes: { lamp: probeLamp, day: probeDay }, lamp, day, pictures };
}
