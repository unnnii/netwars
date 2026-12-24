import { useEffect, useRef } from 'react';
import { Backdrop } from './components/Backdrop';
import { BootScreen } from './components/BootScreen';
import { DefenseView } from './components/DefenseView';
import { GridView } from './components/GridView';
import { HomeView } from './components/HomeView';
import { NavRail } from './components/NavRail';
import { OfflineModal } from './components/OfflineModal';
import { RigView } from './components/RigView';
import { SoftwareView } from './components/SoftwareView';
import { ToastHost } from './components/ToastHost';
import { TopBar } from './components/TopBar';
import { initAudio } from './game/audio';
import { useGame } from './game/store';
import { useUi } from './state/uiStore';

function CurrentView() {
  const view = useUi((s) => s.view);
  switch (view) {
    case 'home':
      return <HomeView />;
    case 'grid':
      return <GridView />;
    case 'rig':
      return <RigView />;
    case 'software':
      return <SoftwareView />;
    case 'defense':
      return <DefenseView />;
    default:
      return <HomeView />;
  }
}

export default function App() {
  const booted = useUi((s) => s.booted);
  const view = useUi((s) => s.view);
  const mainRef = useRef<HTMLElement>(null);

  // Each view starts at the top of its own scroll region.
  useEffect(() => {
    mainRef.current?.scrollTo(0, 0);
  }, [view]);

  useEffect(() => {
    let hiddenAt: number | null = null;

    const onVisibility = () => {
      if (document.hidden) {
        hiddenAt = Date.now();
        if (useUi.getState().booted) useGame.getState().saveNow();
        return;
      }
      if (hiddenAt !== null) {
        const away = (Date.now() - hiddenAt) / 1000;
        hiddenAt = null;
        useGame.getState().catchUpNow(away);
        if (useUi.getState().booted) useGame.getState().saveNow();
      }
    };

    const onPageHide = () => {
      if (useUi.getState().booted) useGame.getState().saveNow();
    };

    const tickTimer = window.setInterval(() => {
      if (document.hidden) return;
      useGame.getState().tick();
    }, 100);

    const saveTimer = window.setInterval(() => {
      if (document.hidden) return;
      if (useUi.getState().booted) useGame.getState().saveNow();
    }, 4000);

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pagehide', onPageHide);
    window.addEventListener('beforeunload', onPageHide);
    return () => {
      window.clearInterval(tickTimer);
      window.clearInterval(saveTimer);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('pagehide', onPageHide);
      window.removeEventListener('beforeunload', onPageHide);
    };
  }, []);

  // Browsers only allow audio after a gesture — unlock the synth on the first one.
  useEffect(() => {
    const unlock = () => initAudio();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  return (
    <>
      <div className="bg" aria-hidden="true">
        <Backdrop view={view} />
      </div>

      <div className="app">
        <TopBar />
        <main className="main" ref={mainRef}>
          <div className="view-swap" key={view}>
            <CurrentView />
          </div>
        </main>
        <NavRail />
      </div>

      <OfflineModal />
      <ToastHost />
      {!booted && <BootScreen />}
    </>
  );
}
