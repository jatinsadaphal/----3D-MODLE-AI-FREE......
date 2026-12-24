import { create } from 'zustand';
import { THEMES, TIME } from '../config/site';
import { track } from '../lib/track';

// what the link asked for, kept because the address changes as people move about
export const LINK = new URLSearchParams(typeof location === 'undefined' ? '' : location.search);

export const useApp = create((set, get) => ({
  ready: false,
  progress: 0,
  furnishing: false, // a link leads to an office floor that is still being furnished: the loading screen stays
  hold: null, // the place somebody wants to enter as soon as its floor is furnished
  flat: false, // this browser cannot draw 3D, pictures are shown instead
  broken: null, // 'load' = the models did not arrive, 'lost' = the graphics card dropped the picture
  contract: null, // what the scene offers: places, their stops, walk maps (see scene/explore/contract.js)

  mode: 'building', // building | level (one floor open) | flying | inside | bike
  level: null, // the open floor, or the one somebody walks on: roof, o8..o4, l3, l2, l1, g, park
  on: null, // the walk map underfoot
  pick: null, // the place chosen in an open floor
  riding: null, // the name of the floor the lift is going to
  liftOpen: false, // the lift's buttons, while walking
  place: null, // where somebody is or is going: showroom, garden, 104 ...
  hall: 'off', // the showroom's models: off, asked, loading, ready or failed
  hallAt: 0, // how much of them has arrived, 0 to 1
  bike: null, // the motorcycle being looked at
  overBike: null, // the one under the pointer
  hover: null,
  spot: null,
  theme: THEMES[0].id,
  hours: TIME.start,
  panel: typeof window !== 'undefined' && window.innerWidth >= 1024,
  info: false,
  guide: null, // while the building shows itself: { i, n, title, line }

  set: (p) => set(p),
  setTheme: (theme) => {
    if (theme !== get().theme) {
      track('style', theme);
      set({ theme });
    }
  },
  setHours: (h) => set({ hours: Math.min(TIME.max, Math.max(TIME.min, h)) }),
}));

// Commands the interface sends to the camera. Rig.jsx fills these in.
export const camera = {
  enter: () => {},
  exit: () => {},
  open: () => {}, // a level
  close: () => {}, // back to the whole building
  lift: () => {}, // to another floor while walking
  ride: () => {}, // on the moving stairs
  goTo: () => {},
  zoom: () => {},
  unzoom: () => {},
  look: () => {}, // to one motorcycle
  leave: () => {}, // and back to walking
  busy: () => false, // is it on its way somewhere?
  bikes: {},
};

export function clockLabel(h) {
  const total = Math.round(h * 60);
  const hour = Math.floor(total / 60);
  const part =
    h < 7.5
      ? 'Early morning'
      : h < 12
        ? 'Morning'
        : h < 16.25
          ? 'Afternoon'
          : h < 18.75
            ? 'Evening'
            : h < 20
              ? 'Dusk'
              : 'Night';
  return { part, time: `${((hour + 11) % 12) + 1}:${String(total % 60).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}` };
}
