import { create } from 'zustand';
import type { Environment, Scenario, SimState } from '@/sim/model';
import { dispatch, useSim } from '@/sim/store';

/**
 * Optional Lab challenges. Each one sets up the shared simulation, says when it is solved and explains
 * what happened afterwards. No scores: the explanation is the point. A new challenge is one more entry
 * here; only finished ones are listed, so the Lab never shows a placeholder.
 */
export interface Challenge {
  id: string;
  title: string;
  brief: string;
  env: Environment;
  scenario: Scenario;
  /** Solved: the service is healthy again, restored without a new release. */
  solved: (s: SimState) => boolean;
  /** Shown once solved; `from` is the broken release and `to` the one restored. */
  explain: (from: string, to: string) => { title: string; text: string }[];
}

export const CHALLENGES: Challenge[] = [
  {
    id: 'restore-503',
    title: 'Restore a failing release',
    brief: 'The new application release is returning HTTP 503 errors. Restore service health without releasing another broken version.',
    env: 'production',
    scenario: 'health-failure',
    solved: (s) => s.phase === 'rolled-back' && s.rollback !== null && !s.rollback.voluntary,
    explain: (from, to) => [
      {
        title: 'Why the health checks failed',
        text: `${from} shipped with a broken readiness endpoint. Two of its three instances answered the readiness check with HTTP 503 (Service Unavailable), so the monitor marked the release degraded.`,
      },
      {
        title: 'Why the deployment was unhealthy',
        text: 'The build and the tests passed. The fault only showed once the release was running and serving traffic, which is the gap health checks after a rollout are there to close.',
      },
      {
        title: 'Why rolling back was the right call',
        text: `${to} was the last release known to be healthy, and it was still ready to run. Rolling back restored service in seconds. Debugging in production or rushing out a hotfix would have kept users on errors for longer and risked a second broken release.`,
      },
      {
        title: 'How validation protects production',
        text: 'Every release passes the same gates: build, tests, then health checks after the rollout, with the previous release kept ready. The fix goes through the same pipeline before it reaches users.',
      },
    ],
  },
];

export type ChallengeStatus = 'idle' | 'active' | 'solved' | 'stopped';

interface ChallengeState {
  id: string | null;
  status: ChallengeStatus;
  /** The broken and the restored release, kept once solved (a later run clears the rollback). */
  from: string;
  to: string;
}

/** Shared across pages, like the simulation itself. */
export const useChallenge = create<ChallengeState>(() => ({ id: null, status: 'idle', from: '', to: '' }));

export function startChallenge(c: Challenge) {
  dispatch({ type: 'RESET' });
  dispatch({ type: 'SET_ENV', env: c.env });
  dispatch({ type: 'SET_SCENARIO', scenario: c.scenario });
  dispatch({ type: 'START' });
  // Marked active only now: the reset above is part of the setup, not the player stopping it.
  useChallenge.setState({ id: c.id, status: 'active', from: '', to: '' });
}

export function endChallenge() {
  useChallenge.setState({ id: null, status: 'idle', from: '', to: '' });
}

// Follows the shared simulation from any page: solved once the service is restored, stopped by a reset
// or a change of environment (both return the simulation to idle).
useSim.subscribe((state) => {
  const { id, status } = useChallenge.getState();
  if (status !== 'active') return;
  const c = CHALLENGES.find((x) => x.id === id);
  if (!c) return;
  const rb = state.sim.rollback;
  if (c.solved(state.sim)) useChallenge.setState({ status: 'solved', from: rb?.from.version ?? '', to: rb?.to.version ?? '' });
  else if (state.sim.phase === 'idle') useChallenge.setState({ status: 'stopped' });
});
