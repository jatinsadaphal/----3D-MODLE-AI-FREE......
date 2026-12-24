import { useEffect, useState } from 'react';
import { ArrowLeft, ArrowRight, ChevronDown, ChevronUp } from 'lucide-react';
import { useApp, camera } from '../state/store';
import { MODELS, ROUTE } from '../scene/showroom/info';
import { track } from '../lib/track';

// Beside one motorcycle: its name, what the maker publishes about it, and the next one along.
export function BikeCard() {
  const { mode, bike, set } = useApp(),
    [open, setOpen] = useState(false);
  useEffect(() => {
    if (bike && camera.bikes[bike]) track('room', `bike-${camera.bikes[bike].model}`);
  }, [bike]);
  if (mode !== 'bike' || !bike) return null;
  const b = camera.bikes[bike],
    m = b && MODELS[b.model];
  if (!m) return null;
  const go = (d) => camera.look(ROUTE[(ROUTE.indexOf(bike) + d + ROUTE.length) % ROUTE.length]);
  return (
    <aside
      aria-label={`${m.name}, details`}
      className="surface absolute z-30 flex flex-col overflow-y-auto max-lg:inset-x-3 max-lg:bottom-3 max-lg:max-h-[62%] lg:inset-y-0 lg:right-0 lg:w-[336px] lg:border-l lg:border-rule"
    >
      <div className="px-6 pt-6 max-lg:pt-4" aria-live="polite">
        <p className="text-[14px] font-semibold text-bronze">Royal Enfield</p>
        <h2 className="place mt-1 text-[32px] leading-[1.08] max-lg:text-[25px]">{m.name}</h2>
        <p className="mt-3 text-[15.5px] leading-relaxed text-ink/80 max-lg:mt-1.5 max-lg:text-[14.5px] max-lg:leading-snug">
          {m.line}
        </p>
      </div>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="mx-6 mt-3 flex min-h-[44px] items-center justify-between border-t border-rule text-[15px] font-semibold lg:hidden"
      >
        Specifications
        {open ? <ChevronDown size={18} /> : <ChevronUp size={18} />}
      </button>
      <div className={`px-6 lg:mt-6 ${open ? '' : 'max-lg:hidden'}`}>
        <dl>
          {m.specs.map(([k, v]) => (
            <div key={k} className="flex items-baseline justify-between gap-5 border-t border-rule py-2.5">
              <dt className="shrink-0 text-[14px] text-ink/65">{k}</dt>
              <dd className="text-right text-[15px] font-semibold tabular-nums">{v}</dd>
            </div>
          ))}
        </dl>
        <p className="border-t border-rule pb-4 pt-3 text-[13px] leading-snug text-ink/65">
          From Royal Enfield&apos;s published sheets, which can differ by market and year. The model on show is our own
          drawing of it.
        </p>
      </div>
      <div className="mt-auto border-t border-rule bg-ivory px-6 py-5 max-lg:py-3">
        <div className="grid grid-cols-[1fr_auto_auto] gap-2">
          <button type="button" className="btn btn-navy px-3" onClick={() => camera.leave()}>
            Back to showroom
          </button>
          <button type="button" className="btn btn-rule px-3.5" onClick={() => go(-1)} aria-label="Previous motorcycle">
            <ArrowLeft size={18} />
          </button>
          <button type="button" className="btn btn-rule px-3.5" onClick={() => go(1)} aria-label="Next motorcycle">
            <ArrowRight size={18} />
          </button>
        </div>
        <button type="button" className="btn btn-rule mt-2 w-full max-lg:hidden" onClick={() => set({ info: true })}>
          Book a visit
        </button>
      </div>
    </aside>
  );
}
