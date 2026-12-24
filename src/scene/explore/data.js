// The building as the explorer knows it: its levels, the places on each one, where people can walk and what stands in the way.
// Lines and heights come from blender/spec.py through building/data.json. x runs along AB Road, z towards it, y up.
// kind says how sure we are: concept = drawn from the architect's film, fitout = our own example, common = shared space.
import data from '../building/data.json';
import plan from '../showroom/plan.json';
import { FLOOR, HALL, ZONES } from '../showroom/info';
import { OFFICE_AREAS, officeFloor } from './offices';

export const spec = data.spec;
export const EYE = 1.62;
const { G, L1, L2, L3, PARK, ROOF, OFFICE, LOUNGE, BAYS } = spec;

export const officeOf = (level) => (/^o[4-8]$/.test(level || '') ? +level[1] : null);

// top to bottom, the way they are listed beside the building
export const LEVELS = [
  { id: 'roof', short: 'R', name: 'Roof garden', y: ROOF, kind: 'fitout', line: 'A garden terrace over AB Road' },
  ...[8, 7, 6, 5, 4].map((n) => ({
    id: `o${n}`,
    short: String(n),
    name: `Floor ${n}`,
    y: OFFICE[n],
    kind: 'concept',
    line: 'Office suites behind the leaning glass',
  })),
  { id: 'l3', short: '3', name: 'Podium', y: L3, kind: 'concept', line: 'Open terrace and the sky lounge' },
  { id: 'l2', short: '2', name: 'Floor 2', y: L2, kind: 'concept', line: 'Dining terraces' },
  { id: 'l1', short: '1', name: 'Floor 1', y: L1, kind: 'concept', line: 'Shops over the garden' },
  { id: 'g', short: 'G', name: 'Ground floor', y: G, kind: 'concept', line: 'Showrooms, shops and the garden court' },
  { id: 'park', short: 'P', name: 'Parking', y: PARK, kind: 'concept', line: 'Covered parking under the deck' },
];
export const levelOf = (id) => LEVELS.find((l) => l.id === id);

// a piece of floor: across, then depth from the street, as in the drawings
const R = (x0, x1, y0, y1) => [x0, -y1, x1, -y0];
const at = (x, y) => [x, -y];
// a stop: standing at (x, y), looking at (x, height, y)
const S = (x, y, lx, h, ly) => [x, -y, lx, h, -ly];

const SHOP = {
  cafe: ['Cafe', 'Counter at the back, tables to the glass.'],
  gallery: ['Gallery', 'White walls, plinths and pictures.'],
  shell: ['Open shell', 'Plain walls, tiled floor and light, ready to fit out.'],
  books: ['Bookshop', 'Shelves on both sides and a long table.'],
  salon: ['Salon', 'Four stations along one wall.'],
};
const FIT = [
  ['cafe', 'gallery', 'shell', 'books', 'salon', 'cafe', 'shell', 'gallery'],
  ['shell', 'salon', 'cafe', 'gallery', 'shell', 'books', 'cafe', 'shell'],
];
const shops = (level, y) =>
  FIT[level === 'g' ? 0 : 1].map((fit, i) => {
    const a = BAYS[i] + 0.12,
      b = BAYS[i + 1] - 0.12,
      c = (a + b) / 2;
    const code = level === 'g' ? `G-${String(i + 3).padStart(2, '0')}` : `1-${String(i + 1).padStart(2, '0')}`;
    return {
      id: `shop-${level === 'g' ? 'g' : 'f'}${i + 1}`,
      code,
      level,
      y,
      name: `Shop ${code}`,
      use: 'Retail',
      kind: 'fitout',
      fit,
      line: `${SHOP[fit][1]} Shown as a ${SHOP[fit][0].toLowerCase()}, opening onto the garden court.`.replace(
        'a open shell',
        'an open shell',
      ),
      box: R(-14.2, -0.2, a, b),
      h: 3,
      tag: [-0.1, 2.5, -c],
      stops: { main: ['Inside', S(-1.1, a + 1.8, -9, 1.15, c)], back: ['To the glass', S(-10.6, c + 0.7, 2, 1.2, c)] },
    };
  });

const cafeStops = {
  main: ['Tables', S(12.3, 9.9, 15.6, 1.5, 20)],
  counter: ['Bar', S(12.3, 19.9, 8.6, 1.2, 12.4)],
  view: ['Garden view', S(15.2, 18.4, 21, -1.4, 40)],
};

