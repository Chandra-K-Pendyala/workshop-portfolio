import { ArrowRight, ExternalLink, FileText, Menu, X } from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { content } from '@/content';
import { Link } from '@/router';
import { NAV, navFor, type Route } from '@/routes';
import { SoundToggle } from './SoundToggle';

const useIsoLayoutEffect = typeof window === 'undefined' ? useEffect : useLayoutEffect;

export function ResumeLink({ className, children }: { className: string; children: React.ReactNode }) {
  const resume = content.resume;
  if (resume) {
    return (
      <a className={className} href={resume.url} target="_blank" rel="noopener" aria-label="Résumé (PDF, opens in a new tab)">
        {children}
      </a>
    );
  }
  return (
    <Link className={className} to="/resume/">
      {children}
    </Link>
  );
}

export function Header({ route }: { route: Route }) {
  const active = navFor(route);
  const { person, contact } = content;
  const navRef = useRef<HTMLElement>(null);
  const [indicator, setIndicator] = useState<{ x: number; w: number } | null>(null);
  const [scrolled, setScrolled] = useState(false);
  const [menu, setMenu] = useState(false);

  // The active pill slides between tabs.
  useIsoLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    const measure = () => {
      const link = nav.querySelector<HTMLElement>('[aria-current="page"]');
      setIndicator(link ? { x: link.offsetLeft, w: link.offsetWidth } : null);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(nav);
    void document.fonts?.ready.then(measure);
    return () => ro.disconnect();
  }, [active]);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <header className="site-header" data-scrolled={scrolled}>
      <div className="wrap site-header__bar">
        <Link to="/" className="brand" aria-label={`${person.name}, home`}>
          <span className="monogram" aria-hidden="true">
            {person.initials}
          </span>
          <span className="brand__name">{person.name}</span>
        </Link>
        <span className="site-header__spacer" />
        <nav ref={navRef} className="segmented" aria-label="Main" data-ready={indicator !== null}>
          <span
            className="segmented__indicator"
            aria-hidden="true"
            style={indicator ? { transform: `translateX(${indicator.x}px)`, width: indicator.w } : undefined}
          />
          {NAV.map((item) => (
            <Link key={item.id} to={item.path} className="segmented__link" aria-current={active === item.id ? 'page' : undefined}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="header-tools">
          <span className="header-tools__sep" aria-hidden="true" />
          {contact.linkedin && (
            <a className="header-link" href={contact.linkedin} target="_blank" rel="noopener" aria-label="LinkedIn (opens in a new tab)">
              <ExternalLink size={19} aria-hidden="true" /> LinkedIn
            </a>
          )}
          <span className="header-tools__sep" aria-hidden="true" />
          <SoundToggle />
          <ResumeLink className="btn btn--primary btn--sm">
            <FileText size={19} aria-hidden="true" /> Résumé
          </ResumeLink>
        </div>
        <ResumeLink className="btn btn--primary btn--sm header-resume-compact">
          <FileText size={19} aria-hidden="true" />
          <span>Résumé</span>
        </ResumeLink>
        <button
          type="button"
          className="icon-btn menu-button"
          aria-label="Open menu"
          aria-expanded={menu}
          aria-controls="mobile-menu"
          onClick={() => setMenu(true)}
        >
          <Menu size={22} aria-hidden="true" />
        </button>
      </div>
      <MobileMenu open={menu} onClose={() => setMenu(false)} active={active} />
    </header>
  );
}

function MobileMenu({ open, onClose, active }: { open: boolean; onClose: () => void; active: ReturnType<typeof navFor> }) {
  const panel = useRef<HTMLDivElement>(null);
  const { contact } = content;

  useEffect(() => {
    if (!open) return;
    const opener = document.activeElement as HTMLElement | null;
    document.documentElement.classList.add('menu-open');
    panel.current?.querySelector<HTMLElement>('button, a')?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'Tab' && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>('button, a[href]')];
        const first = items[0];
        const last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    const wide = window.matchMedia('(min-width: 1081px)');
    const onWide = () => wide.matches && onClose();
    wide.addEventListener('change', onWide);
    return () => {
      window.removeEventListener('keydown', onKey);
      wide.removeEventListener('change', onWide);
      document.documentElement.classList.remove('menu-open');
      opener?.focus?.();
    };
  }, [open, onClose]);

  return (
    <div id="mobile-menu" className="mobile-menu" data-open={open} hidden={!open}>
      <div className="mobile-menu__scrim" onClick={onClose} />
      <div ref={panel} className="mobile-menu__panel" role="dialog" aria-modal="true" aria-label="Menu">
        <div className="mobile-menu__top">
          <span className="eyebrow">Menu</span>
          <button type="button" className="icon-btn" aria-label="Close menu" onClick={onClose}>
            <X size={22} aria-hidden="true" />
          </button>
        </div>
        <nav aria-label="Main" className="mobile-menu__nav">
          {NAV.map((item) => (
            <Link key={item.id} to={item.path} aria-current={active === item.id ? 'page' : undefined} onClick={onClose}>
              {item.label}
              <ArrowRight size={20} aria-hidden="true" />
            </Link>
          ))}
        </nav>
        <div className="mobile-menu__row">
          <ResumeLink className="btn btn--primary">
            <FileText size={19} aria-hidden="true" /> Résumé
          </ResumeLink>
          {contact.linkedin && (
            <a className="header-link" href={contact.linkedin} target="_blank" rel="noopener" aria-label="LinkedIn (opens in a new tab)">
              <ExternalLink size={19} aria-hidden="true" /> LinkedIn
            </a>
          )}
          <SoundToggle label />
        </div>
      </div>
    </div>
  );
}
