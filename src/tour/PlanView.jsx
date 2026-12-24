import { GAMES_FLOOR } from '../config/site';
import { AREAS, roomsOn } from '../config/tour';
import { codeOf } from '../lib/site';
import { outline } from './TowerPicker';

const IN_04 = ['lounge', 'cabin', 'meeting', 'work', 'reception', 'corner', 'games', 'play'];

// Room outlines, names and the marks you can step into, laid over the 3D plan
export default function PlanView({ s, level, hot, setHot, enter }) {
  const ROOMS = roomsOn(level);
  const areas = level === GAMES_FLOOR ? s.maps.rooms7 : s.maps.rooms;
  const canEnter = (id) => ROOMS.some((r) => r.id === id);
  const on = areas.find((r) => r.id === hot);
  const label = (id) => ROOMS.find((r) => r.id === id)?.name || AREAS[id] || `Suite ${codeOf(level, id)}`;
  const at = on && s.xy(on.at);
  // the marks are as large as fits without touching each other
  const marks = ROOMS.map((r) => s.xy(areas.find((q) => q.id === r.id).at));
  const apart = Math.min(
    ...marks.flatMap((a, i) => marks.slice(0, i).map((c) => Math.hypot(a[0] - c[0], a[1] - c[1]))),
  );
  const size = Math.max(26, Math.min(44, apart - 2));
  return (
    <>
      <svg className="absolute inset-0 h-full w-full" viewBox={`0 0 ${s.w} ${s.h}`} aria-hidden="true">
        {areas.map((r) => (
          <polygon
            key={r.id}
            className="room"
            data-on={hot === r.id || (hot === '104' && IN_04.includes(r.id))}
            data-go={canEnter(r.id)}
            points={outline(s, r.pts)}
            onPointerEnter={() => setHot(r.id)}
            onPointerLeave={() => setHot(null)}
            onClick={() => canEnter(r.id) && enter(r.id)}
          />
        ))}
      </svg>
      <div>
        {ROOMS.map((r, i) => {
          const [x, y] = marks[i];
          return (
            <button
              key={r.id}
              type="button"
              className="spot"
              style={{ left: x, top: y, width: size, height: size, margin: `${-size / 2}px 0 0 ${-size / 2}px` }}
              onPointerEnter={() => setHot(r.id)}
              onPointerLeave={() => setHot(null)}
              onFocus={() => setHot(r.id)}
              onClick={() => enter(r.id)}
              aria-label={`Step into the ${r.name.toLowerCase()}`}
            >
              <i />
            </button>
          );
        })}
      </div>
      {on && (
        <div className="surface room-name z-10" style={{ left: at[0], top: at[1] - (canEnter(on.id) ? 44 : 0) }}>
          {label(on.id)}
        </div>
      )}
    </>
  );
}
