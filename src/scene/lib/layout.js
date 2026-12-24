// The example office floor, in metres. Plain data: the 3D, the walk map and the floor shading all read it.
//
// All office floors share it. Its frame: x runs along the leaning glass, away from AB Road; z points at the glass, 0 where the
// rooms stop; y is up from the finished floor. The glass stands GAP further out at the floor and leans in over the rooms.
// Each unit has its own frame too: u along its width, v from the corridor wall (0) to the glass (D).
// The sizes are ours, made up to show what fits: they are not carpet areas.
export const CEIL = 3.0,
  EYE = 1.6,
  T = 0.16, // walls between units
  GAP = 0.75,
  LEAN = 0.2233,
  DOOR_W = 1.24,
  DOOR_H = 2.35;
export const glassAt = (h) => GAP - LEAN * h; // where the glass is, h above the floor
export const RIBBON = [0.65, 2.1]; // the window bands in the outer walls
export const STREET_WIN = [-10.3, -3.05]; // the band beside AB Road, along z
const HALF = Math.PI / 2;

// item: [kind, u, v, r (which way it faces: 0 = glass, HALF = +u, PI = corridor), options]
const PLANS = {
  102: {
    W: 8.33,
    D: 10.6,
    door: 1.27,
    cabin: { u0: 4.75, v0: 6.5, side: 'u', a0: 6.7, a1: 7.65 },
    tv: { v0: 0.7, v1: 5.9 },
    items: [
      ['rug', 6.0, 3.3, 0, { w: 3.0, d: 3.0 }],
      ['sofa', 4.5, 3.3, HALF, { w: 2.2 }],
      ['coffee', 5.85, 3.3, HALF],
      ['arm', 6.0, 1.45, 0],
      ['arm', 6.0, 5.15, Math.PI],
      ['pendant', 5.85, 3.3, 0],
      ['bench', 2.1, 8.1, HALF, { n: 2 }],
      ['exec', 6.45, 8.75, -HALF],
      ['cred', 8.09, 8.75, -HALF, { w: 1.8 }],
      ['corner', 7.9, 6.95, -HALF],
      ['plant', 0.6, 2.7, 0],
      ['plant', 7.9, 0.45, 1],
      ['plant', 0.42, 10.15, 2],
    ],
    main: [2.75, 1.2, 5.6, 7.6],
    cab: [5.3, 7.2, 7.4, 9.6],
    win: [4.12, 9.9, 3.2, 14],
  },
  103: {
    mirror: true,
    W: 10.5,
    D: 10.6,
    door: 1.27,
    cabin: { u0: 6.7, v0: 6.4, side: 'v', a0: 6.95, a1: 7.9 },
    tv: { v0: 0.7, v1: 5.8 },
    items: [
      ['rug', 8.0, 3.2, 0, { w: 3.2, d: 3.0 }],
      ['sofa', 6.55, 3.2, HALF, { w: 2.4 }],
      ['coffee', 7.95, 3.2, HALF],
      ['arm', 8.15, 1.35, 0],
      ['arm', 8.15, 5.0, Math.PI],
      ['pendant', 7.95, 3.2, 0],
      ['bench', 2.0, 7.9, HALF, { n: 2 }],
      ['bench', 4.95, 7.9, HALF, { n: 2 }],
      ['cred', 0.26, 4.2, HALF, { w: 2.2 }],
      ['exec', 8.55, 8.65, -HALF],
      ['cred', 10.28, 8.65, -HALF, { w: 1.9 }],
      ['corner', 10.05, 6.85, -HALF],
      ['plant', 0.6, 2.6, 0],
      ['plant', 10.1, 0.45, 1],
      ['plant', 6.25, 10.15, 2],
    ],
    main: [3.1, 1.2, 7.2, 7.4],
    cab: [7.45, 7.0, 9.4, 9.8],
    win: [3.5, 10.0, 3.0, 14],
  },
  104: {
    W: 17.03,
    D: 9,
    door: 9.65,
    cabin: { u0: 13.2, v0: 4.7, side: 'u', a0: 4.95, a1: 5.9 },
    conf: { u1: 4.3, v0: 4.4, a0: 4.65, a1: 5.6 },
    tv: { v0: 0.5, v1: 4.3 },
    items: [
      ['rug', 14.6, 2.35, 0, { w: 3.0, d: 2.8 }],
      ['sofa', 13.2, 2.35, HALF, { w: 2.2 }],
      ['coffee', 14.55, 2.35, HALF],
      ['arm', 14.75, 0.72, 0],
      ['arm', 14.75, 3.9, Math.PI],
      ['pendant', 14.55, 2.35, 0],
      ['reception', 6.9, 2.3, HALF, { w: 2.2 }],
      ['round', 3.0, 2.15, 0],
      ['pendant', 3.0, 2.15, 0],
      ['cred', 0.26, 2.15, HALF, { w: 2.0 }],
      ['bench', 6.45, 6.75, HALF, { n: 2 }],
      ['bench', 9.75, 6.75, HALF, { n: 2 }],
      ['table', 2.15, 6.85, 0, { w: 1.15, d: 2.7 }],
      ['exec', 14.95, 7.0, -HALF],
      ['cred', 16.79, 7.0, -HALF, { w: 1.8 }],
      ['corner', 16.55, 5.15, -HALF],
      ['plant', 8.2, 0.62, 0],
      ['plant', 0.42, 0.45, 1],
      ['plant', 12.7, 8.55, 2],
      ['plant', 4.95, 8.35, 0],
      ['plant', 16.6, 0.45, 1],
    ],
    main: [10.9, 1.05, 13.2, 6.4],
    cab: [13.8, 5.4, 15.8, 7.9],
    win: [11.5, 8.3, 10.4, 13],
    meet: [3.55, 5.0, 1.2, 8.2],
  },
  101: {
    W: 6.71,
    D: 9,
    door: 1.16,
    cabin: { u0: 3.5, v0: 5.35, side: 'u', a0: 5.55, a1: 6.5 },
    tv: { v0: 0.55, v1: 4.75 },
    items: [
      ['sofa', 0.52, 3.05, HALF, { w: 1.9 }],
      ['coffee', 1.62, 3.05, HALF],
      ['rug', 1.5, 3.05, 0, { w: 2.2, d: 2.7 }],
      ['round', 4.85, 2.65, 0],
      ['pendant', 4.85, 2.65, 0],
      ['desk', 0.36, 5.6, -HALF],
      ['desk', 0.36, 6.95, -HALF],
      ['desk', 0.36, 8.3, -HALF],
      ['exec', 5.05, 7.4, -HALF],
      ['cred', 6.47, 7.4, -HALF, { w: 1.7 }],
      ['corner', 6.3, 5.75, -HALF],
      ['plant', 0.6, 4.55, 0],
      ['plant', 6.3, 0.45, 1],
    ],
    main: [2.55, 1.0, 4.6, 6.6],
    cab: [4.0, 5.95, 5.9, 8.2],
    win: [2.58, 8.2, 2.0, 12],
  },
};
// in this order from AB Road
export const ROW = ['102', '103', '104', '101'];

