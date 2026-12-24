// What each level of the tower is, and the rooms you can step into. Level 0 is the ground floor.
// Prices and availability are not here: the owner sets them at /manage.
import { BUILDING, FLOOR_LEVELS, GAMES_FLOOR, UNITS } from './site';

// the levels under the offices: what they hold, and where picking one leads (a place in the tour, or a level of the 3D building)
const LOWER = {
  3: { name: 'Podium', use: 'Terrace and sky lounge', walk: 'l3' },
  2: { name: 'Floor 2', use: 'Dining terraces', walk: 'l2' },
  1: { name: 'Floor 1', use: 'Shops over the garden', walk: 'l1' },
  0: { name: 'Ground floor', use: 'Showrooms, shops and the garden court', place: 'showroom' },
};
export const FLOORS = Array.from({ length: BUILDING.floors + 1 }, (_, i) => BUILDING.floors - i).map((level) =>
  FLOOR_LEVELS.includes(level)
    ? {
        level,
        name: `Floor ${level}`,
        use: 'Offices',
        units: `${UNITS.length} suites and an open floor`,
        plan: true,
      }
    : { level, plan: false, ...LOWER[level] },
);

// rooms with a picture in public/tour, all inside the largest unit (04 on every floor)
export const ROOMS = [
  { id: 'lounge', name: 'Main area', line: 'Reception lounge with the presentation wall', spot: 'main' },
  { id: 'cabin', name: "Director's cabin", line: 'Glass-walled cabin at the leaning glass', spot: 'cabin' },
  { id: 'meeting', name: 'Meeting room', line: 'A long table by the glass', spot: 'meeting' },
];
const GAMES = [
  { id: 'games', name: 'Games hall', line: 'Pool, table tennis, carrom and arcade machines', spot: 'main' },
  { id: 'play', name: 'Console and VR lounge', line: 'Two console screens with sofas, two VR circles', spot: 'play' },
];
export const roomsOn = (level) => (level === GAMES_FLOOR ? GAMES : ROOMS);
export const ALL_ROOMS = [...ROOMS, ...GAMES];

// places you can step into straight from the building, shown with an example tenant
export const PLACES = [
  {
    id: 'showroom',
    film: 'shop1',
    name: 'Royal Enfield showroom',
    short: 'Showroom',
    line: 'Ground floor, shown fitted out for Royal Enfield',
  },
  {
    id: 'cafe',
    film: 'cafe1',
    name: 'Sky lounge',
    short: 'Sky lounge',
    line: 'The glass box over the terrace, with tables and a bar',
  },
];
export const AREAS = {
  work: 'Workstations',
  reception: 'Reception desk',
  corner: 'Discussion corner',
  open: 'Open floor',
  wing: 'Garden wing',
};
