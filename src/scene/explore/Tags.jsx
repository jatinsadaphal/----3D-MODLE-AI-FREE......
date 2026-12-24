// Names in the picture: a few places on the closed building, every place on an open level, and the outline of the level or
// place under the pointer.
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useFrame, useThree } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import { useApp, camera as cam } from '../../state/store';
import { rig } from '../lib/materials';

const FIRST = ['showroom', 'cafe', 'garden', 'roofgarden'];
const at = new THREE.Vector3();
// each level as a block, for the outline
const BLOCKS = {
  park: [-15.8, -1, -75.4, 18, 2.2, 0.4],
  g: [-15.9, 1.4, -75.5, 21.6, 5.4, 3.1],
  l1: [-14.6, 5.4, -64.8, 16.5, 8.4, 1.4],
  l2: [-14.7, 7.9, -75.6, 15.9, 11.9, 2.2],
  l3: [-14.7, 12.1, -75.6, 14.9, 15.6, 0.3],
  roof: [-14.7, 33.7, -75.5, 15.4, 36.3, 1.9],
  ...Object.fromEntries(
    [4, 5, 6, 7, 8].map((n) => [
      `o${n}`,
      [-14.7, 15.8 + (n - 4) * 3.6, -75.5, 12.5 + (n - 4) * 0.7, 19.4 + (n - 4) * 3.6, 1.9],
    ]),
  ),
};

function Outline() {
  const ref = useRef(),
    fill = useRef(),
    hover = useApp((s) => s.hover),
    mode = useApp((s) => s.mode),
    pick = useApp((s) => s.pick),
    contract = useApp((s) => s.contract);
  const k = useRef(0),
    last = useRef(null);
  const id = mode === 'building' || mode === 'level' ? hover || (mode === 'level' ? pick : null) : null;
  const box = useMemo(() => {
    if (!id) return null;
    if (mode === 'building') return BLOCKS[id] || null;
    const p = contract?.places[id];
    if (!p) return null;
    const { min, max } = p.box;
    return [min.x, min.y - 0.02, min.z, max.x, min.y + Math.min(p.h, 3), max.z];
  }, [id, mode, contract]);
  if (box) last.current = box;
  useFrame((_, dt) => {
    k.current += ((box ? 1 : 0) - k.current) * (1 - Math.exp(-dt * 12));
    const b = last.current;
    ref.current.visible = fill.current.visible = k.current > 0.01 && !!b;
    if (!b) return;
    const [x0, y0, z0, x1, y1, z1] = b;
    for (const o of [ref.current, fill.current]) {
      o.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2);
      o.scale.set(x1 - x0, y1 - y0, z1 - z0);
    }
    ref.current.material.opacity = k.current * 0.95;
    fill.current.material.opacity = k.current * 0.13;
  });
  const edges = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(1, 1, 1)), []);
  return (
    <>
      <lineSegments ref={ref} geometry={edges} renderOrder={8} visible={false}>
        <lineBasicMaterial color="#ffd48a" transparent opacity={0} depthTest={false} toneMapped={false} />
      </lineSegments>
      <mesh ref={fill} renderOrder={7} visible={false}>
        <boxGeometry />
        <meshBasicMaterial color="#e2b768" transparent opacity={0} depthWrite={false} side={THREE.DoubleSide} />
      </mesh>
    </>
  );
}

export default function Tags() {
  const { contract: c, mode, level, hover, pick, ready } = useApp(),
    els = useRef({}),
    size = useThree((s) => s.size);
  const list =
    !c || !ready
      ? []
      : mode === 'building'
        ? size.width < 700
          ? [] // the list of levels does the job on a phone
          : FIRST.map((id) => c.places[id])
        : mode === 'level'
          ? Object.values(c.places).filter((p) => p.level === level && !(size.width < 700 && p.id.startsWith('shop-')))
          : [];
  // on a small screen the shops would cover each other, so only their numbers show
  const tight = size.width < 1100;
  useEffect(() => {
    rig.dirtyShadow = true;
  }, [mode]);
  // Names never cover each other: the one pointed at comes first, then the large places, then as many shop numbers as there is
  // room for. All of them are in the list beside the picture anyway.
  const rank = (p) => (hover === p.id || pick === p.id ? 0 : p.id.startsWith('shop-') ? 2 : 1);
  const last = useRef(0);
  useFrame(({ camera, clock }) => {
    if (!list.length || clock.elapsedTime - last.current < 0.1) return;
    last.current = clock.elapsedTime;
    // the picture between the list of levels and the panel beside it
    const wide = size.width >= 1024,
      from = wide ? 224 : mode === 'building' ? 64 : 6,
      to = size.width - (wide && mode === 'level' ? 352 : 6),
      put = [];
    for (const p of [...list].sort((a, b) => rank(a) - rank(b))) {
      const el = els.current[p.id];
      if (!el) continue;
      at.set(...p.tag).project(camera);
      const w = el.offsetWidth / 2 + 2,
        h = el.offsetHeight / 2 + 2,
        x0 = ((at.x + 1) / 2) * size.width,
        y = ((1 - at.y) / 2) * size.height;
      // a name that would slip under a panel moves aside a little
      const aside = Math.max(from + w - x0, 0) || Math.min(to - w - x0, 0),
        dx = Math.abs(aside) < 110 ? Math.round(aside) : 0,
        x = x0 + dx;
      if (el.style.translate !== `${dx}px`) el.style.translate = `${dx}px`;
      // on the closed building a name shows only from the side its place is on
      const seen =
        mode !== 'building' ||
        camera.position.x > (p.id === 'showroom' ? -30 : 4) ||
        (p.id === 'showroom' && camera.position.z > 6);
      const off = !seen || put.some((q) => Math.abs(q.x - x) < q.w + w && Math.abs(q.y - y) < q.h + h);
      if (!off) put.push({ x, y, w, h });
      if (el.dataset.off !== `${off}`) el.dataset.off = off;
    }
  });
  return (
    <>
      <Outline />
      {list.map((p) => {
        const small = p.id.startsWith('shop-'),
          on = hover === p.id || pick === p.id;
        return (
          <Html key={p.id} position={p.tag} center zIndexRange={[18, 5]} style={{ pointerEvents: 'none' }}>
            <button
              type="button"
              ref={(o) => (els.current[p.id] = o)}
              className={`tag ${on ? 'tag-on' : ''} ${small ? 'tag-small' : ''}`}
              onPointerEnter={() => useApp.setState({ hover: mode === 'building' ? p.level : p.id })}
              onPointerLeave={() => useApp.setState({ hover: null })}
              onClick={() => (mode === 'building' ? cam.open(p.level, p.id) : useApp.setState({ pick: p.id }))}
            >
              {small || (tight && p.code && mode === 'level') ? p.code : p.name}
            </button>
          </Html>
        );
      })}
    </>
  );
}
