import { useEffect, useRef } from 'react';
import { X } from 'lucide-react';

// A real browser dialog: it keeps the keyboard inside, closes on Escape and gives focus back afterwards.
export default function Dialog({ open, onClose, title, children, wide = false, kind = '' }) {
  const ref = useRef(null);
  useEffect(() => {
    const d = ref.current;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      className={`sheet ${wide ? 'sheet-wide' : ''} ${kind}`}
      aria-label={title}
      onClose={onClose}
      onPointerDown={(e) => e.target === ref.current && onClose()}
    >
      {open && (
        <div className="relative">
          <button type="button" onClick={onClose} aria-label="Close" className="absolute right-3 top-3 z-10 icon-btn">
            <X size={20} />
          </button>
          {children}
        </div>
      )}
    </dialog>
  );
}
