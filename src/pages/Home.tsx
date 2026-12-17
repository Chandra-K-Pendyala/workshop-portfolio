import { ArrowRight, FileText, MapPin } from 'lucide-react';
import { useState } from 'react';
import { content } from '@/content';
import { Playground } from '@/pipeline/Playground';
import { Strip } from '@/pipeline/Strip';
import { Link } from '@/router';
import { PipelineStage } from '@/scene/PipelineStage';
import { CaseCard, EmailLink, SocialLinks, WorkCard } from '@/ui/common';
import { ResumeLink } from '@/ui/Header';

export function Home() {
  const { person, projects, experience, caseStudies, impact = [], certifications, skills, principles = [] } = content;
  const [expanded, setExpanded] = useState(false);
  const featured = projects.filter((p) => p.featured);
  const featuredCases = caseStudies.filter((c) => c.featured);

  return (
    <>
      <div className="wrap">
        <section className="hero" aria-labelledby="hero-title">
          <div className="hero__copy">
            <span className="eyebrow">{person.role}</span>
            <h1 id="hero-title" className="display">
              {person.headline.split(' ').length > 2 ? (
                <>
                  {person.headline.split(' ').slice(0, -1).join(' ')} <br />
                  {person.headline.split(' ').slice(-1)}
                </>
              ) : (
                person.headline
              )}
            </h1>
            <p className="lede">{person.intro}</p>
            <div className="hero__actions">
              <Link to="/work/" className="btn btn--primary btn--lg">
                Explore my work <ArrowRight size={22} aria-hidden="true" />
              </Link>
              <Link to="/about/" className="text-link">
                About me
              </Link>
            </div>
            <p className="hero__meta">
              <span>
                <MapPin size={17} aria-hidden="true" /> {person.location}
              </span>
              {person.availability && <span>{person.availability.split(' · ')[0]}</span>}
            </p>
          </div>
          <div className="hero__stage">
            <PipelineStage priority />
          </div>
          <div className="hero__strip">
            <Strip expanded={expanded} onToggle={() => setExpanded((e) => !e)} controls="playground" />
          </div>
        </section>

        <div className="expand-panel" data-open={expanded} style={{ marginTop: expanded ? 4 : 0 }}>
          <div inert={!expanded}>
            <Playground id="playground" />
          </div>
        </div>
      </div>

      {impact.length > 0 && (
        <section className="section" aria-labelledby="impact-title">
          <div className="wrap">
            <hr className="rule" style={{ marginBottom: 'clamp(28px, 3.4vw, 44px)' }} />
            <div className="section__head">
              <div>
                <h2 id="impact-title" className="h2">
                  Engineering impact.
                </h2>
                <p className="muted" style={{ marginTop: 8 }}>
                  Results from production work. Each one links to how it was done.
                </p>
              </div>
            </div>
            <ul className="impact">
              {impact.map((s) => (
                <li key={s.value}>
                  {s.to ? (
                    <Link to={s.to} className="impact__item">
                      <ImpactBody value={s.value} label={s.label} detail={s.detail} />
                      <span className="work-card__more">
                        See how <ArrowRight size={17} aria-hidden="true" />
                      </span>
                    </Link>
                  ) : (
                    <span className="impact__item">
                      <ImpactBody value={s.value} label={s.label} detail={s.detail} />
                    </span>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}

      {featuredCases.length > 0 && (
        <section className="section" aria-labelledby="cases-title">
          <div className="wrap">
            <div className="section__head">
              <div>
                <h2 id="cases-title" className="h2">
                  Selected professional work
                </h2>
                <p className="muted" style={{ marginTop: 8 }}>
                  Case studies from my current role. Internal systems stay internal.
                </p>
              </div>
              <Link to="/work/" className="text-link">
                All work
              </Link>
            </div>
            <div className="case-grid">
              {featuredCases.map((c) => (
                <CaseCard key={c.id} study={c} compact />
              ))}
            </div>
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="work-title">
        <div className="wrap">
          <div className="section__head">
            <div>
              <h2 id="work-title" className="h2">
                Personal projects
              </h2>
              <p className="muted" style={{ marginTop: 8 }}>
                Built and run on my own time and hardware.
              </p>
            </div>
            <Link to="/work/#projects-title" className="text-link">
              All projects
            </Link>
          </div>
          <div className="work-grid">
            {featured.map((p) => (
              <WorkCard key={p.id} project={p} />
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="certs-title">
        <div className="wrap">
          <div className="section__head">
            <h2 id="certs-title" className="h2">
              Certifications and expertise
            </h2>
          </div>
          <div className="credentials">
            <ul className="cert-list">
              {certifications.map((c) => (
                <li key={c.name}>
                  <span className="cert-list__name">{c.name}</span>
                  <span className="cert-list__meta">
                    {c.issuer}
                    {c.earned ? ` · earned ${c.earned}` : ''}
                  </span>
                </li>
              ))}
            </ul>
            <dl className="expertise">
              {skills.slice(0, 6).map((g) => (
                <div key={g.group}>
                  <dt>{g.group}</dt>
                  <dd>{g.items.slice(0, 5).join('\u00a0· ')}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="exp-title">
        <div className="wrap">
          <div className="section__head">
            <div>
              <h2 id="exp-title" className="h2">
                Professional experience
              </h2>
              <p className="muted" style={{ marginTop: 8 }}>
                Production infrastructure and DevOps since 2015.
              </p>
            </div>
            <ResumeLink className="text-link">
              <FileText size={20} aria-hidden="true" /> Full résumé
            </ResumeLink>
          </div>
          <ol className="timeline">
            {experience.map((job) => (
              <li key={job.company}>
                <span className="timeline__when">
                  {job.roles[job.roles.length - 1].start} – {job.roles[0].end}
                </span>
                <span>
                  <span className="timeline__role">{job.roles.map((r) => r.title).join(' · ')}</span>
                  <br />
                  <span className="timeline__org">
                    {job.company}
                    {job.client ? ` · client ${job.client}` : ''}
                  </span>
                </span>
                <span className="timeline__note">{job.highlights[0]}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {principles.length > 0 && (
        <section className="section" aria-labelledby="principles-title">
          <div className="wrap">
            <div className="section__head">
              <div>
                <h2 id="principles-title" className="h2">
                  Engineering philosophy
                </h2>
                <p className="muted" style={{ marginTop: 8 }}>
                  How I work, with an example of each.
                </p>
              </div>
            </div>
            <ol className="principles">
              {principles.map((p) => (
                <li key={p.title}>
                  <h3 className="principles__title">{p.title}</h3>
                  <p>{p.text}</p>
                  {p.example && (
                    <Link to={p.example.to} className="text-link principles__example">
                      {p.example.label} <ArrowRight size={17} aria-hidden="true" />
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}

      <section className="section" aria-labelledby="contact-title">
        <div className="wrap">
          <div className="contact-cta">
            <div>
              <h2 id="contact-title">Let’s build something reliable.</h2>
              <p>{person.availability ?? 'Open to new engineering roles.'}</p>
            </div>
            <div className="contact-cta__actions">
              <EmailLink className="btn btn--light btn--lg" />
              <SocialLinks className="btn btn--outline btn--lg" />
            </div>
          </div>
        </div>
      </section>
    </>
  );
}

function ImpactBody({ value, label, detail }: { value: string; label: string; detail: string }) {
  return (
    <>
      <span className="impact__value">{value}</span>
      <span className="impact__label">{label}</span>
      <span className="impact__detail">{detail}</span>
    </>
  );
}
