import { ArrowLeft, ArrowRight } from 'lucide-react';
import { content } from '@/content';
import { Link } from '@/router';

/**
 * A production case study. It shows only the parts the content file fills in: a part with no
 * verified detail (role, approach, validation, results) is left out rather than written generically.
 */
export function CaseStudyPage({ id }: { id: string }) {
  const { caseStudies } = content;
  const index = caseStudies.findIndex((c) => c.id === id);
  const c = caseStudies[index];
  const prev = caseStudies[(index - 1 + caseStudies.length) % caseStudies.length];
  const next = caseStudies[(index + 1) % caseStudies.length];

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
              <li aria-current="page">{c.title}</li>
            </ol>
          </nav>
          <span className="eyebrow">{c.context}</span>
          <h1 className="display display--md">{c.title}</h1>
          <p className="lede" style={{ maxWidth: '44ch' }}>
            {c.summary}
          </p>
        </div>
        <div className="case-result">
          <span className="kind">Result</span>
          <p className="case-result__value">{c.result}</p>
        </div>
      </header>

      <div className="detail-grid">
        <div>
          <section className="detail-section">
            <h2>Problem</h2>
            <p>{c.problem}</p>
          </section>
          {c.role && (
            <section className="detail-section">
              <h2>My role</h2>
              <p>{c.role}</p>
            </section>
          )}
          <section className="detail-section">
            <h2>Approach</h2>
            {c.approach && c.approach.length > 0 ? <List items={c.approach} /> : <p>{c.action}</p>}
          </section>
          {c.validation && c.validation.length > 0 && (
            <section className="detail-section">
              <h2>Testing and validation</h2>
              <List items={c.validation} />
            </section>
          )}
          {c.outcome && c.outcome.length > 0 && (
            <section className="detail-section">
              <h2>Results</h2>
              <List items={c.outcome} />
            </section>
          )}
        </div>
        <aside className="aside-card" aria-label="Case study facts">
          <div>
            <h2>Technologies</h2>
            <ul className="chips">
              {c.tags.map((t) => (
                <li key={t} className="chip">
                  {t}
                </li>
              ))}
            </ul>
          </div>
          <div>
            <h2>Confidentiality</h2>
            <p className="muted">
              Details of my employer’s systems, such as hostnames, customer data and architecture diagrams, stay private. The results are
              as stated on my résumé.
            </p>
          </div>
        </aside>
      </div>

      <nav className="pager" aria-label="More case studies">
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

function List({ items }: { items: string[] }) {
  return (
    <ul className="detail-list">
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}
