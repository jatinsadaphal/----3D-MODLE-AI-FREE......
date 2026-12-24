// The five office floors: where the example suites stand on each, the places on them, what people can walk on, and the lamps.
// The leaning glass cuts every floor a little shorter than the one below, so the row of suites moves back with it and the
// corridor by the lifts takes up the difference.
import data from '../building/data.json';
import { CEIL, DOOR_W, END, GAP, LEAN, PLAN, T, blockers } from '../lib/layout';
import { GAMES_FLOOR } from '../../config/site';

const { OFFICE, BELLY, LEDGE, LEFT, WING0, CORE_X, CORE_Y } = data.spec;
const FLOOR_NUMBERS = Object.keys(OFFICE).map(Number);
const HALF = Math.PI / 2;

// the inside faces of the building's own walls. x across, z = -depth from AB Road
const START = 1.25; // z of the inner face towards AB Road, where the floor's own frame begins
const WING_Z = -(WING0 + 0.5);
export const SHELL = {
  left: LEFT + 0.5,
  z0: START,
  z1: -74.9,
  wingZ: WING_Z, // the glass of the wing that looks back along the building
  wingWin: -(WING0 + 3.3), // where the window in the wing's end wall stops
  wing: START - WING_Z, // the same line along the floor's frame
  core: [-CORE_Y[1], -CORE_Y[0], CORE_X[1]],
};
const glassX = (y) => 3.65 - LEAN * (y - BELLY);
const wingX = (y) => 11.25 + 0.2033 * (y - BELLY);

// where the frame of the plan sits on floor n: world x = x + (towards the glass), world z = z - (along it)
const frames = {};
export const frameOf = (n) =>
  (frames[n] ??= (() => {
    const y = OFFICE[n];
    return {
      y,
      x: glassX(y) - LEDGE - GAP,
      z: START,
      wing: wingX(y) - 0.5,
      glassTop: glassX(y + 3.15) - LEDGE - 0.05,
      wingTop: wingX(y + 3.15) - 0.03,
    };
  })());
export const toWorld = (n, x, z) => {
  const f = frameOf(n);
  return [f.x + z, f.z - x];
};

const ABOUT = {
  101: 'The smallest of the four: a sitting corner, three desks along the wall and a glass cabin.',
  102: 'The corner towards AB Road, with a window band on the street as well as the leaning glass.',
  103: 'Two rows of desks along the glass, a lounge with a screen wall and a corner cabin.',
  104: 'The largest, opposite the lifts: reception, two rows of desks, a meeting room and a cabin.',
  games: 'Shown as a games lounge: pool, table tennis, carrom, arcade machines, two console screens and VR.',
};
const NAMES = { main: 'Main area', cabin: 'Cabin', window: 'At the glass', meeting: 'Meeting room' };
const round = (a) => a.map((v) => +v.toFixed(3));

function placesOn(n) {
  const f = frameOf(n),
    level = `o${n}`,
    at = (x, z) => toWorld(n, x, z),
    box = (x0, z0, x1, z1) => round([...at(x1, z0), ...at(x0, z1)]);
  const suites = Object.values(PLAN).map((p) => {
    const code = `${n}${p.id.slice(1)}`,
      games = n === GAMES_FLOOR && p.id === '104',
      stops = games ? GAME_STOPS : p.stops;
    return {
      id: code,
      code,
      plan: p.id,
      level,
      y: f.y,
      suite: true,
      games,
      name: games ? 'Games lounge' : `Suite ${code}`,
      use: games ? 'Leisure' : 'Office suite',
      kind: 'fitout',
      line: ABOUT[games ? 'games' : p.id],
      box: box(p.rect[0], p.rect[1], p.rect[2], 0.45),
      h: CEIL,
      W: p.W,
      D: p.D,
      at: (u, y, v) => {
        const [x, z] = at(...p.at(u, v));
        return [x, y, z];
      },
      hall: at(p.doorX, -p.D - T - 0.9),
      tag: [at(0, -p.D / 2)[0], CEIL + 0.35, at(p.x + p.W / 2, 0)[1]],
      stops: Object.fromEntries(
        Object.entries(stops).map(([k, [x, z, lx, ly, lz]]) => [
          k,
          [games ? GAME_NAMES[k] : NAMES[k], round([...at(x, z), at(lx, lz)[0], ly, at(lx, lz)[1]])],
        ]),
      ),
    };
  });
  const near = f.x - PLAN[104].D - T;
  return [
    ...suites,
    {
      id: `lifts-${n}`,
      level,
      y: f.y,
      name: 'Lift lobby',
      use: 'Shared',
      kind: 'common',
      line: 'Four lifts, seats along the window band and the doors of the suites.',
      box: round([SHELL.left, at(END + T, 0)[1], near, START]),
      h: CEIL,
      tag: [(SHELL.core[2] + near) / 2, CEIL + 0.2, -26.7],
      stops: {
        main: ['Lobby', round([near - 0.75, -34.2, -11.6, 1.35, -26])],
        lifts: ['Lifts', round([near - 0.62, -29.0, -12.2, 1.35, -24.4])],
        corridor: ['Corridor', round([(SHELL.left + near) / 2 - 0.3, -19.6, -12.6, 1.3, -4])],
      },
    },
    {
      id: `open-${n}`,
      level,
      y: f.y,
      name: 'Open floor',
      use: 'Office',
      kind: 'concept',
      line: 'The rest of the floor along the glass, left open. It can stay one office or be divided into more suites.',
      box: round([SHELL.left, WING_Z, f.x + GAP, at(END + T, 0)[1]]),
      h: CEIL,
      tag: [at(0, -5.8)[0], CEIL + 0.35, -54],
      stops: {
        main: ['Desks', round([...at(44.6, -5.75), at(0, -4)[0], 1.15, -62])],
        glass: ['At the glass', round([...at(56.2, -0.35), at(0, 9)[0], -0.6, at(50, 0)[1]])],
      },
    },
    {
      id: `wing-${n}`,
      level,
      y: f.y,
      name: 'Garden wing',
      use: 'Office',
      kind: 'concept',
      line: 'The far wing turns over the garden, with glass that looks back along the building to AB Road.',
      box: round([SHELL.left, SHELL.z1, f.wing, WING_Z]),
      h: CEIL,
      tag: [f.x + 4, CEIL + 0.35, -70],
      stops: {
        main: ['Garden view', round([f.x + 5, -68.6, f.x + 6, -0.4, -52])],
        lounge: ['Seats', round([f.x + 0.4, -73.4, f.x + 6, 0.9, -68])],
      },
    },
  ];
}
const GAME_NAMES = { main: 'Tables', play: 'Screens', arcade: 'Arcade' };
// the games lounge's stops, in the floor's frame like the others
const p104 = PLAN[104];
const stopAt = (u, v, lu, h, lv) => [...p104.at(u, v), p104.at(lu, lv)[0], h, p104.at(lu, lv)[1]];
const GAME_STOPS = {
  main: stopAt(10.6, 1.5, 4.5, 0.9, 6.6),
  play: stopAt(11.9, 6.3, 16.6, 1.1, 2.6),
  arcade: stopAt(9.7, 3.6, 6.6, 1.1, 0.8),
};

