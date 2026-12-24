import { useEffect } from 'react';
import { Play, X } from 'lucide-react';
import { useApp } from '../state/store';
import { start, stop } from '../scene/explore/guide';
import { track } from '../lib/track';

// The button that starts the walk round the building, and the caption while it runs
export default function Guide() {
  const guide = useApp((s) => s.guide),
    mode = useApp((s) => s.mode);
  useEffect(() => {
    if (!guide) return;
    // the first touch, key or turn of the wheel hands the building over
    const end = (e) => !e.target.closest?.('.guide') && stop();
    const on = ['pointerdown', 'keydown', 'wheel'];
    on.forEach((n) => addEventListener(n, end, { capture: true, passive: true }));
    return () => on.forEach((n) => removeEventListener(n, end, { capture: true }));
  }, [guide]);
  if (!guide)
    return (
      mode === 'building' && (
        <button
          type="button"
          className="btn btn-gold guide-start"
          onClick={() => {
            track('action', 'guide');
            start();
          }}
        >
          <Play size={16} fill="currentColor" />
          Show me around
        </button>
      )
    );
  return (
    <div className="guide surface" role="status" aria-live="polite">
      <div className="min-w-0 flex-1">
        <p className="place text-[21px] leading-tight max-sm:text-[18px]">{guide.title}</p>
        <p className="mt-1 text-[14.5px] leading-snug text-ink/80 max-sm:text-[13.5px]">{guide.line}</p>
      </div>
      <button
        type="button"
        className="icon-btn -mr-2 shrink-0"
        onClick={stop}
        aria-label="Stop and look around yourself"
      >
        <X size={19} />
      </button>
      <i style={{ width: `${((guide.i + 1) / guide.n) * 100}%` }} />
    </div>
  );
}
