// Fetches the building and puts it together: one group for each module, so a level can open; furniture and plants as copies.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import data from '../building/data.json';
import { assets, kindOf } from '../lib/assets';
import { insideMat } from '../lib/materials';
import { light, makeSurfaces } from './surfaces';

const AT = '/models/building/';
const M4 = new THREE.Matrix4(),
  Q = new THREE.Quaternion(),
  UP = new THREE.Vector3(0, 1, 0),
  P = new THREE.Vector3(),
  SC = new THREE.Vector3();

// the underside of a floor plate, seen when it lifts off: bare concrete instead of a white ceiling
function raw(g) {
  const n = g.attributes.normal,
    c = g.attributes.color;
  for (let i = 0; i < n.count; i++)
    if (n.getY(i) < -0.9) c.setXYZ(i, c.getX(i) * 0.3, c.getY(i) * 0.32, c.getZ(i) * 0.36);
}

export async function loadBuilding({ gl, lite, onProgress }) {
  const { model, picture, json } = assets(AT, data.files, onProgress),
    half = lite ? '-lite' : '',
    aniso = Math.min(lite ? 2 : 8, gl.capabilities.getMaxAnisotropy()),
    pictures = {};
  const names = [...new Set(Object.values(data.tex).map((d) => d.tex))].flatMap((n) =>
    ['', '_orm', '_n'].filter((t) => data.files[`${n}${t}.webp`]).map((t) => [n + t, t === '']),
  );
  const [shell, stuff, things, lamp, day] = await Promise.all([
    model('building.glb'),
    model('things.glb'),
    json('things.json'),
    picture(`lamp${half}`, { srgb: false, repeat: false, aniso: 2 }),
    picture(`day${half}`, { srgb: false, repeat: false }),
    ...names.map(async ([n, srgb]) => {
      pictures[n] = await picture(n, { srgb, aniso });
    }),
  ]);
  light.uLampMap.value = lamp;
  light.uDayMap.value = day;
  light.uTop.value.set(data.light.lamp, data.light.day, data.light.cornerLamp, data.light.cornerDay);

  const surfaces = makeSurfaces(pictures, data.tex, lite),
    root = new THREE.Group(),
    modules = {};
  root.name = 'Building';
  const group = (n) => {
    if (!modules[n]) {
      const g = new THREE.Group(),
        top = new THREE.Group();
      g.name = `Module_${n}`;
      top.name = `Ceiling_${n}`;
      g.add(top);
      root.add(g);
      modules[n] = { id: n, group: g, ceiling: top, glass: [] };
    }
    return modules[n];
  };
  for (const o of [...shell.children])
    o.traverse((m) => {
      if (!m.isMesh) return;
      const [mod, rest] = m.name.split('-'),
        tag = rest.split('_')[0],
        kind = kindOf(m),
        plate = /^f\d/.test(mod),
        where = plate ? null : tag.endsWith('s') ? 'map' : 'corner';
      const see = kind === 'glass',
        shine = kind === 'glow';
      m.material = shine
        ? surfaces.glow()
        : see
          ? surfaces.glass()
          : kind === 'sheen' || kind === 'pane'
            ? surfaces[kind]()
            : surfaces.fixed(kind, where);
      m.castShadow = !see && !shine;
      m.receiveShadow = !see && !shine;
      if (see) m.renderOrder = 3;
      if (plate && m.material.isMeshStandardMaterial) insideMat(m.material); // lit by the rooms, not by the sky
      if (plate && kind === 'solid') raw(m.geometry);
      m.userData.floor = where === 'map' && /^(tile|deck|paving|turf)$/.test(kind);
      m.userData.loose = tag.endsWith('d') && mod !== 'l3';
      const g = group(mod);
      if (kind === 'sheen' && /^o\d/.test(mod)) {
        m.userData.shine = m.material;
        m.userData.clear = surfaces.clear();
        g.glass.push(m);
      }
      (tag.startsWith('c') ? g.ceiling : g.group).add(m);
    });

  // a level seen from above: its walls and columns get a dark top, as in a section drawing
  const cut = new THREE.MeshStandardMaterial({ color: '#2a2f39', roughness: 0.85 });
  for (const [mod, tops] of Object.entries(data.caps || {})) {
    const m = new THREE.Mesh(
      mergeGeometries(
        tops.map(([x0, x1, y0, y1, z]) =>
          new THREE.BoxGeometry(x1 - x0 + 0.012, 0.014, y1 - y0 + 0.012).translate((x0 + x1) / 2, z, -(y0 + y1) / 2),
        ),
      ),
      cut,
    );
    m.name = `${mod}-tops`;
    m.visible = false;
    group(mod).group.add(m);
    modules[mod].cut = m;
  }

  // chairs, plants, cars: [module, x, y, z, turn, size, lamp r, g, b, daylight]
  const parts = {};
  stuff.traverse((m) => {
    if (m.isMesh) (parts[m.name.replace(/_[a-z]+$/, '')] ??= []).push(m);
  });
  for (const [type, rows] of Object.entries(things)) {
    const by = {};
    for (const r of rows) (by[r[0]] ??= []).push(r);
    for (const [mod, list] of Object.entries(by)) {
      const some = lite && type === 'lavender' ? list.filter((_, i) => i % 2 === 0) : list;
      for (const src of parts[type] || []) {
        const geo = src.geometry.clone(),
          lit = new Float32Array(some.length * 4);
        const im = new THREE.InstancedMesh(geo, surfaces.fixed(kindOf(src), 'each'), some.length);
        some.forEach((r, i) => {
          im.setMatrixAt(i, M4.compose(P.set(r[1], r[2], r[3]), Q.setFromAxisAngle(UP, r[4]), SC.setScalar(r[5])));
          lit.set([r[6], r[7], r[8], r[9]], i * 4);
        });
        geo.setAttribute('aLight', new THREE.InstancedBufferAttribute(lit, 4));
        im.name = `${mod}_${type}`;
        im.castShadow = im.receiveShadow = true;
        im.userData.loose = true;
        im.computeBoundingSphere();
        group(mod).group.add(im);
      }
    }
  }
  root.updateMatrixWorld(true);
  return { root, modules, surfaces, things, pictures: [lamp, day, ...Object.values(pictures)] };
}
