import { ChevronDown } from 'lucide-react';
import { content } from '@/content';
import { ProjectCard } from '@/ui/common';

export function Work() {
  const { projects, caseStudies, moreWork = [], experience, education } = content;
  return (
    <div className="wrap">
      <header className="page-head page-head--single">
        <div className="page-head__copy">
          <span className="eyebrow">Work</span>
          <h1 className="display display--md">Engineering work.</h1>
          <p className="lede" style={{ maxWidth: '46ch' }}>
            Personal projects I build and run, and production results from my infrastructure roles. Lab work and prototypes are labelled
            as such.
          </p>
        </div>
      </header>

      <section className="section" style={{ paddingTop: 8 }} aria-labelledby="projects-title">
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

      <section className="section section--rule" aria-labelledby="production-title">
        <div className="section__head">
          <div>
            <h2 id="production-title" className="h2">
              Production work
            </h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Measured results from my current role first, then more of the work across my roles. Internal systems stay internal.
            </p>
          </div>
        </div>
        <div className="case-grid">
          {caseStudies.map((c) => (
            <article key={c.id} className="case-card">
              <span className="kind">{c.context}</span>
              <p className="case-card__result">{c.result}</p>
              <h3 className="h3">{c.title}</h3>
              <dl>
                <dt>Problem</dt>
                <dd>{c.problem}</dd>
                <dt>What I did</dt>
                <dd>{c.action}</dd>
              </dl>
              <ul className="chips" aria-label="Technologies">
                {c.tags.map((t) => (
                  <li key={t} className="chip">
                    {t}
                  </li>
                ))}
              </ul>
            </article>
          ))}
        </div>
        {moreWork.length > 0 && (
          <>
            <h3 className="h3 more-work__title">More production work</h3>
            <ul className="more-work">
              {moreWork.map((w) => (
                <li key={w.id} className="more-work__item">
                  <span className="more-work__meta">
                    <span className="kind">{w.context}</span>
                    {w.status && <span className="status-pill">{w.status}</span>}
                  </span>
                  <h4 className="more-work__name">{w.title}</h4>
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
          </>
        )}
      </section>

      <section className="section section--rule" aria-labelledby="experience-title">
        <div className="section__head">
          <h2 id="experience-title" className="h2">
            Experience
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
