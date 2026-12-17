import { FileText, MapPin } from 'lucide-react';
import { content } from '@/content';
import { Link } from '@/router';
import { SceneStage } from '@/scene/SceneStage';
import { EmailLink, SocialLinks } from '@/ui/common';
import { ResumeLink } from '@/ui/Header';

export function About() {
  const { person, about, certifications } = content;
  return (
    <div className="wrap">
      <header className="about-head">
        <div className="page-head__copy">
          <span className="eyebrow">{person.role}</span>
          <h1 className="display">
            {about.heading.split(' ').slice(0, 1).join(' ')} <br />
            {about.heading.split(' ').slice(1).join(' ')}
          </h1>
          <div className="prose">
            <p className="lede">{about.lead}</p>
            {about.paragraphs.map((p) => (
              <p key={p}>{p}</p>
            ))}
          </div>
          <p className="about-facts">
            <span>
              <MapPin size={18} aria-hidden="true" /> {person.location}
            </span>
            {person.availability && <span>{person.availability}</span>}
          </p>
          <div className="hero__actions" style={{ gap: 12, marginTop: 0 }}>
            <ResumeLink className="btn btn--primary">
              <FileText size={19} aria-hidden="true" /> Résumé
            </ResumeLink>
            <EmailLink className="btn btn--secondary" />
            <SocialLinks className="btn btn--secondary" />
          </div>
        </div>
        <SceneStage
          kind="about"
          poster="/media/posters/about.webp"
          alt={`A small 3D figure of ${person.name.split(' ')[0]} with a laptop, sitting next to a cloud device connected to a cloud.`}
        />
      </header>

      <hr className="rule" />

      <section className="section" aria-label="More about me">
        <div className="pastel-grid">
          <article className="pastel pastel--sky">
            <img className="pastel__art" src="/media/icons/journey.webp" alt="" width={720} height={540} loading="lazy" />
            <h2>Engineering journey</h2>
            <p>{about.journey.text}</p>
            <ul className="mini-timeline">
              {about.journey.steps.map((s) => (
                <li key={`${s.year}-${s.role}`}>
                  <span className="y">{s.year}</span>
                  <span className="r">
                    {s.role}
                    <span className="o">{s.org}</span>
                  </span>
                </li>
              ))}
            </ul>
          </article>

          <article className="pastel pastel--sage">
            <img className="pastel__art" src="/media/icons/toolkit.webp" alt="" width={720} height={540} loading="lazy" />
            <h2>Everyday toolkit</h2>
            <p>{about.toolkit.text}</p>
            <dl className="toolkit-groups">
              {about.toolkit.groups.map((g) => (
                <div key={g.label}>
                  <dt>{g.label}</dt>
                  <dd>{g.items.join(', ')}</dd>
                </div>
              ))}
            </dl>
          </article>

          <article className="pastel pastel--sand">
            <img className="pastel__art" src="/media/icons/build.webp" alt="" width={720} height={540} loading="lazy" />
            <h2>Things I build</h2>
            <p>{about.builds.text}</p>
            <ul className="builds">
              {about.builds.items.map((b) => (
                <li key={b.title}>
                  {b.projectId ? <Link to={`/work/${b.projectId}/`}>{b.title}</Link> : <strong>{b.title}</strong>}
                  <span>{b.note}</span>
                </li>
              ))}
            </ul>
          </article>

          <article className="pastel pastel--lavender">
            <img className="pastel__art" src="/media/icons/learning.webp" alt="" width={720} height={540} loading="lazy" />
            <h2>Always learning</h2>
            <p>{about.learning.text}</p>
            <ul className="certs" aria-label="Certifications">
              {certifications.map((c) => (
                <li key={c.name}>
                  <strong>{c.name}</strong>
                  <span>
                    {c.issuer}
                    {c.earned ? ` · earned ${c.earned}` : ''}
                  </span>
                </li>
              ))}
            </ul>
            <p style={{ marginTop: 4 }}>
              <strong>Exploring:</strong> {about.learning.exploring.join(', ')}.
            </p>
          </article>
        </div>
      </section>
    </div>
  );
}
