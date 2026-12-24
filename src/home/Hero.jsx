import { useState } from 'react';
import maps from '../config/maps.json';
import { FLOORS } from '../config/tour';
import { floorSummary, useSite } from '../lib/site';
import { PROJECT } from '../config/site';

const set = (name) => [960, 1600, 2560].map((w) => `/img/${name}_${w}.webp ${w}w`).join(', ');

// The building is the menu: every office floor opens in the tour.
export default function Hero() {
  const site = useSite();
  const [hot, setHot] = useState(null);
  const floors = FLOORS.filter((f) => f.plan).map((f) => ({
    ...f,
    ...maps.floors.find((m) => m.level === f.level),
  }));
  const on = floors.find((f) => f.level === hot);
  const sum = on ? floorSummary(on.level, site) : null;
  const left = Math.min(...maps.floors.map((f) => f.left[0])) - 0.01;
  const bind = (f) => ({
    onPointerEnter: (e) => e.pointerType === 'mouse' && setHot(f.level),
    onPointerLeave: () => setHot(null),
  });
  return (
    <section id="top" className="hero">
      <div className="hero-pic" data-hot={!!on}>
        <img
          className="hero-wide"
          src="/img/tower_wide_1600.webp"
          srcSet={set('tower_wide')}
          sizes="(max-aspect-ratio: 5/4) 281vw, 330vh"
          alt=""
        />
        <img
          className="hero-main"
          src="/img/tower_1600.webp"
          srcSet={set('tower')}
          sizes="(max-aspect-ratio: 5/4) 156vw, 183vh"
          alt={`${PROJECT.name} on AB Road, Indore, in the evening`}
          fetchPriority="high"
        />
        <svg viewBox="0 0 1 1" preserveAspectRatio="none" className="absolute inset-0 h-full w-full" aria-hidden="true">
          {on && (
            <path
              className="hero-dim"
              fillRule="evenodd"
              d={`M-1-1H2V2H-1Z M${on.pts.map((p) => p.join(' ')).join('L')}Z`}
            />
          )}
          {floors.map((f) => (
            <a key={f.level} href={`/walk?level=o${f.level}`} tabIndex={-1}>
              <polygon
                className="hero-floor"
                data-on={hot === f.level}
                points={f.pts.map((p) => p.join()).join(' ')}
                {...bind(f)}
              />
            </a>
          ))}
        </svg>
        <nav aria-label="Open a floor of the building">
          {floors.map((f, i) => (
            <a
              key={f.level}
              href={`/walk?level=o${f.level}`}
              className="hero-rung"
              data-on={hot === f.level}
              style={{
                left: `${left * 100}%`,
                top: `${f.left[2] * 100}%`,
                height: `${(f.left[1] - f.left[2]) * 100}%`,
                '--i': floors.length - i,
              }}
              aria-label={`Open ${f.name.toLowerCase()}`}
              {...bind(f)}
              onFocus={() => setHot(f.level)}
              onBlur={() => setHot(null)}
            >
              {f.level}
            </a>
          ))}
        </nav>
        {on && (
          <div
            className="hero-tag surface"
            style={{
              left: `${(Math.max(...on.pts.map((p) => p[0])) + 0.02) * 100}%`,
              top: `${on.right[1] * 100}%`,
            }}
          >
            <b className="place block text-[22px]">{on.name}</b>
            <span className="mt-1 block text-[14px] text-ink/75">{sum.state || on.units}</span>
            <span className="mt-2 block border-t border-rule pt-2 text-[14px] font-semibold">Open this floor</span>
          </div>
        )}
      </div>
      <div className="hero-shade" />
      <div className="hero-copy">
        <h1 className="place text-[clamp(36px,4.2vw,76px)]">Offices and shops on AB&nbsp;Road, Indore</h1>
        <p className="mt-6 max-w-[36ch] text-[17px] leading-relaxed text-ivory/90 md:text-[19px]">
          Open the building floor by floor, step into any space and see it by day or by night.
        </p>
        <div className="mt-9 flex flex-wrap gap-3">
          <a href="/walk" className="btn btn-gold min-h-[52px] px-7">
            Explore building
          </a>
          <a href="/tour" className="btn btn-light min-h-[52px] px-7">
            Take the floor tour
          </a>
        </div>
      </div>
    </section>
  );
}
