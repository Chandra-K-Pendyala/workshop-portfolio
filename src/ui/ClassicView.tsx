import { Box, Info } from 'lucide-react';
import { content } from '@/content';
import { useWorkshop, webglAvailableNow } from '@/store/workshop';
import { CaseStudies, Experience } from './panels';
import { Chips, ContactLinks, ResumeButton } from './parts';
import { ProjectStory } from './ProjectModal';

const SECTIONS = [
  ['about', 'About'],
  ['results', 'Results'],
  ['experience', 'Experience'],
  ['projects', 'Projects'],
  ['skills', 'Skills'],
  ['contact', 'Contact'],
] as const;

function Heading({ id, children }: { id: string; children: string }) {
  return (
    <h2 id={`${id}-title`} className="mb-4 text-[1.35rem] font-bold tracking-[-0.01em] text-ink">
      {children}
    </h2>
  );
}

/** Everything in the workshop as one plain, accessible page, for visitors who want to skip the exploring. */
export function ClassicView() {
  const fallback = useWorkshop((s) => s.fallback);
  const setView = useWorkshop((s) => s.setView);
  const can3d = webglAvailableNow();
  const { person, about, skills, certifications, interests, projects, homelab } = content;
  const card = 'rounded-3xl bg-card p-6 ring-1 ring-line sm:p-8';

  return (
    <div className="h-full overflow-y-auto bg-paper-2 text-ink">
      <a href="#about" className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:rounded-full focus:bg-[#1f1d29] focus:px-4 focus:py-2">
        Skip to the content
      </a>
      <header className="border-b border-line bg-[#1c1a24]/90">
        <div className="mx-auto max-w-3xl px-5 pb-8 pt-10 sm:px-8">
          {fallback && (
            <p className="mb-6 flex items-start gap-2 rounded-2xl bg-lilac-pale px-4 py-3 text-[0.9rem] font-medium text-ink">
              <Info size={18} className="mt-0.5 shrink-0" /> {fallback}
            </p>
          )}
          <div className="mb-4 h-[3px] w-12 rounded-full bg-peach" aria-hidden="true" />
          <h1 className="text-[2.4rem] font-semibold leading-tight tracking-[-0.025em]">{person.name}</h1>
          <p className="mt-2 text-[1.02rem] font-semibold text-ink-soft">{person.title}</p>
          <p className="mt-1 text-[0.95rem] text-ink-soft">{person.pitch ?? person.focus}</p>
          {person.openTo && (
            <p className="mt-3 inline-flex items-center gap-2 rounded-full border border-[#5ff28f]/35 bg-[#5ff28f]/10 px-3 py-1 text-[0.82rem] font-semibold text-[#c9f7d6]">
              <span className="pulse-dot" aria-hidden="true" /> {person.openTo}
            </p>
          )}
          {(content.impact ?? []).length > 0 && (
            <div className="mt-5 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {content.impact!.map((s) => (
                <div key={s.label} className="stat-panel">
                  <span className="stat-value">{s.value}</span>
                  <span className="stat-label">{s.label}</span>
                </div>
              ))}
            </div>
          )}
          <div className="mt-6 flex flex-wrap items-center gap-2">
            {can3d && (
              <button
                type="button"
                onClick={() => setView('3d')}
                className="inline-flex items-center gap-2 rounded-full bg-lilac-deep px-4 py-2.5 text-[0.88rem] font-semibold text-on-accent hover:brightness-110"
              >
                <Box size={16} /> Open the 3D workshop
              </button>
            )}
            <ResumeButton className="" />
          </div>
          <nav aria-label="Sections" className="mt-6">
            <ul className="flex flex-wrap gap-1.5">
              {SECTIONS.map(([id, label]) => (
                <li key={id}>
                  <a href={`#${id}`} className="inline-block rounded-full bg-card px-3.5 py-1.5 text-[0.86rem] font-semibold ring-1 ring-line hover:bg-card-hover">
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </nav>
        </div>
      </header>

      <main className="mx-auto grid max-w-3xl gap-6 px-5 py-8 sm:px-8">
        <section id="about" aria-labelledby="about-title" className={card}>
          <Heading id="about">About</Heading>
          {about.paragraphs.map((p) => (
            <p key={p} className="mb-3 text-[0.98rem] leading-relaxed">
              {p}
            </p>
          ))}
          <h3 className="mb-2 mt-5 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-ink-soft">What I focus on</h3>
          <Chips items={about.focusAreas} />
        </section>

        {(content.caseStudies ?? []).length > 0 && (
          <section id="results" aria-labelledby="results-title" className={card}>
            <Heading id="results">Results at work</Heading>
            <CaseStudies />
          </section>
        )}

        <section id="experience" aria-labelledby="experience-title" className={card}>
          <Heading id="experience">Experience</Heading>
          <Experience />
        </section>

        <section id="projects" aria-labelledby="projects-title" className={card}>
          <Heading id="projects">Projects</Heading>
          <div className="grid gap-10">
            {projects.map((p) => (
              <article key={p.id} aria-labelledby={`p-${p.id}`}>
                <h3 id={`p-${p.id}`} className="text-[1.12rem] font-bold">
                  {p.title}
                </h3>
                <p className="text-[0.92rem] text-ink-soft">{p.tagline}</p>
                <ProjectStory project={p} />
              </article>
            ))}
          </div>
        </section>

        <section id="skills" aria-labelledby="skills-title" className={card}>
          <Heading id="skills">Skills</Heading>
          <div className="grid gap-4">
            {skills.map((g) => (
              <div key={g.group}>
                <h3 className="mb-1.5 text-[0.9rem] font-bold">{g.group}</h3>
                <Chips items={g.items} />
              </div>
            ))}
          </div>
          <h3 className="mb-2 mt-7 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-ink-soft">Certifications</h3>
          <ul className="grid gap-2 sm:grid-cols-2">
            {certifications.map((c) => (
              <li key={c.name} className="rounded-2xl bg-card px-4 py-3 ring-1 ring-line">
                <div className="text-[0.92rem] font-bold">{c.name}</div>
                <div className="text-[0.84rem] text-ink-soft">{c.issuer}</div>
              </li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="homelab-title" className={card}>
          <Heading id="homelab">Homelab</Heading>
          <p className="mb-4 text-[0.95rem] leading-relaxed">{homelab.intro}</p>
          <ul className="grid gap-2 sm:grid-cols-2">
            {homelab.services.map((s) => (
              <li key={s.name} className="rounded-2xl bg-card px-4 py-3 ring-1 ring-line">
                <div className="text-[0.92rem] font-bold">{s.name}</div>
                <div className="text-[0.85rem] leading-snug text-ink-soft">{s.role}</div>
              </li>
            ))}
          </ul>
          <h3 className="mb-2 mt-6 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-ink-soft">Interests</h3>
          <Chips items={interests} />
        </section>

        <section id="contact" aria-labelledby="contact-title" className={card}>
          <Heading id="contact">Contact</Heading>
          <p className="mb-4 text-[0.95rem] leading-relaxed">If you would like to talk about infrastructure, cloud or automation, these are the best ways to reach me.</p>
          <div className="max-w-sm">
            <ContactLinks />
          </div>
        </section>
      </main>

      <footer className="pb-10 text-center text-[0.82rem] text-ink-soft">
        {can3d ? 'The 3D workshop has working models of a Kubernetes cluster, a CI/CD pipeline, an incident and an AWS request.' : null}
      </footer>
    </div>
  );
}
