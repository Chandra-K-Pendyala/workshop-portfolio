import { ArrowRight, Check, Mail } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { content } from '@/content';
import type { CaseStudy, Project } from '@/content/types';
import { Link } from '@/router';
import { useSim } from '@/sim/store';
import { GithubIcon, LinkedinIcon } from './BrandIcons';

export function useMounted() {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  return mounted;
}

/**
 * The address is joined in the browser only, so it never appears in the prerendered HTML.
 * A click opens the visitor's mail app (mailto:) and also copies the address, with a notice that
 * shows it: where no mail app is set up, mailto: alone does nothing visible.
 */
export function EmailLink({ className, children }: { className: string; children?: React.ReactNode }) {
  const mounted = useMounted();
  const [note, setNote] = useState<{ text: string; copied: boolean } | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  const email = content.contact.email;
  if (!email) return null;
  const label = children ?? (
    <>
      <Mail size={19} aria-hidden="true" /> Email
    </>
  );
  if (!mounted) {
    return (
      <span className={className} aria-disabled="true">
        {label}
      </span>
    );
  }
  const address = `${email.user}@${email.domain}`;
  const show = (copied: boolean) => {
    setNote({ text: copied ? `Email address copied: ${address}` : `Email: ${address}`, copied });
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setNote(null), 5000);
  };
  // No preventDefault: the mail app still opens wherever one is set up.
  const onClick = () => {
    const copying = navigator.clipboard?.writeText(address);
    if (copying) copying.then(() => show(true), () => show(false));
    else show(false);
  };
  return (
    <>
      <a className={className} href={`mailto:${address}`} onClick={onClick}>
        {label}
      </a>
      <span className="sr-only" role="status">
        {note?.text ?? ''}
      </span>
      {note && (
        <span className="copy-toast" aria-hidden="true">
          {note.copied ? <Check size={18} aria-hidden="true" /> : <Mail size={18} aria-hidden="true" />} {note.text}
        </span>
      )}
    </>
  );
}

export function SocialLinks({ className }: { className: string }) {
  const { github, linkedin } = content.contact;
  return (
    <>
      {linkedin && (
        <a className={className} href={linkedin} target="_blank" rel="noopener" aria-label="LinkedIn (opens in a new tab)">
          <LinkedinIcon size={18} /> LinkedIn
        </a>
      )}
      {github && (
        <a className={className} href={github} target="_blank" rel="noopener" aria-label="GitHub (opens in a new tab)">
          <GithubIcon size={18} /> GitHub
        </a>
      )}
    </>
  );
}

export const projectIcon = (p: Project) => `/media/icons/${p.icon === 'ambient' ? 'homelab' : p.icon}.webp`;

/** Art for a project card: the custom 3D icon, or the project's own screenshot when it has one. */
export function ProjectArt({ project, className }: { project: Project; className?: string }) {
  if (project.icon === 'ambient' && project.images?.[0]) {
    return <img className={`${className ?? ''} photo`} src={project.images[0].src} alt="" loading="lazy" width={1280} height={720} />;
  }
  return <img className={className} src={projectIcon(project)} alt="" loading="lazy" width={720} height={540} />;
}

export function WorkCard({ project }: { project: Project }) {
  return (
    <Link to={`/work/${project.id}/`} className="work-card">
      <img className="work-card__art" src={projectIcon(project)} alt="" width={720} height={540} loading="lazy" />
      <span className="work-card__divider" aria-hidden="true" />
      <span className="work-card__body">
        <span className="work-card__title">{project.title}</span>
        <span className="work-card__summary">{project.summary}</span>
        <span className="work-card__more">
          Case study <ArrowRight size={17} aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}

/** A production case study as a card that opens its page. Compact on the home page, with the problem on Work. */
export function CaseCard({ study, compact = false }: { study: CaseStudy; compact?: boolean }) {
  return (
    <Link to={`/work/${study.id}/`} className="case-card case-card--link">
      <span className="kind">{study.context}</span>
      <span className="case-card__result">{study.result}</span>
      <h3 className="h3">{study.title}</h3>
      {compact ? (
        <span className="muted">{study.summary}</span>
      ) : (
        <>
          <dl>
            <dt>Problem</dt>
            <dd>{study.problem}</dd>
            <dt>What I did</dt>
            <dd>{study.action}</dd>
          </dl>
          <ul className="chips" aria-label="Technologies">
            {study.tags.map((t) => (
              <li key={t} className="chip">
                {t}
              </li>
            ))}
          </ul>
        </>
      )}
      <span className="work-card__more">
        Read the case study <ArrowRight size={17} aria-hidden="true" />
      </span>
    </Link>
  );
}

export function ProjectCard({ project, headingLevel = 'h3' }: { project: Project; headingLevel?: 'h2' | 'h3' }) {
  const H = headingLevel;
  return (
    <Link to={`/work/${project.id}/`} className="project-card">
      <span className="project-card__art">
        <ProjectArt project={project} />
      </span>
      <span className="project-card__body">
        <span className="project-card__meta">
          <span className="kind">{project.kind}</span>
          <span className="status-pill">{project.status}</span>
        </span>
        <H className="h3">{project.title}</H>
        <span className="muted">{project.summary}</span>
        <ul className="chips" aria-label="Technologies">
          {project.technologies.slice(0, 5).map((t) => (
            <li key={t} className="chip">
              {t}
            </li>
          ))}
        </ul>
        <span className="work-card__more">
          Read the case study <ArrowRight size={17} aria-hidden="true" />
        </span>
      </span>
    </Link>
  );
}

/** Screen-reader announcements for the simulation (one polite live region for the whole app). */
export function SimAnnouncer() {
  const { text, id } = useSim(useShallow((s) => ({ text: s.sim.announcement, id: s.sim.runId })));
  const mounted = useMounted();
  return (
    <div className="sr-only" role="status" aria-live="polite" aria-atomic="true" data-run={id}>
      {mounted ? text : ''}
    </div>
  );
}
