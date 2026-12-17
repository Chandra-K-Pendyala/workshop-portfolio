/**
 * The deployment simulation: one pure, deterministic state machine.
 *
 * It is the single source of truth for the pipeline panel AND the 3D machine. Nothing here
 * touches the network, a clock or randomness: time only moves when a TICK event says so, and
 * every outcome is decided by the chosen scenario. It is a browser-local teaching toy, not a
 * real deployment system.
 */

export const STAGES = ['commit', 'build', 'test', 'package', 'deploy', 'monitor'] as const;
export type StageId = (typeof STAGES)[number];
export type StageStatus = 'pending' | 'running' | 'passed' | 'failed' | 'skipped';

export type Scenario = 'healthy' | 'test-failure' | 'health-failure';
export type Environment = 'staging' | 'production';
export type Phase = 'idle' | 'running' | 'passed' | 'test-failed' | 'rollout-unhealthy' | 'rolling-back' | 'rolled-back';
export type Health = 'healthy' | 'degraded';

/** Normal-speed durations in milliseconds: a full healthy run takes 8.1 s. */
export const DURATIONS: Record<StageId, number> = {
  commit: 900,
  build: 1500,
  test: 1300,
  package: 1100,
  deploy: 1800,
  monitor: 1500,
};
export const ROLLBACK_DURATION = 2600;
export const RUN_DURATION = STAGES.reduce((sum, s) => sum + DURATIONS[s], 0);

export interface Release {
  version: string;
  commit: string;
}

export interface EnvState {
  /** The release serving traffic. */
  active: Release;
  /** The last stable release before `active`: the rollback target. */
  previous: Release | null;
  /** Older stable releases, newest first. */
  history: Release[];
  health: Health;
  /** The highest version ever deployed here (versions are never reused). */
  latest: string;
  /** Set when the latest release was rolled back, so the next build is a patch release. */
  rolledBack: string | null;
}

export type LogLevel = 'info' | 'ok' | 'warn' | 'error';
export interface LogLine {
  /** Simulated milliseconds since the run (or rollback) started. */
  t: number;
  level: LogLevel;
  text: string;
  stage?: StageId;
}

export interface RollbackRun {
  elapsed: number;
  from: Release;
  to: Release;
  /** True when the release being replaced was healthy (a deliberate revert). */
  voluntary: boolean;
}

export interface SimState {
  phase: Phase;
  env: Environment;
  scenario: Scenario;
  envs: Record<Environment, EnvState>;
  stages: Record<StageId, StageStatus>;
  /** Index of the running stage, or of the stage that ended the run. */
  stageIndex: number;
  /** Milliseconds into the running stage. */
  stageElapsed: number;
  /** Milliseconds since the run started (log timestamps). */
  runElapsed: number;
  /** The release being built and shipped by the current or last run. */
  candidate: Release | null;
  /** Release that was live when the current run started (the 3D machine animates from it). */
  replaced: { active: Release; previous: Release | null } | null;
  paused: boolean;
  rollback: RollbackRun | null;
  logs: LogLine[];
  /** Increments on every run and rollback; useful as an animation key. */
  runId: number;
  /** The stage being inspected in the UI (also highlights the 3D module). */
  selected: StageId | null;
  /** The latest screen-reader announcement. */
  announcement: string;
}

export type SimEvent =
  | { type: 'START' }
  | { type: 'RETRY' }
  | { type: 'TICK'; dt: number }
  | { type: 'PAUSE' }
  | { type: 'RESUME' }
  | { type: 'SKIP' }
  | { type: 'ROLLBACK' }
  | { type: 'RESET' }
  | { type: 'SET_ENV'; env: Environment }
  | { type: 'SET_SCENARIO'; scenario: Scenario }
  | { type: 'SELECT_STAGE'; stage: StageId | null };

// ----------------------------------------------------------------------------- labels

