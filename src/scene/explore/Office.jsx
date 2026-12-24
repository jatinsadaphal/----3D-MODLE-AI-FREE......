// The inside of the office floors. One set of suites serves all five: it stands on whichever floor is open or walked on, in the
// style that was picked, and floor 7 swaps its largest suite for the games lounge. Nothing here is built until the building
// itself is on screen, and then in small steps.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useThree } from '@react-three/fiber';
import gsap from 'gsap';
import { useApp } from '../../state/store';
import { rig, uFloorY, wipes } from '../lib/materials';
import { buildGames, buildSuites } from '../procedural/interiors';
import { buildEnds, buildShared, buildSide, numberDoors } from '../procedural/common';
import { GAMES_FLOOR } from '../../config/site';
import { LITE } from '../lib/device';
import { makeShaders, pacer, quiet, rehearse } from '../lib/quiet';
import { frameOf } from './offices';
import { officeOf } from './data';
import { world } from './World';

// the last figure of a suite's number: 4 is the largest one
const unitOf = (id) => /^\d0([1-4])$/.exec(id || '')?.[1];
// somebody who has opened an office floor, or stands on one, is waiting for it; the guide comes by once the showroom is ready
const urgent = () => {
  const { level, guide, hall } = useApp.getState();
  return !!officeOf(level) || (!!guide && hall !== 'loading');
};
const idle = () => quiet(urgent);