export const AREAS = [
  {
    id: 'showroom',
    code: 'G-01',
    level: 'g',
    y: FLOOR,
    name: 'Royal Enfield showroom',
    use: 'Showroom',
    kind: 'fitout',
    line: 'The corner on AB Road behind a wall of street glass: ten motorcycles, riding gear, a lounge and a delivery bay.',
    box: [HALL.x0, HALL.z0, HALL.x1, HALL.z1],
    h: HALL.h,
    tag: [-4, 3.6, 1.2],
    big: true,
    stops: {
      main: ['Entrance', ZONES.main],
      display: ['Motorcycles', ZONES.display],
      reception: ['Reception', ZONES.reception],
      lounge: ['Lounge', ZONES.lounge],
      gear: ['Riding gear', ZONES.gear],
      consult: ['Consultation', ZONES.consult],
      delivery: ['Delivery', ZONES.delivery],
    },
  },
  {
    id: 'corner',
    code: 'G-02',
    level: 'g',
    y: G,
    name: 'Glass showroom',
    use: 'Showroom',
    kind: 'fitout',
    line: 'Glass on three sides and a full double height, between the passage and the garden drive.',
    box: R(9.7, 15.2, -1.1, 27.4),
    h: 5.6,
    tag: [15.3, 3.4, -13],
    stops: {
      main: ['Inside', S(10.4, 10.4, 13.6, 1.3, 1.5)],
      street: ['Street end', S(14.2, 1.2, 10.5, 1.5, 14)],
    },
  },
  {
    id: 'lobby',
    eye: 1.15,
    level: 'g',
    y: G,
    name: 'Lift lobby',
    use: 'Shared',
    kind: 'common',
    line: 'Four lifts to every level, the desk and seats, reached from the passage.',
    box: R(-11.8, 5.2, 21.3, 31.9),
    h: 3,
    tag: [4.6, 2.4, -26],
    stops: {
      main: ['Lobby', S(3.9, 25.6, -8, 1.3, 27)],
      lifts: ['Lifts', S(-8.6, 27.6, -11.9, 1.4, 25.6)],
    },
  },
  {
    id: 'garden',
    open: true,
    level: 'g',
    y: G,
    name: 'Garden court',
    use: 'Shared',
    kind: 'concept',
    line: 'A lawn over the parking with timber bridges, palms and seats, and shops on two levels around it.',
    box: R(6.6, 21.4, 36.2, 58.9),
    also: [
      R(-0.1, 6.6, 32, 65),
      R(6.6, 17, 32, 36.2),
      R(6.6, 17, 58.9, 64.9),
      R(-13.8, 16.8, -2.9, -1.2),
      R(5.6, 9.2, -2.2, 33.4),
    ],
    h: 4,
    tag: [14, 1.7, -47.5],
    stops: {
      main: ['Garden', S(15.2, 57.8, 4.2, 3.6, 38)],
      stairs: ['Escalators', S(7.6, 55.4, 4.6, 2.6, 44)],
      walk: ['Arcade', S(1.5, 35.4, 1.7, 1.5, 58)],
      passage: ['Passage', S(7.5, 1.4, 7.4, 1.7, 24)],
    },
  },
  ...shops('g', G),
  {
    id: 'hall',
    eye: 0.86,
    code: 'G-11',
    level: 'g',
    y: G,
    name: 'Garden hall',
    use: 'Dining',
    kind: 'fitout',
    line: 'A double-height glass hall under the far wing, looking down the garden.',
    box: R(-0.9, 9.3, 65.1, 74.8),
    h: 5.6,
    tag: [9.6, 3.2, -69],
    stops: {
      main: ['Inside', S(5.6, 66.1, 1.2, 1.4, 72.6)],
      window: ['Garden side', S(1.2, 73.4, 9.4, 1.2, 60)],
    },
  },
  ...shops('l1', L1),
  {
    id: 'gallery',
    eye: 1.45,
    level: 'l1',
    y: L1,
    name: 'Bridge gallery',
    use: 'Shared',
    kind: 'concept',
    line: 'Seats over the passage, between the lifts and the escalators.',
    box: R(-11.8, 16.2, 21.4, 31.9),
    also: [R(-0.1, 6.3, 31.9, 64.8)],
    h: 2.8,
    tag: [10.6, 1.9, -29.8],
    stops: {
      main: ['Gallery', S(15.0, 31.0, 4, 1.2, 26)],
      landing: ['Escalators', S(5.4, 42.2, 3.4, 1.5, 33)],
    },
  },
  {
    id: 'dining',
    eye: 1.35,
    code: '2-01',
    level: 'l2',
    y: L2,
    name: 'Terrace restaurant',
    use: 'Dining',
    kind: 'fitout',
    line: 'One large room behind slim fins, with a deck all round it over the street and the garden drive.',
    box: R(-13.1, 12.3, 2.1, 30.1),
    also: [R(-14, 14.8, -1.4, 31.9)],
    h: 3.3,
    tag: [13, 2.3, -14],
    big: true,
    stops: {
      main: ['Inside', S(9.8, 28.2, -4, 1.1, 8)],
      bar: ['Bar', S(-6.8, 15.1, -11.6, 1.25, 9)],
      deck: ['Street deck', S(14.2, -0.7, -2, 1.3, 0.8)],
    },
  },
  {
    id: 'dining2',
    eye: 1.3,
    code: '2-02',
    level: 'l2',
    y: L2,
    name: 'Garden terrace',
    use: 'Dining',
    kind: 'fitout',
    line: 'A long open floor above the shops, planted along the edge.',
    box: R(-13.8, 0.1, 32.3, 64.6),
    also: [R(-13.9, 9.7, 64.6, 75.1)],
    h: 3.3,
    tag: [0.6, 2.2, -48],
    stops: {
      main: ['Terrace', S(-1.4, 36.4, -5, 1.1, 58)],
      far: ['Wing', S(8.2, 73.6, -4, 1.2, 62)],
    },
  },
  {
    id: 'terrace',
    open: true,
    level: 'l3',
    y: L3,
    name: 'Podium terrace',
    use: 'Hospitality',
    kind: 'concept',
    line: 'Timber deck and planters under the office block, open to the street and the garden.',
    box: R(-13.8, 13.3, 1.1, 30.7),
    h: 3,
    tag: [-3.5, 1.9, -9],
    stops: {
      main: ['Over AB Road', S(-3.4, 8.4, 6, 1.4, -4)],
      glass: ['Leaning glass', S(9.4, 27.4, 9.6, 5.2, 60)],
      seats: ['Seats', S(3.6, 20.2, -5, 0.9, 16.6)],
    },
  },
  {
    id: 'cafe',
    eye: 1.0,
    code: '3-01',
    level: 'l3',
    y: LOUNGE,
    name: 'Sky lounge',
    use: 'Dining',
    kind: 'concept',
    line: 'The glass box that hangs over the terrace: dining, a bar and the whole garden below.',
    box: R(5.5, 16, 9.0, 21.0),
    h: 4,
    tag: [16.4, 3.2, -15],
    big: true,
    stops: cafeStops,
  },
  {
    id: 'roofgarden',
    open: true,
    level: 'roof',
    y: ROOF + 0.12,
    name: 'Roof garden',
    use: 'Hospitality',
    kind: 'fitout',
    line: 'Seats, parasols and planting above floor 8. Our idea for the roof; the film does not show it.',
    box: R(-12.8, -1.7, 1.8, 20.4),
    h: 3,
    tag: [-7.5, 2.4, -11],
    stops: {
      main: ['Garden', S(-3.4, 18.8, -9.4, 1.0, 6)],
      street: ['Over AB Road', S(-7.8, 3.0, -4, 0.9, -12)],
    },
  },
  {
    id: 'parking',
    eye: 1.5,
    level: 'park',
    y: PARK,
    name: 'Covered parking',
    use: 'Parking',
    kind: 'concept',
    line: 'Marked bays, two lanes and the lift lobby, half a level under the garden.',
    box: R(-14.3, 18, -0.3, 75.2),
    h: 2.4,
    tag: [-6.2, 1.9, -16],
    stops: {
      main: ['Lane', S(-6.2, 3.2, -6, 1.1, 40)],
      lifts: ['Lift lobby', S(-10.4, 28.6, -12, 1.2, 25)],
      wells: ['Under the garden', S(9.7, 49.0, 4.4, 1.6, 40)],
    },
  },
];
AREAS.push(...OFFICE_AREAS);
export const areaById = (id) => AREAS.find((a) => a.id === id);
// the same kind of shop in each of its example fit-outs, on the level somebody is on: [name, place]
export const fitsOn = (level) =>
  Object.entries(SHOP).map(([fit, [name]]) => [name, AREAS.find((a) => a.level === level && a.fit === fit)]);
