// "Show me around": the camera's own commands, one after the other, with a line for each. It stops at the first touch and leaves
// the visitor standing where they are.
import { useApp, camera as api } from '../../state/store';

const get = useApp.getState,
  set = useApp.setState;
let run = 0; // each start gets a number; an older one that finds itself outdated ends quietly

const wait = (s) => new Promise((r) => setTimeout(r, s * 1000));
const until = async (ok, most = 20) => {
  const end = performance.now() + most * 1000;
  while (performance.now() < end) {
    if (ok()) return true;
    await wait(0.08);
  }
  return false;
};
const settled = () => !api.busy() && !get().riding && get().mode !== 'flying';
const arrive = async (s = 1.4) => {
  await wait(0.25);
  await until(settled);
  await wait(s);
};

const STEPS = [
  {
    title: 'Prisma Business Centre',
    line: 'Showrooms and shops round a garden court, offices above',
    go: async () => {
      // the way in passes the big showroom, so it should be furnished by then
      if (get().mode === 'level') api.close();
      await wait(2.4);
      await until(() => ['ready', 'failed'].includes(get().hall), 4);
    },
  },
  {
    title: 'In from AB Road',
    line: 'Up the steps and through the passage, showrooms behind glass on both sides',
    go: async () => {
      api.enter('garden', 'passage');
      await arrive(0.8);
      api.goTo('walk');
      await arrive(1.2);
    },
  },
  {
    title: 'The garden court',
    line: 'A lawn over the parking, shops on two levels, escalators to the terraces',
    go: async () => {
      api.goTo('stairs');
      await arrive(1.8);
    },
  },
  {
    title: 'Up through the shops',
    line: 'Open corridors on floor 1, dining on floor 2',
    go: async () => {
      api.ride(0);
      await arrive(0.3);
      api.ride(2);
      await arrive(0.3);
      api.ride(4);
      await arrive(0.6);
    },
  },
  {
    title: 'The podium terrace',
    line: 'Timber deck and planters under the office block, looking over AB Road',
    go: async () => {
      api.goTo('main', 'terrace');
      await arrive(2);
    },
  },
  {
    title: 'The sky lounge',
    line: 'A glass box over the terrace: tables, a bar and the garden below',
    go: async () => {
      api.goTo('main', 'cafe');
      await arrive(2.6);
      get().setHours(19.4);
      await wait(3.4);
    },
  },
  {
    title: 'An office behind the leaning glass',
    line: 'Floor 8 after sunset, in one of three styles',
    go: async () => {
      get().setTheme('warm');
      api.lift('o8', '804');
      await arrive(2.6);
      api.goTo('window');
      await arrive(2.2);
    },
  },
  {
    title: 'A showroom on the corner',
    line: 'Shown fitted out for Royal Enfield, as an example',
    go: async () => {
      if (!(await until(() => get().hall === 'ready', 12))) return;
      api.lift('g', 'showroom');
      await arrive(2);
      api.goTo('display');
      await arrive(1);
      api.look('hero');
      await wait(4.5);
      api.leave();
      await arrive(0.4);
    },
  },
  {
    title: 'Now have a look yourself',
    line: 'Pick a level, or touch the building',
    go: async () => {
      if (get().mode === 'inside') {
        api.exit();
        await arrive(0.2);
      }
      if (get().mode === 'level') api.close();
      await wait(4);
    },
  },
];

export async function start() {
  const me = ++run;
  if (get().hall === 'off') set({ hall: 'asked' });
  set({ panel: false, liftOpen: false, hours: Math.min(get().hours, 17) });
  for (const [i, s] of STEPS.entries()) {
    set({ guide: { i, n: STEPS.length, title: s.title, line: s.line } });
    await Promise.race([s.go(), until(() => run !== me, 90)]);
    if (run !== me) return;
  }
  set({ guide: null });
}
export function stop() {
  if (!get().guide) return;
  run++;
  set({ guide: null });
}
