/**
 * The CI/CD factory: a release moves through Code → Build → Test → Approval → Deploy. A failing test
 * stops the line; Approval waits for a person. Entirely simulated.
 */

export type StageId = 'code' | 'build' | 'test' | 'approval' | 'deploy';
export type StageStatus = 'idle' | 'running' | 'passed' | 'failed' | 'waiting' | 'skipped';

export const STAGES: StageId[] = ['code', 'build', 'test', 'approval', 'deploy'];

/** Seconds each automated stage takes. */
export const STAGE_TIME: Record<Exclude<StageId, 'approval'>, number> = { code: 1.2, build: 2.2, test: 2.0, deploy: 2.0 };

export interface PipelineState {
  running: boolean;
  failTests: boolean;
  stage: number;
  elapsed: number;
  status: Record<StageId, StageStatus>;
  log: string[];
  result: 'none' | 'deployed' | 'failed';
}

const idle = (): Record<StageId, StageStatus> => ({ code: 'idle', build: 'idle', test: 'idle', approval: 'idle', deploy: 'idle' });

export function initialPipeline(): PipelineState {
  return { running: false, failTests: false, stage: -1, elapsed: 0, status: idle(), log: [], result: 'none' };
}

function say(s: PipelineState, line: string): PipelineState {
  return { ...s, log: [...s.log, line].slice(-8) };
}

export function start(s: PipelineState): PipelineState {
  const fresh = { ...initialPipeline(), failTests: s.failTests, running: true, stage: 0 };
  return say({ ...fresh, status: { ...idle(), code: 'running' } }, 'git push: commit a1b2c3d starts the pipeline.');
}

export function setFailTests(s: PipelineState, failTests: boolean): PipelineState {
  return { ...s, failTests };
}

export function approve(s: PipelineState): PipelineState {
  if (s.status.approval !== 'waiting') return s;
  const next = { ...s, stage: 4, elapsed: 0, status: { ...s.status, approval: 'passed' as const, deploy: 'running' as const } };
  return say(next, 'Release approved. Deploying…');
}

export function tick(s: PipelineState, dt: number): PipelineState {
  if (!s.running || s.stage < 0) return s;
  const id = STAGES[s.stage];
  if (id === 'approval') return s; // waits for a person
  const elapsed = s.elapsed + dt;
  if (elapsed < STAGE_TIME[id]) return { ...s, elapsed };
  // The stage finishes.
  if (id === 'test' && s.failTests) {
    const status = { ...s.status, test: 'failed' as const, approval: 'skipped' as const, deploy: 'skipped' as const };
    return say({ ...s, running: false, elapsed: 0, status, result: 'failed' }, 'Tests failed: 1 of 42 checks broke (demo). The line stops here.');
  }
  const status = { ...s.status, [id]: 'passed' as const };
  if (id === 'deploy') {
    return say({ ...s, running: false, elapsed: 0, status, result: 'deployed' }, 'Deployed to production (simulated). All stages green.');
  }
  const stage = s.stage + 1;
  const nextId = STAGES[stage];
  status[nextId] = nextId === 'approval' ? 'waiting' : 'running';
  const lines: Record<StageId, string> = {
    code: 'Checked out the commit.',
    build: 'Built image web:1.9.0.',
    test: 'Tests passed: 42 of 42 (demo).',
    approval: '',
    deploy: '',
  };
  let next = say({ ...s, stage, elapsed: 0, status }, lines[id]);
  if (nextId === 'approval') next = say(next, 'Waiting for approval…');
  return next;
}

/** Where the package sits on the belt, 0 (code) to 1 (deploy). */
export function beltPosition(s: PipelineState) {
  if (s.stage < 0) return 0;
  const id = STAGES[s.stage];
  const base = s.stage / (STAGES.length - 1);
  if (!s.running || id === 'approval') return base;
  const step = 1 / (STAGES.length - 1);
  const frac = Math.min(1, s.elapsed / STAGE_TIME[id as Exclude<StageId, 'approval'>]);
  return Math.min(1, base + (s.stage < STAGES.length - 1 ? step * frac : 0));
}
