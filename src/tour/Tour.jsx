import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowLeft, DoorOpen, Footprints, LoaderCircle, Minus, Plus } from 'lucide-react';
import Dialog from '../ui/Dialog';
import Header from '../ui/Header';
import Toast from '../ui/Toast';
import VisitForm from '../ui/VisitForm';
import { FLOOR_LEVELS, GAMES_FLOOR } from '../config/site';
import { ALL_ROOMS, PLACES, roomsOn } from '../config/tour';
import { codeOf, floorSummary, loadSite, useSite } from '../lib/site';
import { loadSaved } from '../lib/saved';
import { track } from '../lib/track';
import { Stage } from './Stage';
import { useGestures } from './gestures';
import TowerPicker from './TowerPicker';
import PlanView from './PlanView';
import PlanPanel from './PlanPanel';

const isFloor = (v) => FLOOR_LEVELS.includes(v);
const isRoom = (v, level) => roomsOn(level).some((r) => r.id === v);
const placeOf = (v) => PLACES.find((p) => p.id === v);
const atRest = (scene) => /^(tower|plan|room:|place:)/.test(scene);

export default function Tour() {
  const canvas = useRef(null);
  const root = useRef(null);
  const stage = useRef(null);
  const live = useRef('load'); // load, intro, tower, plan, room:<id>, moving
  const floorRef = useRef(null);
  const [scene, setScene] = useState('load');
  const [level, setLevel] = useState(null);
  const [hot, setHot] = useState(null);
  const [slow, setSlow] = useState(false);
  const [failed, setFailed] = useState(false);
  const [booking, setBooking] = useState(false);
  const [, redraw] = useState(0);

  const go = useCallback((s) => {
    live.current = s;
    setScene(s);
    setHot(null);
  }, []);
  const toFloor = useCallback((f) => {
    floorRef.current = f;
    stage.current?.gamesPlan(f === GAMES_FLOOR);
    setLevel(f);
    if (f) track('floor', f);
  }, []);
  const ready = useCallback(() => atRest(live.current), []);
  useGestures(root, stage, ready);

  // ---- moving between tower, plan and rooms, keeping the browser's address in step
  const settle = useCallback(
    (next, push = true) => {
      go(next);
      const f = floorRef.current;
      const path =
        next === 'tower'
          ? '/tour'
          : next.startsWith('place:')
            ? `/tour?place=${next.slice(6)}`
            : `/tour?floor=${f}${next.startsWith('room:') ? `&room=${next.slice(5)}` : ''}`;
      if (push && location.pathname + location.search !== path) history.pushState(null, '', path);
    },
    [go],
  );
  const move = useCallback(
    async (job) => {
      go('moving');
      const timer = setTimeout(() => setSlow(true), 500); // only mention loading when it really takes a moment
      const started = () => {
        clearTimeout(timer);
        setSlow(false);
      };
      await stage.current.unzoom();
      await job(stage.current, started);
      started();
    },
    [go],
  );

  const open = useCallback(
    async (f) => {
      if (live.current !== 'tower' || !isFloor(f) || floorSummary(f, useSite.getState()).soldOut) return;
      toFloor(f);
      await move((s, started) => s.play(s.takeFor(f), 2, 'tower', 'plan', started));
      settle('plan');
      stage.current.prime([...(f === GAMES_FLOOR ? [] : ['b']), `${stage.current.takeFor(f)}_back`]);
    },
    [move, settle, toFloor],
  );
  // straight from the road into the showroom or the cafe, or from one to the other
  const visit = useCallback(
    async (id) => {
      const was = live.current;
      const p = placeOf(id);
      if (was === 'tower') await move((s, started) => s.play(p.film, 1.35, 'tower', id, started));
      else if (was.startsWith('place:') && was !== `place:${id}`) await move((s) => s.fade(id));
      else return;
      track('room', id);
      settle(`place:${id}`);
      stage.current.prime([`${p.film}_back`]);
    },
    [move, settle],
  );
  const enter = useCallback(
    async (id) => {
      const was = live.current;
      if (was === 'plan')
        await move((s, started) =>
          id === 'lounge' ? s.play('b', 1, 'plan', 'lounge', started) : s.push(id, s.spot(id)),
        );
      else if (was.startsWith('room:') && was !== `room:${id}`) await move((s) => s.fade(id));
      else return;
      track('room', id);
      settle(`room:${id}`);
      if (id === 'lounge') stage.current.prime(['b_back']);
    },
    [move, settle],
  );
  const back = useCallback(
    async (push = true) => {
      const was = live.current;
      if (was === 'plan') {
        await move((s, started) => s.play(`${s.takeFor(floorRef.current)}_back`, 2, 'plan', 'tower', started));
        toFloor(null);
        settle('tower', push);
      } else if (was.startsWith('place:')) {
        const id = was.slice(6);
        await move((s, started) => s.play(`${placeOf(id).film}_back`, 1.7, id, 'tower', started));
        settle('tower', push);
      } else if (was.startsWith('room:')) {
        const id = was.slice(5);
        await move((s, started) =>
          id === 'lounge' ? s.play('b_back', 1.25, 'lounge', 'plan', started) : s.push(id, s.spot(id), true),
        );
        settle('plan', push);
      }
    },
    [move, settle, toFloor],
  );
  const changeFloor = async (f) => {
    const other = (f === GAMES_FLOOR) !== (floorRef.current === GAMES_FLOOR);
    toFloor(f);
    if (other) stage.current.fade('plan', 320);
    history.replaceState(null, '', `/tour?floor=${f}`);
  };

  // ---- start, and the browser's own back and forward buttons
  useEffect(() => {
    const s = (stage.current = new Stage(canvas.current));
    const q = new URLSearchParams(location.search);
    let dead = false;
    s.onZoom = () => redraw((v) => v + 1);
    if (q.has('debug')) window.__tour = { s, live };
    loadSite();
    loadSaved();
    track('page', 'tour');

    const showFromAddress = async () => {
      const p = new URLSearchParams(location.search);
      const f = +p.get('floor');
      const room = p.get('room');
      toFloor(isFloor(f) ? f : null);
      const place = !isFloor(f) && placeOf(p.get('place'));
      const to = place ? place.id : !isFloor(f) ? 'tower' : isRoom(room, f) ? room : 'plan';
      await s.show(to);
      go(place ? `place:${to}` : isRoom(to, f) ? `room:${to}` : to);
      if (place) s.prime([`${place.film}_back`]);
      if (to === 'plan') s.prime([...(f === GAMES_FLOOR ? [] : ['b']), `${s.takeFor(f)}_back`]);
      if (to === 'lounge') s.prime(['b_back']);
    };
    (async () => {
      await s.start('/tour');
      if (dead) return;
      const f = +q.get('open');
      let seen = false;
      try {
        seen = sessionStorage.getItem('prisma-intro');
        sessionStorage.setItem('prisma-intro', '1');
      } catch {
        /* private window */
      }
      if (
        isFloor(+q.get('floor')) ||
        placeOf(q.get('place')) ||
        isFloor(f) ||
        q.has('skip') ||
        (seen && !q.has('intro')) ||
        s.still
      ) {
        await showFromAddress();
        if (dead) return;
        if (isFloor(f)) {
          history.replaceState(null, '', '/tour');
          await new Promise((r) => setTimeout(r, 450));
          await open(f);
        }
      } else {
        go('intro');
        await s.play('intro', 1.1, null, 'tower');
        if (dead) return;
        go('tower');
      }
      if (live.current === 'tower') s.prime(['a']);
      for (const n of ['plan', 'lounge', 'cabin', 'meeting']) s.image(n).catch(() => {});
    })().catch((e) => {
      console.error(e);
      if (!dead) setFailed(true);
    });

    const pop = () => {
      if (!atRest(live.current)) {
        // still moving: finish that first, then follow the address
        s.stop();
        if (!dead) setTimeout(pop, 80);
        return undefined;
      }
      const p = new URLSearchParams(location.search);
      const f = +p.get('floor');
      const place = !isFloor(f) && placeOf(p.get('place'));
      const want = place
        ? `place:${place.id}`
        : !isFloor(f)
          ? 'tower'
          : isRoom(p.get('room'), f)
            ? `room:${p.get('room')}`
            : 'plan';
      if (want === live.current) return isFloor(f) && toFloor(f);
      if (
        (want === 'tower' && (live.current === 'plan' || live.current.startsWith('place:'))) ||
        (want === 'plan' && live.current.startsWith('room:'))
      )
        return back(false);
      return showFromAddress();
    };
    const size = () => {
      s.resize();
      redraw((v) => v + 1);
    };
    addEventListener('resize', size);
    addEventListener('popstate', pop);
    const leave = () => s.rest();
    addEventListener('pagehide', leave);
    return () => {
      dead = true;
      removeEventListener('resize', size);
      removeEventListener('popstate', pop);
      removeEventListener('pagehide', leave);
      s.stop();
      s.rest();
    };
  }, [back, go, open, toFloor]);

  useEffect(() => {
    const key = (e) => {
      if (e.key !== 'Escape' || document.querySelector('dialog[open]')) return;
      if (live.current === 'intro') stage.current.stop();
      else back();
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [back]);

  const s = stage.current;
  const rest = atRest(scene);
  const room = scene.startsWith('room:') ? ALL_ROOMS.find((r) => r.id === scene.slice(5)) : null;
  const place = scene.startsWith('place:') ? placeOf(scene.slice(6)) : null;
  const zoom = s?.now.view && s.name ? s.k1 : 1;
  const wide = !!(room || place) && 3840 * (s.now.view?.s || 0) - s.w > 120;
  const unit04 = level ? codeOf(level, '104') : '';
  // the heading sits wherever the sky is free: left of the tower, right of it, or above it
  const headSide =
    !s?.now.view || s.w >= 1400
      ? 'left'
      : s.tall
        ? 'top'
        : s.xy([0.24, 0], s.view('tower'))[0] >= 270
          ? 'left'
          : 'right';
  const headAt = { left: 'left-7 md:left-11 top-[17%]', right: 'right-6 top-[9%]', top: 'left-5 right-5 top-6' }[
    headSide
  ];

  return (
    <div className="flex h-dvh flex-col overflow-hidden select-none">
      <Header here="/tour" onBook={() => setBooking(true)} />
      <main ref={root} className="relative min-h-0 flex-1 touch-none overflow-hidden bg-navy text-ivory">
        <canvas
          ref={canvas}
          className="absolute inset-0 h-full w-full"
          style={{ cursor: wide || zoom > 1.01 ? 'grab' : '' }}
          role="img"
          aria-label={
            place
              ? `${place.name}. ${place.line}`
              : room
                ? `${room.name}, floor ${level}`
                : scene === 'plan'
                  ? `3D plan of floor ${level}`
                  : 'Prisma Business Centre in the evening, seen from AB Road'
          }
        />
        {scene === 'load' && !failed && (
          <p className="absolute inset-0 grid place-items-center text-mist" role="status">
            Loading the building
          </p>
        )}
        {failed && (
          <div className="absolute inset-0 grid place-items-center p-8 text-center" role="alert">
            <div>
              <p className="place text-3xl">The tour could not load</p>
              <p className="mt-2 text-mist">Check your connection, then try again.</p>
              <button type="button" className="btn btn-gold mt-6" onClick={() => location.reload()}>
                Try again
              </button>
            </div>
          </div>
        )}
        {scene === 'intro' && (
          <button type="button" onClick={() => s.stop()} className="btn surface absolute bottom-5 right-5">
            Skip intro
          </button>
        )}
        {slow && (
          <p
            className="surface absolute bottom-6 left-1/2 z-20 flex -translate-x-1/2 items-center gap-3 px-5 py-3 text-[15px] font-medium"
            role="status"
          >
            <LoaderCircle size={17} className="animate-spin text-bronze" />
            Getting the next view
          </p>
        )}

        {scene === 'tower' && (
          <TowerPicker
            s={s}
            hot={hot}
            setHot={setHot}
            open={open}
            visit={visit}
            prepare={(f) => isFloor(f) && s.prepare(f)}
          />
        )}
        {scene === 'plan' && <PlanView s={s} level={level} hot={hot} setHot={setHot} enter={enter} />}
        {s?.maps && (
          <PlanPanel
            s={s}
            level={level}
            shown={scene === 'plan'}
            hot={hot}
            setHot={setHot}
            enter={enter}
            changeFloor={changeFloor}
            back={() => back()}
            book={() => setBooking(true)}
          />
        )}

        {s?.maps && (
          <div
            className="chrome tower-shade pointer-events-none absolute inset-0"
            data-side={headSide}
            data-off={scene !== 'tower' || zoom > 1.03}
          />
        )}
        <div
          className={`chrome pointer-events-none absolute z-10 text-ivory ${headAt}`}
          data-off={scene !== 'tower' || (headSide === 'right' && hot !== null) || zoom > 1.03}
        >
          <h1 className="place text-[clamp(34px,4.2vw,66px)]">Choose{headSide === 'top' ? ' ' : <br />}a floor</h1>
          <p
            className="mt-4 text-balance text-[16px] leading-snug text-ivory/90"
            style={{ width: headSide === 'top' ? '30ch' : '21ch' }}
          >
            The building opens there and shows you the floor from above.
          </p>
        </div>

        {rest && (
          <div
            className={`ui surface absolute z-20 flex ${scene === 'plan' ? 'right-3 top-3 lg:bottom-5 lg:right-[412px] lg:top-auto' : room || place ? 'right-3 top-3 md:right-5 md:top-5' : 'bottom-3 right-3 md:bottom-5 md:right-5'}`}
            role="group"
            aria-label="Zoom"
          >
            <button
              type="button"
              className="icon-btn"
              onClick={() => s.zoomAt(1 / 1.5)}
              disabled={zoom <= s.range()[0] + 0.01}
              aria-label="Zoom out"
            >
              <Minus size={18} />
            </button>
            <button
              type="button"
              className="icon-btn w-[60px] border-x border-rule text-[14px] font-semibold tabular-nums"
              onClick={() => s.reset()}
              aria-label={`Zoom ${Math.round(zoom * 100)} percent. Reset`}
            >
              {Math.round(zoom * 100)}%
            </button>
            <button
              type="button"
              className="icon-btn"
              onClick={() => s.zoomAt(1.5)}
              disabled={zoom >= s.range()[1] - 0.01}
              aria-label="Zoom in"
            >
              <Plus size={18} />
            </button>
          </div>
        )}

        {/* in a room: a caption bar like the strip under a photograph in a brochure */}
        <div className="chrome surface room-bar ui" data-off={!room} inert={!room}>
          <div className="flex items-baseline gap-x-5 gap-y-1 max-md:justify-between">
            <h2 className="place text-[clamp(25px,2.6vw,38px)]">{room?.name || ' '}</h2>
            <p className="text-[15px] text-ink/75">
              Floor {level}, unit {unit04}
            </p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label="Rooms"
              className="scroll-x flex max-w-full overflow-x-auto border border-rule"
            >
              {roomsOn(level).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  role="tab"
                  aria-selected={room?.id === r.id}
                  className="tab"
                  onClick={() => enter(r.id)}
                >
                  {r.name}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => back()}
              className="btn btn-rule max-md:flex-1"
              aria-label="Back to floor plan"
            >
              <ArrowLeft size={16} />
              <span>
                Back<span className="max-md:hidden"> to floor plan</span>
              </span>
            </button>
            <a
              className="btn btn-navy max-md:flex-1"
              href={`/walk?place=${unit04}&theme=warm&time=19.2&spot=${room?.spot || 'main'}`}
            >
              <Footprints size={16} />
              Walk here in 3D
            </a>
          </div>
        </div>
        <div className="chrome surface room-bar ui" data-off={!place} inert={!place}>
          <div>
            <h2 className="place text-[clamp(25px,2.6vw,38px)]">{place?.name || ' '}</h2>
            <p className="text-[15px] text-ink/75">{place?.line}</p>
          </div>
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <div role="tablist" aria-label="Places in the building" className="flex border border-rule">
              {PLACES.map((p) => (
                <button
                  key={p.id}
                  type="button"
                  role="tab"
                  aria-selected={place?.id === p.id}
                  className="tab"
                  onClick={() => visit(p.id)}
                >
                  {p.short}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => back()}
              className="btn btn-rule max-md:order-2 max-md:flex-1"
              aria-label="Back to the building"
            >
              <ArrowLeft size={16} />
              <span>
                Back<span className="max-md:hidden"> to the building</span>
              </span>
            </button>
            <button
              type="button"
              onClick={() => setBooking(true)}
              className="btn btn-rule max-md:order-1 max-md:flex-1 max-md:px-2"
            >
              Book a visit
            </button>
            <a
              className="btn btn-navy max-md:order-3 max-md:flex-1"
              href={`/walk?place=${place?.id || 'showroom'}&time=19.2`}
            >
              <DoorOpen size={17} />
              {place?.id === 'cafe' ? 'Walk in 3D' : 'Enter showroom'}
            </a>
          </div>
        </div>
      </main>
      <Dialog open={booking} onClose={() => setBooking(false)} title="Book a visit">
        <div className="p-6 pt-7 md:p-9">
          <h2 className="place mb-6 pr-12 text-[34px]">Book a visit</h2>
          <VisitForm unit={unit04} style={place ? '' : 'warm'} />
        </div>
      </Dialog>
      <Toast />
    </div>
  );
}
