import { useEffect, useState } from 'react';
import Mark from './Mark';
import { useApp } from '../state/store';

const WRONG = {
  load: ['The building did not load', 'Check your connection, then try again.'],
  lost: ['The 3D view stopped', 'The graphics card let go of it, often after sleep or when many programs are open.'],
};

// The tower's outline while the 3D gets ready, and what to do when it does not
export default function Loader() {
  const { ready, progress, broken, furnishing } = useApp();
  const [gone, setGone] = useState(false);
  const [rooms, setRooms] = useState(false); // keeps its last words while it fades
  const done = ready && !furnishing;
  useEffect(() => {
    if (furnishing) setRooms(true);
  }, [furnishing]);
  useEffect(() => {
    if (done) {
      const t = setTimeout(() => setGone(true), 750);
      return () => clearTimeout(t);
    }
  }, [done]);
  if (broken)
    return (
      <div role="alert" className="absolute inset-0 z-[60] grid place-items-center bg-navy p-8 text-center text-ivory">
        <div>
          <p className="place text-[30px]">{WRONG[broken][0]}</p>
          <p className="mx-auto mt-3 max-w-[40ch] text-mist">{WRONG[broken][1]}</p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <button type="button" className="btn btn-gold" onClick={() => location.reload()}>
              Try again
            </button>
            <a className="btn btn-light" href="/tour">
              Open the floor tour
            </a>
          </div>
        </div>
      </div>
    );
  if (gone) return null;
  return (
    <div
      role="status"
      className={`absolute inset-0 z-[60] grid place-items-center bg-navy text-ivory transition-opacity duration-700 ${done ? 'pointer-events-none opacity-0' : ''}`}
    >
      <div className="flex w-64 flex-col items-center text-center">
        <Mark light className="h-[76px] w-[60px]" />
        <p className="place mt-7 text-[26px]">{rooms ? 'Furnishing the rooms' : 'Preparing the building'}</p>
        <div className="mt-6 h-px w-full bg-ivory/25">
          <div
            className="h-px bg-gold transition-[width] duration-300"
            style={{ width: `${Math.max(4, progress * 100)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
