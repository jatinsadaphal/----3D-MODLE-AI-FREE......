// Everything about the project that is text or a number lives here. Edit this file when the final CAD is ready.

export const PROJECT = {
  name: 'Prisma Business Centre',
  altName: 'Prisma Business Park',
  place: 'AB Road, Indore',
  developer: 'Sai Pari Developers',
  rera: 'P-IND-22-3744',
  address: ['474/1 AB Road, Rajendra Nagar,', 'Opposite Best Price, Rau,', 'Indore, Madhya Pradesh 452012'],
  survey: 'Survey numbers 150/1/1, 150/1/3 and 150/1/4, village Rau',
  registered: { units: 74, sold: 50, left: 24 }, // as supplied in December 2026 from the RERA index
  mapUrl: 'https://maps.app.goo.gl/NqcRw9E9PxGhKHry6',
  lat: 22.6531,
  lon: 75.8214,
  connectivity: [
    'Directly on AB Road, opposite Best Price',
    'Near Rau and Rajendra Nagar railway stations',
    'About 10 km from Sinhasa IT Park',
  ],
  amenities: [
    { icon: 'store', text: 'Commercial, shopping and office spaces' },
    { icon: 'car', text: 'Dedicated car parking' },
    { icon: 'lamp', text: 'Internal street lights' },
    { icon: 'flame', text: 'Fire protection and fire alarm system' },
    { icon: 'grid', text: 'Vitrified tile flooring' },
    { icon: 'lift', text: 'High-speed elevators' },
  ],
};

export const BUILDING = {
  // The architect's film and elevation show five office floors over the podium (floors 4 to 8). Confirm with the developer.
  floors: 8,
  // Compass direction the AB Road front faces, read off the satellite map (110 = roughly east-south-east).
  frontAzimuth: 110,
};

// The four example suites of an office floor, in order along the glass from AB Road. size only sets how wide each is drawn on
// the diagram; carpet areas are not known yet and are never shown as if they were.
export const UNITS = [
  { id: '102', size: 8.3 },
  { id: '103', size: 10.5 },
  { id: '104', size: 17 },
  { id: '101', size: 6.7 },
];

// Office floors, top to bottom: the five window bands of the architect's film.
export const FLOOR_LEVELS = Array.from({ length: BUILDING.floors - 3 }, (_, i) => BUILDING.floors - i);

// this floor shows its largest suite as a games lounge instead of an office
export const GAMES_FLOOR = 7;

// rate = fit-out cost in rupees per sq.ft.
export const THEMES = [
  {
    id: 'minimal',
    name: 'Minimalist White',
    note: 'White walls, matte black desks, track lights',
    rate: 850,
    swatches: ['#f4f3f0', '#d5d4d1', '#17181a'],
  },
  {
    id: 'warm',
    name: 'Warm Executive',
    note: 'Wood-slat wall, cove lights, brass pendants',
    rate: 1650,
    swatches: ['#e8dac4', '#7a5033', '#c89b5a'],
  },
  {
    id: 'dark',
    name: 'Dark Modern Studio',
    note: 'Charcoal walls, LED strips, herringbone floor',
    rate: 2200,
    swatches: ['#26272a', '#5a3d2b', '#ff3b30'],
  },
];

export const TIME = { min: 6, max: 22, start: 9.25 }; // hours on a 24 h clock
