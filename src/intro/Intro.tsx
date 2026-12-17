import { ArrowRight } from 'lucide-react';
import { type CSSProperties, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { create } from 'zustand';
import { haptic, play } from '@/audio/sound';
import { content } from '@/content';
import { useReducedMotion } from '@/prefs';
import { SceneStage } from '@/scene/SceneStage';
import { SoundToggle } from '@/ui/SoundToggle';
import screen from './screen-rect.json';

/**
 * The optional entrance: shown once per browser session on the home page (public/boot.js decides
 * before the first paint), never in front of deep links, and always skippable.
 */
interface IntroState {
  open: boolean;
  leaving: boolean;
  run: number;
}

export const useIntro = create<IntroState>(() => ({ open: false, leaving: false, run: 0 }));

const ENTERED = 'rbd-entered';

export function openIntro() {
  document.documentElement.classList.add('intro-open');
  useIntro.setState((s) => ({ open: true, leaving: false, run: s.run + 1 }));
}

function finish(animate: boolean) {
  try {
    sessionStorage.setItem(ENTERED, '1');
  } catch {
    /* ignore */
  }
  const html = document.documentElement;
  const done = () => {
    html.classList.remove('intro-pending', 'intro-open');
    // Render the close now: the page stops being inert, so it can take focus straight away.
    flushSync(() => useIntro.setState({ open: false, leaving: false }));
    const h1 = document.querySelector<HTMLElement>('main h1');
    if (h1) {
      h1.tabIndex = -1;
      h1.focus({ preventScroll: true });
    }
  };
  if (!animate) return done();
  useIntro.setState({ leaving: true });
  window.setTimeout(done, 420);
}

const login = content.person.name.toLowerCase().trim().replace(/\s+/g, '.');
const SCRIPT = ['$ whoami', login, 'Ready to explore.'];

/** Milliseconds into the boot sequence → the lines typed so far. */
function linesAt(ms: number) {
  const cmd = SCRIPT[0];
  const typed = Math.max(0, Math.min(cmd.length, Math.floor((ms - 200) / 55)));
  const lines = [cmd.slice(0, typed)];
  if (ms > 200 + cmd.length * 55 + 260) lines.push(SCRIPT[1]);
  if (ms > 200 + cmd.length * 55 + 620) lines.push(SCRIPT[2]);
  return lines;
}

export function Intro() {
  const { open, leaving, run } = useIntro();
  const reduced = useReducedMotion();
  const dialogRef = useRef<HTMLDivElement>(null);
  const [ms, setMs] = useState(0);

  // Adopt the decision boot.js made before the first paint.
  useEffect(() => {
    if (document.documentElement.classList.contains('intro-pending')) {
      document.documentElement.classList.add('intro-open');
      useIntro.setState((s) => ({ open: true, run: s.run + 1 }));
    }
  }, []);

  // The boot sequence (instant with reduced motion).
  useEffect(() => {
    if (!open) return;
    if (reduced) {
      setMs(10_000);
      return;
    }
    setMs(0);
    const t0 = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const t = now - t0;
      setMs(t);
      if (t < 1800) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
  }, [open, run, reduced]);

  const lines = useMemo(() => linesAt(ms), [ms]);
  const complete = lines.length === 3;

  useEffect(() => {
    if (open && complete) play('boot');
  }, [open, complete]);

  // Focus the dialog itself (its title and boot text are announced); Enter anywhere continues,
  // Escape skips, Tab stays inside.
  useEffect(() => {
    if (!open) return;
    dialogRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      if (e.key === 'Enter' && !target.closest('button, a, select, input, textarea')) {
        e.preventDefault();
        enter();
      } else if (e.key === 'Escape') {
        e.preventDefault();
        finish(false);
      } else if (e.key === 'Tab' && dialogRef.current) {
        const items = [...dialogRef.current.querySelectorAll<HTMLElement>('button, a[href]')];
        const first = items[0];
        const last = items[items.length - 1];
        if (!items.includes(document.activeElement as HTMLElement)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
        } else if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, run]);

  const enter = () => {
    play('enter');
    haptic();
    finish(!reduced);
  };

  return (
    <div
      ref={dialogRef}
      className="intro"
      data-open={open || undefined}
      data-leaving={leaving || undefined}
      role="dialog"
      tabIndex={-1}
      aria-modal="true"
      aria-labelledby="intro-title"
      aria-describedby="intro-boot"
    >
      <div className="intro__top">
        <span className="monogram" aria-hidden="true">
          {content.person.initials}
        </span>
        <button type="button" className="intro__skip" onClick={() => finish(false)}>
          Skip introduction
        </button>
      </div>
      <div className="intro__center">
        <div className="intro__device">
          <SceneStage kind="terminal" poster="/media/posters/terminal.webp" alt="" active={open} lines={lines} />
          <div
            className="intro__screen"
            aria-hidden="true"
            style={
              {
                left: `${screen.left}%`,
                top: `${screen.top}%`,
                width: `${screen.width}%`,
                height: `${screen.height}%`,
                '--sw': screen.width,
                '--sh': screen.height,
              } as CSSProperties
            }
          >
            {lines.map((l, i) => (
              <div key={i} className={i === 0 ? 'accent' : undefined}>
                {l}
                {i === lines.length - 1 && <span className="caret" />}
              </div>
            ))}
          </div>
          <p id="intro-boot" className="sr-only">
            {SCRIPT.join('. ')}
          </p>
        </div>
        <p id="intro-title" className="intro__title">
          Welcome to my portfolio.
        </p>
        <button type="button" className="btn btn--primary btn--lg" onClick={enter} data-testid="enter" data-sound="own">
          Enter portfolio <ArrowRight size={22} aria-hidden="true" />
        </button>
        <div className="intro__sound">
          <SoundToggle />
        </div>
        <p className="intro__hint">Press Enter or click to continue</p>
      </div>
      <div className="intro__bottom" />
    </div>
  );
}
