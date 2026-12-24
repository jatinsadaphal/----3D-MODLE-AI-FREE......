import { ArrowLeft, Bookmark, ChevronDown, ChevronUp, Share2 } from 'lucide-react';
import { FLOOR_LEVELS, GAMES_FLOOR, PROJECT, UNITS } from '../config/site';
import { roomsOn } from '../config/tour';
import { areaText, codeOf, floorSummary, priceText, STATUS_TEXT, unitInfo, useSite } from '../lib/site';
import { useSaved } from '../lib/saved';
import { share } from '../lib/share';

export default function PlanPanel({ level, shown, hot, setHot, enter, changeFloor, back, book }) {
  const site = useSite();
  const { codes, toggle } = useSaved();
  if (!level) return null;
  const sum = floorSummary(level, site);
  const ROOMS = roomsOn(level);
  const i = FLOOR_LEVELS.indexOf(level);
  return (
    <aside className="chrome surface plan-panel" data-off={!shown} inert={!shown} aria-label={`Floor ${level}`}>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="place text-[clamp(34px,4vw,50px)]">Floor {level}</h2>
          <p className="mt-1.5 text-[15px] text-ink/75">{sum.state || `${UNITS.length} suites and an open floor`}</p>
        </div>
        <div className="flex border border-rule" role="group" aria-label="Change floor">
          <button
            type="button"
            className="icon-btn"
            disabled={i <= 0}
            onClick={() => changeFloor(FLOOR_LEVELS[i - 1])}
            aria-label="One floor up"
          >
            <ChevronUp size={20} />
          </button>
          <button
            type="button"
            className="icon-btn border-l border-rule"
            disabled={i >= FLOOR_LEVELS.length - 1}
            onClick={() => changeFloor(FLOOR_LEVELS[i + 1])}
            aria-label="One floor down"
          >
            <ChevronDown size={20} />
          </button>
        </div>
      </div>
      <div>
        <h3 className="text-[14px] font-semibold text-bronze">
          {level === GAMES_FLOOR ? 'Gaming zone, shown in unit' : 'Step inside unit'} {codeOf(level, '104')}
        </h3>
        <div className="mt-2">
          {ROOMS.map((r) => (
            <button
              key={r.id}
              type="button"
              className="row"
              data-on={hot === r.id}
              onPointerEnter={() => setHot(r.id)}
              onPointerLeave={() => setHot(null)}
              onFocus={() => setHot(r.id)}
              onClick={() => enter(r.id)}
            >
              <span>
                <b className="block font-semibold">{r.name}</b>
                <span className="text-[13.5px] leading-snug text-ink/70 max-lg:hidden">{r.line}</span>
              </span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <h3 className="text-[14px] font-semibold text-bronze">Units on this floor</h3>
        <div className="mt-2">
          {UNITS.map(({ id }) => {
            const u = unitInfo(codeOf(level, id), site);
            const saved = codes.includes(u.code);
            return (
              <div
                key={id}
                className="row !py-0"
                data-on={hot === id}
                onPointerEnter={() => setHot(id)}
                onPointerLeave={() => setHot(null)}
              >
                <span>
                  <b className="mr-3 font-semibold tabular-nums">{u.code}</b>
                  <span className="tabular-nums text-ink/70">{u.area ? areaText(u) : u.use}</span>
                </span>
                <span className="flex items-center gap-1 text-[14px] text-ink/70">
                  {u.price && u.status !== 'sold' ? priceText(u) : STATUS_TEXT[u.status]}
                  <button
                    type="button"
                    className="icon-btn -mr-3"
                    aria-pressed={saved}
                    onClick={() => toggle(u.code)}
                    aria-label={saved ? `Remove ${u.code} from saved` : `Save ${u.code}`}
                  >
                    <Bookmark size={17} fill={saved ? '#c4a56c' : 'none'} className={saved ? 'text-bronze' : ''} />
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      </div>
      <div className="mt-auto grid gap-2">
        <button type="button" onClick={book} className="btn btn-navy">
          Book a visit
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={back} className="btn btn-rule">
            <ArrowLeft size={16} />
            Tower
          </button>
          <button
            type="button"
            onClick={() =>
              share({
                title: `Floor ${level}, ${PROJECT.name}`,
                text: `Floor ${level} at ${PROJECT.name}, Indore, in 3D`,
                path: `/tour?floor=${level}`,
              })
            }
            className="btn btn-rule"
          >
            <Share2 size={16} />
            Share
          </button>
        </div>
      </div>
      <p className="text-[12.5px] leading-relaxed text-ink/65">
        Our example layout inside the architect's concept. Contact the developer for sizes, prices and what is free.
      </p>
    </aside>
  );
}
