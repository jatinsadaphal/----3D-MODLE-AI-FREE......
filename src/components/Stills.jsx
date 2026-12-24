import { useEffect } from 'react';
import { useApp } from '../state/store';

const SHOTS = [
  ['day', 'The building from its garden side: leaning glass over dark bands, the sky lounge above the terrace'],
  ['garden', 'The garden court, with escalators up to the shops and terraces'],
  ['showroom', 'Ground floor, shown fitted out as a Royal Enfield showroom'],
  ['cafe', 'The sky lounge, with the garden below'],
  ['lounge_warm', 'An office suite behind the leaning glass'],
  ['games', 'Floor 7 as a games lounge'],
];

// For browsers that cannot draw 3D: the building as pictures, and the way to the parts of the site that need no 3D.
export default function Stills() {
  useEffect(() => useApp.setState({ ready: true, progress: 1, flat: true }), []);
  return (
    <div className="absolute inset-0 z-[35] overflow-y-auto bg-shell text-ink select-text">
      <div className="wrap max-w-[1180px] py-10 md:py-16">
        <h1 className="place text-[clamp(30px,4vw,50px)] leading-[1.1]">The building in pictures</h1>
        <p className="mt-4 max-w-[62ch] text-[17px] leading-relaxed text-ink/80">
          This browser cannot draw the 3D building. An up-to-date Chrome, Edge or Safari can. The floor tour works here
          as it is.
        </p>
        <a className="btn btn-navy mt-6" href="/tour">
          Open the floor tour
        </a>
        <div className="mt-10 grid gap-x-6 gap-y-10 md:grid-cols-2">
          {SHOTS.map(([id, text], i) => (
            <figure key={id} className={i === 0 ? 'md:col-span-2' : ''}>
              <img
                src={`/img/${id}_1600.webp`}
                srcSet={`/img/${id}_960.webp 960w, /img/${id}_1600.webp 1600w`}
                sizes={i === 0 ? '100vw' : '(min-width: 800px) 50vw, 100vw'}
                loading={i ? 'lazy' : undefined}
                className="w-full"
                alt={text}
              />
              <figcaption className="mt-3 text-[15.5px] text-ink/75">{text}</figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-10 max-w-[70ch] text-[14px] text-ink/65">
          Drawn from the architect&rsquo;s concept, not the building as built. Fit-outs are our own examples, not
          confirmed tenants.
        </p>
      </div>
    </div>
  );
}
