// Example tenant for the largest unit on floor 7: a gaming zone in one open hall. u runs along the windows, v from the
// corridor to the windows, as everywhere in lib/layout.js. No real brands.
import * as THREE from 'three';
import { sofa } from './furniture';
import { canvasTex } from '../lib/materials';
import { signTex } from '../lib/art';

const HALF = Math.PI / 2;
const glow = (col, day, night) => ({ col, em: col, lit: [day, night] });

const race = () =>
  canvasTex(1024, 576, (g, w, h) => {
    const sky = g.createLinearGradient(0, 0, 0, h * 0.55);
    sky.addColorStop(0, '#1b2f66');
    sky.addColorStop(1, '#e58a4e');
    g.fillStyle = sky;
    g.fillRect(0, 0, w, h * 0.56);
    g.fillStyle = '#ffd9a0';
    g.beginPath();
    g.arc(w * 0.62, h * 0.47, 52, 0, 7);
    g.fill();
    g.fillStyle = '#1d2436';
    for (let i = 0; i < 26; i++) {
      const bh = 40 + ((i * 53) % 90);
      g.fillRect(i * 42 - 10, h * 0.56 - bh, 34, bh);
    }
    g.fillStyle = '#2b4a35';
    g.fillRect(0, h * 0.56, w, h);
    g.fillStyle = '#33363d';
    g.beginPath();
    g.moveTo(w * 0.47, h * 0.56);
    g.lineTo(w * 0.53, h * 0.56);
    g.lineTo(w * 1.02, h);
    g.lineTo(-w * 0.02, h);
    g.fill();
    g.fillStyle = '#f2ead8';
    for (let i = 0; i < 6; i++) {
      const y = h * (0.6 + i * i * 0.0125);
      g.fillRect(w / 2 - 2 - i * 1.6, y, 4 + i * 3.2, 8 + i * 5);
    }
    g.fillStyle = '#c4322b';
    g.beginPath();
    g.roundRect(w * 0.4, h * 0.77, w * 0.2, h * 0.12, 18);
    g.fill();
    g.fillStyle = '#151a26';
    g.beginPath();
    g.roundRect(w * 0.43, h * 0.705, w * 0.14, h * 0.085, 14);
    g.fill();
    g.fillStyle = '#fff';
    g.font = '700 46px "Hanken Grotesk Variable", sans-serif';
    g.fillText('LAP 2 / 3', 40, 66);
    g.textAlign = 'right';
    g.fillText('1st', w - 40, 66);
  });
const football = () =>
  canvasTex(1024, 576, (g, w, h) => {
    for (let i = 0; i < 10; i++) {
      g.fillStyle = i % 2 ? '#2f8a4a' : '#297d42';
      g.fillRect((i * w) / 10, 0, w / 10 + 1, h);
    }
    g.strokeStyle = '#eaf5ea';
    g.lineWidth = 5;
    g.strokeRect(50, 70, w - 100, h - 120);
    g.beginPath();
    g.moveTo(w / 2, 70);
    g.lineTo(w / 2, h - 50);
    g.stroke();
    g.beginPath();
    g.arc(w / 2, h / 2 + 10, 78, 0, 7);
    g.stroke();
    for (const x of [50, w - 210]) g.strokeRect(x, h / 2 - 110, 160, 240);
    for (let i = 0; i < 18; i++) {
      const [x, y] = [120 + ((i * 197) % 800), 120 + ((i * 131) % 350)];
      g.fillStyle = i % 2 ? '#d9382f' : '#f4f4f4';
      g.beginPath();
      g.arc(x, y, 13, 0, 7);
      g.fill();
    }
    g.fillStyle = '#10182b';
    g.fillRect(w / 2 - 150, 12, 300, 46);
    g.fillStyle = '#fff';
    g.textAlign = 'center';
    g.font = '700 32px "Hanken Grotesk Variable", sans-serif';
    g.fillText('HOME 2  1 AWAY', w / 2, 46);
  });