export const areaByCode = (code) => AREAS.find((a) => a.code === code);
// what a link asks for: a place by its name or its unit's number, or a level. Older links name a plan and a floor
export function linkOf(q) {
  const unit = q.get('unit'),
    asked = q.get('place') || (unit && `${q.get('floor') || 8}${unit.slice(-2)}`),
    place = areaById(asked) || areaByCode(asked);
  return { id: place?.id, level: place?.level || q.get('level') || (q.get('floor') && `o${q.get('floor')}`) };
}
export const areasOn = (level) => AREAS.filter((a) => a.level === level);

// ---- walking. One map for each floor: pieces of open floor that touch, and what stands on them
const door = (x, i, y0 = 1.35, y1 = 2.55) => R(x - 0.4, x + 0.4, BAYS[i] + y0, BAYS[i] + y1);
const bays = () => FIT[0].flatMap((_, i) => [R(-13.2, -0.2, BAYS[i] + 0.12, BAYS[i + 1] - 0.12), door(-0.1, i)]);
const box = (x, y, w, d, ry = 0) => ({ x, z: -y, w, d, ry });
const FLOORS = {
  g: {
    y: G,
    rects: [
      [HALL.x0, HALL.z0 + 0.05, 5.25, 1.0],
      R(0.95, 3.65, -2.0, -0.9), // the showroom's door
      R(-13.8, 16.7, -2.85, -1.35), // along the street glass
      R(5.9, 9.0, -2.0, 33.3), // passage
      R(9.75, 15.15, -1.05, 27.35),
      R(8.8, 9.9, 7.4, 9.4),
      R(-11.75, 5.0, 21.35, 31.85),
      R(4.6, 6.2, 24.4, 27.1),
      R(-0.02, 15.85, 32.05, 33.25),
      R(-0.02, 2.8, 32.05, 64.9), // arcade
      ...bays(),
      R(2.6, 16.9, 63.1, 64.8),
      R(4.35, 6.55, 64.5, 65.4),
      R(-0.85, 9.15, 65.1, 74.7),
      ...spec.DECKS.map(([a, b, c, d]) =>
        R(a - 0.4, b + 0.4, c - (c < 40 || c > 58 ? 0.4 : 0), d + (c < 40 || c > 58 ? 0.4 : 0)),
      ),
      R(6.65, 21.3, 36.2, 58.9),
      R(9.4, 16.75, 64.6, 74.5),
    ],
    blocks: [
      ...plan.blocks.map((b) => ({ x: b.x, z: b.z, w: b.w, d: b.d, ry: b.ry })),
      ...[3, 9, 15, 21].map((y) => box(12.35, y, 2.2, 1.1)),
      box(-1.7, 29.65, 3.9, 0.8),
      box(-13.05, 26.75, 2.6, 10.8),
      ...shopBlocks(0),
      box(-0.25, 69.8, 0.8, 5.7),
    ],
  },
  l1: {
    y: L1,
    rects: [
      R(-0.02, 2.8, 32.05, 64.6),
      R(2.4, 6.25, 39.05, 43.05),
      R(-11.75, 4.8, 21.35, 31.85),
      R(4.4, 16.15, 27.7, 31.8),
      R(-0.02, 2.8, 31.4, 32.4),
      ...bays(),
    ],
    blocks: [box(-13.05, 26.75, 2.6, 10.8), ...shopBlocks(1)],
  },
  l2: {
    y: L2,
    rects: [
      R(-13.9, 14.75, -1.35, 1.9),
      R(-13.05, 12.3, 2.1, 30.1),
      R(-1.15, 0.75, 1.6, 2.4),
      R(12.55, 14.75, -1.35, 31.6),
      R(12.0, 12.9, 17.4, 19.2),
      R(-13.05, 14.75, 30.35, 31.6),
      R(-13.05, 3.9, 29.8, 32.6),
      R(-13.8, 0.05, 32.0, 65.0),
      R(-13.8, 9.65, 64.9, 75.0),
    ],
    blocks: [
      box(-13.05, 26.75, 2.6, 10.8),
      box(-9.4, 11.75, 0.9, 13.6),
      box(-12.7, 11.75, 0.8, 13.6),
      box(4.7, 26.3, 4.0, 6.8),
      ...[-8.4, 0.2, 6.4, 12.9].map((x) => box(x, 0.9, 0.6, 0.6)),
      ...spec.COLUMNS.slice(1).flatMap((y) => (y > 32 ? [0.2] : [0.2, 12]).map((x) => box(x, y, 0.65, 0.65))),
    ],
  },
  l3: {
    y: L3,
    rects: [R(-13.8, 13.35, 1.15, 30.75)],
    blocks: [
      box(-13.05, 26.75, 2.6, 10.8),
      box(4.7, 26.8, 4.1, 6.2),
      box((spec.CORE[0] + spec.CORE[1]) / 2, (spec.CORE[2] + spec.CORE[3]) / 2, 3.9, 4.4),
      ...spec.COLUMNS.filter((y) => y < 32).flatMap((y) => spec.COL_X.map((x) => box(x, y, 0.75, 0.75))),
    ],
  },
  lounge: {
    y: LOUNGE,
    rects: [R(5.75, 15.85, 9.05, 21.0)],
    blocks: [
      box(6.2, 15.3, 1.7, 3.9),
      box(9.0, 13.3, 3.8, 0.25),
      box(9.0, 17.3, 3.8, 0.25),
      box(10.95, 15.3, 0.75, 4.3),
    ],
  },
  roof: { y: ROOF + 0.12, rects: [R(-12.75, -1.75, 1.85, 20.35)], blocks: [] },
  park: {
    y: PARK,
    rects: [R(-14.2, 17.9, -0.2, 75.1)],
    blocks: [
      ...[-9.45, -3.15, 1.7, 6.55, 12.85].flatMap((x) =>
        Array.from({ length: 9 }, (_, i) => box(x, 2.6 + 8.1 * i, 0.6, 0.6)),
      ),
      box(-13.05, 26.75, 2.4, 10.6),
      box(-10.8, 21.4, 2.3, 0.1),
      box(-10.8, 32.1, 2.3, 0.1),
      box(-9.7, 23.45, 0.1, 4.1),
      box(-9.7, 29.75, 0.1, 4.6),
    ],
  },
};
export const floorOf = (key) => FLOORS[key] ?? officeFloor(officeOf(key));
// counters, shelves and plinths inside the example shops
function shopBlocks(row) {
  return FIT[row].flatMap((fit, i) => {
    const a = BAYS[i] + 0.12,
      b = BAYS[i + 1] - 0.12,
      c = (a + b) / 2,
      xb = -13.5;
    if (fit === 'cafe') return [box(xb + 1.33, c - 0.3, 0.7, b - a - 1.2)];
    if (fit === 'books')
      return [box(xb + 6.4, a + 0.16, 11.6, 0.34), box(xb + 6.4, b - 0.16, 11.6, 0.34), box(xb + 7.55, c, 2.1, 0.8)];
    if (fit === 'gallery') return [0, 1, 2].map((k) => box(xb + 2.75 + k * 3.6, c, 1.1, 0.7));
    if (fit === 'salon') return [box(xb + 5.95, a + 0.16, 8.8, 0.34), box(-2.25, b - 1.1, 0.7, 1.6)];
    return [];
  });
}
// how much floor the loose things take: across, deep
export const FEET = {
  cafe4: [1.7, 1.7],
  cafe2: [0.8, 1.8],
  dine: [2.0, 1.8],
  sofa: [2.2, 0.95],
  armchair: [0.85, 0.85],
  low_table: [1.1, 0.6],
  stool: [0.4, 0.4],
  bench: [2.0, 0.55],
  bench_l: [2.9, 0.8],
  parasol: [0.6, 0.6],
  yucca: [0.45, 0.45],
  palm: [0.55, 0.55],
  car_a: [2.0, 4.8],
  car_b: [1.9, 4.7],
  car_c: [1.85, 4.0],
  car_d: [2.0, 4.8],
  car_e: [1.9, 4.7],
  car_f: [1.85, 4.0],
};
export const floorKey = (area) => (area.id === 'cafe' ? 'lounge' : area.level);

// moving stairs: stand at one end, arrive at the other. [from floor, where to stand, to floor, where you arrive, look back point]
export const RIDES = [
  { a: ['g', ...at(3.95, 50.7)], b: ['l1', ...at(3.95, 42.0)], x: 3.95, y: [49.3, 43.2] },
  { a: ['g', ...at(5.6, 50.7)], b: ['l1', ...at(5.6, 42.0)], x: 5.6, y: [49.3, 43.2] },
  { a: ['l1', ...at(3.95, 40.3)], b: ['l2', ...at(3.7, 31.2)], x: 3.95, y: [38.9, 33.4] },
  { a: ['l1', ...at(5.6, 40.3)], b: ['l2', ...at(5.6, 31.2)], x: 5.6, y: [38.9, 33.4] },
  { a: ['l2', ...at(3.9, 30.9)], b: ['l3', ...at(3.9, 22.5)], x: 3.9, y: [29.6, 24.0] },
  { a: ['l2', ...at(5.5, 30.9)], b: ['l3', ...at(5.5, 22.5)], x: 5.5, y: [29.6, 24.0] },
];
