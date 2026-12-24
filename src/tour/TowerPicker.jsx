import { useMemo } from 'react';
import { FLOORS, PLACES } from '../config/tour';
import { floorSummary, useSite } from '../lib/site';

export const outline = (s, pts) =>
  pts
    .map((p) =>
      s
        .xy(p)
        .map((v) => v.toFixed(1))
        .join(),
    )
    .join(' ');
const canHover = () => matchMedia('(hover: hover)').matches;

// One outline per floor on the picture, and a scale down the left edge read off the real floor lines, as on an elevation drawing
export default function TowerPicker({ s, hot, setHot, open, visit, prepare }) {
  const site = useSite();
  const floors = FLOORS.map((f) => {
    const m = s.maps.floors.find((q) => q.level === f.level); // pts = its outline, left and right = where labels go
    const above = s.maps.floors.find((q) => q.level === f.level + 1);
    return {
      ...f,
      ...m,
      // its stretch of the ruler; the tall showroom front reaches up beside floor 1, its number stays below that
      from: above && f.level === 0 ? above.left[1] : m.left[2],
      to: m.left[1],
      sum: f.plan ? floorSummary(f.level, site) : null,
    };
  });
  const on = floors.find((f) => f.level === hot);
  const ready = (f) => f.place || f.walk || (f.plan && !f.sum.soldOut);
  const go = (f) => {
    if (f.walk) location.href = `/walk?level=${f.walk}`;
    else if (f.place) visit(f.place);
    else open(f.level);
  };
  const facts = (f) =>
    f.plan
      ? [f.use, f.sum.state || f.units, f.sum.price].filter(Boolean)
      : [f.use, f.place ? PLACES.find((p) => p.id === f.place).name : 'Open it in 3D'];
  const edge = Math.min(...floors.map((f) => s.xy([f.left[0], 0])[0])) - 16;
  // Each number is navy or ivory, whichever stands out more from the picture behind it, and moves a little along its own stretch
  // when the middle is half sky and half trees. [contrast at worst, navy?]
  const reads = ([lo, hi], dim) => {
    const [a, b] = [lo, hi].map((l) => (dim ? l * 0.58 + 0.03 : l) ** 2.2 + 0.05);
    return a / 0.06 > 0.93 / b ? [a / 0.06, true] : [0.93 / b, false];
  };
  const marks = useMemo(() => {
    const v = s.view('tower');
    const u = (edge - 20 - v.x) / (3840 * v.s);
    return Object.fromEntries(
      floors.map((f) => {
        const tries = [0, 0.2, -0.2, 0.3, -0.3].map((k) => {
          const light = s.light([u, (f.from + f.to) / 2 + k * (f.to - f.from)]);
          return { k, light, worst: reads(light)[0] };
        });
        return [f.level, tries.find((t) => t.worst >= 4.5) || tries.sort((x, y) => y.worst - x.worst)[0]];
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the picture and its framing only change with the size
  }, [s, s.w, s.h]);
  const light = (level) => {
    setHot(level);
    if (level === 0) s.video(PLACES[0].film).catch(() => {});
    else if (level !== null) prepare(level);
  };
  const bind = (f) => ({
    onPointerEnter: (e) => e.pointerType === 'mouse' && light(f.level),
    onPointerLeave: (e) => e.pointerType === 'mouse' && setHot(null),
    // with a mouse one click opens; on a touch screen the first tap shows the floor, its button opens it
    onClick: () => (canHover() ? go(f) : light(f.level)),
  });

  let side = null;
  if (on) {
    const at = s.xy([Math.max(...on.pts.map((p) => p[0])), on.right[1]]);
    const left = at[0] + 22;
    const room = s.w - left - 16;
    const top = Math.min(s.h - 90, Math.max(70, at[1]));
    if (room >= 235) side = { left, top, maxWidth: Math.min(room, 330) };
  }
  return (
    <>
      <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${s.w} ${s.h}`} aria-hidden="true">
        {hot !== null && on && (
          <path
            className="floor-dim"
            fillRule="evenodd"
            d={`M0 0H${s.w}V${s.h}H0Z M${on.pts
              .map((p) =>
                s
                  .xy(p)
                  .map((v) => v.toFixed(1))
                  .join(' '),
              )
              .join('L')}Z`}
          />
        )}
        {/* the street level first, so the shops over the garden lie on top of it */}
        {[...floors].reverse().map((f) => (
          <polygon
            key={f.level}
            className="floor"
            data-on={hot === f.level}
            data-plan={!!ready(f)}
            points={outline(s, f.pts)}
            {...bind(f)}
          />
        ))}
      </svg>
      {floors.map((f) => {
        const bottom = s.xy([0, f.to])[1];
        const top = s.xy([0, f.from])[1];
        return (
          <button
            key={f.level}
            type="button"
            className="rung"
            data-on={hot === f.level}
            data-pale={reads(marks[f.level].light, !!on)[1]}
            style={{ left: edge, top, height: bottom - top }}
            {...bind(f)}
            onFocus={() => light(f.level)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                go(f);
              }
            }}
            aria-label={`${f.name}, ${facts(f).join(', ')}`}
          >
            <span style={{ translate: `0 ${marks[f.level].k * (bottom - top)}px` }}>{f.level || 'G'}</span>
          </button>
        );
      })}
      {PLACES.map((p) => {
        const [left, top] = s.xy(s.maps.places.find((m) => m.id === p.id).at);
        return (
          <button
            key={p.id}
            type="button"
            className="place-pin"
            data-off={hot !== null}
            style={{ left, top }}
            onPointerEnter={() => s.video(p.film).catch(() => {})}
            onClick={() => visit(p.id)}
            aria-label={`Step inside: ${p.name}. ${p.line}`}
          >
            {p.short}
          </button>
        );
      })}
      {on && (
        <div
          className={`surface floor-tag z-10 ${side ? '' : 'floor-tag-wide'}`}
          style={side || undefined}
          role="status"
        >
          <b className="place block text-[23px]">{on.name}</b>
          <span className="mt-1 block text-[14px] text-ink/75">{facts(on).slice(0, -1).join(', ')}</span>
          <span className="mt-2 block border-t border-rule pt-2 text-[14px] font-semibold">{facts(on).at(-1)}</span>
          {!canHover() && ready(on) && (
            <button type="button" className="btn btn-navy pointer-events-auto mt-3 w-full" onClick={() => go(on)}>
              {on.place ? 'Go to the showroom' : on.walk ? 'Open it in 3D' : 'Open this floor'}
            </button>
          )}
        </div>
      )}
    </>
  );
}
