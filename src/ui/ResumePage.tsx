import { ArrowLeft, Download, Printer } from 'lucide-react';
import { useEffect } from 'react';
import { content } from '@/content';
import { useWorkshop } from '@/store/workshop';
import { resumeFileName } from './parts';

const bare = (url: string) => url.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');

/**
 * A one- or two-page résumé built only from the site's content: no phone number, no address.
 * scripts/resume.mjs prints this page to content/resume.pdf.
 */
export function ResumePage() {
  const setView = useWorkshop((s) => s.setView);
  const { person, contact, about, experience, skills, projects, certifications } = content;
  const email = contact.email ? `${contact.email.user}@${contact.email.domain}` : null;
  const summary = content.resumeSummary ?? about.paragraphs[1] ?? about.paragraphs[0];

  useEffect(() => {
    const before = document.title;
    document.title = `${person.name} — Résumé`;
    return () => {
      document.title = before;
    };
  }, [person.name]);

  const h2 = 'mb-1.5 mt-4 border-b border-[#ddd3e6] pb-1 text-[9.5pt] font-bold uppercase tracking-[0.14em] text-[#6b5f7e]';

  return (
    <div className="h-full overflow-y-auto bg-[#1c1a24] py-8 print:h-auto print:overflow-visible print:bg-white print:py-0">
      <div className="mx-auto mb-4 flex max-w-[8.5in] items-center justify-between px-3 print:hidden">
        <button
          type="button"
          onClick={() => setView('classic')}
          className="inline-flex items-center gap-2 rounded-full bg-card px-4 py-2 text-[0.88rem] font-semibold text-ink ring-1 ring-line"
        >
          <ArrowLeft size={16} /> Back
        </button>
        <div className="flex gap-2">
          {content.resume && (
            <a href={content.resume.url} download={resumeFileName()} className="inline-flex items-center gap-2 rounded-full bg-peach px-4 py-2 text-[0.88rem] font-semibold text-on-accent">
              <Download size={16} /> Download PDF
            </a>
          )}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-full bg-card px-4 py-2 text-[0.88rem] font-semibold text-ink ring-1 ring-line"
          >
            <Printer size={16} /> Print
          </button>
        </div>
      </div>

      <article className="mx-auto max-w-[8.5in] bg-white px-[0.65in] py-[0.6in] text-[9.6pt] leading-[1.42] text-[#2f2838] shadow-[0_24px_60px_-20px_rgb(0_0_0/0.7)] print:max-w-none print:p-0 print:shadow-none">
        <header>
          <h1 className="text-[21pt] font-bold leading-tight tracking-[-0.01em] text-[#3a3049]">{person.name}</h1>
          <p className="mt-0.5 text-[10.5pt] font-semibold text-[#6b5f7e]">{person.title}</p>
          <p className="mt-1.5 flex flex-wrap gap-x-3 gap-y-0.5 text-[9pt]">
            {email && <a href={`mailto:${email}`}>{email}</a>}
            {contact.linkedin && <a href={contact.linkedin}>{bare(contact.linkedin)}</a>}
            {contact.github && <a href={contact.github}>{bare(contact.github)}</a>}
          </p>
        </header>

        <section>
          <h2 className={h2}>Summary</h2>
          <p>{summary}</p>
        </section>

        <section>
          <h2 className={h2}>Skills</h2>
          <dl className="grid grid-cols-[max-content_1fr] gap-x-3 gap-y-0.5">
            {skills.map((g) => (
              <div key={g.group} className="contents">
                <dt className="font-semibold text-[#3a3049]">{g.group}</dt>
                <dd>{g.items.join(', ')}</dd>
              </div>
            ))}
          </dl>
        </section>

        <section>
          <h2 className={h2}>Experience</h2>
          <ol className="grid gap-2.5">
            {experience.map((job) => (
              <li key={job.company} className="break-inside-avoid">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-[10.2pt] font-bold text-[#3a3049]">
                    {job.company}
                    {job.client && <span className="font-semibold text-[#6b5f7e]"> · for {job.client}</span>}
                  </span>
                  {job.location && <span className="text-[8.8pt] text-[#6b5f7e]">{job.location}</span>}
                </div>
                {job.roles.map((r) => (
                  <div key={r.title} className="flex flex-wrap items-baseline justify-between gap-x-3 text-[9.2pt]">
                    <span className="font-semibold">{r.title}</span>
                    <span className="text-[8.8pt] text-[#6b5f7e]">
                      {r.start} – {r.end}
                    </span>
                  </div>
                ))}
                <ul className="mt-0.5 list-disc pl-4">
                  {job.highlights.map((h) => (
                    <li key={h}>{h}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </section>

        <section className="break-inside-avoid">
          <h2 className={h2}>Selected projects</h2>
          <ul className="grid gap-1">
            {projects.map((p) => (
              <li key={p.id}>
                <span className="font-bold text-[#3a3049]">{p.title}</span> — {p.tagline}.{' '}
                <span className="text-[#6b5f7e]">{p.technologies.join(', ')}</span>
                {p.links?.[0] && (
                  <>
                    {' '}
                    <a href={p.links[0].url}>{bare(p.links[0].url)}</a>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>

        <section className="break-inside-avoid">
          <h2 className={h2}>Certifications</h2>
          <ul className="grid gap-0.5">
            {certifications.map((c) => (
              <li key={c.name}>
                <span className="font-semibold text-[#3a3049]">{c.name}</span> — {c.issuer}
              </li>
            ))}
          </ul>
        </section>
      </article>
    </div>
  );
}
