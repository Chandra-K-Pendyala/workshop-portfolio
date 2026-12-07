import { lazy, Suspense, useEffect } from 'react';
import { useWorkshop } from '@/store/workshop';
import { ClassicView } from '@/ui/ClassicView';
import { Hero } from '@/ui/Hero';
import { JourneyOverlay, useVisitMeasurement } from '@/ui/JourneyOverlay';
import { Navigation } from '@/ui/Navigation';
import { ProjectModal } from '@/ui/ProjectModal';
import { ResumePage } from '@/ui/ResumePage';
import { SceneBoundary } from '@/ui/SceneBoundary';
import { useTypedSecrets } from '@/ui/useTypedSecrets';
import { StationPanel } from '@/ui/StationPanel';

const WorkshopScene = lazy(() => import('@/experience/WorkshopScene'));

function Loading() {
  const phase = useWorkshop((s) => s.phase);
  const progress = useWorkshop((s) => s.loadProgress);
  const pct = phase === 'loading' ? Math.round(progress) : 100;
  return (
    <div
      aria-live="polite"
      className={`pointer-events-none absolute inset-0 z-40 grid place-items-center transition-opacity duration-700 ${phase === 'loading' ? 'opacity-100' : 'opacity-0'}`}
    >
      <div className="w-56 text-center">
        <p className="text-[0.95rem] font-semibold text-paper">Opening the workshop…</p>
        <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-paper/25" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
          <div className="h-full rounded-full bg-paper transition-[width] duration-300" style={{ width: `${Math.max(6, pct)}%` }} />
        </div>
      </div>
    </div>
  );
}

function Toast() {
  const toast = useWorkshop((s) => s.toast);
  if (!toast) return null;
  return (
    <div role="status" className="glass fade-up absolute bottom-16 left-1/2 z-40 max-w-[min(30rem,calc(100vw-2rem))] -translate-x-1/2 rounded-2xl px-5 py-3 text-center text-[0.92rem] font-medium text-ink">
      {toast}
    </div>
  );
}

export function App() {
  const view = useWorkshop((s) => s.view);
  useEffect(() => {
    document.body.dataset.view = view;
  }, [view]);
  if (view === 'classic') return <ClassicView />;
  if (view === 'resume') return <ResumePage />;
  return <Workshop />;
}

function Workshop() {
  const phase = useWorkshop((s) => s.phase);
  useTypedSecrets();
  useVisitMeasurement();
  useEffect(() => {
    document.body.dataset.phase = phase;
  }, [phase]);
  return (
    <main className="relative h-full w-full overflow-hidden">
      <div className={`absolute inset-0 transition-opacity duration-1000 ${phase === 'loading' ? 'opacity-0' : 'opacity-100'}`}>
        <SceneBoundary>
          <Suspense fallback={null}>
            <WorkshopScene />
          </Suspense>
        </SceneBoundary>
      </div>
      {/* A soft vignette, as in a cinematic still: the corners sink into the night. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-[1]" style={{ background: 'radial-gradient(ellipse 75% 70% at 56% 52%, transparent 58%, rgb(9 8 15 / 0.55) 100%)' }} />
      <JourneyOverlay />
      <Navigation />
      <Hero />
      <StationPanel />
      <ProjectModal />
      <Toast />
      <Loading />
    </main>
  );
}
