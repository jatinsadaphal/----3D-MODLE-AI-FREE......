import { useApp, clockLabel } from '../state/store';
import { TIME } from '../config/site';

const SKY = [
  [6, '#d9a77f'],
  [7.5, '#ead3b4'],
  [10, '#9fb9d3'],
  [13, '#7da0c6'],
  [16, '#a9bfd4'],
  [17.6, '#e6c193'],
  [18.6, '#c98c61'],
  [19.4, '#50618a'],
  [20.5, '#22345a'],
  [22, '#101d38'],
];
const pc = (h) => ((h - TIME.min) / (TIME.max - TIME.min)) * 100;
const track = `linear-gradient(90deg, ${SKY.map(([h, c]) => `${c} ${pc(h).toFixed(1)}%`).join(', ')})`;

export default function TimeSlider() {
  const { hours, setHours } = useApp();
  const { part, time } = clockLabel(hours);
  return (
    <div className="timebar surface">
      <div className="flex items-baseline justify-between gap-4 text-[15px]">
        <b className="font-semibold tabular-nums">
          {part} · {time}
        </b>
        <span className="text-[13.5px] text-ink/70 max-lg:hidden">Drag to change the light</span>
      </div>
      <input
        className="sun"
        type="range"
        min={TIME.min}
        max={TIME.max}
        step={0.05}
        value={hours}
        onChange={(e) => setHours(+e.target.value)}
        aria-label="Time of day"
        aria-valuetext={`${part}, ${time}`}
        style={{ '--sky': track }}
      />
    </div>
  );
}
