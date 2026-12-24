// Everything laid over the building: the lift panel with its levels, the list of places on an open level, one place's card,
// and the row of stops while walking.
import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowUpDown, ChevronUp, Footprints, Info, Moon, Share2, Sun, X } from 'lucide-react';
import { useApp, camera } from '../state/store';
import { LEVELS, areasOn, fitsOn, levelOf } from '../scene/explore/data';
import { PROJECT, THEMES } from '../config/site';
import { SOURCES, TELL } from '../config/units';
import { areaText, priceText, statusText, unitInfo, useSite } from '../lib/site';
import { share } from '../lib/share';
import { track } from '../lib/track';
import { MODELS } from '../scene/showroom/info';
import plan from '../scene/showroom/plan.json';

const usePlace = () => {
  const { contract, mode, pick, place } = useApp();
  return contract?.places[mode === 'level' ? pick : place] || null;
};

// ---- the levels, top to bottom like the buttons of a lift
export function LevelPanel() {
  const { mode, level, hover, set, liftOpen } = useApp();
  const walking = mode === 'inside';
  if (mode === 'flying' || mode === 'bike' || (walking && !liftOpen)) return null;
  return (
    <nav
      aria-label="Levels of the building"
      className={`levels surface ${walking ? 'levels-lift' : mode === 'level' ? 'levels-row' : ''}`}
    >
      {walking && (
        <p className="flex items-center justify-between border-b border-rule py-1 pl-4 pr-1 text-[15px] font-semibold">
          Take the lift to
          <button type="button" className="icon-btn" aria-label="Close" onClick={() => set({ liftOpen: false })}>
            <X size={18} />
          </button>
        </p>
      )}
      <ul>
        {LEVELS.map((l) => (
          <li key={l.id}>
            <button
              type="button"
              aria-current={level === l.id ? 'true' : undefined}
              className={`level ${hover === l.id && mode === 'building' ? 'level-over' : ''}`}
              onPointerEnter={() => mode === 'building' && set({ hover: l.id })}
              onPointerLeave={() => mode === 'building' && set({ hover: null })}
              onClick={() => {
                track('floor', l.id);
                if (walking) {
                  set({ liftOpen: false });
                  camera.lift(l.id);
                } else camera.open(l.id);
              }}
            >
              <b>{l.short}</b>
              <span>{l.name}</span>
            </button>
          </li>
        ))}
      </ul>
    </nav>
  );
}

// ---- where you are, top left
export function Heading() {
  const { mode, level } = useApp();
  const l = levelOf(level);
  if (mode === 'building')
    return (
      <div className="surface pointer-events-none absolute left-3 top-3 z-20 max-w-[calc(100%-84px)] px-5 py-4 max-lg:px-4 max-lg:py-3 lg:left-5 lg:top-5">
        <h1 className="place text-[25px] max-lg:text-[21px]">Explore the building</h1>
        <p className="mt-1 text-[14.5px] text-ink/75 max-lg:hidden">
          Pick a level to open it, or drag to turn the building.
        </p>
      </div>
    );
  if (mode === 'level')
    return (
      <div className="absolute left-3 top-3 z-20 flex max-w-[calc(100%-24px)] items-stretch gap-2 lg:left-5 lg:top-5">
        <button
          type="button"
          onClick={() => camera.close()}
          className="btn surface px-4"
          aria-label="Back to the whole building"
        >
          <ArrowLeft size={17} />
          <span className="max-sm:hidden">Whole building</span>
        </button>
        <div className="surface px-5 py-2.5 max-lg:px-4">
          <h1 className="place text-[22px] leading-tight max-lg:text-[19px]">{l.name}</h1>
          <p className="text-[13.5px] text-ink/70 max-lg:hidden">{l.line}</p>
        </div>
      </div>
    );
  if (mode === 'inside' || mode === 'bike')
    return (
      <div className="absolute left-3 top-3 z-20 flex lg:left-5 lg:top-5">
        <button
          type="button"
          onClick={() => (mode === 'bike' ? camera.leave() : camera.exit())}
          className="btn surface"
        >
          <ArrowLeft size={17} />
          <span>
            Back
            <span className="max-sm:hidden"> to {mode === 'bike' ? 'the showroom' : l?.name.toLowerCase()}</span>
          </span>
        </button>
      </div>
    );
  return null;
}

// ---- the panel on the right (a sheet from below on phones)
export function SidePanel() {
  const { mode, panel, set, pick, level } = useApp();
  const p = usePlace();
  useEffect(() => {
    if (mode === 'level' && !panel) set({ panel: true });
  }, [mode, level, panel, set]);
  if (mode === 'building' || mode === 'flying' || mode === 'bike') return null;
  if (!panel)
    return (
      <button
        type="button"
        onClick={() => set({ panel: true })}
        className="btn surface absolute right-3 top-3 z-20 px-4 lg:right-5 lg:top-5"
        aria-label={p ? `About ${p.name}` : 'About this level'}
      >
        <Info size={18} strokeWidth={1.7} />
        <span className="max-sm:hidden">About</span>
      </button>
    );
  return (
    <aside aria-label={p ? p.name : 'Places on this level'} className="side surface" key={mode + (pick || '')}>
      {p ? <Place p={p} /> : <Places />}
    </aside>
  );
}