const arcade = () =>
  canvasTex(384, 448, (g, w, h) => {
    g.fillStyle = '#080c1c';
    g.fillRect(0, 0, w, h);
    const alien = ['00100100', '01111110', '11011011', '11111111', '01011010', '10000001'];
    for (let r = 0; r < 4; r++)
      for (let c = 0; c < 5; c++) {
        g.fillStyle = ['#ff6a4d', '#ffcf5a', '#5fd6a0', '#6fb4ff'][r];
        alien.forEach((row, y) =>
          [...row].forEach((b, x) => b === '1' && g.fillRect(36 + c * 66 + x * 5, 70 + r * 56 + y * 5, 5, 5)),
        );
      }
    g.fillStyle = '#e8f0ff';
    g.fillRect(w / 2 - 24, h - 58, 48, 14);
    g.fillRect(w / 2 - 6, h - 72, 12, 16);
    g.fillRect(w / 2 - 2, h - 150, 4, 26);
    g.font = '700 24px monospace';
    g.fillText('SCORE 07400', 24, 36);
  });
// a carrom board seen from above
const carromTop = () =>
  canvasTex(768, 768, (g, w) => {
    g.fillStyle = '#e2b878';
    g.fillRect(0, 0, w, w);
    for (let i = 0; i < 90; i++) {
      g.fillStyle = `rgba(150,100,45,${0.03 + (i % 5) * 0.012})`;
      g.fillRect(0, (i * w) / 90, w, 3 + (i % 3));
    }
    const m = w / 2;
    g.fillStyle = '#17120d';
    for (const x of [30, w - 30]) for (const y of [30, w - 30]) (g.beginPath(), g.arc(x, y, 27, 0, 7), g.fill());
    g.strokeStyle = '#1c1510';
    for (let s = 0; s < 4; s++) {
      g.save();
      g.translate(m, m);
      g.rotate(s * HALF);
      g.lineWidth = 3.5;
      g.strokeRect(-240, 246, 480, 34);
      g.fillStyle = '#b5342a';
      for (const x of [-240, 240]) (g.beginPath(), g.arc(x, 263, 17, 0, 7), g.fill(), g.stroke());
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(150, 150);
      g.lineTo(312, 312);
      g.stroke();
      g.beginPath();
      g.arc(168, 168, 28, 0.2, 4.4);
      g.stroke();
      g.restore();
    }
    g.lineWidth = 4;
    for (const r of [92, 84, 20]) (g.beginPath(), g.arc(m, m, r, 0, 7), g.stroke());
    g.fillStyle = '#b5342a';
    for (let i = 0; i < 8; i++) {
      g.save();
      g.translate(m, m);
      g.rotate((i * Math.PI) / 4);
      g.beginPath();
      g.moveTo(-9, -22);
      g.lineTo(0, -76);
      g.lineTo(9, -22);
      g.fill();
      g.restore();
    }
  });

const BALLS = ['#e9b62c', '#1f4fa8', '#c22f28', '#5a2d82', '#d9702a', '#1f7a45', '#7a2320', '#15161a'];
export const gameDefs = () => ({
  gameFloor: { col: '#a3b4d2', rough: 0.95, tex: 'carpet', nor: 'carpet_n', ts: 0.9 },
  gameWall: { col: '#6f84b0', rough: 0.9 },
  gameCeil: { col: '#4d5a75', rough: 0.95 },
  gameLine: glow('#ffe2b4', 0.9, 2.8),
  gameBlue: glow('#5aa2ff', 0.7, 1.7),
  gameWood: { col: '#7a4a2a', rough: 0.35, tex: 'walnut', ts: 1.1, grain: true },
  gamePale: { col: '#d8b283', rough: 0.45, tex: 'walnut', ts: 1.1 },
  felt: { col: '#1f7a55', rough: 0.95, tex: 'fabric', ts: 0.3 },
  tennis: { col: '#1d4f91', rough: 0.4 },
  white: { col: '#f4f4f1', rough: 0.35 },
  dark: { col: '#17181b', rough: 0.45, metal: 0.3 },
  steel: { col: '#a9adb3', rough: 0.3, metal: 0.9 },
  net: { col: '#eef2f4', rough: 0.9, glass: 0.4 },
  redRubber: { col: '#b3261f', rough: 0.7 },
  carrom: { col: '#ffffff', rough: 0.25, map: carromTop() },
  screenRace: { col: '#0b0c0e', em: '#ffffff', emap: race(), lit: [0.9, 0.85], rough: 0.2 },
  screenBall: { col: '#0b0c0e', em: '#ffffff', emap: football(), lit: [0.9, 0.85], rough: 0.2 },
  screenArcade: { col: '#0b0c0e', em: '#ffffff', emap: arcade(), lit: [0.95, 0.9], rough: 0.2 },
  gameSofa: { col: '#6b7d9c', rough: 0.95, tex: 'fabric', nor: 'fabric_n', ts: 0.4 },
  gameSign: {
    col: '#fff2dc',
    rough: 0.6,
    map: signTex('GAME ZONE', '#ffffff', { w: 1024, h: 200, size: 138, space: 16, weight: 750 }),
    alpha: true,
    em: '#ffe9c8',
    lit: [0.8, 1.5],
  },
  ...Object.fromEntries(BALLS.map((col, i) => [`ball${i}`, { col, rough: 0.12, env: 1.3 }])),
});

