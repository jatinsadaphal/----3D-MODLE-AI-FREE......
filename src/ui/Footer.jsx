import Brand from './Brand';
import { PROJECT } from '../config/site';

const LINKS = [
  ['/walk', 'Explore building'],
  ['/tour', 'Floor tour'],
  ['/#units', 'Floors and units'],
  ['/#visit', 'Book a visit'],
  ['/privacy', 'Privacy'],
];
export default function Footer() {
  return (
    <footer className="bg-deep text-[15px] leading-relaxed text-mist">
      <div className="wrap grid gap-x-16 gap-y-12 py-16 md:grid-cols-[1.5fr_1.2fr_0.8fr]">
        <div className="text-ivory">
          <Brand light />
          <p className="mt-7 max-w-[46ch] text-mist">
            The building is drawn from the architect's concept film by Genesis Design Studio, not as built. Fit-outs are
            our own examples. Floor count, layouts, finishes, sizes and prices follow the approved plans.
          </p>
        </div>
        <div>
          <p>
            By <span className="text-ivory">{PROJECT.developer}</span>
          </p>
          <p>
            RERA registration <span className="tabular-nums text-ivory">{PROJECT.rera}</span>
          </p>
          <p className="mt-4 text-[14px]">{PROJECT.survey}</p>
        </div>
        <ul className="grid content-start">
          {LINKS.map(([to, text]) => (
            <li key={to}>
              <a href={to} className="inline-block py-1.5 text-ivory hover:text-gold">
                {text}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </footer>
  );
}
