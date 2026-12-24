import { useEffect } from 'react';
import { Printer } from 'lucide-react';
import { start } from './start';
import Brand from '../ui/Brand';
import plans from '../config/plans.json';
import { PROJECT, THEMES } from '../config/site';
import { SOURCES, TELL } from '../config/units';
import { areaText, fitoutText, isUnit, loadSite, priceText, statusText, unitInfo, useSite } from '../lib/site';
import { phoneText } from '../lib/format';
import { track } from '../lib/track';

function Sheet() {
  const site = useSite();
  const code = new URLSearchParams(location.search).get('unit');
  useEffect(() => {
    loadSite();
    if (isUnit(code)) {
      track('action', 'sheet');
      document.title = `${code}, ${PROJECT.name}`;
    }
  }, [code]);
  if (!isUnit(code))
    return (
      <main className="grid min-h-dvh place-items-center p-8 text-center">
        <div>
          <h1 className="place text-4xl">Choose a unit first</h1>
          <a href="/#units" className="btn btn-navy mt-6">
            See floors and units
          </a>
        </div>
      </main>
    );
  const u = unitInfo(code, site);
  const plan = plans[u.level],
    mark = plan?.places[u.code];
  const list = (rows) => (
    <dl className="facts">
      {rows.map(([k, v]) => (
        <div key={k}>
          <dt>{k}</dt>
          <dd className={`tabular-nums ${v === TELL ? 'font-normal' : ''}`}>{v}</dd>
        </div>
      ))}
    </dl>
  );
  return (
    <main className="paper">
      <button type="button" className="btn btn-navy no-print fixed right-5 top-5" onClick={() => print()}>
        <Printer size={17} />
        Print or save as PDF
      </button>
      <div className="flex items-start justify-between gap-6 border-b border-rule pb-6">
        <Brand />
        <p className="text-right text-[13.5px] leading-relaxed">
          RERA registration <b className="font-semibold">{PROJECT.rera}</b>
          <br />
          By {PROJECT.developer}
        </p>
      </div>
      <div className="mt-8 flex items-end justify-between gap-6">
        <h1 className="place text-[54px] tabular-nums">{u.code}</h1>
        <p className="pb-2 text-right text-lg">
          {u.use}, {u.levelName.toLowerCase()}
        </p>
      </div>
      {plan && (
        <svg
          className="mt-5 w-full bg-navy"
          viewBox={`0 0 ${plan.w} ${plan.h}`}
          role="img"
          aria-label={`${u.levelName} from above with ${u.code} marked`}
        >
          <image href={`/img/${plan.img}.webp`} width={plan.w} height={plan.h} />
          {mark && (
            <polygon
              points={mark.map((p) => p.map((v, i) => v * [plan.w, plan.h][i]).join(',')).join(' ')}
              fill="rgb(196 165 108 / 0.3)"
              stroke="#e8cd97"
              strokeWidth="4"
            />
          )}
        </svg>
      )}
      <div className="mt-7 grid grid-cols-2 gap-10">
        {list([
          ['Level', u.levelName],
          ['Use', u.use],
          ['Faces', u.faces],
        ])}
        {list([
          ['Carpet area', areaText(u)],
          ['Availability', statusText(u)],
          ['Price', priceText(u)],
        ])}
      </div>
      {u.use === 'Office suite' && (
        <div className="mt-6">
          <h2 className="text-[14px] font-semibold">Estimated fit-out, before taxes</h2>
          <div className="mt-2">{list(THEMES.map((t) => [t.name, fitoutText(u, site.rates[t.id])]))}</div>
        </div>
      )}
      <div className="mt-8 grid grid-cols-2 gap-10 border-t border-rule pt-5 text-[14px] leading-relaxed">
        <p>{PROJECT.address.join(' ')}</p>
        <p>
          {site.contact.phone && (
            <>
              Sales office {phoneText(site.contact.phone)}
              <br />
            </>
          )}
          Walk through it at {location.host}/walk?place={u.code}
        </p>
      </div>
      <p className="mt-5 text-[12px] leading-relaxed text-ink/75">
        {SOURCES.concept.line} The layout and the unit number are ours until the approved floor plans arrive. Printed{' '}
        {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'long', year: 'numeric' })}.
      </p>
    </main>
  );
}
start(<Sheet />);
