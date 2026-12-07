import { ArrowLeft, FileText, Menu, Rows3, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { content } from '@/content';
import { STATIONS } from '@/experience/stations/registry';
import { type CareerTab, type StationId, useWorkshop } from '@/store/workshop';
import { GithubIcon, LinkedinIcon } from './BrandIcons';
import { ResumeLink } from './parts';

interface NavItem {
  label: string;
  station: StationId;
  tab?: CareerTab;
}

/** The recruiter's shortcuts: each one flies to the station that holds the answer. */
const ITEMS: NavItem[] = [
  { label: 'About', station: 'desk' },
  { label: 'Projects', station: 'projects' },
  { label: 'Experience', station: 'career', tab: 'Experience' },
  { label: 'Skills', station: 'career', tab: 'Skills' },
  { label: 'Contact', station: 'contact' },
];

function go(item: NavItem) {
  const s = useWorkshop.getState();
  if (item.tab) s.setCareerTab(item.tab);
  s.focus(item.station);
}

function Mark() {
  return (
    <svg width="30" height="30" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="1" y="1" width="30" height="30" rx="10" fill="#fbf7f3" opacity="0.9" />
      <path d="M10.5 21h11a4 4 0 0 0 .4-8 5.5 5.5 0 0 0-10.6 1.2A3.4 3.4 0 0 0 10.5 21Z" fill="none" stroke="#e3946a" strokeWidth="2.2" strokeLinejoin="round" />
    </svg>
  );
}

const pill =
  'items-center gap-2 rounded-full border border-paper/45 bg-[#15131c]/25 px-3.5 py-2 text-[0.86rem] font-semibold text-paper backdrop-blur-md transition hover:bg-paper/20 focus-visible:outline-2 focus-visible:outline-paper';

export function Navigation() {
  const focused = useWorkshop((s) => s.focused);
  const careerTab = useWorkshop((s) => s.careerTab);
  const focus = useWorkshop((s) => s.focus);
  const setView = useWorkshop((s) => s.setView);
  const phase = useWorkshop((s) => s.phase);
  const [menu, setMenu] = useState(false);
  const { person, contact } = content;

  useEffect(() => {
    if (!menu) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenu(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menu]);

  if (phase !== 'ready') return null;
  const dim = focused ? '!bg-[#15131c]/45' : '';
  const active = (i: NavItem) => focused === i.station && (!i.tab || careerTab === i.tab);
  const touch = typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches;

  return (
    <>
      <header className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center justify-between gap-3 px-4 pt-4 sm:px-8 sm:pt-6 lg:px-12">
        <button
          type="button"
          onClick={() => focus(null)}
          className={`pointer-events-auto flex items-center gap-2.5 rounded-full py-1 pr-3 text-paper transition focus-visible:outline-2 focus-visible:outline-paper ${focused ? 'bg-[#15131c]/40 pl-1 backdrop-blur-md' : ''}`}
          aria-label="Back to the whole workshop"
        >
          <Mark />
          <span className="whitespace-nowrap text-[0.98rem] font-semibold tracking-[-0.01em] drop-shadow-[0_1px_8px_rgb(70_45_90/0.3)]">{person.name}</span>
        </button>

        <nav aria-label="Main" className={`pointer-events-auto hidden items-center gap-1 rounded-full p-1 backdrop-blur-md transition lg:flex ${focused ? 'bg-[#15131c]/40' : 'bg-paper/14'}`}>
          {ITEMS.map((i) => (
            <button
              key={i.label}
              type="button"
              onClick={() => go(i)}
              aria-current={active(i) ? 'true' : undefined}
              className={`rounded-full px-4 py-2 text-[0.88rem] font-semibold transition focus-visible:outline-2 focus-visible:outline-paper ${
                active(i) ? 'bg-paper text-on-accent' : 'text-paper hover:bg-paper/20'
              }`}
            >
              {i.label}
            </button>
          ))}
        </nav>

        <div className="pointer-events-auto flex items-center gap-2">
          <ResumeLink className={`${pill} inline-flex !border-transparent !bg-peach !text-on-accent hover:!bg-peach-deep`}>
            <FileText size={16} />
            <span>Résumé</span>
          </ResumeLink>
          <button type="button" onClick={() => setView('classic')} className={`${pill} ${dim} hidden lg:inline-flex`} title="The same content as a simple page">
            <Rows3 size={16} />
            Text version
          </button>
          {contact.github && (
            <a href={contact.github} target="_blank" rel="noreferrer" className={`${pill} ${dim} hidden lg:inline-flex`} aria-label="GitHub">
              <GithubIcon size={16} />
            </a>
          )}
          <button type="button" onClick={() => setMenu(true)} className={`${pill} ${dim} inline-flex lg:hidden`} aria-label="Open the menu" aria-expanded={menu}>
            <Menu size={17} />
          </button>
        </div>
      </header>

      {menu && (
        <div className="absolute inset-0 z-50 bg-black/50 backdrop-blur-[2px]" onClick={() => setMenu(false)}>
          <nav
            aria-label="Menu"
            onClick={(e) => e.stopPropagation()}
            className="glass fade-up absolute inset-x-2 top-2 max-h-[calc(100%-1rem)] overflow-y-auto rounded-3xl p-5 sm:left-auto sm:right-4 sm:w-80"
          >
            <div className="flex items-center justify-between">
              <span className="text-[0.72rem] font-bold uppercase tracking-[0.12em] text-ink-soft">Go to</span>
              <button type="button" onClick={() => setMenu(false)} aria-label="Close the menu" className="grid size-9 place-items-center rounded-full bg-card text-ink ring-1 ring-line">
                <X size={17} />
              </button>
            </div>
            <ul className="mt-3 grid grid-cols-2 gap-2">
              {ITEMS.map((i) => (
                <li key={i.label}>
                  <button
                    type="button"
                    onClick={() => {
                      go(i);
                      setMenu(false);
                    }}
                    className="w-full rounded-2xl bg-card px-3 py-2.5 text-left text-[0.92rem] font-semibold text-ink ring-1 ring-line"
                  >
                    {i.label}
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-5 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-ink-soft">Workshop stations</div>
            <ul className="mt-2 grid gap-1">
              {STATIONS.map((s) => (
                <li key={s.id}>
                  <button
                    type="button"
                    onClick={() => {
                      focus(s.id);
                      setMenu(false);
                    }}
                    className="w-full rounded-xl px-2 py-1.5 text-left text-[0.88rem] text-ink hover:bg-card-hover"
                  >
                    <span className="font-semibold">{s.name}</span> <span className="text-ink-soft">· {s.blurb}</span>
                  </button>
                </li>
              ))}
            </ul>
            <div className="mt-5 grid gap-2">
              <button
                type="button"
                onClick={() => setView('classic')}
                className="inline-flex items-center gap-2 rounded-full bg-card px-4 py-2.5 text-[0.9rem] font-semibold text-ink ring-1 ring-line"
              >
                <Rows3 size={16} /> Text version
              </button>
              <div className="flex gap-2">
                {contact.github && (
                  <a href={contact.github} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-card px-4 py-2.5 text-[0.9rem] font-semibold text-ink ring-1 ring-line">
                    <GithubIcon size={16} /> GitHub
                  </a>
                )}
                {contact.linkedin && (
                  <a href={contact.linkedin} target="_blank" rel="noreferrer" className="inline-flex flex-1 items-center justify-center gap-2 rounded-full bg-card px-4 py-2.5 text-[0.9rem] font-semibold text-ink ring-1 ring-line">
                    <LinkedinIcon size={16} /> LinkedIn
                  </a>
                )}
              </div>
            </div>
          </nav>
        </div>
      )}

      {focused && (
        <div className="absolute left-4 top-20 z-30 hidden sm:left-8 sm:top-24 lg:left-12 lg:block">
          <button
            type="button"
            onClick={() => focus(null)}
            className="glass fade-up inline-flex items-center gap-2 rounded-full px-4 py-2.5 text-[0.9rem] font-semibold text-ink transition hover:-translate-y-0.5 focus-visible:outline-2 focus-visible:outline-lilac-deep"
          >
            <ArrowLeft size={16} />
            Back to workshop
          </button>
        </div>
      )}

      {phase === 'ready' && !focused && (
        <p className="pointer-events-none absolute inset-x-0 bottom-5 z-20 px-4 text-center text-[0.82rem] font-medium text-paper/85 fade-up">
          {touch ? 'Drag to look around · Pinch to zoom · Tap a station' : 'Drag to look around · Scroll to zoom · Click a station'}
        </p>
      )}
    </>
  );
}
