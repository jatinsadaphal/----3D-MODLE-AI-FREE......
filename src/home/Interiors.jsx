import { useState } from 'react';
import { PROJECT, THEMES } from '../config/site';
import { useSite } from '../lib/site';
import { inr, num } from '../lib/format';
import { track } from '../lib/track';

const ROOMS = [
  ['lounge', 'Main area', 'main'],
  ['cabin', "Director's cabin", 'cabin'],
  ['meeting', 'Meeting room', 'meeting'],
];
const digits = (v) => v.replace(/[^\d]/g, '').slice(0, 6);

// One room, three finishes: the picture and the cost change together.
export default function Interiors({ onBook }) {
  const rates = useSite((s) => s.rates);
  const [style, setStyle] = useState('warm');
  const [room, setRoom] = useState('lounge');
  const [size, setSize] = useState('1000');
  const t = THEMES.find((x) => x.id === style);
  const sqft = +size || 0;
  const [, roomName, spot] = ROOMS.find(([r]) => r === room);
  return (
    <section id="interiors" className="bg-navy text-ivory">
      <div className="relative aspect-[4/3] overflow-hidden bg-deep sm:aspect-video lg:aspect-[2.1]">
        {THEMES.map((x) => (
          <img
            key={x.id}
            loading="lazy"
            className="room-pic"
            data-on={x.id === style}
            src={`/img/${room}_${x.id}_1600.webp`}
            srcSet={`/img/${room}_${x.id}_960.webp 960w, /img/${room}_${x.id}_1600.webp 1600w, /img/${room}_${x.id}_2400.webp 2400w`}
            sizes="(max-width: 640px) 135vw, 100vw"
            alt={x.id === style ? `${roomName} in the ${x.name} style` : ''}
            aria-hidden={x.id !== style}
          />
        ))}
        <div
          role="group"
          aria-label="Room"
          className="surface scroll-x absolute bottom-0 left-0 flex max-w-full overflow-x-auto"
        >
          {ROOMS.map(([id, name]) => (
            <button key={id} type="button" aria-pressed={room === id} onClick={() => setRoom(id)} className="room-tab">
              {name}
            </button>
          ))}
        </div>
      </div>
      <div className="wrap grid gap-x-16 gap-y-12 py-[clamp(64px,7vw,112px)] lg:grid-cols-[1.05fr_1fr]">
        <div>
          <h2 className="title max-w-[14ch]">Three interiors, with the cost worked out</h2>
          <div role="radiogroup" aria-label="Interior style" className="mt-10 border-b border-ivory/20">
            {THEMES.map((x) => (
              <button
                key={x.id}
                type="button"
                role="radio"
                aria-checked={x.id === style}
                onClick={() => {
                  setStyle(x.id);
                  track('style', x.id);
                }}
                className="style-row"
              >
                <span className="flex h-12 w-[72px] shrink-0" aria-hidden="true">
                  {x.swatches.map((c, i) => (
                    <i key={c} style={{ background: c, flex: [3, 2, 1][i] }} />
                  ))}
                </span>
                <span className="flex-1">
                  <b className="place block text-[23px]">{x.name}</b>
                  <span className="mt-0.5 block text-[15px] leading-snug text-mist">{x.note}</span>
                </span>
                <span className="shrink-0 text-right text-[15px] tabular-nums text-mist max-sm:hidden">
                  {inr(rates[x.id])} per sq.ft.
                </span>
              </button>
            ))}
          </div>
        </div>
        <div className="surface self-end p-6 sm:p-10">
          <label className="block text-[15px] font-semibold">
            Carpet area you have in mind, in sq.ft.
            <input
              inputMode="numeric"
              value={size ? num(+size) : ''}
              onChange={(e) => setSize(digits(e.target.value))}
              placeholder="1,000"
              className="field tabular-nums"
            />
          </label>
          <div aria-live="polite">
            <p className="mt-8 text-[15px] text-ink/75">Estimated {t.name} fit-out</p>
            <p className="mt-1 text-[clamp(38px,4vw,56px)] font-medium leading-none tracking-[-0.03em] tabular-nums">
              {inr(sqft * rates[style])}
            </p>
            <p className="mt-3 text-[15px] text-ink/75 tabular-nums">
              {sqft
                ? `${num(sqft)} sq.ft. at ${inr(rates[style])} per sq.ft., before taxes`
                : 'Enter an area to see the cost'}
            </p>
          </div>
          <div className="mt-8 flex flex-wrap gap-2">
            <a className="btn btn-navy" href={`/walk?place=804&theme=${style}&spot=${spot}`}>
              Walk through it in 3D
            </a>
            <button type="button" className="btn btn-rule" onClick={() => onBook('', style)}>
              Ask about this interior
            </button>
          </div>
          <p className="mt-6 text-[13.5px] leading-relaxed text-ink/70">
            Artist's impressions of {PROJECT.name}. Furniture and finishes are for illustration.
          </p>
        </div>
      </div>
    </section>
  );
}