// sofa() and others ask for office colours; give them this room's
const recolour = (k, swap, fn) => {
  const add = k.add;
  k.add = (role, ...a) => add.call(k, swap[role] || role, ...a);
  fn();
  k.add = add;
};

function pool(k) {
  const [L, W, H] = [2.54, 1.42, 0.8];
  k.box('felt', 0, H - 0.03, 0, L - 0.1, 0.05, W - 0.1);
  for (const s of [-1, 1]) {
    k.box('gameWood', 0, H, s * (W / 2), L + 0.12, 0.1, 0.13, { r: 0.025, seg: 3 });
    k.box('gameWood', s * (L / 2), H, 0, 0.13, 0.1, W, { r: 0.025, seg: 3 });
    k.box('felt', 0, H + 0.012, s * (W / 2 - 0.085), L - 0.34, 0.045, 0.05, { r: 0.012 });
    k.box('felt', s * (L / 2 - 0.085), H + 0.012, 0, 0.05, 0.045, W - 0.34, { r: 0.012 });
    for (const x of [-1, 0, 1])
      k.cyl('dark', x * (L / 2 - 0.07), H + 0.002, s * (W / 2 - (x ? 0.07 : 0.05)), 0.066, 0.012, { seg: 28 });
    for (const x of [-1, 1]) {
      k.cyl('gameWood', x * (L / 2 - 0.22), 0.34, s * (W / 2 - 0.22), 0.055, 0.68, { r2: 0.085, seg: 28 });
      k.cyl('steel', x * (L / 2 - 0.22), 0.02, s * (W / 2 - 0.22), 0.07, 0.04, { seg: 28 });
    }
  }
  k.box('gameWood', 0, H - 0.17, 0, L - 0.08, 0.24, W - 0.08, { r: 0.02 });
  let n = 0;
  for (let r = 0; r < 5; r++)
    for (let i = 0; i <= r; i++)
      k.ball(`ball${n++ % 8}`, 0.42 + r * 0.05, H + 0.024, (i - r / 2) * 0.058, 0.0285, 1, 18);
  k.ball('white', -0.62, H + 0.024, 0.05, 0.0285, 1, 18);
  k.bar('gamePale', [-1.75, H + 0.13, 0.16], [-0.72, H + 0.045, 0.06], 0.0085, 10);
  k.bar('dark', [-2.02, H + 0.153, 0.186], [-1.7, H + 0.126, 0.155], 0.013, 10);
  // lamp above it
  k.box('dark', 0, 1.98, 0, 1.7, 0.07, 0.3, { r: 0.02 });
  k.box('gameLine', 0, 1.94, 0, 1.6, 0.012, 0.22);
  for (const s of [-1, 1]) k.bar('dark', [s * 0.7, 2.0, 0], [s * 0.7, 2.98, 0], 0.006, 6);
}