function Places({ from }) {
  const { level, hover, set } = useApp();
  const source = SOURCES[levelOf(level).kind];
  const rows = areasOn(level).filter((p) => p.id !== from);
  if (from && !rows.length) return null;
  return (
    <>
      <div className="px-6 pt-5 max-sm:px-5 max-sm:pt-4">
        <h2 className={from ? 'text-[15px] font-semibold' : 'place text-[24px] max-sm:text-[21px]'}>
          {from ? 'Also on this level' : 'On this level'}
        </h2>
      </div>
      <ul className="mt-3 max-sm:mt-2">
        {rows.map((p) => (
          <li key={p.id}>
            <button
              type="button"
              className={`row ${hover === p.id ? 'row-over' : ''}`}
              onPointerEnter={() => !from && set({ hover: p.id })}
              onPointerLeave={() => !from && set({ hover: null })}
              onClick={() => (from ? camera.goTo('main', p.id) : set({ pick: p.id, hover: null }))}
            >
              <span>
                <b>{p.name}</b>
                <small>{p.use}</small>
              </span>
              <i aria-hidden="true">{p.code || ''}</i>
            </button>
          </li>
        ))}
      </ul>
      {!from && (
        <p className="mt-auto border-t border-rule px-6 py-4 text-[13.5px] leading-snug text-ink/70 max-sm:px-5">
          <b className="font-semibold text-ink">{source.name}.</b> {source.line}
        </p>
      )}
    </>
  );
}

function Facts({ p }) {
  const site = useSite(),
    u = p.code ? unitInfo(p.code, site) : null;
  const rows = [
    ...(p.code ? [['Unit', p.code]] : []),
    ['Level', levelOf(p.level).name],
    ['Use', p.use],
    ...(p.code
      ? [
          ['Faces', u.faces],
          ['Carpet area', areaText(u)],
          ['Availability', statusText(u)],
          ['Price', priceText(u)],
        ]
      : []),
  ];
  return (
    <dl className="facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className={v === TELL ? 'ask' : ''}>{v}</dd>
        </div>
      ))}
    </dl>
  );
}

