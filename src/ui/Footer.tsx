import { RotateCcw } from 'lucide-react';
import { content } from '@/content';
import { openIntro } from '@/intro/Intro';
import { type Graphics, usePrefs } from '@/prefs';
import { Link } from '@/router';
import { NAV } from '@/routes';
import { EmailLink, SocialLinks } from './common';
import { ResumeLink } from './Header';

declare const __BUILD_YEAR__: number;

export function Footer() {
  const graphics = usePrefs((s) => s.graphics);
  const setGraphics = usePrefs((s) => s.setGraphics);
  const detected = usePrefs((s) => s.detected);
  return (
    <footer className="site-footer">
      <div className="wrap">
        <div className="site-footer__row">
          <p>
            © {__BUILD_YEAR__} {content.person.name}
          </p>
          <nav aria-label="Footer">
            <ul>
              {NAV.map((n) => (
                <li key={n.id}>
                  <Link to={n.path}>{n.label}</Link>
                </li>
              ))}
              <li>
                <ResumeLink className="">Résumé</ResumeLink>
              </li>
            </ul>
          </nav>
          <div className="site-footer__row" style={{ gap: '6px 22px' }}>
            <SocialLinks className="" />
            <EmailLink className="" />
          </div>
        </div>
        <div className="site-footer__row" style={{ marginTop: 10 }}>
          <p>Built with React, Three.js and Blender. The deployment pipeline is a simulation that runs in your browser.</p>
          <div className="site-footer__row" style={{ gap: '6px 22px' }}>
            <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <span>Graphics</span>
              <select
                value={graphics}
                onChange={(e) => setGraphics(e.target.value as Graphics)}
                disabled={detected === 'off'}
                style={{ minHeight: 40, borderRadius: 10, border: '1px solid var(--line)', background: '#fff', padding: '4px 10px', font: 'inherit' }}
              >
                <option value="auto">Automatic</option>
                <option value="full">Full 3D</option>
                <option value="lite">Lite 3D</option>
                <option value="off">Still images</option>
              </select>
            </label>
            <button type="button" onClick={openIntro}>
              <RotateCcw size={17} aria-hidden="true" /> Replay introduction
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
