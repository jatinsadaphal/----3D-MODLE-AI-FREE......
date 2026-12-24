import { Minus, Plus, RotateCcw } from 'lucide-react';
import { useApp, camera } from '../state/store';

export default function ZoomButtons() {
  const { mode, panel } = useApp();
  if (mode === 'flying') return null;
  const side = panel && (mode === 'level' || mode === 'inside'); // the panel is open: beside it, or under it on a phone
  return (
    <div
      role="group"
      aria-label="Zoom"
      className={`surface absolute right-3 top-[66px] z-20 flex flex-col lg:bottom-5 lg:top-auto lg:flex-row ${side ? 'max-lg:hidden lg:right-[364px]' : 'lg:right-5'}`}
    >
      <button type="button" className="icon-btn" onClick={() => camera.zoom(1)} aria-label="Zoom in">
        <Plus size={19} />
      </button>
      <button
        type="button"
        className="icon-btn border-rule max-lg:border-y lg:border-x"
        onClick={() => camera.zoom(-1)}
        aria-label="Zoom out"
      >
        <Minus size={19} />
      </button>
      <button type="button" className="icon-btn" onClick={() => camera.unzoom()} aria-label="Reset zoom">
        <RotateCcw size={17} />
      </button>
    </div>
  );
}
