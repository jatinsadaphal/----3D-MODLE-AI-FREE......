// Every space that can be sold or let, level by level, and how much is known about each. Plain data: the 3D, the unit sheet, the
// owner's dashboard and the server all read it.
//
// Numbers are ours, for finding the way, until the sanctioned floor plates arrive. When they do: change the list here, fill in
// `area` (carpet area in sq.ft.) and everything on the site follows. Until then no size, price or availability is shown unless
// the owner has entered it at /manage.
import { FLOOR_LEVELS, GAMES_FLOOR, PROJECT, UNITS } from './site.js';

export const TELL = 'Contact developer for details';

// where a fact or a shape comes from; the page says so beside it (docs/SOURCES.md has the full record)
export const SOURCES = {
  record: { name: 'Project record', line: 'Supplied from the project and its statutory papers.' },
  concept: {
    name: "Architect's concept",
    line: "Drawn from the architect's film and pictures. A concept, not the building as built.",
  },
  fitout: { name: 'Example fit-out', line: 'Our own example of what the space could become. Not a confirmed tenant.' },
  common: { name: "Architect's concept", line: 'Shared space, drawn from the same film.' },
};

// the three kinds of information, side by side on the home page
export const KNOWN = [
  {
    id: 'record',
    title: 'On record',
    line: 'From the project and its registration papers.',
    facts: [
      `RERA registration ${PROJECT.rera}`,
      PROJECT.survey,
      `${PROJECT.registered.units} registered units: ${PROJECT.registered.sold} sold, ${PROJECT.registered.left} remaining`,
      'Offices up to at least floor 3, with shops, restaurants, cafes and hospitality',
    ],
  },
  {
    id: 'concept',
    title: 'Drawn from the architect',
    line: "Measured off the architect's film. A concept, not the building as built.",
    facts: [
      'The shape of the building, its leaning glass and the far wing',
      'Garden court, escalators, open corridors, terraces and the sky lounge',
      'Office floors 4 to 8 and the number of shops',
      'Covered parking. Listings mention about 300 cars, which is a marketing figure',
    ],
  },
  {
    id: 'fitout',
    title: 'Our examples',
    line: 'Made for this site, to show what a space could become.',
    facts: [
      'The Royal Enfield showroom: a sample fit-out, not a tenant',
      'Office interiors in three styles and the games lounge',
      'Shop, cafe and restaurant layouts, and the roof garden',
      'Unit numbers, until the approved floor plans arrive',
    ],
  },
];

const two = (n) => String(n).padStart(2, '0');
const row = (level, first, from, to, use, faces) =>
  Array.from({ length: to - from + 1 }, (_, i) => ({
    code: `${first}-${two(from + i)}`,
    level,
    use,
    faces,
    area: null,
  }));

// size = how wide the box is on the site's own diagram, not a measurement
export const SPACES = [
  { code: 'G-01', level: 'g', use: 'Showroom', faces: 'AB Road', area: null, size: 12, name: 'Royal Enfield showroom' },
  { code: 'G-02', level: 'g', use: 'Showroom', faces: 'AB Road and garden drive', area: null, size: 11 },
  ...row('g', 'G', 3, 10, 'Shop', 'Garden court'),
  { code: 'G-11', level: 'g', use: 'Dining', faces: 'Garden court', area: null, size: 10 },
  ...row('l1', '1', 1, 8, 'Shop', 'Garden court'),
  { code: '2-01', level: 'l2', use: 'Dining', faces: 'AB Road and garden drive', area: null, size: 32 },
  { code: '2-02', level: 'l2', use: 'Dining', faces: 'Garden court', area: null, size: 44 },
  { code: '3-01', level: 'l3', use: 'Dining', faces: 'Garden court', area: null, size: 14, name: 'sky lounge' },
  ...[...FLOOR_LEVELS]
    .sort((a, b) => a - b)
    .flatMap((f) =>
      UNITS.map((u) => ({
        code: `${f}${u.id.slice(1)}`,
        level: `o${f}`,
        use: 'Office suite',
        faces: u.id === '102' ? 'Garden side and AB Road' : 'Garden side',
        plan: u.id,
        area: null,
        size: u.size,
        ...(f === GAMES_FLOOR && u.id === '104' && { name: 'games lounge' }),
      })),
    ),
];
const byCode = new Map(SPACES.map((s) => [s.code, s]));
export const spaceByCode = (code) => byCode.get(String(code));

export const LEVEL_NAMES = {
  roof: 'Roof garden',
  o8: 'Floor 8',
  o7: 'Floor 7',
  o6: 'Floor 6',
  o5: 'Floor 5',
  o4: 'Floor 4',
  l3: 'Podium',
  l2: 'Floor 2',
  l1: 'Floor 1',
  g: 'Ground floor',
  park: 'Parking',
};
export const LEVEL_IDS = Object.keys(LEVEL_NAMES);
export const spacesOn = (level) => SPACES.filter((s) => s.level === level);
