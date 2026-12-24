// Fetching models and pictures with a running count of what has arrived. files = sizes in KB, so progress is honest.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js';

let draco, gltf;
const parser = () => {
  draco ??= new DRACOLoader().setDecoderPath('/draco/').preload();
  return (gltf ??= new GLTFLoader().setDRACOLoader(draco));
};
const STAMP = typeof __MODELS__ === 'undefined' ? '' : `?v=${__MODELS__}`;

export function assets(at, files, onProgress) {
  const got = {},
    want = {};
  const tell = (name, n) => {
    got[name] = n;
    const total = Object.values(want).reduce((a, b) => a + b, 0);
    onProgress?.(Math.min(0.99, Object.values(got).reduce((a, b) => a + b, 0) / Math.max(total, 1)));
  };
  const bytes = async (name) => {
    want[name] = (files[name] || 50) * 1024;
    const r = await fetch(at + name + STAMP);
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    if (!r.body) {
      const b = await r.arrayBuffer();
      tell(name, b.byteLength);
      return b;
    }
    const parts = [],
      read = r.body.getReader();
    let n = 0;
    for (;;) {
      const { done, value } = await read.read();
      if (done) break;
      parts.push(value);
      n += value.length;
      tell(name, n);
    }
    const out = new Uint8Array(n);
    let i = 0;
    for (const p of parts) {
      out.set(p, i);
      i += p.length;
    }
    return out.buffer;
  };
  const model = async (name) => (await parser().parseAsync(await bytes(name), '')).scene;
  const json = async (name) => JSON.parse(new TextDecoder().decode(await bytes(name)));
  const picture = async (name, { srgb = true, repeat = true, aniso = 1, flat = false } = {}) => {
    const blob = new Blob([await bytes(name + '.webp')], { type: 'image/webp' });
    let im;
    try {
      im = await createImageBitmap(blob, { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    } catch {
      im = await createImageBitmap(blob);
    }
    const t = new THREE.Texture(im);
    t.flipY = false;
    t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
    if (srgb) t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = aniso;
    if (flat) {
      t.generateMipmaps = false;
      t.minFilter = THREE.LinearFilter;
    }
    t.needsUpdate = true;
    return t;
  };
  return { model, picture, json };
}
// Blender wrote the kind of surface into the material's name
export const kindOf = (m) => m.material.name.replace(/^x_/, '').replace(/\.\d+$/, '');