export const STAGE_LABELS: Record<StageId, string> = {
  commit: 'Commit',
  build: 'Build',
  test: 'Test',
  package: 'Package',
  deploy: 'Deploy',
  monitor: 'Monitor',
};

export const SCENARIO_LABELS: Record<Scenario, string> = {
  healthy: 'Healthy deployment',
  'test-failure': 'Unit test failure',
  'health-failure': 'Service health failure',
};

export const ENV_LABELS: Record<Environment, string> = {
  staging: 'Staging',
  production: 'Production',
};

// ----------------------------------------------------------------------------- versions

export function parseVersion(v: string): [number, number, number] {
  const m = /^v?(\d+)\.(\d+)\.(\d+)$/.exec(v);
  if (!m) throw new Error(`not a version: ${v}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

export function bumpMinor(v: string) {
  const [a, b] = parseVersion(v);
  return `v${a}.${b + 1}.0`;
}

export function bumpPatch(v: string) {
  const [a, b, c] = parseVersion(v);
  return `v${a}.${b}.${c + 1}`;
}

/** The version the next run builds: a patch after a rolled-back release, otherwise the next minor. */
export function nextVersion(env: EnvState) {
  return env.rolledBack && env.rolledBack === env.latest ? bumpPatch(env.latest) : bumpMinor(env.latest);
}

/** A stable seven-character "commit hash" (FNV-1a), so runs are repeatable. */
export function shortHash(seed: string) {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) {
    h ^= seed.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h.toString(16).padStart(8, '0').slice(0, 7);
}

const FEATURE_COMMITS = [
  'feat: add request tracing to checkout',
  'perf: cache product price lookups',
  'feat: paginate the order history API',
  'chore: update the base container image',
  'feat: add a health detail endpoint',
];

// ----------------------------------------------------------------------------- state

function initialEnv(): EnvState {
  return {
    active: { version: 'v1.2.0', commit: shortHash('v1.2.0') },
    previous: { version: 'v1.1.0', commit: shortHash('v1.1.0') },
    history: [{ version: 'v1.0.0', commit: shortHash('v1.0.0') }],
    health: 'healthy',
    latest: 'v1.2.0',
    rolledBack: null,
  };
}

function pendingStages(): Record<StageId, StageStatus> {
  return { commit: 'pending', build: 'pending', test: 'pending', package: 'pending', deploy: 'pending', monitor: 'pending' };
}

export function initialState(env: Environment = 'staging', scenario: Scenario = 'healthy'): SimState {
  return {
    phase: 'idle',
    env,
    scenario,
    envs: { staging: initialEnv(), production: initialEnv() },
    stages: pendingStages(),
    stageIndex: 0,
    stageElapsed: 0,
    runElapsed: 0,
    candidate: null,
    replaced: null,
    paused: false,
    rollback: null,
    logs: [],
    runId: 0,
    selected: null,
    announcement: '',
  };
}

// ----------------------------------------------------------------------------- selectors

export const isBusy = (s: SimState) => s.phase === 'running' || s.phase === 'rolling-back';

export function completedCount(s: SimState) {
  return STAGES.filter((id) => s.stages[id] === 'passed').length;
}

/** 0..1 progress of the current run (or of the last run when it is over). */
export function runProgress(s: SimState) {
  if (s.phase === 'idle') return 0;
  if (s.phase !== 'running') return completedCount(s) / STAGES.length;
  let done = 0;
  for (let i = 0; i < s.stageIndex; i++) done += DURATIONS[STAGES[i]];
  return Math.min(1, (done + s.stageElapsed) / RUN_DURATION);
}

/** 0..1 progress within the running stage. */
export function stageProgress(s: SimState) {
  if (s.phase !== 'running') return 0;
  return Math.min(1, s.stageElapsed / DURATIONS[STAGES[s.stageIndex]]);
}

export function rollbackProgress(s: SimState) {
  return s.rollback ? Math.min(1, s.rollback.elapsed / ROLLBACK_DURATION) : 0;
}

export function canRollback(s: SimState) {
  if (s.phase === 'rollout-unhealthy') return true;
  return s.phase === 'passed' && s.envs[s.env].previous !== null;
}

export function canStart(s: SimState) {
  return s.phase === 'idle' || s.phase === 'passed' || s.phase === 'test-failed' || s.phase === 'rolled-back';
}

/** What "Retry" means right now, if anything. */
export function retryKind(s: SimState): 'fix-test' | 'fix-release' | null {
  if (s.phase === 'test-failed') return 'fix-test';
  if (s.phase === 'rolled-back' && !s.rollback?.voluntary) return 'fix-release';
  return null;
}

export function upcomingVersion(s: SimState) {
  return s.phase === 'running' && s.candidate ? s.candidate.version : nextVersion(s.envs[s.env]);
}

export function formatClock(ms: number) {
  const total = Math.max(0, Math.round(ms / 100));
  const tenths = total % 10;
  const secs = Math.floor(total / 10) % 60;
  const mins = Math.floor(total / 600);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

// ----------------------------------------------------------------------------- reducer

const MAX_LOGS = 60;

function log(s: SimState, level: LogLevel, text: string, stage?: StageId, t = s.runElapsed): SimState {
  const logs = [...s.logs, { t, level, text, stage }];
  return { ...s, logs: logs.length > MAX_LOGS ? logs.slice(-MAX_LOGS) : logs };
}

function envWord(env: Environment) {
  return env === 'production' ? 'production' : 'staging';
}

function startRun(s: SimState, opts: { fix?: 'fix-test' | 'fix-release' } = {}): SimState {
  if (!canStart(s)) return s;
  const envState = s.envs[s.env];
  const version = opts.fix === 'fix-test' && s.candidate ? s.candidate.version : nextVersion(envState);
  const runId = s.runId + 1;
  const message =
    opts.fix === 'fix-test'
      ? 'fix: correct discount rounding in checkout'
      : opts.fix === 'fix-release'
        ? 'fix: restore the readiness endpoint'
        : FEATURE_COMMITS[(runId - 1) % FEATURE_COMMITS.length];
  const candidate: Release = { version, commit: shortHash(`${s.env}:${version}:${runId}:${message}`) };
  const scenario: Scenario = opts.fix ? 'healthy' : s.scenario;
  let next: SimState = {
    ...s,
    phase: 'running',
    scenario,
    stages: { ...pendingStages(), commit: 'running' },
    stageIndex: 0,
    stageElapsed: 0,
    runElapsed: 0,
    candidate,
    replaced: { active: envState.active, previous: envState.previous },
    paused: false,
    rollback: null,
    logs: [],
    runId,
    announcement: `Deployment started: ${version} to ${envWord(s.env)} (simulated).`,
  };
  next = log(next, 'info', `Pipeline started for ${version} · ${envWord(s.env)} (simulated)`, 'commit');
  next = log(next, 'info', `commit ${candidate.commit}  ${message}`, 'commit');
  return next;
}

/** Completes the running stage and decides what happens next. */
function completeStage(s: SimState): SimState {
  const id = STAGES[s.stageIndex];
  const v = s.candidate!.version;
  let next: SimState = { ...s, stageElapsed: 0 };
  const passStage = (st: SimState) => ({ ...st, stages: { ...st.stages, [id]: 'passed' as StageStatus } });
  const advance = (st: SimState): SimState => {
    const i = st.stageIndex + 1;
    return { ...st, stageIndex: i, stages: { ...st.stages, [STAGES[i]]: 'running' } };
  };

  switch (id) {
    case 'commit':
      next = log(passStage(next), 'ok', 'Source checked out at the pushed commit', id);
      next = log(next, 'info', 'build: installing dependencies (cache hit)', 'build');
      return advance(next);
    case 'build':
      next = log(passStage(next), 'ok', `build: artifact app-${v.slice(1)} created`, id);
      next = log(next, 'info', 'test: running unit and integration tests', 'test');
      return advance(next);
    case 'test':
      if (s.scenario === 'test-failure') {
        next = {
          ...next,
          phase: 'test-failed',
          stages: { ...next.stages, test: 'failed', package: 'skipped', deploy: 'skipped', monitor: 'skipped' },
          announcement: `Unit tests failed. The pipeline stopped before packaging; ${s.envs[s.env].active.version} stays live.`,
        };
        next = log(next, 'error', 'test: FAIL  checkout › applies a 10% discount (expected 17.99, got 18.00)', id);
        next = log(next, 'warn', `Pipeline stopped at Test. Nothing was packaged or deployed; ${s.envs[s.env].active.version} stays live.`, id);
        return next;
      }
      next = log(passStage(next), 'ok', 'test: all tests passed', id);
      next = log(next, 'info', `package: building container image app:${v.slice(1)}`, 'package');
      return advance(next);
    case 'package':
      next = log(passStage(next), 'ok', `package: image app:${v.slice(1)} pushed (commit ${s.candidate!.commit})`, id);
      next = log(
        next,
        'info',
        s.env === 'production' ? `deploy: progressive rollout of ${v}: 10% → 50% → 100%` : `deploy: rolling update to ${v}`,
        'deploy',
      );
      return advance(next);
    case 'deploy': {
      // Traffic now goes to the new release; the old one becomes the rollback target.
      const env = s.envs[s.env];
      const promoted: EnvState = {
        ...env,
        active: s.candidate!,
        previous: env.active,
        history: env.previous ? [env.previous, ...env.history].slice(0, 5) : env.history,
        health: 'healthy',
        latest: v,
        rolledBack: null,
      };
      next = { ...passStage(next), envs: { ...next.envs, [s.env]: promoted } };
      next = log(next, 'ok', `deploy: ${v} is serving traffic (3/3 instances ready)`, id);
      next = log(next, 'info', 'monitor: watching readiness, error rate and latency', 'monitor');
      return advance(next);
    }
    case 'monitor': {
      if (s.scenario === 'health-failure') {
        const env = next.envs[s.env];
        next = {
          ...next,
          phase: 'rollout-unhealthy',
          stages: { ...next.stages, monitor: 'failed' },
          envs: { ...next.envs, [s.env]: { ...env, health: 'degraded' } },
          announcement: `Health check failed. ${v} is degraded. Rollback to ${env.previous?.version ?? 'the previous release'} is available.`,
        };
        next = log(next, 'error', 'monitor: readiness check failed (HTTP 503) on 2 of 3 instances', id);
        next = log(next, 'warn', `${v} marked degraded. Roll back to ${next.envs[s.env].previous?.version}?`, id);
        return next;
      }
      next = { ...passStage(next), phase: 'passed', announcement: `Deployed ${v} to ${envWord(s.env)}. The service is healthy.` };
      next = log(next, 'ok', 'monitor: all health checks passing', id);
      next = log(next, 'ok', `Release ${v} is live on ${envWord(s.env)} · 6/6 stages passed`, id);
      return next;
    }
  }
}

function tickRun(s: SimState, dt: number): SimState {
  let next: SimState = { ...s, stageElapsed: s.stageElapsed + dt, runElapsed: s.runElapsed + dt };
  // Process every stage boundary crossed during this tick (large dt never skips an outcome).
  while (next.phase === 'running') {
    const duration = DURATIONS[STAGES[next.stageIndex]];
    if (next.stageElapsed < duration) break;
    const overflow = next.stageElapsed - duration;
    const boundary = next.runElapsed - overflow;
    const done = completeStage({ ...next, runElapsed: boundary });
    // A finished run stops its clock at the moment it ended.
    next = done.phase === 'running' ? { ...done, runElapsed: boundary + overflow, stageElapsed: overflow } : { ...done, runElapsed: boundary, stageElapsed: 0 };
  }
  return next;
}

function startRollback(s: SimState): SimState {
  if (!canRollback(s)) return s;
  const env = s.envs[s.env];
  if (!env.previous) return s;
  const voluntary = s.phase === 'passed';
  let next: SimState = {
    ...s,
    phase: 'rolling-back',
    paused: false,
    rollback: { elapsed: 0, from: env.active, to: env.previous, voluntary },
    runId: s.runId + 1,
    announcement: `Rolling back from ${env.active.version} to ${env.previous.version}.`,
  };
  next = log(next, 'warn', `rollback: replacing ${env.active.version} with ${env.previous.version} (last stable)`, 'deploy');
  return next;
}

function tickRollback(s: SimState, dt: number): SimState {
  const rb = s.rollback!;
  const before = rb.elapsed;
  const elapsed = Math.min(ROLLBACK_DURATION, before + dt);
  let next: SimState = { ...s, rollback: { ...rb, elapsed }, runElapsed: s.runElapsed + (elapsed - before) };
  const base = next.runElapsed - (elapsed - before);
  const mark = (at: number, level: LogLevel, text: string) => {
    if (before < at && elapsed >= at) next = log(next, level, text, 'deploy', base + (at - before));
  };
  mark(1000, 'info', `rollback: traffic shifted back to ${rb.to.version}`);
  mark(1900, 'info', `monitor: readiness checks passing on ${rb.to.version}`);
  if (elapsed >= ROLLBACK_DURATION) {
    const env = next.envs[next.env];
    const restored: EnvState = {
      ...env,
      active: rb.to,
      previous: env.history[0] ?? null,
      history: env.history.slice(1),
      health: 'healthy',
      rolledBack: rb.from.version,
    };
    next = {
      ...next,
      phase: 'rolled-back',
      envs: { ...next.envs, [next.env]: restored },
      announcement: `Rolled back to ${rb.to.version}. The service is healthy.`,
    };
    next = log(next, 'ok', `Rolled back to ${rb.to.version} · service healthy`, 'deploy');
  }
  return next;
}

export function reduce(s: SimState, e: SimEvent): SimState {
  switch (e.type) {
    case 'START':
      return startRun(s);
    case 'RETRY': {
      const kind = retryKind(s);
      return kind ? startRun(s, { fix: kind }) : s;
    }
    case 'TICK': {
      if (s.paused || !(e.dt > 0)) return s;
      if (s.phase === 'running') return tickRun(s, e.dt);
      if (s.phase === 'rolling-back') return tickRollback(s, e.dt);
      return s;
    }
    case 'PAUSE':
      return isBusy(s) && !s.paused ? { ...s, paused: true, announcement: 'Simulation paused.' } : s;
    case 'RESUME':
      return isBusy(s) && s.paused ? { ...s, paused: false, announcement: 'Simulation resumed.' } : s;
    case 'SKIP': {
      if (!isBusy(s)) return s;
      let next: SimState = { ...s, paused: false };
      // Finish deterministically in big steps (never loops forever: every step advances time).
      for (let i = 0; i < 100 && isBusy(next); i++) next = reduce(next, { type: 'TICK', dt: 1000 });
      return next;
    }
    case 'ROLLBACK':
      return startRollback(s);
    case 'RESET':
      return { ...initialState(s.env, s.scenario), selected: s.selected, announcement: 'Simulation reset. v1.2.0 is live and healthy.' };
    case 'SET_ENV':
      if (isBusy(s) || e.env === s.env) return s;
      return {
        ...s,
        env: e.env,
        phase: 'idle',
        stages: pendingStages(),
        stageIndex: 0,
        stageElapsed: 0,
        runElapsed: 0,
        candidate: null,
        replaced: null,
        rollback: null,
        logs: [],
        announcement: `${ENV_LABELS[e.env]} selected (simulated).`,
      };
    case 'SET_SCENARIO':
      if (isBusy(s) || e.scenario === s.scenario) return s;
      return { ...s, scenario: e.scenario };
    case 'SELECT_STAGE':
      return { ...s, selected: e.stage };
  }
}
