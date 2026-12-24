import { useEffect } from 'react';
import SceneCanvas from './scene/SceneCanvas';
import TimeSlider from './components/TimeSlider';
import ZoomButtons from './components/ZoomButtons';
import Loader from './components/Loader';
import Guide from './components/Guide';
import { DayNight, Heading, LevelPanel, LiftDoors, SidePanel, StopBar } from './components/Explorer';
import { BikeCard } from './components/Showroom';
import Dialog from './ui/Dialog';
import Header from './ui/Header';
import Toast from './ui/Toast';
import VisitForm from './ui/VisitForm';
import { useApp, LINK } from './state/store';
import { THEMES } from './config/site';
import { loadSite } from './lib/site';
import { loadSaved } from './lib/saved';
import { track } from './lib/track';

export default function App() {
  const { ready, flat, mode, level, place, theme, info, panel, contract, guide, set } = useApp();
  const here = contract?.places[place],
    suite = !!here?.suite;
  useEffect(() => {
    loadSite();
    loadSaved();
    track('page', 'walk');
    const h = parseFloat(LINK.get('time')); // links may carry a style and a time: ?theme=dark&time=20
    if (THEMES.some((x) => x.id === LINK.get('theme'))) useApp.setState({ theme: LINK.get('theme') });
    if (h >= 6 && h <= 22) useApp.getState().setHours(h);
  }, []);
  useEffect(() => {
    if (place) track(suite ? 'unit' : 'room', place);
  }, [place, suite]);
  // the address always describes the view, so copying it or coming back later opens the same place
  useEffect(() => {
    if (!ready) return;
    const q = new URLSearchParams(location.search);
    for (const [k, v] of [
      ['level', place ? null : level],
      ['place', place],
      ['theme', suite ? theme : null],
    ])
      if (v) q.set(k, v);
      else q.delete(k);
    q.delete('unit');
    q.delete('floor');
    if (!place) q.delete('spot');
    history.replaceState(null, '', `${location.pathname}?${q}`.replace(/\?$/, ''));
  }, [ready, level, theme, place, suite]);

  return (
    <div className="flex h-dvh flex-col overflow-hidden select-none">
      <Header here="/walk" onBook={() => set({ info: true })} />
      <main
        className={`relative min-h-0 flex-1 overflow-hidden bg-navy ${panel && (mode === 'level' || mode === 'inside') ? 'with-side' : ''}`}
      >
        <SceneCanvas />
        {ready && !flat && (
          <>
            {/* while the building shows itself, only the caption stays on screen */}
            {!guide && (
              <>
                <Heading />
                <LevelPanel />
                <StopBar />
                <DayNight />
                {mode !== 'bike' && <TimeSlider />}
                <SidePanel />
                <ZoomButtons />
              </>
            )}
            <BikeCard />
            <Guide />
            <LiftDoors />
          </>
        )}
        <Loader />
      </main>
      <Dialog open={info} onClose={() => set({ info: false })} title="Book a visit">
        <div className="p-6 pt-7 md:p-9">
          <h2 className="place mb-6 pr-12 text-[34px]">Book a visit</h2>
          <VisitForm unit={here?.code || ''} style={suite ? theme : ''} />
        </div>
      </Dialog>
      <Toast />
    </div>
  );
}