// a shop is an empty room until somebody takes it: the same room in five fit-outs, each a few steps away
function Fits({ p }) {
  const { mode, set } = useApp();
  return (
    <div className="border-t border-rule px-6 py-4 max-sm:px-5">
      <p className="text-[14px] text-ink/70">Shops next door, shown as</p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {fitsOn(p.level).map(([name, to]) => (
          <button
            key={name}
            type="button"
            className="chip"
            aria-pressed={p.fit === to.fit}
            onClick={() => (mode === 'inside' ? camera.goTo('main', to.id) : set({ pick: to.id }))}
          >
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

function Styles() {
  const { theme, setTheme } = useApp();
  return (
    <div role="radiogroup" aria-label="Interior style" className="border-t border-rule">
      {THEMES.map((x) => (
        <button
          key={x.id}
          type="button"
          role="radio"
          aria-checked={x.id === theme}
          onClick={() => setTheme(x.id)}
          className="style"
        >
          <span aria-hidden="true">
            {x.swatches.map((c, i) => (
              <i key={c} style={{ background: c, flex: [3, 2, 1][i] }} />
            ))}
          </span>
          <b>{x.name}</b>
        </button>
      ))}
    </div>
  );
}

function Place({ p }) {
  const { mode, hall, hallAt, hold, set } = useApp();
  const source = SOURCES[p.kind],
    showroom = p.id === 'showroom',
    held = hold === p.id, // asked for while the floor is still being furnished
    ready = !held && (!showroom || hall === 'ready');
  const models = showroom ? [...new Set(plan.bikes.map((b) => MODELS[b.model].name))] : null;
  return (
    <>
      <div className="flex items-start justify-between gap-2 px-6 pt-5 max-sm:px-5 max-sm:pt-4">
        <div>
          <h2 className="place text-[27px] max-sm:text-[22px]">{p.name}</h2>
          <p className="mt-1.5 text-[15px] leading-snug text-ink/80 max-sm:text-[14px]">{p.line}</p>
        </div>
        <button
          type="button"
          onClick={() => (mode === 'level' ? set({ pick: null }) : set({ panel: false }))}
          aria-label={mode === 'level' ? 'Back to the list' : 'Hide panel'}
          className="icon-btn -mr-3 -mt-1"
        >
          <X size={19} />
        </button>
      </div>
      <div className="mt-4 max-sm:mt-3">
        {p.suite && !p.games && <Styles />}
        {p.fit && <Fits p={p} />}
        <Facts p={p} />
        {models && mode === 'level' && (
          <p className="px-6 pb-4 text-[14px] leading-snug text-ink/75 max-sm:hidden">{models.join(', ')}</p>
        )}
        {mode === 'inside' && !p.code && (
          <div className="max-lg:hidden">
            <Places from={p.id} />
          </div>
        )}
      </div>
      <p className="mt-auto border-t border-rule bg-ivory px-6 pb-1 pt-5 text-[13.5px] leading-snug text-ink/70 max-sm:px-5 max-sm:pt-4">
        <b className="font-semibold text-ink">{source.name}.</b> {source.line}
      </p>
      {/* on a small window the way in stays in sight while the facts scroll */}
      <div className="sticky bottom-0 bg-ivory px-6 pb-5 pt-3 max-sm:px-5 max-sm:pb-4">
        <div className="grid gap-2">
          {mode === 'level' &&
            (showroom && hall === 'failed' ? (
              <button type="button" className="btn btn-gold min-h-[52px] w-full" onClick={() => set({ hall: 'asked' })}>
                It did not load. Try again
              </button>
            ) : (
              <button
                type="button"
                className="btn btn-gold relative min-h-[52px] w-full overflow-hidden text-[16px] disabled:opacity-100"
                disabled={!ready}
                onClick={() => camera.enter(p.id)}
              >
                {!ready && !held && (
                  <i
                    aria-hidden="true"
                    className="absolute inset-y-0 left-0 bg-ink/15 transition-[width] duration-300"
                    style={{ width: `${Math.max(4, Math.round(hallAt * 100))}%` }}
                  />
                )}
                <span className="relative flex items-center gap-2.5">
                  <Footprints size={18} />
                  {held
                    ? 'Furnishing the rooms'
                    : !ready
                      ? `Opening, ${Math.round(hallAt * 100)}%`
                      : showroom
                        ? 'Enter showroom'
                        : 'Step inside'}
                </span>
              </button>
            ))}
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <button type="button" className="btn btn-navy w-full" onClick={() => set({ info: true })}>
              Book a visit
            </button>
            <button
              type="button"
              className="btn btn-rule px-4"
              aria-label={`Share ${p.name}`}
              onClick={() =>
                share({
                  title: `${p.name}, ${PROJECT.name}`,
                  text: `${p.name} at ${PROJECT.name}. ${p.line}`,
                  path: `/walk?place=${p.id}`,
                })
              }
            >
              <Share2 size={17} />
            </button>
          </div>
        </div>
      </div>
    </>
  );
}

// ---- while walking: the stops of this place, and the lift
export function StopBar() {
  const { mode, spot, set, liftOpen } = useApp();
  const p = usePlace();
  if (mode !== 'inside' || !p) return null;
  return (
    <div className="stops">
      <button
        type="button"
        className="stop surface"
        aria-expanded={!!liftOpen}
        onClick={() => set({ liftOpen: !liftOpen })}
      >
        <ArrowUpDown size={16} strokeWidth={1.8} />
        Lift
      </button>
      <nav aria-label="Jump to a spot" className="surface scroll-x flex overflow-x-auto">
        {Object.entries(p.stops).map(([id, [label]]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              camera.goTo(id);
              track('room', `${p.id}-${id}`);
            }}
            aria-pressed={spot === id}
            className="stop"
          >
            {label}
          </button>
        ))}
      </nav>
    </div>
  );
}

// ---- day or night at a touch; the slider beside it has every hour between
export function DayNight() {
  const { hours, setHours, mode } = useApp();
  const night = hours > 18.4 || hours < 6.3;
  if (mode === 'bike') return null;
  return (
    <div role="group" aria-label="Day or night" className="daynight surface">
      <button type="button" aria-label="Day" aria-pressed={!night} onClick={() => setHours(9.6)}>
        <Sun size={17} />
        <span>Day</span>
      </button>
      <button type="button" aria-label="Night" aria-pressed={night} onClick={() => setHours(19.6)}>
        <Moon size={16} />
        <span>Night</span>
      </button>
    </div>
  );
}

// ---- the doors of the lift close for a moment between floors
export function LiftDoors() {
  const riding = useApp((s) => s.riding);
  const [name, setName] = useState('');
  useEffect(() => {
    if (riding) setName(riding);
  }, [riding]);
  return (
    <div className={`liftdoors ${riding ? 'liftdoors-shut' : ''}`} role="status" aria-live="polite">
      {riding && (
        <p className="place flex items-center gap-3 text-[26px]">
          <ChevronUp size={22} aria-hidden="true" />
          {name}
        </p>
      )}
    </div>
  );
}