function tableTennis(k) {
  const [L, W, H] = [2.74, 1.525, 0.76];
  k.box('tennis', 0, H - 0.0125, 0, L, 0.025, W);
  for (const s of [-1, 1]) {
    k.box('white', 0, H + 0.001, s * (W / 2 - 0.01), L, 0.002, 0.02);
    k.box('white', s * (L / 2 - 0.01), H + 0.001, 0, 0.02, 0.002, W);
    for (const x of [0.32, 1.12]) k.bar('dark', [s * x, 0.02, 0.52], [s * x, H - 0.03, 0.52], 0.018, 10);
    for (const x of [0.32, 1.12]) k.bar('dark', [s * x, 0.02, -0.52], [s * x, H - 0.03, -0.52], 0.018, 10);
    k.bar('dark', [s * 0.32, 0.12, -0.52], [s * 1.12, 0.12, -0.52], 0.014, 8);
    k.bar('dark', [s * 0.32, 0.12, 0.52], [s * 1.12, 0.12, 0.52], 0.014, 8);
    k.bar('dark', [0, H - 0.02, s * (W / 2 + 0.12)], [0, H + 0.155, s * (W / 2 + 0.12)], 0.009, 8);
  }
  k.box('white', 0, H + 0.001, 0, L, 0.002, 0.006);
  k.box('net', 0, H + 0.078, 0, 0.004, 0.145, W + 0.24);
  k.box('white', 0, H + 0.152, 0, 0.008, 0.012, W + 0.24);
  for (const [x, z, t] of [
    [-0.98, 0.3, 0.6],
    [0.92, -0.34, 2.7],
  ])
    k.at(x, H + 0.012, z, t, () => {
      k.cyl('redRubber', 0, 0, 0, 0.078, 0.012, { seg: 36 });
      k.cyl('gamePale', 0, 0, 0, 0.0785, 0.005, { seg: 36 });
      k.box('gamePale', 0, 0, 0.12, 0.026, 0.02, 0.1, { r: 0.008 });
    });
  k.ball('white', -0.7, H + 0.02, 0.12, 0.02, 1, 16);
}

function stool(k, x, z) {
  k.cyl('gameSofa', x, 0.45, z, 0.18, 0.07, { seg: 32 });
  k.cyl('steel', x, 0.22, z, 0.022, 0.42);
  k.cyl('steel', x, 0.012, z, 0.17, 0.024, { seg: 32 });
}
function carrom(k, seed) {
  const H = 0.7;
  k.box('gamePale', 0, H, 0, 0.74, 0.02, 0.74);
  k.plane('carrom', 0, H + 0.0115, 0, 0.74, 0.74, { rx: -HALF });
  for (const s of [-1, 1]) {
    k.box('gameWood', 0, H + 0.012, s * 0.41, 0.9, 0.05, 0.08, { r: 0.01 });
    k.box('gameWood', s * 0.41, H + 0.012, 0, 0.08, 0.05, 0.9, { r: 0.01 });
    for (const q of [-1, 1]) k.bar('dark', [s * 0.36, 0.01, q * 0.36], [s * 0.3, H - 0.02, q * 0.3], 0.016, 8);
    stool(k, s * 0.86, 0.05 * seed);
    stool(k, 0.06 * seed, s * 0.86);
  }
  for (let i = 0; i < 19; i++) {
    const ring = i === 0 ? 0 : i < 7 ? 1 : 2;
    const a = ring === 1 ? i * 1.047 : i * 0.5236;
    const loose = seed > 0 && i > 13;
    const r = loose ? 0.17 + (i % 4) * 0.035 : ring * 0.034;
    k.cyl(
      i === 0 ? 'redRubber' : i % 2 ? 'dark' : 'white',
      Math.sin(a * (loose ? 2.3 : 1)) * r,
      H + 0.0165,
      Math.cos(a * (loose ? 2.3 : 1)) * r,
      0.0155,
      0.009,
      { seg: 22 },
    );
  }
  k.cyl('ball0', 0.05, H + 0.017, 0.265, 0.0205, 0.01, { seg: 26 });
}

