import { ArrowLeft, Download, Printer } from 'lucide-react';
import { content } from '@/content';
import { Link } from '@/router';
import { useMounted } from '@/ui/common';

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/**
 * A one- or two-page résumé built only from the site's content: no phone number, no address.
 * scripts/resume.mjs prints this page to content/resume.pdf.
 */
export function ResumePage() {
  const { person, contact, experience, education, skills, projects, certifications, resumeSummary } = content;
  const mounted = useMounted();
  const email = mounted && contact.email ? `${contact.email.user}@${contact.email.domain}` : null;
  const listed = projects.filter((p) => p.onResume !== false);

  return (
    <div className="resume-page">
      <div className="resume-toolbar">
        <Link to="/" className="btn btn--secondary btn--sm">
          <ArrowLeft size={17} aria-hidden="true" /> Back to the site
        </Link>
        <div className="resume-toolbar__actions">
          {content.resume && (
            <a href={content.resume.url} className="btn btn--primary btn--sm" target="_blank" rel="noopener">
              <Download size={17} aria-hidden="true" /> PDF
            </a>
          )}
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => window.print()}>
            <Printer size={17} aria-hidden="true" /> Print
          </button>
        </div>
      </div>
      <main id="main" className="resume-sheet" tabIndex={-1}>
        <header>
          <h1>{person.name}</h1>
          <p className="title">{person.resumeTitle}</p>
          <p className="contact">
            <span>{person.location}</span>
            {email && <a href={`mailto:${email}`}>{email}</a>}
            {contact.linkedin && <a href={contact.linkedin}>{bare(contact.linkedin)}</a>}
            {contact.github && <a href={contact.github}>{bare(contact.github)}</a>}
          </p>
        </header>
        <section>
          <h2>Summary</h2>
          <p>{resumeSummary}</p>
        </section>
        <section>
          <h2>Skills</h2>
          <dl className="skills">
            {skills.map((g) => (
              <div key={g.group} style={{ display: 'contents' }}>
                <dt style={{ fontWeight: 700 }}>{g.group}</dt>
                <dd>{g.items.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h2>Experience</h2>
          {experience.map((job) => (
            <div key={job.company} className="job">
              <div className="row">
                <strong>
                  {job.company}
                  {job.client ? ` · for ${job.client}` : ''}
                </strong>
                {job.location && <span>{job.location}</span>}
              </div>
              {job.roles.map((r) => (
                <div key={r.title} className="row">
                  <span style={{ fontWeight: 650 }}>{r.title}</span>
                  <span>
                    {r.start} – {r.end}
                  </span>
                </div>
              ))}
              <ul>
                {job.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          ))}
        </section>
        {listed.length > 0 && (
          <section>
            <h2>Selected projects</h2>
            <ul>
              {listed.map((p) => (
                <li key={p.id}>
                  <strong>{p.title}</strong> — {p.summary} <span style={{ color: '#59717d' }}>{p.technologies.join(', ')}</span>
                </li>
              ))}
            </ul>
          </section>
        )}
        <section>
          <h2>Certifications</h2>
          <ul>
            {certifications.map((c) => (
              <li key={c.name}>
                <strong>{c.name}</strong> — {c.issuer}
                {c.earned ? ` (earned ${c.earned})` : ''}
              </li>
            ))}
          </ul>
        </section>
        {education.length > 0 && (
          <section>
            <h2>Education</h2>
            {education.map((e) => (
              <div key={e.school} className="edu-row">
                <span>
                  <strong>
                    {e.credential}, {e.field}
                  </strong>{' '}
                  — {e.school}
                  {/* The city only, so each entry fits on one line. */}
                  {e.location ? `, ${e.location.split(',')[0]}` : ''}
                </span>
                <span className="edu-row__dates">
                  {e.start} – {e.end}
                </span>
              </div>
            ))}
          </section>
        )}
      </main>
    </div>
  );
}
