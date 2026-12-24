import { KNOWN, TELL } from '../config/units';

// Three kinds of information, kept apart: what is on record, what the architect has drawn, and what we made up to show.
export default function Known() {
  return (
    <section id="known" className="band !pt-0" aria-label="What is confirmed and what is drawn">
      <div className="wrap">
        <h2 className="title max-w-[18ch]">What is on record, and what is a drawing</h2>
        <div className="known">
          {KNOWN.map((k) => (
            <div key={k.id} className="known-col" data-kind={k.id}>
              <h3 className="place text-[26px]">{k.title}</h3>
              <p className="mt-1.5 text-[15px] leading-snug text-ink/75">{k.line}</p>
              <ul>
                {k.facts.map((f) => (
                  <li key={f}>{f}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <p className="mt-8 max-w-[80ch] text-[16px] leading-relaxed">
          Carpet areas, floor heights, prices and the units still free are not published here until the developer
          confirms them. Wherever one is missing the page says <b className="font-semibold">{TELL.toLowerCase()}</b>.
        </p>
      </div>
    </section>
  );
}