export const OFFICE_AREAS = FLOOR_NUMBERS.flatMap(placesOn);

// the open floor of one level, for the walk map
export function officeFloor(n) {
  const f = frameOf(n),
    at = (x, z) => toWorld(n, x, z),
    near = f.x - PLAN[104].D - T,
    deep = f.x - PLAN[102].D - T,
    a = PLAN[104].x,
    rect = (x0, z0, x1, z1) => [...at(x1, z0), ...at(x0, z1)],
    L = SHELL.left + 0.02;
  return {
    y: f.y,
    rects: [
      [L, f.z - a - 0.02, deep, START - 0.03],
      [L, f.z - END - T - 0.1, near, f.z - a + 0.02],
      [L, WING_Z - 0.05, f.x + 0.5, f.z - END - T],
      [L, SHELL.z1 + 0.02, f.wing - 0.02, WING_Z - 0.02],
      ...Object.values(PLAN).flatMap((p) => [
        rect(p.rect[0], p.rect[1], p.rect[2], 0.45),
        rect(p.doorX - DOOR_W / 2, -p.D - T - 0.02, p.doorX + DOOR_W / 2, -p.D + 0.02),
      ]),
    ],
    blocks: [
      ...blockers({ games: n === GAMES_FLOOR }).map((b) => {
        const [x, z] = at(b.x, b.z);
        return { x, z, w: b.w, d: b.d, ry: b.ry + HALF };
      }),
      { x: -13.05, z: -26.75, w: 2.6, d: 10.8, ry: 0 },
      ...[-4.6, -13.4, -37.6].flatMap((z) => [
        { x: L + 0.6, z, w: 0.95, d: 2.25, ry: 0 },
        { x: L + 0.4, z: z + 1.75, w: 0.5, d: 0.5, ry: 0 },
      ]),
      ...[-8.4, -9.6].map((z) => ({ x: L + 0.56, z, w: 0.8, d: 0.8, ry: 0 })),
      ...[-17.6, -20.2, -33.6].map((z) => ({ x: L + 0.4, z, w: 0.5, d: 0.5, ry: 0 })),
    ],
  };
}

// six lamps for a floor that is seen from above, or for somebody outside the suites: [x, y, z, power, reach]
export function officeLamps(n, where) {
  const f = frameOf(n),
    y = f.y + 2.5,
    near = f.x - PLAN[104].D - T,
    lobby = (SHELL.core[2] + near) / 2;
  if (where?.startsWith('lifts'))
    return [
      [lobby, y, -23.4, 7, 9],
      [lobby, y, -30.2, 7, 9],
      [-12.8, y, -9, 7, 11],
      [-12.8, y, -17.5, 6, 9],
      [-12.8, y, -37.2, 7, 10],
      [-12.6, y, -1.5, 5, 8],
    ];
  if (where)
    return [
      [f.x - 3, y, -48, 11, 13],
      [f.x - 8.6, y, -53, 11, 13],
      [f.x - 3, y, -59.5, 11, 13],
      [f.x + 4.4, y, -70, 11, 12],
      [f.x - 5.6, y, -70, 11, 13],
      [-12.6, y, -64, 8, 12],
    ];
  return [
    [...at3(n, 4.2, -5.4), 14, 14],
    [...at3(n, 13.7, -5.4), 14, 14],
    [...at3(n, 24, -4.6), 14, 14],
    [...at3(n, 33.5, -4.6), 14, 14],
    [f.x - 5.6, y, -52, 20, 20],
    [f.x - 1, y, -70, 18, 18],
  ];
}
const at3 = (n, x, z) => {
  const [a, b] = toWorld(n, x, z);
  return [a, frameOf(n).y + 2.5, b];
};
