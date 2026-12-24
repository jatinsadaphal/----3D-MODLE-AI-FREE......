// Where the sun really is over Rau, Indore through a clear day in late August, plus the look of the sky at each hour.
import * as THREE from 'three';
import { BUILDING, PROJECT } from '../../config/site';
import { rig } from './materials';

const D = Math.PI / 180,
  DECL = 10 * D,
  LAT = PROJECT.lat * D;
const NOON = 12 + (82.5 - PROJECT.lon) / 15; // the sun is highest at about 12:27 Indian time here

// compass direction (degrees) -> scene direction; +z is the way the front faces
function compass(az, el = 0, out = new THREE.Vector3()) {
  const a = (az + 180 - BUILDING.frontAzimuth) * D;
  return out.set(Math.sin(a) * Math.cos(el), Math.sin(el), -Math.cos(a) * Math.cos(el));
}
function sunAt(hours, out) {
  const H = (hours - NOON) * 15 * D;
  const el = Math.asin(Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H));
  const az =
    Math.atan2(
      -Math.cos(DECL) * Math.sin(H),
      Math.sin(DECL) * Math.cos(LAT) - Math.cos(DECL) * Math.sin(LAT) * Math.cos(H),
    ) / D;
  compass((az + 360) % 360, el, out);
  return el / D;
}

//        hour   zenith     horizon    sun        power  ambient
const KEYS = [
  [6.0, '#3b5288', '#eab393', '#ffa566', 0.0, 0.34],
  [6.6, '#4f78b4', '#ffd0a0', '#ffb470', 1.5, 0.55],
  [7.6, '#4a86c9', '#f6e2c8', '#ffd2a0', 2.9, 0.8],
  [9.5, '#3a7ac6', '#d6e5f1', '#ffecd2', 3.7, 1.0],
  [12.5, '#2f6dbd', '#c9dcee', '#fffaf2', 4.1, 1.08],
  [15.5, '#3673bf', '#d8e2ea', '#fff0d8', 3.8, 1.0],
  [17.2, '#4574b2', '#f3d9b4', '#ffcf90', 3.3, 0.92],
  [18.1, '#5b82ab', '#f1d2a8', '#ffb36c', 2.5, 0.84],
  [18.7, '#2c659c', '#f2cfa0', '#ff9d5e', 0.0, 0.7],
  [19.2, '#184c82', '#e2bf98', '#a9bbd8', 0.0, 0.52],
  [19.8, '#12385f', '#97999d', '#a9bbd8', 0.4, 0.38],
  [22.0, '#0d2033', '#324557', '#a9bbd8', 0.6, 0.28],
].map(([h, z, r, s, p, a]) => ({ h, z: new THREE.Color(z), r: new THREE.Color(r), s: new THREE.Color(s), p, a }));

// after dusk the sky one looks at turns to a deep blue sooner than the light that falls from it
const SEEN = [
  [19.2, '#e2bf98'],
  [19.5, '#8b919b'],
  [19.8, '#566a82'],
  [22.0, '#293a4c'],
].map(([h, c]) => ({ h, c: new THREE.Color(c) }));

const moon = compass(150, 48 * D);
const ss = (a, b, x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
export function updateRig(hours) {
  let i = 0;
  while (i < KEYS.length - 2 && hours > KEYS[i + 1].h) i++;
  const a = KEYS[i],
    b = KEYS[i + 1],
    t = Math.min(1, Math.max(0, (hours - a.h) / (b.h - a.h)));
  rig.hours = hours;
  rig.elevation = sunAt(hours, rig.sunDir);
  rig.trueSun = (rig.trueSun || new THREE.Vector3()).copy(rig.sunDir);
  if (hours > 18.7) rig.sunDir.copy(moon);
  rig.zenith.lerpColors(a.z, b.z, t);
  rig.horizon.lerpColors(a.r, b.r, t);
  const s = SEEN.findIndex((x) => hours < x.h);
  if (s === 0) rig.seen.copy(rig.horizon);
  else if (s < 0) rig.seen.copy(SEEN.at(-1).c);
  else rig.seen.lerpColors(SEEN[s - 1].c, SEEN[s].c, (hours - SEEN[s - 1].h) / (SEEN[s].h - SEEN[s - 1].h));
  rig.sunColor.lerpColors(a.s, b.s, t);
  rig.sunPower = a.p + (b.p - a.p) * t;
  rig.ambient = a.a + (b.a - a.a) * t;
  rig.lamps = ss(18.0, 18.75, hours) + (1 - ss(6.0, 6.7, hours)); // lights come on after 6 in the evening
  rig.lamps = Math.min(1, rig.lamps);
  rig.night = ss(18.5, 19.6, hours);
  rig.day = 1 - rig.night;
}
