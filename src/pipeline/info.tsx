import { Box, CodeXml, FlaskConical, MonitorDot, Rocket, Settings, type LucideIcon } from 'lucide-react';
import {
  canRollback,
  canStart,
  ENV_LABELS,
  retryKind,
  STAGE_LABELS,
  STAGES,
  type SimState,
  type StageId,
  type StageStatus,
  upcomingVersion,
} from '@/sim/model';

export const STAGE_ICONS: Record<StageId, LucideIcon> = {
  commit: CodeXml,
  build: Settings,
  test: FlaskConical,
  package: Box,
  deploy: Rocket,
  monitor: MonitorDot,
};

/** What each stage does in a real pipeline, and what the miniature machine shows for it. */
export const STAGE_INFO: Record<StageId, { explain: string; machine: string; running: string }> = {
  commit: {
    explain: 'A developer pushes a change. The pipeline checks out that exact commit, so every later stage works on the same source.',
    machine: 'The engineer’s terminal sends a code cube onto the conveyor.',
    running: 'Checking out the commit',
  },
  build: {
    explain: 'Dependencies are installed (from cache when possible) and the code is compiled into one versioned artifact.',
    machine: 'The cube passes through the CI/CD build module and comes out as a package.',
    running: 'Building the artifact',
  },
  test: {
    explain: 'Unit and integration tests run against the artifact. A failure stops the pipeline here, before anything is packaged or deployed.',
    machine: 'The test gate scans the package and its light shows the result.',
    running: 'Running unit and integration tests',
  },
  package: {
    explain: 'The tested artifact is sealed into a container image, tagged with the version and commit, and pushed to a registry.',
    machine: 'The press seals the package into a tagged container.',
    running: 'Packaging the container image',
  },
  deploy: {
    explain: 'New instances start with the new image, pass readiness checks, then take traffic while the old ones drain. Production rolls out in steps.',
    machine: 'The robot arm lifts the container into the LIVE bay; the previous release moves aside.',
    running: 'Rolling out to instances',
  },
  monitor: {
    explain: 'Readiness, error rate and latency are watched after the rollout. An unhealthy release is rolled back to the last stable version.',
    machine: 'The health monitor and the cloud above the machine show the service health.',
    running: 'Watching health checks',
  },
};

export const STATUS_WORDS: Record<StageStatus, string> = {
  pending: 'Waiting',
  running: 'Running',
  passed: 'Passed',
  failed: 'Failed',
  skipped: 'Skipped',
};

export type Tone = 'idle' | 'run' | 'ok' | 'fail';

export interface Outcome {
  tone: Tone;
  title: string;
  detail: string;
}

export function outcomeOf(s: SimState): Outcome {
  const env = s.envs[s.env];
  const where = ENV_LABELS[s.env].toLowerCase();
  const v = s.candidate?.version ?? '';
  switch (s.phase) {
    case 'idle':
      return { tone: 'idle', title: 'Pipeline ready', detail: `${env.active.version} is live on ${where}. The next run builds ${upcomingVersion(s)}.` };
    case 'running': {
      const id = STAGES[s.stageIndex];
      const run = id === 'deploy' && s.env === 'production' ? 'Progressive rollout: 10% → 50% → 100%' : STAGE_INFO[id].running;
      return { tone: 'run', title: `${STAGE_LABELS[id]} · ${v}`, detail: `${run}… (stage ${s.stageIndex + 1} of 6)` };
    }
    case 'passed':
      return { tone: 'ok', title: 'Deployment succeeded', detail: `${v} is live on ${where} and healthy.` };
    case 'test-failed':
      return { tone: 'fail', title: 'Unit tests failed', detail: `The pipeline stopped before packaging. ${env.active.version} is still live and healthy.` };
    case 'rollout-unhealthy':
      return { tone: 'fail', title: 'Health check failed', detail: `${env.active.version} is degraded. Roll back to ${env.previous?.version ?? 'the previous release'}.` };
    case 'rolling-back':
      return { tone: 'run', title: 'Rolling back', detail: `Restoring ${s.rollback?.to.version}…` };
    case 'rolled-back':
      return { tone: 'ok', title: 'Rolled back', detail: `${env.active.version} is live and healthy again.` };
  }
}

export type Action =
  | { kind: 'start'; label: string }
  | { kind: 'retry'; label: string }
  | { kind: 'rollback'; label: string }
  | { kind: 'busy'; label: string };

/** The one most useful action right now (the strip's button and the playground's main action). */
export function primaryAction(s: SimState, verbose = false): Action {
  if (s.phase === 'running') return { kind: 'busy', label: verbose ? 'Deployment running…' : 'Deploying…' };
  if (s.phase === 'rolling-back') return { kind: 'busy', label: 'Rolling back…' };
  if (s.phase === 'rollout-unhealthy') return { kind: 'rollback', label: verbose ? `Roll back to ${s.envs[s.env].previous?.version}` : 'Roll back' };
  const retry = retryKind(s);
  if (retry === 'fix-test') return { kind: 'retry', label: verbose ? 'Fix the test and retry' : 'Fix & retry' };
  if (retry === 'fix-release') return { kind: 'retry', label: verbose ? `Fix and deploy ${upcomingVersion(s)}` : 'Fix & redeploy' };
  return { kind: 'start', label: verbose ? 'Run deployment' : 'Deploy' };
}

export { canRollback, canStart };
