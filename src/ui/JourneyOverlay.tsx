import { FastForward, FileText, Rows3 } from 'lucide-react';
import { useEffect } from 'react';
import { content } from '@/content';
import { measureVisit, ms } from '@/experience/journey/measure';
import { useWorkshop } from '@/store/workshop';
import { ResumeLink } from './parts';

/** Measures the visitor's page load once, for the journey's captions and the hero. */
export function useVisitMeasurement() {
  const setVisit = useWorkshop((s) => s.setVisit);
  useEffect(() => {
    const run = () => void measureVisit().then(setVisit);
    if (document.readyState === 'complete') run();
    else window.addEventListener('load', run, { once: true });
  }, [setVisit]);
}

// No display class here: each button sets its own, since `hidden` next to `inline-flex` loses to it.
const pill =
  'pointer-events-auto items-center gap-2 rounded-full border border-white/15 bg-[#0b0d16]/60 px-3.5 py-2 text-[0.85rem] font-semibold text-[#eee9e4] backdrop-blur transition hover:bg-[#0b0d16]/80 focus-visible:outline-2 focus-visible:outline-[#5fd8c2]';

/** What the visitor reads while their request travels to the workshop. */
export function JourneyOverlay() {
  const phase = useWorkshop((s) => s.phase);
  const step = useWorkshop((s) => s.journeyStep);
  const visit = useWorkshop((s) => s.visit);
  const progress = useWorkshop((s) => s.loadProgress);
  const skip = useWorkshop((s) => s.skipJourney);
  const setView = useWorkshop((s) => s.setView);
  if (phase !== 'journey') return null;

  const captions = [
    { kicker: 'your request', title: 'You just sent a request to my server.', text: 'Follow it all the way there.' },
    {
      kicker: '01 · the internet',
      title: 'It raced across the internet to Cloudflare’s edge,',
      text: visit?.edge ? `the data centre in ${visit.edge} that holds my certificate.` : 'the data centre nearest to you, which holds my certificate.',
    },
    { kicker: '02 · the tunnel', title: 'then into an encrypted Cloudflare Tunnel.', text: 'My server dials out, so nothing at home listens on the internet.' },
    { kicker: '03 · my homelab', title: 'And into the server room that answered you.', text: 'Welcome to my workshop.' },
    { kicker: 'almost there', title: 'Opening the workshop…', text: `${Math.round(progress)}% loaded` },
  ];
  const c = captions[step] ?? captions[0];
  // Only what the browser actually measured: some browsers withhold navigation timing.
  const chips = (
    visit
      ? [
          visit.ttfb > 0 && ['DNS', ms(visit.dns)],
          visit.ttfb > 0 && ['first byte', ms(visit.ttfb)],
          visit.protocol !== 'unknown' && ['protocol', visit.protocol],
        ]
      : []
  ).filter(Boolean) as [string, string][];

  return (
    <div className="pointer-events-none absolute inset-0 z-40">
      <header className="flex items-center justify-between px-4 pt-4 sm:px-8 sm:pt-6">
        <span className="rounded-full border border-white/10 bg-[#0b0d16]/50 px-3 py-1.5 font-mono text-[11px] uppercase tracking-[0.18em] text-[#bdb6c2] backdrop-blur">
          {content.person.name}
        </span>
        <nav className="flex gap-2">
          <ResumeLink className={`${pill} hidden sm:inline-flex`}>
            <FileText size={15} /> Résumé
          </ResumeLink>
          <button type="button" onClick={() => setView('classic')} className={`${pill} hidden sm:inline-flex`}>
            <Rows3 size={15} /> Text version
          </button>
          <button type="button" onClick={skip} className={`${pill} inline-flex !border-transparent !bg-[#e0954f] !text-[#1b160f]`}>
            <FastForward size={15} /> Skip intro
          </button>
        </nav>
      </header>
      {/* A soft dark backing, so the captions stay readable over the bright network. */}
      <div
        aria-hidden="true"
        className="absolute inset-x-0 bottom-0 h-[60vh] bg-[radial-gradient(ellipse_75%_85%_at_10%_100%,rgb(6_9_14/0.8),rgb(6_9_14/0.5)_40%,transparent_72%)]"
      />
      <section
        key={step}
        aria-live="polite"
        className="fade-up absolute bottom-10 left-4 w-[min(30rem,calc(100%-2rem))] [text-shadow:0_1px_14px_rgb(0_0_0/0.7)] sm:bottom-14 sm:left-[6vw]"
      >
        <div className="font-mono text-[11px] uppercase tracking-[0.2em] text-[#8ff0e4]">{c.kicker}</div>
        <h1 className="mt-2 text-[1.8rem] font-semibold leading-[1.1] tracking-[-0.015em] text-[#eee9e4] sm:text-[2.4rem]">{c.title}</h1>
        <p className="mt-2 text-[1rem] text-[#d6d0dc]">{c.text}</p>
        {step === 0 && chips.length > 0 && (
          <div className="mt-5 flex flex-wrap gap-2 font-mono text-[12px]">
            {chips.map(([k, v]) => (
              <span key={k} className="rounded-xl bg-white/6 px-3 py-1.5 text-[#e9fffb]">
                <span className="mr-2 uppercase tracking-[0.14em] text-[#8b93a7]">{k}</span>
                {v}
              </span>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
