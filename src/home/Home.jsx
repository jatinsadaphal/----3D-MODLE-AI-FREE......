import { useEffect, useState } from 'react';
import { ArrowUpDown, Car, Flame, Lamp, LayoutGrid, Store } from 'lucide-react';
import Footer from '../ui/Footer';
import Header from '../ui/Header';
import Toast from '../ui/Toast';
import VisitForm from '../ui/VisitForm';
import { PROJECT } from '../config/site';
import { loadSite, useSite } from '../lib/site';
import { loadSaved } from '../lib/saved';
import { phoneText } from '../lib/format';
import { say } from '../lib/toast';
import { track } from '../lib/track';
import Hero from './Hero';
import Units from './Units';
import Known from './Known';
import Interiors from './Interiors';

const ICON = { store: Store, car: Car, lamp: Lamp, flame: Flame, grid: LayoutGrid, lift: ArrowUpDown };

// each opens in the 3D building
const STEP_IN = [
  {
    id: 'showroom',
    img: 'showroom',
    time: 18.6,
    name: 'Royal Enfield showroom',
    line: 'The corner on AB Road, shown as a flagship store. Seven models to walk round, a lounge and a delivery bay.',
  },
  {
    id: 'cafe',
    img: 'cafe',
    time: 19.4,
    name: 'Sky lounge',
    line: 'The glass box over the terrace: tables, a bar and the garden below.',
  },
  {
    id: 'garden',
    img: 'garden',
    time: 9.6,
    name: 'Garden court',
    line: 'A lawn with palms and timber bridges, shops on two levels and escalators up to the terraces.',
  },
  {
    id: '704',
    img: 'games',
    time: 20,
    name: 'Games lounge',
    line: 'Floor 7 as a place to play: pool, table tennis, carrom, consoles and VR.',
  },
];

