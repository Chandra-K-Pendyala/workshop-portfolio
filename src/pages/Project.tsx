import { ArrowLeft, ArrowRight, CircleDashed, ExternalLink } from 'lucide-react';
import { content } from '@/content';
import { Link } from '@/router';
import { projectIcon } from '@/ui/common';

export function ProjectPage({ id }: { id: string }) {
  const { projects } = content;
  const index = projects.findIndex((p) => p.id === id);
  const p = projects[index];
  const prev = projects[(index - 1 + projects.length) % projects.length];
  const next = projects[(index + 1) % projects.length];

  return (
    <article className="wrap">
      <header className="detail-head">
        <div className="page-head__copy">
          <nav aria-label="Breadcrumb">
            <ol className="breadcrumb">
              <li>
                <Link to="/work/">Work</Link>
              </li>
              <li aria-hidden="true">/</li>
              <li aria-current="page">{p.title}</li>
            </ol>
          </nav>
          <span className="eyebrow">{p.kind}</span>
          <h1 className="display display--md">{p.title}</h1>
          <p className="lede" style={{ maxWidth: '40ch' }}>
            {p.summary}
          </p>
          <span className="status-pill">{p.status}</span>
        </div>
        <img className="detail-art" src={projectIcon(p)} alt="" width={720} height={540} />
      </header>

      <div className="detail-grid">
        <div>
          <section className="detail-section">
            <h2>Problem</h2>
            <p>{p.problem}</p>
          </section>
          <section className="detail-section">
            <h2>Approach</h2>
            <p>{p.approach}</p>
          </section>
          <section className="detail-section">
            <h2>Architecture</h2>
            <ol className="flow">
              {p.architecture.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ol>
          </section>
          <section className="detail-section">
            <h2>Result and status</h2>
            <p>{p.result}</p>
          </section>
          {p.images && p.images.length > 0 && (
            <section className="detail-section">
              <h2>Screenshots</h2>
              {p.imagesNote && <p className="gallery__note">{p.imagesNote}</p>}
              <div className={p.images.every((img) => img.phone) ? 'gallery gallery--phone' : 'gallery'}>
                {p.images.map((img) => (
                  <figure key={img.src}>
                    <img
                      src={img.src}
                      alt={img.alt}
                      loading="lazy"
                      width={img.phone ? 390 : 1280}
                      height={img.phone ? 844 : 720}
                    />
                  </figure>
                ))}
              </div>
            </section>
          )}
        </div>
        <aside className="aside-card" aria-label="Project facts">
          <div>
            <h2>Technologies</h2>
            <ul className="chips">
              {p.technologies.map((t) => (
                <li key={t} className="chip">
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>Links</h2>
            {p.links && p.links.length > 0 ? (
              <ul className="missing-list">
                {p.links.map((l) => (
                  <li key={l.url}>
                    <a className="inline-link" href={l.url} target="_blank" rel="noopener">
                      {l.label} <ExternalLink size={15} aria-hidden="true" />
                      <span className="sr-only"> (opens in a new tab)</span>
                    </a>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="muted">No public links yet.</p>
            )}
          </div>
          {p.missing && p.missing.length > 0 && (
            <div>
              <h2>Not available yet</h2>
              <ul className="missing-list">
                {p.missing.map((m) => (
                  <li key={m}>
                    <CircleDashed size={16} aria-hidden="true" /> {m}
                  </li>
                ))}
              </ul>
            </div>
          )}
        </aside>
      </div>

      <nav className="pager" aria-label="More projects">
        <Link to={`/work/${prev.id}/`} className="text-link">
          <ArrowLeft size={20} aria-hidden="true" /> {prev.title}
        </Link>
        <Link to={`/work/${next.id}/`} className="text-link">
          {next.title} <ArrowRight size={20} aria-hidden="true" />
        </Link>
      </nav>
    </article>
  );
}
