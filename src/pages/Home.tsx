import { ArrowRight, FileText, MapPin } from 'lucide-react';
import { useState } from 'react';
import { content } from '@/content';
import { Playground } from '@/pipeline/Playground';
import { Strip } from '@/pipeline/Strip';
import { Link } from '@/router';
import { PipelineStage } from '@/scene/PipelineStage';
import { EmailLink, SocialLinks, WorkCard } from '@/ui/common';
import { ResumeLink } from '@/ui/Header';

export function Home() {
  const { person, projects, experience } = content;
  const [expanded, setExpanded] = useState(false);
  const featured = projects.filter((p) => p.featured);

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

        <div className="collapse" data-open={expanded} style={{ marginTop: expanded ? 4 : 0 }}>
          <div inert={!expanded}>
            <Playground id="playground" />
          </div>
        </div>
      </div>

      <section className="section" aria-labelledby="work-title">
        <div className="wrap">
          <hr className="rule" style={{ marginBottom: 'clamp(28px, 3.4vw, 44px)' }} />
          <div className="section__head">
            <h2 id="work-title" className="h2">
              Selected engineering work
            </h2>
            <Link to="/work/" className="text-link">
              All work and case studies
            </Link>
          </div>
          <div className="work-grid">
            {featured.map((p) => (
              <WorkCard key={p.id} project={p} />
            ))}
          </div>
        </div>
      </section>

      <section className="section" aria-labelledby="exp-title">
        <div className="wrap">
          <div className="section__head">
            <div>
              <h2 id="exp-title" className="h2">
                Experience
              </h2>
              <p className="muted" style={{ marginTop: 8 }}>
                Production infrastructure and DevOps since 2015. Personal projects are listed separately under Work.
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