function pad(k, x, y, z, ry, role = 'white') {
  k.at(x, y, z, ry, () => {
    k.box(role, 0, 0, 0, 0.11, 0.032, 0.062, { r: 0.015, seg: 3 });
    for (const s of [-1, 1]) {
      k.box(role, s * 0.062, -0.004, 0.028, 0.036, 0.032, 0.088, { r: 0.015, seg: 3, ry: -s * 0.35 });
      k.cyl('dark', s * 0.026, 0.022, 0.016, 0.01, 0.014, { seg: 14 });
    }
  });
}
// a big screen on the wall with a console under it, a sofa and a low table in front; faces +z
function station(k, screen) {
  k.box('dark', 0, 1.42, 0.06, 1.72, 0.99, 0.05, { r: 0.012 });
  k.plane(screen, 0, 1.42, 0.087, 1.68, 0.945);
  for (const [x, y, w, h] of [
    [0, 1.95, 1.86, 0.014],
    [0, 0.89, 1.86, 0.014],
    [-0.93, 1.42, 0.014, 1.07],
    [0.93, 1.42, 0.014, 1.07],
  ])
    k.box('gameBlue', x, y, 0.035, w, h, 0.016);
  k.box('dark', 0, 0.36, 0.24, 1.9, 0.26, 0.42, { r: 0.01 });
  // the console: an upright white shell round a dark core
  for (const s of [-1, 1]) k.box('white', 0.55 + s * 0.045, 0.66, 0.24, 0.018, 0.34, 0.25, { r: 0.009, seg: 3 });
  k.box('dark', 0.55, 0.655, 0.24, 0.07, 0.31, 0.23, { r: 0.01 });
  k.box('gameBlue', 0.55, 0.66, 0.357, 0.004, 0.26, 0.004);
  k.at(0, 0, 2.55, Math.PI, () => recolour(k, { sofa: 'gameSofa', sofaLeg: 'dark' }, () => sofa(k, 1.85)));
  k.box('gameWood', 0, 0.34, 1.35, 0.95, 0.035, 0.45, { r: 0.01 });
  for (const s of [-1, 1]) k.box('dark', s * 0.4, 0.165, 1.35, 0.03, 0.33, 0.38);
  pad(k, -0.2, 0.375, 1.36, 0.4);
  pad(k, 0.2, 0.375, 1.32, -0.5, 'dark');
}

function headset(k, x, y, z, ry) {
  k.at(x, y, z, ry, () => {
    k.box('white', 0, 0, 0.09, 0.185, 0.1, 0.09, { r: 0.035, seg: 4 });
    k.box('dark', 0, 0, 0.137, 0.165, 0.078, 0.008, { r: 0.004 });
    for (const s of [-1, 1]) k.cyl('gameBlue', s * 0.045, 0, 0.143, 0.011, 0.003, { rx: HALF, seg: 18 });
    k.add('dark', new THREE.TorusGeometry(0.093, 0.011, 8, 40).rotateX(HALF).scale(1, 1.6, 1.12), new THREE.Matrix4(), {
      uv: false,
    });
  });
}
function vr(k) {
  // two marked play circles, a stand with headsets between them
  for (const x of [-1.15, 1.15]) {
    k.cyl('dark', x, 0.012, 0, 0.86, 0.02, { seg: 72 });
    k.add(
      'gameBlue',
      new THREE.TorusGeometry(0.87, 0.013, 8, 96).rotateX(HALF),
      new THREE.Matrix4().makeTranslation(x, 0.022, 0),
      {
        uv: false,
      },
    );
    k.cyl('steel', x, 0.62, -0.05, 0.02, 1.2);
    k.cyl('steel', x, 0.03, -0.05, 0.16, 0.02, { seg: 32 });
    k.ball('dark', x, 1.26, -0.05, 0.085, [0.9, 1, 1], 20);
    headset(k, x, 1.27, -0.05, 0);
    for (const s of [-1, 1]) {
      k.bar('steel', [x, 0.98, -0.05], [x + s * 0.16, 1.0, 0], 0.008, 8);
      k.add(
        'white',
        new THREE.TorusGeometry(0.045, 0.007, 8, 28),
        new THREE.Matrix4().makeTranslation(x + s * 0.17, 0.99, 0.02),
        {
          uv: false,
        },
      );
      k.box('dark', x + s * 0.17, 0.92, 0.02, 0.03, 0.1, 0.035, { r: 0.012 });
    }
  }
}
function cabinet(k, trim) {
  // an upright arcade machine
  const side = new THREE.Shape();
  [
    [-0.36, 0],
    [0.36, 0],
    [0.36, 0.82],
    [0.5, 0.95],
    [0.47, 1.04],
    [0.2, 1.14],
    [0.12, 1.62],
    [0.36, 1.7],
    [0.36, 1.94],
    [-0.36, 1.94],
  ].forEach(([z, y], i) => (i ? side.lineTo(z, y) : side.moveTo(z, y)));
  for (const s of [-1, 1])
    k.add(
      trim,
      new THREE.ExtrudeGeometry(side, { depth: 0.03, bevelEnabled: false })
        .rotateY(-HALF)
        .translate(s * 0.33 + 0.015, 0, 0),
      null,
      {
        uv: false,
      },
    );
  k.span('dark', -0.32, 0, -0.34, 0.32, 0.82, 0.34);
  k.span('dark', -0.32, 0.82, -0.34, 0.32, 1.92, 0.1);
  k.box('dark', 0, 0.97, 0.33, 0.62, 0.04, 0.34, { rx: 0.35 });
  k.plane('screenArcade', 0, 1.39, 0.17, 0.52, 0.5, { rx: -0.16 });
  k.box('gameLine', 0, 1.82, 0.345, 0.6, 0.17, 0.02);
  k.bar('steel', [-0.16, 0.98, 0.34], [-0.16, 1.07, 0.35], 0.007);
  k.ball('redRubber', -0.16, 1.085, 0.352, 0.022);
  for (let i = 0; i < 3; i++)
    k.cyl(['ball0', 'ball1', 'ball5'][i], 0.05 + i * 0.075, 1.0, 0.34, 0.021, 0.02, { rx: 0.35, seg: 20 });
}

