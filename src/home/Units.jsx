import { useState } from 'react';
import { Footprints, Share2 } from 'lucide-react';
import { PROJECT, THEMES } from '../config/site';
import { LEVEL_NAMES, TELL, spaceByCode, spacesOn } from '../config/units';
import { areaText, fitoutText, priceText, STATUS_TEXT, statusText, unitInfo, useSite } from '../lib/site';
import { share } from '../lib/share';
import { track } from '../lib/track';
import { SaveButton } from '../ui/Saved';

const KINDS = [
  [null, 'Every space'],
  ['Office suite', 'Office suites'],
  ['Shop', 'Shops'],
  ['Showroom', 'Showrooms'],
  ['Dining', 'Dining'],
];
const free = (label, size, place) => ({ free: true, label, size, place });
const gap = (size) => ({ gap: true, size });
const shops = (level) => spacesOn(level).filter((s) => s.use === 'Shop');
const one = (code) => spaceByCode(code);

// the building seen from the garden, AB Road on the left: one row for each level, one box for each space
const ROWS = [
  ['roof', [free('Roof garden', 22), gap(56)]],
  ...[8, 7, 6, 5, 4].map((n) => [`o${n}`, [...spacesOn(`o${n}`), free('Open floor', 33)]]),
  ['l3', [free('Terrace', 10), one('3-01'), free('Terrace', 52)]],
  ['l2', spacesOn('l2')],
  ['l1', [free('Gallery', 33), ...shops('l1'), gap(10)]],
  ['g', [one('G-01'), one('G-02'), free('Lobby', 9), ...shops('g'), one('G-11')]],
  ['park', [free('Covered parking', 78)]],
];
const SHORT = { roof: 'R', l3: '3', l2: '2', l1: '1', g: 'G', park: 'P' };

export default function Units({ onBook }) {
  const site = useSite();
  const [code, setCode] = useState('804');
  const [kind, setKind] = useState(null);
  const u = unitInfo(code, site);
  const anyStatus = Object.values(site.units).some((x) => x.status);
  const office = u.use === 'Office suite';
  const pick = (c) => {
    setCode(c);
    track('unit', c);
  };
  const facts = [
    ['Level', u.levelName],
    ['Use', u.use],
    ['Faces', u.faces],
    ['Carpet area', areaText(u)],
    ['Availability', statusText(u)],
    ['Price', priceText(u)],
    ...(office ? THEMES.map((t) => [`${t.name} fit-out`, fitoutText(u, site.rates[t.id])]) : []),
  ];
  return (
    <section id="units" className="band">
      <div className="wrap">
        <div className="grid items-end gap-x-16 gap-y-6 lg:grid-cols-2">
          <h2 className="title max-w-[13ch]">Find the space that fits</h2>
          <p className="max-w-[56ch] text-[17px] leading-relaxed text-ink/80">
            The building from the garden side, with AB Road on the left. Offices sit behind the leaning glass, dining on
            the terraces, shops and showrooms around the court. Pick a space to see what is known about it and walk in.
          </p>
        </div>
        <div
          className="scroll-x mt-12 flex overflow-x-auto border-b border-rule"
          role="group"
          aria-label="Show one use"
        >
          {KINDS.map(([id, label]) => (
            <button
              key={label}
              type="button"
              aria-pressed={kind === id}
              onClick={() => setKind(id)}
              className="size-tab"
            >
              {label}
            </button>
          ))}
        </div>
        <div className="mt-10 grid items-start gap-x-14 gap-y-12 lg:grid-cols-[1.75fr_1fr]">
          <div className="scroll-x -mx-5 overflow-x-auto px-5 md:mx-0 md:px-0">
            <div className="elev">
              {ROWS.map(([level, cells]) => (
                <div key={level} className="elev-row">
                  <span className="elev-name" title={LEVEL_NAMES[level]}>
                    {SHORT[level] || level[1]}
                  </span>
                  <div className="elev-cells" role="group" aria-label={LEVEL_NAMES[level]}>
                    {cells.map((c, i) => {
                      if (c.gap) return <i key={i} style={{ flexGrow: c.size }} />;
                      if (c.free)
                        return (
                          <span key={i} className="elev-free" style={{ flexGrow: c.size }}>
                            {c.label}
                          </span>
                        );
                      const x = unitInfo(c.code, site),
                        narrow = c.use === 'Shop';
                      return (
                        <button
                          key={c.code}
                          type="button"
                          className="unit"
                          data-status={x.status}
                          data-dim={kind !== null && c.use !== kind}
                          aria-pressed={c.code === code}
                          onClick={() => pick(c.code)}
                          style={{ flexGrow: c.size || 3.9 }}
                          aria-label={`${c.code}, ${c.use}, ${LEVEL_NAMES[level]}${x.status ? `, ${STATUS_TEXT[x.status]}` : ''}`}
                        >
                          <b>{narrow ? c.code.slice(2) : c.code}</b>
                          {!narrow && <span>{x.status ? STATUS_TEXT[x.status] : c.use.replace(' suite', '')}</span>}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
              <p className="elev-ground" aria-hidden="true">
                <span>AB Road</span>
                <span>Garden end</span>
              </p>
            </div>
            {anyStatus && (
              <p className="mt-5 flex flex-wrap gap-x-6 gap-y-1 text-[14px] text-ink/80">
                {['available', 'hold', 'sold'].map((s) => (
                  <span key={s} className="key" data-status={s}>
                    {STATUS_TEXT[s]}
                  </span>
                ))}
              </p>
            )}
          </div>
          <aside className="surface border-t-2 border-gold p-6 sm:p-9 lg:sticky lg:top-24" aria-live="polite">
            <h3 className="place text-[34px] tabular-nums">{u.code}</h3>
            {u.name && <p className="mt-1 text-ink/75">In 3D it is the {u.name}</p>}
            <dl className="facts mt-5">
              {facts.map(([k, v]) => (
                <div key={k}>
                  <dt>{k}</dt>
                  <dd className={`tabular-nums ${v === TELL ? 'font-normal text-ink/75' : ''}`}>{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-7 grid gap-2">
              <a className="btn btn-gold min-h-[50px]" href={`/walk?place=${u.code}`}>
                <Footprints size={17} />
                Walk inside {u.code}
              </a>
              <button
                type="button"
                className="btn btn-navy"
                disabled={u.status === 'sold'}
                onClick={() => onBook(u.code)}
              >
                {u.status === 'sold' ? 'This unit is sold' : `Book a visit to ${u.code}`}
              </button>
              <div className="grid grid-cols-2 gap-2">
                <SaveButton code={u.code} className="btn btn-rule px-3" />
                <button
                  type="button"
                  className="btn btn-rule px-3"
                  onClick={() =>
                    share({
                      title: `${u.code}, ${PROJECT.name}`,
                      text: `${u.use} ${u.code} at ${PROJECT.name}, ${u.levelName.toLowerCase()}`,
                      path: `/walk?place=${u.code}`,
                    })
                  }
                >
                  <Share2 size={16} />
                  Share
                </button>
              </div>
              <a
                className="link mt-3 w-fit text-[15px]"
                href={`/sheet?unit=${u.code}`}
                target="_blank"
                rel="noreferrer"
              >
                Print or save a unit sheet
              </a>
            </div>
          </aside>
        </div>
        <p className="mt-12 max-w-[84ch] text-[14px] leading-relaxed text-ink/70">
          Boxes are not to scale. Unit numbers are ours until the approved floor plans arrive; sizes, prices and
          availability come from the developer and the sale agreement. Fit-out rates are estimates before taxes.
        </p>
      </div>
    </section>
  );
}
