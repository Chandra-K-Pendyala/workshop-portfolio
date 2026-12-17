import { ChevronDown } from 'lucide-react';
import { content } from '@/content';
import { CaseCard, ProjectCard } from '@/ui/common';

export function Work() {
  const { projects, caseStudies, moreWork = [], experience, education } = content;
  return (
    <div className="wrap">
      <header className="page-head page-head--single">
        <div className="page-head__copy">
          <span className="eyebrow">Work</span>
          <h1 className="display display--md">Engineering work.</h1>
          <p className="lede" style={{ maxWidth: '46ch' }}>
            Production case studies from my infrastructure roles, more of the engineering behind them, and the personal projects I build
            and run. Work in progress is labelled as such.
          </p>
        </div>
      </header>

      <section className="section" style={{ paddingTop: 8 }} aria-labelledby="cases-title">
        <div className="section__head">
          <div>
            <h2 id="cases-title" className="h2">
              Selected professional work
            </h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Measured results from my current role. Each one opens a case study. Internal systems stay internal.
            </p>
          </div>
        </div>
        <div className="case-grid">
          {caseStudies.map((c) => (
            <CaseCard key={c.id} study={c} />
          ))}
        </div>
      </section>

      {moreWork.length > 0 && (
        <section className="section section--rule" aria-labelledby="more-title">
          <div className="section__head">
            <div>
              <h2 id="more-title" className="h2">
                Additional engineering work
              </h2>
              <p className="muted" style={{ marginTop: 8 }}>
                More of the work across my roles, newest first.
              </p>
            </div>
          </div>
          <ul className="more-work">
            {moreWork.map((w) => (
              <li key={w.id} className="more-work__item">
                <span className="more-work__meta">
                  <span className="kind">{w.context}</span>
                  {w.status && <span className="status-pill">{w.status}</span>}
                </span>
                <h3 className="more-work__name">{w.title}</h3>
                <p>{w.summary}</p>
                {w.tags.length > 0 && (
                  <ul className="chips" aria-label="Technologies">
                    {w.tags.map((t) => (
                      <li key={t} className="chip">
                        {t}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="section section--rule" aria-labelledby="projects-title">
        <div className="section__head">
          <div>
            <h2 id="projects-title" className="h2">
              Personal projects
            </h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Built on my own time and hardware. Each one opens a short case study.
            </p>
          </div>
        </div>
        <div className="project-list">
          {projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      </section>

      <section className="section section--rule" aria-labelledby="experience-title">
        <div className="section__head">
          <h2 id="experience-title" className="h2">
            Professional experience
          </h2>
        </div>
        <div className="jobs">
          {experience.map((job, i) => (
            <details key={job.company} className="job" open={i === 0}>
              <summary>
                <span>
                  <span className="job__title">{job.roles.map((r) => r.title).join(' · ')}</span>
                  <br />
                  <span className="job__sub">
                    {job.company}
                    {job.client ? ` · client ${job.client}` : ''}
                    {job.location ? ` · ${job.location}` : ''} · {job.roles[job.roles.length - 1].start} – {job.roles[0].end}
                  </span>
                </span>
                <ChevronDown size={22} aria-hidden="true" />
              </summary>
              <ul>
                {job.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </details>
          ))}
        </div>
      </section>

      {education.length > 0 && (
        <section className="section section--rule" aria-labelledby="education-title">
          <div className="section__head">
            <h2 id="education-title" className="h2">
              Education
            </h2>
          </div>
          <ul className="education">
            {education.map((e) => (
              <li key={e.school}>
                <span className="job__title">
                  {e.credential}, {e.field}
                </span>
                <span className="job__sub">
                  {e.school}
                  {e.location ? ` · ${e.location}` : ''} · {e.start} – {e.end}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
