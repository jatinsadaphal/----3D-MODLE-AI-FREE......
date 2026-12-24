// Decides when a picture is drawn. A fast screen asks for 144 a second, which keeps the graphics card at full load and the whole
// computer warm for nothing: about 75 look just as smooth while something moves, and a view left alone needs half of that.
import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useApp, camera as cam } from '../state/store';

const MOVING = 9.8, // shortest time between two pictures, in ms: every one on a 60 Hz screen, every second one at 120 or 144
  RESTING = 22.8;
export const pace = { resting: false };

export default function Pace() {
  const advance = useThree((s) => s.advance);
  useEffect(() => {
    const t0 = performance.now();
    let id = 0,
      drawn = -1e9,
      until = t0 + 4000;
    const wake = (ms) => (until = Math.max(until, performance.now() + ms));
    const hand = (e) => wake(e.type === 'pointermove' ? 900 : 2600);
    const signs = ['pointermove', 'pointerdown', 'pointerup', 'wheel', 'keydown', 'keyup'];
    for (const n of signs) addEventListener(n, hand, { passive: true, capture: true });
    const forget = useApp.subscribe(() => wake(2600)); // a level opens, a style changes, the hour moves on
    const loop = (t) => {
      id = requestAnimationFrame(loop);
      pace.resting = t > until && !cam.busy?.() && useApp.getState().ready;
      if (t - drawn < (pace.resting ? RESTING : MOVING)) return;
      drawn = t;
      advance((t - t0) / 1000);
    };
    id = requestAnimationFrame(loop);
    return () => {
      cancelAnimationFrame(id);
      forget();
      for (const n of signs) removeEventListener(n, hand, { capture: true });
    };
  }, [advance]);
  return null;
}
