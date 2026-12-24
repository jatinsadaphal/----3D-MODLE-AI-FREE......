import { useState } from 'react';
import { Menu, Phone } from 'lucide-react';
import Brand from './Brand';
import Dialog from './Dialog';
import { SavedUnits } from './Saved';
import { useSite } from '../lib/site';
import { phoneText } from '../lib/format';
import { track } from '../lib/track';

const LINKS = [
  ['/walk', 'Explore building'],
  ['/tour', 'Floor tour'],
  ['/#units', 'Floors and units'],
  ['/#interiors', 'Interiors'],
  ['/#location', 'Location'],
];

// The same bar on every page. onBook lets a page open its own visit form; otherwise the button goes to the one on the home page.
export default function Header({ here = '', onBook, children }) {
  const phone = useSite((s) => s.contact.phone);
  const [menu, setMenu] = useState(false);
  const book = onBook ? (
    <button type="button" className="btn btn-navy" onClick={onBook}>
      Book a visit
    </button>
  ) : (
    <a className="btn btn-navy" href="/#visit">
      Book a visit
    </a>
  );
  return (
    <header className="head">
      <Brand />
      <nav aria-label="Main" className="hidden min-[1120px]:flex">
        {LINKS.map(([to, text]) => (
          <a key={to} href={to} className="nav-link" aria-current={to === here ? 'page' : undefined}>
            {text}
          </a>
        ))}
      </nav>
      <div className="flex items-center gap-2">
        {children}
        <SavedUnits className="icon-btn !flex items-center justify-center gap-1.5 px-2 font-semibold" />
        {phone && (
          <a
            href={`tel:${phone}`}
            onClick={() => track('action', 'call')}
            className="hidden items-center gap-2 px-2 font-semibold min-[1320px]:flex"
          >
            <Phone size={16} />
            {phoneText(phone)}
          </a>
        )}
        <span className="max-[439px]:hidden">{book}</span>
        <button type="button" className="icon-btn min-[1120px]:hidden" onClick={() => setMenu(true)} aria-label="Menu">
          <Menu size={23} />
        </button>
      </div>
      <Dialog open={menu} onClose={() => setMenu(false)} title="Menu" kind="sheet-menu">
        <nav aria-label="Menu" className="flex min-h-dvh flex-col p-7 pt-20">
          {LINKS.map(([to, text]) => (
            <a
              key={to}
              href={to}
              onClick={() => setMenu(false)}
              className="place border-b border-rule py-4 text-[27px]"
              aria-current={to === here ? 'page' : undefined}
            >
              {text}
            </a>
          ))}
          <span className="mt-8 grid" onClickCapture={() => setMenu(false)}>
            {book}
          </span>
          {phone && (
            <a href={`tel:${phone}`} className="btn btn-rule mt-3">
              <Phone size={16} />
              {phoneText(phone)}
            </a>
          )}
        </nav>
      </Dialog>
    </header>
  );
}