// the rest of the floor: one open room, and the wing that turns over the garden. Items in the floor's own frame
const OPEN = {
  items: [
    ['rug', 53.6, -5.75, 0, { w: 14.6, d: 11 }],
    ...[48.2, 53.6, 59].flatMap((x) => [-2.95, -8.55].map((z) => ['bench', x, z, HALF, { n: 3 }])),
    ['round', 63.6, -3.1, 0],
    ['pendant', 63.6, -3.1, 0],
    ['round', 63.6, -8.6, 0],
    ['pendant', 63.6, -8.6, 0],
    ['plant', 44.0, -0.55, 0],
    ['plant', 44.0, -10.6, 1],
    ['plant', 65.7, -0.6, 2],
    ['rug', 69.9, 5.0, 0, { w: 3.6, d: 6.8 }],
    ['sofa', 71.1, 3.3, -HALF, { w: 2.4 }],
    ['sofa', 71.1, 6.5, -HALF, { w: 2.4 }],
    ['coffee', 69.6, 3.3, -HALF],
    ['coffee', 69.6, 6.5, -HALF],
    ['plant', 71.3, 1.4, 1],
    ['plant', 75.4, 7.6, 0],
    ['table', 71.6, -5.6, HALF, { w: 1.3, d: 3.2 }],
    ['pendant', 71.6, -5.6, 0],
    ['plant', 75.4, -1.4, 2],
    ['plant', 75.4, -10.2, 0],
  ],
};
export const POSTS = [
  [50.9, -5.75],
  [61.3, -5.75],
  [73.9, -5.6],
]; // round columns
export const POST_R = 0.3;