export function gamesRoom(k, c, p, H) {
  const put = (u, v, turn, fn) => {
    const [x, z] = p.at(u, v);
    k.at(x, 0, z, p.face(turn), fn);
  };
  const [x0, z0, x1, z1] = p.rect;
  k.span('gameFloor', x0, 0.002, z0, x1, 0.012, z1 + 0.72); // on to the foot of the leaning glass
  put(3.3, 6.15, 0, () => pool(k));
  put(8.7, 6.1, 0, () => tableTennis(k));
  put(2.0, 2.2, 0, () => carrom(k, 0));
  put(5.0, 2.3, 0.3, () => carrom(k, 1));
  for (const [i, u] of [7.0, 7.85].entries()) put(u, 0.42, 0, () => cabinet(k, i ? 'ball2' : 'ball1'));
  put(p.W, 1.65, -HALF, () => station(k, 'screenRace'));
  put(p.W, 4.35, -HALF, () => station(k, 'screenBall'));
  put(14.55, 7.45, -HALF * 0, () => vr(k));
  // cues on the short wall, the name over the screens' side of the corridor wall
  put(3.5, 0, 0, () => {
    k.box('gameWood', 0, 1.25, 0.05, 0.8, 0.06, 0.07);
    k.box('gameWood', 0, 0.35, 0.07, 0.8, 0.05, 0.12);
    for (let i = 0; i < 6; i++) {
      k.bar('gamePale', [-0.32 + i * 0.128, 0.75, 0.085], [-0.32 + i * 0.128, 1.72, 0.06], 0.0075, 8);
      k.bar('dark', [-0.32 + i * 0.128, 0.37, 0.09], [-0.32 + i * 0.128, 0.76, 0.085], 0.0125, 8);
    }
  });
  put(12.6, 0, 0, () => k.plane('gameSign', 0, 1.95, 0.03, 2.9, 0.566));
  // ceiling: dark, with a few long lines of light
  c.span('gameCeil', x0, H, z0, x1, H + 0.02, z1 + 0.08);
  for (const [u0, v0, u1, v1] of [
    [0.7, 0.8, 0.7, 8.2],
    [0.7, 8.2, 6.0, 8.2],
    [6.0, 8.2, 6.0, 3.9],
    [6.0, 3.9, 11.4, 3.9],
    [11.4, 3.9, 11.4, 8.2],
    [11.4, 0.9, 3.4, 0.9],
  ]) {
    const [ax, az] = p.at(u0, v0);
    const [bx, bz] = p.at(u1, v1);
    c.bar('gameLine', [ax, H - 0.02, az], [bx, H - 0.02, bz], 0.018, 4);
  }
  for (const [u0, v0, u1, v1] of [
    [12.4, 1.0, 12.4, 8.3],
    [12.4, 8.3, 16.6, 8.3],
  ]) {
    const [ax, az] = p.at(u0, v0);
    const [bx, bz] = p.at(u1, v1);
    c.bar('gameBlue', [ax, H - 0.02, az], [bx, H - 0.02, bz], 0.016, 4);
  }
}
