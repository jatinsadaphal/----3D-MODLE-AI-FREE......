import { useState } from 'react';
import { Bookmark, Share2, Trash2 } from 'lucide-react';
import Dialog from './Dialog';
import { useSaved } from '../lib/saved';
import { ALL_UNITS, areaText, fitoutText, priceText, statusText, unitInfo, useSite } from '../lib/site';
import { share } from '../lib/share';
import { PROJECT, THEMES } from '../config/site';

export function SaveButton({ code, className = 'btn btn-rule' }) {
  const on = useSaved((s) => s.codes.includes(code));
  const toggle = useSaved((s) => s.toggle);
  return (
    <button type="button" className={className} aria-pressed={on} onClick={() => toggle(code)}>
      <Bookmark size={16} fill={on ? 'currentColor' : 'none'} />
      {on ? 'Saved' : 'Save'}
    </button>
  );
}

// Saved units side by side, with what each would cost to fit out
export function SavedUnits({ className = 'btn btn-rule', hideEmpty = false }) {
  const { codes, toggle } = useSaved();
  const site = useSite();
  const [open, setOpen] = useState(false);
  if (hideEmpty && !codes.length && !open) return null;
  const units = [...codes].sort((a, b) => ALL_UNITS.indexOf(a) - ALL_UNITS.indexOf(b)).map((c) => unitInfo(c, site));
  const offices = units.some((u) => u.use === 'Office suite');
  const rows = [
    ['Level', (u) => u.levelName],
    ['Use', (u) => u.use],
    ['Faces', (u) => u.faces],
    ['Carpet area', areaText],
    ['Availability', statusText],
    ['Price', priceText],
    ...(offices
      ? THEMES.map((t) => [
          `${t.name} fit-out`,
          (u) => (u.use === 'Office suite' ? fitoutText(u, site.rates[t.id]) : ''),
        ])
      : []),
  ];
  return (
    <>
      <button
        type="button"
        className={className}
        onClick={() => setOpen(true)}
        aria-label={`Saved units, ${codes.length}`}
      >
        <Bookmark size={16} />
        {codes.length > 0 && <span className="tabular-nums">{codes.length}</span>}
      </button>
      <Dialog open={open} onClose={() => setOpen(false)} title="Saved units" wide>
        <div className="p-5 pt-6 md:p-8">
          <h2 className="place pr-12 text-3xl">Saved units</h2>
          {!units.length ? (
            <p className="mt-3 max-w-[46ch] leading-relaxed text-ink/75">
              Nothing saved yet. Open any unit and choose Save to compare a few side by side here.
            </p>
          ) : (
            <>
              <div className="mt-5 overflow-x-auto">
                <table className="w-full min-w-max border-collapse text-left text-[15px]">
                  <thead>
                    <tr>
                      <td className="pr-6" />
                      {units.map((u) => (
                        <th key={u.code} scope="col" className="min-w-[136px] px-3 pb-3 align-bottom">
                          <a
                            className="place text-2xl underline-offset-4 hover:underline"
                            href={`/walk?place=${u.code}`}
                          >
                            {u.code}
                          </a>
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map(([label, get]) => (
                      <tr key={label} className="border-t border-rule">
                        <th scope="row" className="py-2.5 pr-6 text-sm font-semibold text-ink/65">
                          {label}
                        </th>
                        {units.map((u) => (
                          <td key={u.code} className="max-w-[190px] px-3 py-2.5 align-top tabular-nums">
                            {get(u)}
                          </td>
                        ))}
                      </tr>
                    ))}
                    <tr className="border-t border-rule">
                      <td />
                      {units.map((u) => (
                        <td key={u.code} className="px-3 pt-2.5">
                          <button
                            type="button"
                            className="flex h-10 items-center gap-1.5 text-sm font-semibold text-ink/70 hover:text-ink"
                            onClick={() => toggle(u.code)}
                            aria-label={`Remove ${u.code}`}
                          >
                            <Trash2 size={15} />
                            Remove
                          </button>
                        </td>
                      ))}
                    </tr>
                  </tbody>
                </table>
              </div>
              <button
                type="button"
                className="btn btn-navy mt-7"
                onClick={() =>
                  share({
                    title: PROJECT.name,
                    text: `Units I like at ${PROJECT.name}: ${units.map((u) => `${u.code} (${u.use.toLowerCase()}, ${u.levelName.toLowerCase()})`).join(', ')}`,
                    path: `/?saved=${codes.join('_')}`,
                  })
                }
              >
                <Share2 size={16} />
                Share this list
              </button>
            </>
          )}
        </div>
      </Dialog>
    </>
  );
}