export default function Office() {
  const { gl, scene, camera } = useThree(),
    ready = useApp((s) => s.ready),
    level = useApp((s) => s.level),
    theme = useApp((s) => s.theme);
  const o = useRef(null);
  if (!o.current) {
    const root = new THREE.Group(), // moves up and down with the floor
      turn = new THREE.Group(); // carries the plan's own frame
    root.name = 'Office_floor';
    turn.rotation.y = Math.PI / 2;
    root.add(turn);
    root.visible = false;
    o.current = {
      root,
      turn,
      n: null,
      themes: {},
      ends: {},
      jobs: {},
      open: false,
      shown: null,
      queue: [],
      working: false,
    };
  }

  useEffect(() => {
    const s = o.current;
    scene.add(s.root);
    // what may be seen now: the picked style, the right floor's ends, no ceilings while the floor is open
    s.show = () => {
      const games = s.n === GAMES_FLOOR && !!s.games;
      for (const [id, t] of Object.entries(s.themes))
        for (const [part, g] of Object.entries(t)) {
          const on = (id === s.shown || id === s.leaving) && !(part === 'big' && games);
          g.root.visible = on;
          g.ceil.visible = on && !s.open;
        }
      if (s.games) {
        s.games.root.visible = games;
        s.games.ceil.visible = games && !s.open;
      }
      for (const [n, g] of Object.entries(s.ends)) {
        g.root.visible = +n === s.n;
        g.ceil.visible = +n === s.n && !s.open;
      }
      rig.dirtyShadow = true;
    };
    world.office = {
      root: s.root,
      // is everything floor n needs here? id = one suite: then its own rooms are enough
      ready(n, style, id) {
        const { big, rest } = s.themes[style] || {},
          unit = unitOf(id),
          largest = n === GAMES_FLOOR ? s.games : big;
        const rooms = !unit ? largest && rest : unit === '4' ? largest : rest;
        return !!(s.shared && s.ends[n] && rooms);
      },
      // stand on floor n, or go away
      at(n) {
        if (s.n === n) return;
        s.n = n;
        s.root.visible = !!n;
        if (n) {
          const f = frameOf(n);
          s.root.position.y = f.y;
          s.turn.position.set(f.x, 0, f.z);
          uFloorY.value = f.y;
          if (s.shared) numberDoors(n);
          s.root.updateMatrixWorld(true);
        }
        s.show();
      },
      open(on) {
        if (s.open === on) return;
        s.open = on;
        s.show();
      },
    };
    const S = s;
    return () => {
      scene.remove(S.root);
      world.office = null;
    };
  }, [scene]);

  // every part is prepared on the graphics card before it is shown, so the picture never stops for it
  const add = async (g, to, rest) => {
    for (const x of [g, rest].filter(Boolean)) {
      await makeShaders({ gl, scene, camera, root: x, urgent });
      x.visible = false;
      to.add(x);
      x.updateMatrixWorld(true);
      await rehearse({ gl, scene, camera, root: x, urgent });
    }
    o.current.root.updateMatrixWorld(true);
  };
  // One job after the other, each made once. What the visitor is waiting for goes first: the walls, the ends of the open floor,
  // then the picked style, largest suite first unless somebody is on the way to another one.
  const rank = (key) => {
    const { level, theme: now, hold, place } = useApp.getState(),
      n = officeOf(level) || 8,
      small = '123'.includes(unitOf(hold || place) || '4'),
      order = [
        'walls',
        `ends${n}`,
        ...(n === GAMES_FLOOR ? ['games'] : []),
        ...(small ? ['rest', 'big'] : ['big', 'rest']).map((part) => now + part),
      ],
      at = order.indexOf(key);
    return at < 0 ? 9 : at;
  };
  const work = async () => {
    const s = o.current;
    if (s.working) return;
    s.working = true;
    while (s.queue.length) {
      s.queue.sort((a, b) => rank(a.key) - rank(b.key));
      const { key, job, done } = s.queue.shift();
      await idle();
      await job().catch((e) => console.error('[Prisma] office floor:', key, e));
      s.show?.();
      done();
    }
    s.working = false;
  };
  const make = (key, job) => {
    const s = o.current;
    s.jobs[key] ??= new Promise((done) => {
      s.queue.push({ key, job, done });
      queueMicrotask(work);
    });
    return s.jobs[key];
  };
  const shell = (n) => {
    make('walls', async () => {
      const s = o.current,
        a = await buildShared(pacer(urgent));
      await idle();
      const b = await buildSide(pacer(urgent));
      await add(a, s.turn);
      await add(b, s.root);
      a.visible = b.visible = true;
      s.shared = true;
      if (s.n) numberDoors(s.n);
    });
    return make(`ends${n}`, async () => {
      const s = o.current,
        g = await buildEnds(n, pacer(urgent));
      await add(g.root, s.root, g.ceil);
      s.ends[n] = g;
    });
  };
  const style = (id) =>
    ['big', 'rest'].map((part) =>
      make(id + part, async () => {
        const s = o.current,
          g = await buildSuites(id, part === 'big' ? ['104'] : ['102', '103', '101', 'open'], pacer(urgent));
        await add(g.root, s.turn, g.ceil);
        (s.themes[id] ??= {})[part] = g;
        s.shown ??= id;
      }),
    )[1];
  const games = () =>
    make('games', async () => {
      const s = o.current,
        g = await buildGames(pacer(urgent));
      await add(g.root, s.turn, g.ceil);
      s.games = g;
    });

  // the picked style and the top floor first, the rest once somebody is interested in the offices
  const n = officeOf(level);
  useEffect(() => {
    if (!ready) return;
    const wait = setTimeout(
      () => {
        shell(n || 8);
        style(useApp.getState().theme);
        if (n === GAMES_FLOOR) games();
        // phones make the other styles only when they are picked
        if (n && !LITE) {
          for (const id of ['minimal', 'warm', 'dark']) style(id);
          games();
        }
      },
      n ? 0 : 300,
    );
    return () => clearTimeout(wait);
  }, [ready, n]); // eslint-disable-line react-hooks/exhaustive-deps

  // the new style spreads out from the visitor in a circle and wipes the old one away under it
  useEffect(() => {
    const s = o.current;
    if (!ready || s.shown === theme || !s.shown) {
      if (!s.shown && ready && s.jobs[theme + 'rest'] === undefined && Object.keys(s.jobs).length) style(theme);
      return;
    }
    let live = true;
    style(theme).then(() => {
      if (!live || s.shown === theme) return;
      s.run?.progress(1);
      const from = s.shown,
        a = wipes[from],
        b = wipes[theme],
        inside = useApp.getState().mode === 'inside',
        f = s.n ? frameOf(s.n) : null,
        c = inside || !f ? camera.position : new THREE.Vector3(f.x - 4, f.y, -22),
        r = { v: 0 };
      s.leaving = from;
      s.shown = theme;
      a.uWipe.value.set(c.x, c.y, c.z, 0);
      b.uWipe.value.set(c.x, c.y, c.z, 0);
      a.uDir.value = -1;
      b.uDir.value = 1;
      s.show();
      s.run = gsap.to(r, {
        v: inside ? 26 : 58,
        duration: inside ? 1.0 : 1.15,
        ease: 'power2.in',
        onUpdate: () => (a.uWipe.value.w = b.uWipe.value.w = r.v),
        onComplete: () => {
          a.uDir.value = b.uDir.value = 0;
          s.leaving = null;
          s.run = null;
          s.show();
        },
      });
    });
    return () => {
      live = false;
    };
  }, [theme, ready]); // eslint-disable-line react-hooks/exhaustive-deps
  return null;
}
