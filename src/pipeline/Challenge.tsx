import { ArrowDown, Play, RotateCcw, X } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { play } from '@/audio/sound';
import { prefersReducedMotion } from '@/prefs';
import { Link } from '@/router';
import { useSim } from '@/sim/store';
import { type Challenge, endChallenge, startChallenge, useChallenge } from './challenges';

/** An optional challenge card above the Lab playground: the brief, live guidance, then what happened. */
export function ChallengePanel({ challenge, playgroundId }: { challenge: Challenge; playgroundId: string }) {
  const { state, from, to } = useChallenge(
    useShallow((c) => ({ state: c.id === challenge.id ? c.status : 'idle', from: c.from, to: c.to })),
  );
  const sim = useSim(
    useShallow((s) => ({ phase: s.sim.phase, release: s.sim.candidate?.version ?? s.sim.envs[s.sim.env].active.version })),
  );
  const root = useRef<HTMLElement>(null);
  const titleId = `challenge-${challenge.id}-title`;

  // Once solved, bring the explanation into view if the page was scrolled past it (the rollback
  // button sits further down, in the playground).
  useEffect(() => {
    if (state !== 'solved' || !root.current) return;
    if (root.current.getBoundingClientRect().top < 0) {
      root.current.scrollIntoView({ block: 'start', behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
    }
  }, [state]);

  const start = () => {
    play('tap');
    startChallenge(challenge);
  };

  return (
    <section ref={root} className="challenge" data-state={state} aria-labelledby={titleId} data-testid="challenge">
      {state === 'idle' ? (
        // Slim until started: the playground below keeps its place under the 3D model.
        <h2 id={titleId} className="kind">
          Optional challenge
        </h2>
      ) : (
        <div className="challenge__head">
          <span className="kind">Optional challenge</span>
          <h2 id={titleId} className="challenge__title">
            {state === 'solved' ? 'Service restored.' : challenge.title}
          </h2>
        </div>
      )}

      {state === 'idle' && (
        <>
          <p className="challenge__brief">{challenge.brief}</p>
          <button type="button" className="btn btn--secondary btn--sm" onClick={start} data-testid="challenge-start">
            <Play size={17} fill="currentColor" aria-hidden="true" /> Start the challenge
          </button>
        </>
      )}

      {state === 'active' && (
        <>
          <p className="challenge__brief">{challenge.brief}</p>
          <p className="challenge__status" data-testid="challenge-status">
            {sim.phase === 'running' && `${sim.release} is rolling out to production (simulated). Watch the Monitor stage.`}
            {sim.phase === 'rollout-unhealthy' &&
              `${sim.release} is answering its readiness checks with HTTP 503. Restore service health from the playground below.`}
            {sim.phase === 'rolling-back' && 'Rolling back…'}
          </p>
          <div className="challenge__actions">
            <Link to={`/lab/#${playgroundId}`} className="text-link">
              Go to the playground <ArrowDown size={18} aria-hidden="true" />
            </Link>
            <button type="button" className="btn btn--secondary btn--sm" onClick={endChallenge}>
              <X size={17} aria-hidden="true" /> End challenge
            </button>
          </div>
        </>
      )}

      {state === 'solved' && (
        <>
          <p className="challenge__brief">
            Rolled back from {from} to {to} without releasing another version. Here is what happened.
          </p>
          <dl className="challenge__explain" data-testid="challenge-explain">
            {challenge.explain(from, to).map((e) => (
              <div key={e.title}>
                <dt>{e.title}</dt>
                <dd>{e.text}</dd>
              </div>
            ))}
          </dl>
          <p className="challenge__next">Next: use “Fix and deploy” in the playground to ship the corrected release through every stage.</p>
          <div className="challenge__actions">
            <button type="button" className="btn btn--secondary btn--sm" onClick={start}>
              <RotateCcw size={17} aria-hidden="true" /> Try again
            </button>
            <button type="button" className="btn btn--secondary btn--sm" onClick={endChallenge}>
              <X size={17} aria-hidden="true" /> Close
            </button>
          </div>
        </>
      )}

      {state === 'stopped' && (
        <>
          <p className="challenge__brief">The challenge stopped because the simulation was reset or its environment changed.</p>
          <div className="challenge__actions">
            <button type="button" className="btn btn--primary btn--sm" onClick={start}>
              <Play size={17} fill="currentColor" aria-hidden="true" /> Start again
            </button>
            <button type="button" className="btn btn--secondary btn--sm" onClick={endChallenge}>
              <X size={17} aria-hidden="true" /> Close
            </button>
          </div>
        </>
      )}

      <p className="sr-only" role="status">
        {state === 'solved' ? 'Challenge complete: service restored. The explanation is in the challenge panel.' : ''}
      </p>
    </section>
  );
}
