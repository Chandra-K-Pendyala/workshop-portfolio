import { ArrowRight, BadgeCheck, FileText, RotateCcw, Rows3 } from 'lucide-react';
import { useEffect, useState } from 'react';
import { content } from '@/content';
import { ms } from '@/experience/journey/measure';
import { useWorkshop } from '@/store/workshop';
import { LinkedinIcon } from './BrandIcons';
import { ResumeLink } from './parts';

/** Counts the number inside a stat value up from zero ("17,000+" → 0 … 17,000+); other values show as they are. */
function useCountUp(value: string, delay: number, still: boolean) {
  const match = value.match(/^([^\d]*)([\d,]+)(.*)$/);
  const [shown, setShown] = useState(still || !match ? value : `${match[1]}0${match[3]}`);
  useEffect(() => {
    if (still || !match) return setShown(value);
    const target = Number(match[2].replace(/,/g, ''));
    const grouped = match[2].includes(',');
    let raf = 0;
    const start = performance.now() + delay;
    const tick = (now: number) => {
      const t = Math.min(1, Math.max(0, (now - start) / 1100));
      const n = Math.round(target * (1 - (1 - t) ** 3));
      setShown(`${match[1]}${grouped ? n.toLocaleString('en-US') : n}${match[3]}`);
      if (t < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, delay, still]);
  return shown;
}

function Stat({ value, label, index, still }: { value: string; label: string; index: number; still: boolean }) {
  const shown = useCountUp(value, 250 + index * 120, still);
  return (
    <div className="stat-panel fade-up" style={{ animationDelay: `${120 + index * 90}ms` }}>
      <span className="stat-value">{shown}</span>
      <span className="stat-label">{label}</span>
      <svg className="stat-spark" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
        <path d={['M0 16 L20 14 L40 15 L60 9 L80 7 L100 3', 'M0 17 L25 15 L50 12 L75 6 L100 2', 'M0 12 L20 13 L40 9 L60 10 L80 5 L100 4', 'M0 18 L30 13 L55 11 L80 6 L100 3'][index % 4]} />
      </svg>
    </div>
  );
}

/** The recruiter-first hero beside the workshop, once the request has arrived; it collapses when exploring. */
export function Hero() {
  const exploring = useWorkshop((s) => s.exploring);
  const phase = useWorkshop((s) => s.phase);
  const visit = useWorkshop((s) => s.visit);
  const reducedMotion = useWorkshop((s) => s.reducedMotion);
  const setExploring = useWorkshop((s) => s.setExploring);
  const setView = useWorkshop((s) => s.setView);
  const replay = useWorkshop((s) => s.replayJourney);
  const { person, impact = [], heroStack = [], certifications, contact } = content;
  if (exploring || phase !== 'ready') return null;
  const certs = certifications.filter((c) => c.short);

  return (
    <section
      aria-labelledby="hero-name"
      className="pointer-events-none absolute inset-x-0 top-[9vh] z-20 px-5 sm:top-[13vh] sm:px-10 lg:top-[14vh] lg:px-16 [@media(max-height:820px)]:lg:top-[11vh]"
    >
      <div className="pointer-events-auto max-w-[24rem] fade-up sm:max-w-[28rem]">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          {person.openTo && (
            <p className="inline-flex items-center gap-2 rounded-full border border-[#5ff28f]/35 bg-[#5ff28f]/10 px-3 py-1 text-[12px] font-semibold text-[#c9f7d6]">
              <span className="pulse-dot" aria-hidden="true" />
              {person.openTo}
            </p>
          )}
          <p className="hidden items-center gap-2 rounded-full border border-[#4fd1c5]/25 sm:inline-flex bg-[#0b0d16]/50 px-3 py-1 font-mono text-[11px] tracking-wide text-[#bdf3ec]/90">
            200 OK · homelab{visit && visit.total > 0 ? ` · ${ms(visit.total)}` : ''}
          </p>
        </div>
        {person.headline && <p className="hidden text-[0.78rem] sm:block font-semibold uppercase tracking-[0.14em] text-lilac-deep">{person.headline}</p>}
        <h1 id="hero-name" className="mt-2 text-[2.3rem] font-semibold leading-[1.02] tracking-[-0.025em] text-paper drop-shadow-[0_2px_14px_rgb(0_0_0/0.35)] sm:text-[3.3rem]">
          {person.name}
        </h1>
        <p className="mt-2 text-[0.92rem] leading-snug text-paper/88 sm:mt-3 sm:text-[1.08rem] sm:leading-relaxed">{person.pitch ?? person.welcome}</p>

        {impact.length > 0 && (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:mt-5 sm:gap-2.5">
            {impact.map((s, i) => (
              <Stat key={s.label} value={s.value} label={s.label} index={i} still={reducedMotion} />
            ))}
          </div>
        )}

        {certs.length > 0 && (
          <ul className="mt-4 hidden flex-wrap gap-1.5 sm:flex" aria-label="Certifications">
            {certs.map((c) => (
              <li key={c.name} title={`${c.name} · ${c.issuer}`} className="inline-flex items-center gap-1 rounded-md border border-peach/35 bg-peach/10 px-2 py-1 text-[11.5px] font-semibold text-[#f3c99d]">
                <BadgeCheck size={13} /> {c.short}
              </li>
            ))}
          </ul>
        )}
        {heroStack.length > 0 && (
          <p className="mt-3 hidden font-mono text-[11.5px] leading-relaxed text-paper/60 sm:block [@media(max-height:820px)]:hidden">{heroStack.join(' · ')}</p>
        )}

        <div className="mt-4 flex flex-wrap sm:mt-6 items-center gap-2.5 sm:gap-3">
          <ResumeLink className="group inline-flex items-center gap-2 rounded-full bg-peach px-4 py-2.5 text-[0.9rem] font-semibold text-on-accent shadow-[0_12px_30px_-14px_rgb(0_0_0/0.6)] transition hover:-translate-y-0.5 hover:bg-peach-deep sm:px-5 sm:py-3 sm:text-[0.95rem]">
            <FileText size={17} /> <span className="sm:hidden">Résumé</span><span className="hidden sm:inline">Download résumé</span>
          </ResumeLink>
          <button
            type="button"
            onClick={() => setExploring(true)}
            className="group inline-flex items-center gap-2 rounded-full border border-paper/55 bg-paper/10 px-4 py-2.5 text-[0.9rem] font-semibold text-paper backdrop-blur-sm transition hover:-translate-y-0.5 hover:bg-paper/20 sm:px-5 sm:py-3 sm:text-[0.95rem]"
          >
            Explore<span className="hidden sm:inline"> the workshop</span>
            <ArrowRight size={17} className="transition group-hover:translate-x-0.5" />
          </button>
        </div>
        <p className="mt-4 hidden flex-wrap items-center gap-x-4 sm:flex gap-y-2 text-[0.85rem] font-semibold text-paper/80">
          <button type="button" onClick={() => setView('classic')} className="inline-flex items-center gap-1.5 underline decoration-paper/40 underline-offset-4 hover:decoration-paper">
            <Rows3 size={15} /> One-page text version
          </button>
          {contact.linkedin && (
            <a href={contact.linkedin} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 underline decoration-paper/40 underline-offset-4 hover:decoration-paper">
              <LinkedinIcon size={15} /> LinkedIn
            </a>
          )}
          {!reducedMotion && (
            <button type="button" onClick={replay} className="inline-flex items-center gap-1.5 underline decoration-paper/40 underline-offset-4 hover:decoration-paper">
              <RotateCcw size={15} /> Replay the journey
            </button>
          )}
        </p>
      </div>
    </section>
  );
}
