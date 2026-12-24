import { useEffect } from 'react';

// Zoom with the wheel, a trackpad or two fingers, at the pointer; drag to move about; + - 0 keys.
// ready() says whether the picture is at rest. A drag never counts as a click on what is underneath.
export function useGestures(root, stage, ready) {
  useEffect(() => {
    const el = root.current;
    const fingers = new Map();
    let far = 0;
    const onPanel = (t) => t.closest?.('aside, header, dialog, .ui');
    const at = (e) => {
      const b = el.getBoundingClientRect();
      return [e.clientX - b.left, e.clientY - b.top];
    };

    const wheel = (e) => {
      if (e.target.closest('dialog') || (e.target.closest('aside') && !e.ctrlKey)) return;
      e.preventDefault();
      if (!ready()) return;
      const step = Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode === 1 ? 18 : 1)));
      stage.current.zoomAt(Math.exp(-step * (e.ctrlKey ? 0.011 : 0.0021)), ...at(e));
    };
    const down = (e) => {
      if (fingers.size === 0) far = 0;
      if (stage.current) stage.current.grip = null;
      if (ready() && !onPanel(e.target) && !(e.pointerType === 'mouse' && e.button)) fingers.set(e.pointerId, at(e));
    };
    const move = (e) => {
      const was = fingers.get(e.pointerId);
      if (!was || !ready()) return;
      const now = at(e);
      const dx = now[0] - was[0];
      const dy = now[1] - was[1];
      fingers.set(e.pointerId, now);
      far += Math.hypot(dx, dy);
      if (fingers.size === 1) {
        if (far > 6) stage.current.panBy(dx, dy);
        return;
      }
      const other = [...fingers].find(([id]) => id !== e.pointerId)[1];
      const before = Math.hypot(was[0] - other[0], was[1] - other[1]);
      const after = Math.hypot(now[0] - other[0], now[1] - other[1]);
      far = 99;
      stage.current.panBy(dx / 2, dy / 2);
      if (before > 8) stage.current.zoomAt(after / before, (now[0] + other[0]) / 2, (now[1] + other[1]) / 2, true);
    };
    const up = (e) => {
      if (fingers.delete(e.pointerId) && stage.current) stage.current.grip = null;
    };
    const click = (e) => {
      if (far > 6 && !onPanel(e.target)) {
        e.stopPropagation();
        e.preventDefault();
      }
      far = 0;
    };
    const key = (e) => {
      if (!ready() || e.ctrlKey || e.metaKey || e.target.closest?.('dialog, input, select, textarea')) return;
      if (e.key === '+' || e.key === '=') stage.current.zoomAt(1.35);
      else if (e.key === '-') stage.current.zoomAt(1 / 1.35);
      else if (e.key === '0') stage.current.reset();
    };
    const all = [
      [el, 'wheel', wheel, { passive: false }],
      [el, 'pointerdown', down],
      [el, 'click', click, true],
      [window, 'pointermove', move],
      [window, 'pointerup', up],
      [window, 'pointercancel', up],
      [window, 'keydown', key],
    ];
    all.forEach(([t, name, f, o]) => t.addEventListener(name, f, o));
    return () => all.forEach(([t, name, f, o]) => t.removeEventListener(name, f, o));
  }, [root, stage, ready]);
}