// how much floor each kind takes: [across, deep, offset forward, floor shade 0..1]
const FOOT = {
  sofa: (o) => [o.w + 0.05, 0.92, 0, 0.75],
  arm: () => [0.8, 0.8, 0, 0.6],
  coffee: () => [1.15, 0.62, 0, 0.45],
  round: () => [2.3, 2.3, 0, 0.35],
  desk: () => [1.36, 0.74, 0, 0.42],
  exec: () => [2.0, 0.95, 0, 0.5],
  cred: (o) => [o.w, 0.48, 0, 0.75],
  corner: () => [0.6, 0.6, 0, 0.4],
  plant: () => [0.55, 0.55, 0, 0.6],
  reception: (o) => [o.w, 0.75, 0, 0.75],
  bench: (o) => [o.n * 1.4, 1.5, 0, 0.42],
  table: (o) => [o.w, o.d, 0, 0.45],
};
const seats = {
  // chairs that go with a piece: [across, forward, facing]
  desk: () => [[0, -0.72, 0]],
  bench: (o) => {
    const a = [];
    for (let i = 0; i < o.n; i++)
      for (const s of [-1, 1]) a.push([(i - (o.n - 1) / 2) * 1.4, s * 1.08, s > 0 ? Math.PI : 0]);
    return a;
  },
  exec: () => [
    [0, -0.88, 0, 'boss'],
    [-0.45, 0.98, Math.PI, 'guest'],
    [0.45, 0.98, Math.PI, 'guest'],
  ],
  round: () =>
    [0, 1, 2, 3].map((i) => {
      const t = (i + 0.5) * HALF;
      return [Math.sin(t) * 0.88, Math.cos(t) * 0.88, t + Math.PI, 'guest'];
    }),
  table: (o) => {
    const a = [];
    for (const s of [-1, 1]) for (const k of [-0.85, 0, 0.85]) a.push([s * (o.w / 2 + 0.32), k, -s * HALF, 'guest']);
    return a;
  },
  reception: () => [[0, -0.8, 0]],
};
function furnish(list, at, face) {
  const items = [];
  for (const [kind, u, v, r, o = {}] of list) {
    const [x, z] = at(u, v),
      ry = face(kind === 'plant' ? 0 : r);
    items.push({ kind, x, z, ry, o: kind === 'plant' ? { v: r } : o, foot: FOOT[kind]?.(o) });
    for (const [a, f, dr, type = 'task'] of seats[kind]?.(o) || []) {
      const fy = face(r),
        c = Math.cos(fy),
        s = Math.sin(fy);
      items.push({
        kind: 'chair',
        x: x + a * c + f * s,
        z: z - a * s + f * c,
        ry: fy + dr,
        o: { type, seed: Math.abs(Math.sin(x * 7 + z * 3 + a * 5 + f)) },
        foot: [0.56, 0.56, 0, 0.35],
      });
    }
  }
  return items;
}

let along = 0;
export const PLAN = Object.fromEntries(
  ROW.map((id) => {
    const p = PLANS[id],
      x = along,
      uw = (u) => (p.mirror ? p.W - u : u),
      at = (u, v) => [x + uw(u), v - p.D],
      face = (r) => (p.mirror ? -r : r);
    along += p.W + T;
    // a stop: where to stand and what to look at, in the floor's frame
    const stop = ([u, v, lu, lv], h = 1.3) => [...at(u, v), ...[at(lu, lv)].flatMap(([a, b]) => [a, h, b])];
    return [
      id,
      {
        id,
        ...p,
        x,
        at,
        face,
        items: furnish(p.items, at, face),
        rect: [x, -p.D, x + p.W, 0],
        doorX: at(p.door, 0)[0],
        stops: {
          main: stop(p.main),
          cabin: stop(p.cab),
          window: stop(p.win, 0.2),
          ...(p.meet && { meeting: stop(p.meet) }),
        },
      },
    ];
  }),
);
export const END = along - T; // where the last unit stops
export const OPEN_ITEMS = furnish(
  OPEN.items,
  (u, v) => [u, v],
  (r) => r,
);

