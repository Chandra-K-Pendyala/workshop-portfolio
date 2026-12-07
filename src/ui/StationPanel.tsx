import { X } from 'lucide-react';
import { type ReactElement, useEffect, useRef } from 'react';
import { stationById } from '@/experience/stations/registry';
import { STATION_ICONS } from '@/experience/stations/icons';
import { useWorkshop, type StationId } from '@/store/workshop';
import { CareerPanel, CicdPanel, CloudPanel, ContactPanel, DeskPanel, HomelabPanel, KubernetesPanel, MonitoringPanel, ProjectsPanel } from './panels';

const PANELS: Record<StationId, () => ReactElement> = {
  desk: DeskPanel,
  kubernetes: KubernetesPanel,
  homelab: HomelabPanel,
  cicd: CicdPanel,
  monitoring: MonitoringPanel,
  cloud: CloudPanel,
  projects: ProjectsPanel,
  career: CareerPanel,
  contact: ContactPanel,
};

/** The story of the station in view: a soft glass panel at the side (desktop) or a bottom sheet (phone). */
export function StationPanel() {
  const focused = useWorkshop((s) => s.focused);
  const focus = useWorkshop((s) => s.focus);
  const heading = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    if (focused) heading.current?.focus({ preventScroll: true });
  }, [focused]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !useWorkshop.getState().project) focus(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focus]);

  if (!focused) return null;
  const st = stationById[focused];
  const Icon = STATION_ICONS[st.icon];
  const Body = PANELS[focused];
  return (
    <aside
      key={focused}
      aria-labelledby="station-heading"
      className="glass fade-up absolute inset-x-2 bottom-2 z-30 max-h-[52vh] overflow-y-auto rounded-3xl p-5 lg:inset-x-auto lg:bottom-6 lg:right-10 lg:top-24 lg:max-h-none lg:w-[25rem]"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <span className="grid size-9 place-items-center rounded-full bg-lilac-pale text-lilac-deep">
            <Icon size={18} />
          </span>
          <div>
            <h2 id="station-heading" ref={heading} tabIndex={-1} className="text-[1.15rem] font-bold leading-tight text-ink outline-none">
              {st.name}
            </h2>
            <p className="text-[0.8rem] font-medium text-ink-soft">{st.blurb}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => focus(null)}
          aria-label="Back to the workshop"
          className="grid size-9 shrink-0 place-items-center rounded-full bg-card text-ink ring-1 ring-line hover:bg-card-hover focus-visible:outline-2 focus-visible:outline-lilac-deep"
        >
          <X size={17} />
        </button>
      </div>
      <div className="mt-4">
        <Body />
      </div>
    </aside>
  );
}
