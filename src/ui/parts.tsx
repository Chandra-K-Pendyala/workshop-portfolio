import { FileText, Mail } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { content } from '@/content';
import { useWorkshop } from '@/store/workshop';
import { GithubIcon, LinkedinIcon } from './BrandIcons';

/** Small building blocks shared by the station panels and the text version. */

export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-5 first:mt-0">
      <h3 className="mb-2 text-[0.72rem] font-bold uppercase tracking-[0.12em] text-ink-soft">{title}</h3>
      {children}
    </section>
  );
}

export function Chips({ items }: { items: string[] }) {
  return (
    <ul className="flex flex-wrap gap-1.5">
      {items.map((t) => (
        <li key={t} className="rounded-full bg-lilac-pale px-2.5 py-1 text-[0.78rem] font-semibold text-ink">
          {t}
        </li>
      ))}
    </ul>
  );
}

export function Button({
  children,
  onClick,
  tone = 'plain',
  disabled,
  pressed,
}: {
  children: ReactNode;
  onClick: () => void;
  tone?: 'primary' | 'plain' | 'danger';
  disabled?: boolean;
  pressed?: boolean;
}) {
  const tones = {
    primary: 'bg-peach text-on-accent hover:bg-peach-deep',
    plain: 'bg-card text-ink ring-1 ring-line hover:bg-card-hover',
    danger: 'bg-rose/25 text-ink hover:bg-rose/35',
  } as const;
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      aria-pressed={pressed}
      className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-2 text-[0.85rem] font-semibold transition disabled:cursor-not-allowed disabled:opacity-45 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-lilac-deep ${tones[tone]}`}
    >
      {children}
    </button>
  );
}

export function DemoNote({ children = 'A simulation in your browser; the data is made up.' }: { children?: ReactNode }) {
  return <p className="mt-4 rounded-xl bg-lilac-pale/70 px-3 py-2 text-[0.78rem] font-medium text-ink-soft">{children}</p>;
}

/** The email is stored in two parts and only joined here, so simple scrapers miss it. */
export function EmailLink({ className = '' }: { className?: string }) {
  const [shown, setShown] = useState(false);
  const email = content.contact.email;
  if (!email) return null;
  const address = `${email.user}@${email.domain}`;
  return shown ? (
    <a href={`mailto:${address}`} className={className}>
      <Mail size={16} /> {address}
    </a>
  ) : (
    <button type="button" onClick={() => setShown(true)} className={className}>
      <Mail size={16} /> Show email address
    </button>
  );
}

export function ContactLinks({ compact = false }: { compact?: boolean }) {
  const { github, linkedin } = content.contact;
  const cls = `inline-flex items-center gap-2 rounded-full bg-card px-3.5 py-2 text-[0.86rem] font-semibold text-ink ring-1 ring-line transition hover:bg-card-hover focus-visible:outline-2 focus-visible:outline-lilac-deep ${compact ? '' : 'w-full justify-start'}`;
  return (
    <div className={compact ? 'flex flex-wrap gap-2' : 'grid gap-2'}>
      {github && (
        <a className={cls} href={github} target="_blank" rel="noreferrer">
          <GithubIcon size={16} /> GitHub
        </a>
      )}
      {linkedin && (
        <a className={cls} href={linkedin} target="_blank" rel="noreferrer">
          <LinkedinIcon size={16} /> LinkedIn
        </a>
      )}
      <EmailLink className={cls} />
    </div>
  );
}

export function resumeFileName() {
  return `${content.person.name.replace(/\s+/g, '-')}-Resume.pdf`;
}

/** Downloads the PDF when there is one; otherwise opens the printable résumé page. */
export function ResumeLink({ className, children }: { className: string; children: ReactNode }) {
  const setView = useWorkshop((s) => s.setView);
  if (content.resume) {
    return (
      <a className={className} href={content.resume.url} download={resumeFileName()}>
        {children}
      </a>
    );
  }
  return (
    <button type="button" className={className} onClick={() => setView('resume')}>
      {children}
    </button>
  );
}

const resumeButton = 'inline-flex items-center gap-2 rounded-full bg-peach px-4 py-2.5 text-[0.88rem] font-semibold text-on-accent hover:bg-peach-deep';

export function ResumeButton({ className = 'mt-4' }: { className?: string }) {
  return (
    <ResumeLink className={`${resumeButton} ${className}`}>
      <FileText size={16} /> {content.resume ? (content.resume.label ?? 'Download résumé (PDF)') : 'Printable résumé'}
    </ResumeLink>
  );
}