// the straight glass partitions of a unit, as [u0, v0, u1, v1, gap0, gap1] runs
export function partitions(p) {
  const out = [],
    { cabin: c, conf: f } = p;
  out.push({ ax: 'v', at: c.u0, a: c.v0, b: p.D, gap: c.side === 'u' ? [c.a0, c.a1] : null });
  out.push({ ax: 'u', at: c.v0, a: c.u0, b: p.W, gap: c.side === 'v' ? [c.a0, c.a1] : null });
  if (f) {
    out.push({ ax: 'v', at: f.u1, a: f.v0, b: p.D, gap: [f.a0, f.a1] });
    out.push({ ax: 'u', at: f.v0, a: 0, b: f.u1, gap: null });
  }
  return out;
}

// what stands on the floor (turned rectangles). games = unit 104 is the games room, with its own things in the way
export function blockers({ games = false } = {}) {
  const b = [];
  const add = (items) => {
    for (const i of items)
      if (i.foot)
        b.push({ x: i.x, z: i.z, w: i.foot[0], d: i.foot[1], ry: i.ry, shade: i.foot[3], chair: i.kind === 'chair' });
  };
  for (const p of Object.values(PLAN)) {
    const [lx, lz] = p.at(p.door - DOOR_W / 2 + 0.03, 0.6); // the entrance door, standing open
    b.push({ x: lx, z: lz, w: 0.06, d: 1.2, ry: 0, shade: 0.2 });
    if (games && p.id === '104') {
      for (const [u, v, w, d, r = 0] of GAMES) {
        const [x, z] = p.at(u, v);
        b.push({ x, z, w, d, ry: r, shade: 0.5 });
      }
      continue;
    }
    add(p.items);
    for (const q of partitions(p)) {
      const runs = q.gap
        ? [
            [q.a, q.gap[0]],
            [q.gap[1], q.b + 0.5],
          ]
        : [[q.a, q.ax === 'v' ? q.b + 0.5 : q.b]];
      for (const [a, c] of runs) {
        if (c - a < 0.01) continue;
        const [x0, z0] = q.ax === 'v' ? p.at(q.at, a) : p.at(a, q.at),
          [x1, z1] = q.ax === 'v' ? p.at(q.at, c) : p.at(c, q.at);
        b.push({
          x: (x0 + x1) / 2,
          z: (z0 + z1) / 2,
          w: Math.max(0.07, Math.abs(x1 - x0)),
          d: Math.max(0.07, Math.abs(z1 - z0)),
          ry: 0,
          shade: 0.3,
        });
      }
    }
  }
  add(OPEN_ITEMS);
  for (const [x, z] of POSTS) b.push({ x, z, w: POST_R * 2, d: POST_R * 2, ry: 0, shade: 0.6 });
  return b;
}
// footprints in the games room: [u, v, across, deep, turn]
const GAMES = [
  [3.3, 6.15, 2.7, 1.6],
  [8.7, 6.1, 2.8, 1.6],
  [2.0, 2.2, 2.2, 2.2],
  [5.0, 2.3, 2.2, 2.2, 0.3],
  [7.42, 0.42, 1.7, 0.95],
  [16.7, 1.65, 0.6, 2.0],
  [15.7, 1.65, 0.5, 1.0],
  [14.5, 1.65, 0.95, 1.95],
  [16.7, 4.35, 0.6, 2.0],
  [15.7, 4.35, 0.5, 1.0],
  [14.5, 4.35, 0.95, 1.95],
  [13.4, 7.4, 0.5, 0.5],
  [15.7, 7.4, 0.5, 0.5],
  [3.5, 0.1, 0.9, 0.3],
];
