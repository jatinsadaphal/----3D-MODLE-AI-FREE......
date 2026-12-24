import { useEffect, useState } from 'react';
import { THEMES } from '../config/site';
import { LEVEL_NAMES, spaceByCode } from '../config/units';
import { num, shortDay } from '../lib/format';
import { ask } from './server';

const PAGES = { home: 'Home page', tour: 'Floor tour', walk: '3D walkthrough' };
const ROOMS = {
  lounge: 'Main area',
  main: 'Main area',
  cabin: 'Cabin',
  meeting: 'Conference room',
  showroom: 'Royal Enfield showroom',
  cafe: 'Sky lounge',
  corner: 'Glass showroom',
  lobby: 'Lift lobby',
  garden: 'Garden court',
  hall: 'Garden hall',
  gallery: 'Bridge gallery',
  dining: 'Terrace restaurant',
  dining2: 'Garden terrace',
  terrace: 'Podium terrace',
  roofgarden: 'Roof garden',
  parking: 'Covered parking',
  games: 'Games hall',
  play: 'Console and VR lounge',
  corridor: 'Corridor',
  elevator: 'Lift',
  window: 'Window view',
  display: 'Motorcycle aisle',
  reception: 'Showroom reception',
  lounge2: 'Showroom lounge',
  gear: 'Riding gear',
  consult: 'Consultation room',
  delivery: 'Delivery bay',
  counter: 'Cafe counter',
  view: 'Cafe terrace view',
  'bike-classic': 'Classic 350',
  'bike-bullet': 'Bullet 350',
  'bike-hunter': 'Hunter 350',
  'bike-himalayan': 'Himalayan 450',
  'bike-interceptor': 'Interceptor 650',
  'bike-gt': 'Continental GT 650',
  'bike-meteor': 'Super Meteor 650',
};
const unitName = (code) => {
  const s = spaceByCode(code);
  return s ? `${code}, ${s.use.toLowerCase()}, ${LEVEL_NAMES[s.level].toLowerCase()}` : code;
};
// places on the office floors carry the floor's number: lifts-8, open-6
const SHARED = { lifts: 'Lift lobby', open: 'Open floor', wing: 'Garden wing' };
const roomName = (item) => {
  const [, part, n] = /^(lifts|open|wing)-(\d)$/.exec(item) || [];
  return part ? `${SHARED[part]}, floor ${n}` : ROOMS[item];
};
const name = (kind, item) =>
  (kind === 'style'
    ? THEMES.find((t) => t.id === item)?.name
    : kind === 'room'
      ? roomName(item)
      : kind === 'page'
        ? PAGES[item]
        : kind === 'floor'
          ? LEVEL_NAMES[item] || `Floor ${item}`
          : unitName(item)) || item;

function Ranked({ title, kind, totals, limit = 6 }) {
  const sums = new Map();
  for (const t of totals.filter((x) => x.kind === kind))
    sums.set(name(kind, t.item), (sums.get(name(kind, t.item)) || 0) + t.n);
  const list = [...sums].sort((a, b) => b[1] - a[1]).slice(0, limit);
  return (
    <section>
      <h2 className="place text-[25px]">{title}</h2>
      {list.length ? (
        <ol className="mt-4">
          {list.map(([label, n]) => (
            <li key={label} className="bar-row">
              <span>{label}</span>
              <b className="tabular-nums">{num(n)}</b>
              <i style={{ width: `${(n / list[0][1]) * 100}%` }} />
            </li>
          ))}
        </ol>
      ) : (
        <p className="mt-3 text-ink/75">Nothing counted in this period.</p>
      )}
    </section>
  );
}

export default function Interest({ lost }) {
  const [days, setDays] = useState(30);
  const [v, setV] = useState(null);
  const [error, setError] = useState('');
  useEffect(() => {
    ask('GET', `insights?days=${days}`)
      .then((x) => {
        setV(x);
        setError('');
      })
      .catch((e) => {
        lost(e);
        setError(e.message);
      });
  }, [days, lost]);
  if (!v) return <p role="status">{error || 'Loading'}</p>;
  const by = Object.fromEntries(v.daily.map((d) => [d.day, d.n]));
  const start = Date.parse(`${v.from}T00:00:00Z`);
  const series = Array.from({ length: v.days }, (_, i) => {
    const day = new Date(start + i * 864e5).toISOString().slice(0, 10);
    return { day, n: by[day] || 0 };
  });
  const top = Math.max(1, ...series.map((d) => d.n));
  const visits = series.reduce((a, d) => a + d.n, 0);
  const leads = v.leads.reduce((a, d) => a + d.n, 0);
  const calls = v.totals.filter((t) => t.kind === 'action' && t.item === 'call').reduce((a, t) => a + t.n, 0);
  return (
    <>
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="place text-[40px]">Visitor interest</h1>
          <p className="mt-1 text-ink/75">What people open on the website. Totals only, never who they are.</p>
        </div>
        <div role="group" aria-label="Period" className="flex border border-rule bg-shell">
          {[7, 30, 90].map((d) => (
            <button key={d} type="button" className="seg" aria-pressed={days === d} onClick={() => setDays(d)}>
              {d} days
            </button>
          ))}
        </div>
      </div>
      <dl className="mt-8 grid border-y border-rule sm:grid-cols-3">
        {[
          ['Pages opened', visits],
          ['Visit requests', leads],
          ['Taps on the phone number', calls],
        ].map(([k, n]) => (
          <div key={k} className="border-rule py-5 sm:border-l sm:pl-6 sm:first:border-0 sm:first:pl-0">
            <dt className="text-ink/75">{k}</dt>
            <dd className="m-0 text-[38px] font-medium leading-tight tabular-nums">{num(n)}</dd>
          </div>
        ))}
      </dl>
      <figure className="m-0 mt-8">
        <figcaption className="text-ink/75">Pages opened each day, highest {num(top)}</figcaption>
        <div
          className="chart"
          role="img"
          aria-label={`Pages opened each day from ${shortDay(v.from)} to ${shortDay(v.today)}, ${visits} in all`}
        >
          {series.map((d) => (
            <span key={d.day} title={`${shortDay(d.day)}: ${d.n}`}>
              <i style={{ height: `${(d.n / top) * 100}%` }} />
            </span>
          ))}
        </div>
        <div className="mt-2 flex justify-between text-[14px] text-ink/70">
          <span>{shortDay(v.from)}</span>
          <span>{shortDay(v.today)}</span>
        </div>
      </figure>
      <div className="mt-12 grid gap-x-14 gap-y-12 md:grid-cols-2">
        <Ranked title="Units people open most" kind="unit" totals={v.totals} limit={8} />
        <Ranked title="Floors opened" kind="floor" totals={v.totals} limit={8} />
        <Ranked title="Interiors" kind="style" totals={v.totals} />
        <Ranked title="Rooms stepped into" kind="room" totals={v.totals} />
      </div>
    </>
  );
}
