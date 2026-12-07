import { ExternalLink, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { content } from '@/content';
import type { Project } from '@/content/types';
import { useWorkshop } from '@/store/workshop';
import { Chips, Section } from './parts';

function Bullets({ items }: { items: string[] }) {
  return (
    <ul className="list-disc space-y-1 pl-5 text-[0.92rem] leading-relaxed text-ink">
      {items.map((a) => (
        <li key={a}>{a}</li>
      ))}
    </ul>
  );
}

/** A project's story: overview, problem, architecture, technologies, challenges, lessons, links. */
export function ProjectStory({ project }: { project: Project }) {
  return (
    <>
      {project.images?.length ? (
        <div className="mt-5 grid gap-2 sm:grid-cols-2">
          {project.images.map((img, i) => (
            <img key={img.src} src={img.src} alt={img.alt} loading="lazy" className={`w-full rounded-2xl object-cover ring-1 ring-line ${i === 0 ? 'sm:col-span-2' : ''}`} />
          ))}
        </div>
      ) : null}
      <div className="mt-5 grid gap-1">
        <Section title="Overview">
          <p className="text-[0.95rem] leading-relaxed text-ink">{project.overview}</p>
        </Section>
        {project.problem && (
          <Section title="The problem">
            <p className="text-[0.92rem] leading-relaxed text-ink">{project.problem}</p>
          </Section>
        )}
        {project.architecture && (
          <Section title="How it is built">
            <Bullets items={project.architecture} />
          </Section>
        )}
        <Section title="Technologies">
          <Chips items={project.technologies} />
        </Section>
        {project.challenges && (
          <Section title="Challenges">
            <Bullets items={project.challenges} />
          </Section>
        )}
        {project.lessons && (
          <Section title="What I learned">
            <Bullets items={project.lessons} />
          </Section>
        )}
        {project.links?.length ? (
          <Section title="Links">
            <div className="flex flex-wrap gap-2">
              {project.links.map((l) => (
                <a
                  key={l.url}
                  href={l.url}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-peach px-4 py-2 text-[0.88rem] font-semibold text-on-accent hover:bg-peach-deep"
                >
                  {l.label} <ExternalLink size={15} />
                </a>
              ))}
            </div>
          </Section>
        ) : null}
        {project.note && <p className="mt-4 rounded-xl bg-lilac-pale/70 px-3 py-2 text-[0.82rem] font-medium text-ink-soft">{project.note}</p>}
      </div>
    </>
  );
}

/** The case study, opened from a prototype on the bench or a station panel. */
export function ProjectModal() {
  const id = useWorkshop((s) => s.project);
  const close = useWorkshop((s) => s.openProject);
  const dialog = useRef<HTMLDivElement>(null);
  const project = content.projects.find((p) => p.id === id);

  useEffect(() => {
    if (!project) return;
    const before = document.activeElement as HTMLElement | null;
    dialog.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close(null);
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      before?.focus?.({ preventScroll: true });
    };
  }, [project, close]);

  if (!project) return null;
  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/55 p-3 backdrop-blur-[2px]" onClick={() => close(null)}>
      <div
        ref={dialog}
        role="dialog"
        aria-modal="true"
        aria-labelledby="project-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className="glass fade-up max-h-[88vh] w-full max-w-2xl overflow-y-auto rounded-3xl p-6 outline-none sm:p-8"
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <h2 id="project-title" className="text-[1.5rem] font-bold leading-tight text-ink">
              {project.title}
            </h2>
            <p className="mt-1 text-[0.95rem] text-ink-soft">{project.tagline}</p>
          </div>
          <button
            type="button"
            onClick={() => close(null)}
            aria-label="Close"
            className="grid size-10 shrink-0 place-items-center rounded-full bg-card text-ink ring-1 ring-line hover:bg-card-hover"
          >
            <X size={18} />
          </button>
        </div>
        <ProjectStory project={project} />
      </div>
    </div>
  );
}