export default function Home() {
  const phone = useSite((s) => s.contact.phone);
  const [wanted, setWanted] = useState({ unit: '', style: '' });
  useEffect(() => {
    loadSite();
    if (loadSaved()) say('The shared units are in your saved list.');
    track('page', 'home');
  }, []);
  const book = (unit = '', style = '') => {
    setWanted({ unit, style });
    document.getElementById('visit').scrollIntoView({ behavior: 'smooth' });
    setTimeout(() => document.querySelector('#visit input[name=name]')?.focus({ preventScroll: true }), 700);
  };
  return (
    <>
      <a href="#units" className="skip">
        Skip to floors and units
      </a>
      <Header onBook={() => book()} />
      <main>
        <Hero />
        <dl className="record">
          <div>
            <dt>Developer</dt>
            <dd>{PROJECT.developer}</dd>
          </div>
          <div>
            <dt>RERA registration</dt>
            <dd className="tabular-nums">{PROJECT.rera}</dd>
          </div>
          <div>
            <dt>Address</dt>
            <dd>474/1 AB Road, Rau, Indore</dd>
          </div>
          <div>
            <dt>Registered units</dt>
            <dd className="tabular-nums">
              {PROJECT.registered.units}, of which {PROJECT.registered.left} remain
            </dd>
          </div>
        </dl>
        <Units onBook={book} />
        <Interiors onBook={book} />

        <figure className="day">
          <img
            loading="lazy"
            src="/img/day_1600.webp"
            srcSet="/img/day_960.webp 960w, /img/day_1600.webp 1600w, /img/day_2560.webp 2560w"
            sizes="100vw"
            alt="The building by day from the garden side: leaning glass offices over dark bands, a glass lounge above the terrace and a lawn with palms"
          />
          <figcaption className="wrap">
            <span>
              By day from the garden side: shops round the court, terraces and the sky lounge, five floors of offices
              above.
            </span>
            <span className="day-note">Drawn from the architect&rsquo;s concept</span>
          </figcaption>
        </figure>
        <section className="wrap places" aria-label="Places in the building">
          {STEP_IN.map((p) => (
            <a key={p.id} href={`/walk?place=${p.id}&time=${p.time}`} className="place-card">
              <img
                loading="lazy"
                src={`/img/${p.img}_960.webp`}
                srcSet={`/img/${p.img}_960.webp 960w, /img/${p.img}_1600.webp 1600w`}
                sizes="(min-width: 800px) 50vw, 100vw"
                alt={`${p.name}. ${p.line}`}
              />
              <b className="place block text-[26px]">{p.name}</b>
              <span className="mt-1 block text-[16px] text-ink/80">{p.line}</span>
            </a>
          ))}
        </section>
        <div className="h-[clamp(64px,8vw,120px)]" />
        <Known />
        <section id="location" className="band border-t border-rule">
          <div className="wrap grid gap-x-20 gap-y-12 lg:grid-cols-[1fr_1.3fr]">
            <div>
              <h2 className="title">On AB Road, opposite Best Price</h2>
              <address className="mt-7 text-[18px] not-italic leading-relaxed">
                {PROJECT.address.map((l) => (
                  <span key={l} className="block">
                    {l}
                  </span>
                ))}
              </address>
              <a
                className="btn btn-navy mt-7"
                href={PROJECT.mapUrl}
                target="_blank"
                rel="noreferrer"
                onClick={() => track('action', 'directions')}
              >
                Get directions
              </a>
              <ul className="mt-11 border-b border-rule text-[17px]">
                {PROJECT.connectivity.map((c) => (
                  <li key={c} className="border-t border-rule py-4">
                    {c}
                  </li>
                ))}
              </ul>
            </div>
            <iframe
              title={`Map of ${PROJECT.name}`}
              loading="lazy"
              referrerPolicy="no-referrer-when-downgrade"
              className="h-[400px] w-full border border-rule bg-shell lg:h-full lg:min-h-[540px]"
              src={`https://www.google.com/maps?q=${PROJECT.lat},${PROJECT.lon}&z=15&output=embed`}
            />
          </div>
          <div className="wrap mt-24">
            <h3 className="place text-[30px]">In the building</h3>
            <ul className="mt-7 grid gap-x-16 sm:grid-cols-2 lg:grid-cols-3">
              {PROJECT.amenities.map(({ icon, text }) => {
                const I = ICON[icon];
                return (
                  <li key={text} className="flex items-center gap-4 border-t border-rule py-5 text-[17px] leading-snug">
                    <I size={22} className="shrink-0 text-bronze" strokeWidth={1.4} />
                    {text}
                  </li>
                );
              })}
            </ul>
          </div>
        </section>

        <section id="visit" className="bg-navy text-ivory">
          <div className="grid lg:grid-cols-2">
            <div className="relative min-h-[340px] lg:min-h-0">
              <img
                loading="lazy"
                src="/img/cabin_warm_1600.webp"
                srcSet="/img/cabin_warm_960.webp 960w, /img/cabin_warm_1600.webp 1600w"
                sizes="(min-width: 1024px) 50vw, 100vw"
                alt="Director's cabin with a view over AB Road"
                className="absolute inset-0 h-full w-full object-cover"
              />
            </div>
            <div className="px-5 py-16 md:px-14 lg:py-28 xl:px-24">
              <h2 className="title">Come and see it</h2>
              <p className="mt-5 max-w-[46ch] text-[17px] leading-relaxed text-ivory/85">
                Tell us the day that suits you. The sales team calls back to fix the time and answers questions on
                price, parking and handover.
              </p>
              {phone && (
                <p className="mt-4 text-[17px]">
                  Sales office{' '}
                  <a className="link" href={`tel:${phone}`}>
                    {phoneText(phone)}
                  </a>
                </p>
              )}
              <div className="surface mt-10 p-6 sm:p-9">
                <VisitForm unit={wanted.unit} style={wanted.style} />
              </div>
            </div>
          </div>
        </section>
      </main>
      <Footer />
      <Toast />
    </>
  );
}
