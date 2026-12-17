import { describe, expect, it } from 'vitest';
import {
  bumpMinor,
  bumpPatch,
  canRollback,
  canStart,
  completedCount,
  DURATIONS,
  formatClock,
  initialState,
  reduce,
  retryKind,
  ROLLBACK_DURATION,
  RUN_DURATION,
  runProgress,
  type Scenario,
  type SimEvent,
  type SimState,
  STAGES,
  upcomingVersion,
} from './model';

const tick = (s: SimState, dt = 100) => reduce(s, { type: 'TICK', dt });

/** Advance in small steps until the run (or rollback) is over. */
function settle(s: SimState, step = 100) {
  let next = s;
  for (let i = 0; i < 1000 && (next.phase === 'running' || next.phase === 'rolling-back'); i++) next = tick(next, step);
  return next;
}

function run(scenario: Scenario, from = initialState()) {
  const s = reduce(reduce(from, { type: 'SET_SCENARIO', scenario }), { type: 'START' });
  return settle(s);
}

const env = (s: SimState) => s.envs[s.env];

describe('versions', () => {
  it('bumps minor and patch versions', () => {
    expect(bumpMinor('v1.2.0')).toBe('v1.3.0');
    expect(bumpMinor('v1.3.4')).toBe('v1.4.0');
    expect(bumpPatch('v1.3.0')).toBe('v1.3.1');
  });

  it('formats simulated time', () => {
    expect(formatClock(0)).toBe('00:00.0');
    expect(formatClock(3240)).toBe('00:03.2');
    expect(formatClock(61_050)).toBe('01:01.1');
  });
});

describe('initial state', () => {
  it('starts idle with v1.2.0 live and nothing completed', () => {
    const s = initialState();
    expect(s.phase).toBe('idle');
    expect(env(s).active.version).toBe('v1.2.0');
    expect(env(s).previous?.version).toBe('v1.1.0');
    expect(env(s).health).toBe('healthy');
    expect(completedCount(s)).toBe(0);
    expect(STAGES.every((id) => s.stages[id] === 'pending')).toBe(true);
    expect(upcomingVersion(s)).toBe('v1.3.0');
    expect(canRollback(s)).toBe(false);
    expect(retryKind(s)).toBeNull();
  });

  it('takes about eight seconds for a full run', () => {
    expect(RUN_DURATION).toBeGreaterThanOrEqual(6000);
    expect(RUN_DURATION).toBeLessThanOrEqual(10_000);
  });
});

describe('healthy deployment', () => {
  it('runs every stage in order and ships v1.3.0', () => {
    let s = reduce(initialState(), { type: 'START' });
    expect(s.phase).toBe('running');
    expect(s.stages.commit).toBe('running');
    expect(s.candidate?.version).toBe('v1.3.0');

    const order: string[] = [];
    let last = -1;
    for (let i = 0; i < 1000 && s.phase === 'running'; i++) {
      if (s.stageIndex !== last) {
        order.push(STAGES[s.stageIndex]);
        last = s.stageIndex;
      }
      expect(runProgress(s)).toBeGreaterThanOrEqual(0);
      s = tick(s, 50);
    }
    expect(order).toEqual([...STAGES]);
    expect(s.phase).toBe('passed');
    expect(completedCount(s)).toBe(6);
    expect(env(s).active.version).toBe('v1.3.0');
    expect(env(s).previous?.version).toBe('v1.2.0');
    expect(env(s).health).toBe('healthy');
    expect(s.announcement).toMatch(/v1\.3\.0/);
  });

  it('progress only moves forward', () => {
    let s = reduce(initialState(), { type: 'START' });
    let prev = 0;
    while (s.phase === 'running') {
      s = tick(s, 37);
      const p = runProgress(s);
      expect(p).toBeGreaterThanOrEqual(prev);
      prev = p;
    }
    expect(prev).toBe(1);
  });

  it('writes timestamped logs in time order', () => {
    const s = run('healthy');
    expect(s.logs.length).toBeGreaterThan(6);
    for (let i = 1; i < s.logs.length; i++) expect(s.logs[i].t).toBeGreaterThanOrEqual(s.logs[i - 1].t);
    expect(s.logs.at(-1)?.t).toBe(RUN_DURATION);
    expect(s.logs.at(-1)?.text).toMatch(/v1\.3\.0 is live/);
  });

  it('does not skip outcomes when one tick covers the whole run', () => {
    const s = tick(reduce(initialState(), { type: 'START' }), 60_000);
    expect(s.phase).toBe('passed');
    expect(completedCount(s)).toBe(6);
    const failed = tick(reduce(reduce(initialState(), { type: 'SET_SCENARIO', scenario: 'test-failure' }), { type: 'START' }), 60_000);
    expect(failed.phase).toBe('test-failed');
  });

  it('tracks versions across repeated runs', () => {
    let s = run('healthy');
    s = run('healthy', s);
    s = run('healthy', s);
    expect(env(s).active.version).toBe('v1.5.0');
    expect(env(s).previous?.version).toBe('v1.4.0');
    expect(env(s).history.map((r) => r.version)).toEqual(['v1.3.0', 'v1.2.0', 'v1.1.0', 'v1.0.0']);
    expect(s.runId).toBe(3);
  });
});

describe('unit test failure', () => {
  it('stops at Test, ships nothing and keeps the live release', () => {
    const s = run('test-failure');
    expect(s.phase).toBe('test-failed');
    expect(s.stages).toMatchObject({ commit: 'passed', build: 'passed', test: 'failed', package: 'skipped', deploy: 'skipped', monitor: 'skipped' });
    expect(completedCount(s)).toBe(2);
    expect(env(s).active.version).toBe('v1.2.0');
    expect(env(s).latest).toBe('v1.2.0');
    expect(canRollback(s)).toBe(false);
    expect(retryKind(s)).toBe('fix-test');
    expect(s.logs.some((l) => l.level === 'error')).toBe(true);
  });

  it('retry reruns the same candidate version with the fix and does not invent a release', () => {
    const failed = run('test-failure');
    const retry = reduce(failed, { type: 'RETRY' });
    expect(retry.phase).toBe('running');
    expect(retry.candidate?.version).toBe('v1.3.0');
    expect(retry.candidate?.commit).not.toBe(failed.candidate?.commit);
    expect(env(retry).active.version).toBe('v1.2.0');
    const done = settle(retry);
    expect(done.phase).toBe('passed');
    expect(env(done).active.version).toBe('v1.3.0');
    expect(env(done).previous?.version).toBe('v1.2.0');
  });

  it('running again without the fix fails again on the same version', () => {
    const again = run('test-failure', run('test-failure'));
    expect(again.phase).toBe('test-failed');
    expect(again.candidate?.version).toBe('v1.3.0');
    expect(env(again).active.version).toBe('v1.2.0');
  });
});

describe('service health failure and rollback', () => {
  it('deploys, fails monitoring and offers a rollback', () => {
    const s = run('health-failure');
    expect(s.phase).toBe('rollout-unhealthy');
    expect(s.stages.monitor).toBe('failed');
    expect(completedCount(s)).toBe(5);
    expect(env(s).active.version).toBe('v1.3.0');
    expect(env(s).health).toBe('degraded');
    expect(canRollback(s)).toBe(true);
    expect(canStart(s)).toBe(false);
  });

  it('rolls back to the previous release and restores health', () => {
    const unhealthy = run('health-failure');
    const rolling = reduce(unhealthy, { type: 'ROLLBACK' });
    expect(rolling.phase).toBe('rolling-back');
    expect(rolling.rollback).toMatchObject({ from: { version: 'v1.3.0' }, to: { version: 'v1.2.0' }, voluntary: false });
    expect(reduce(rolling, { type: 'START' })).toBe(rolling);
    expect(reduce(rolling, { type: 'ROLLBACK' })).toBe(rolling);

    const half = tick(rolling, ROLLBACK_DURATION / 2);
    expect(half.phase).toBe('rolling-back');
    const done = settle(rolling);
    expect(done.phase).toBe('rolled-back');
    expect(env(done).active.version).toBe('v1.2.0');
    expect(env(done).previous?.version).toBe('v1.1.0');
    expect(env(done).history.map((r) => r.version)).toEqual(['v1.0.0']);
    expect(env(done).health).toBe('healthy');
    expect(canRollback(done)).toBe(false);
    expect(retryKind(done)).toBe('fix-release');
  });

  it('builds a patch release after a rollback', () => {
    const done = settle(reduce(run('health-failure'), { type: 'ROLLBACK' }));
    expect(upcomingVersion(done)).toBe('v1.3.1');
    const fixed = settle(reduce(done, { type: 'RETRY' }));
    expect(fixed.phase).toBe('passed');
    expect(env(fixed).active.version).toBe('v1.3.1');
    expect(env(fixed).previous?.version).toBe('v1.2.0');
    expect(upcomingVersion(fixed)).toBe('v1.4.0');
  });

  it('allows a deliberate rollback of a healthy release', () => {
    const passed = run('healthy');
    expect(canRollback(passed)).toBe(true);
    const done = settle(reduce(passed, { type: 'ROLLBACK' }));
    expect(done.phase).toBe('rolled-back');
    expect(done.rollback?.voluntary).toBe(true);
    expect(env(done).active.version).toBe('v1.2.0');
    expect(retryKind(done)).toBeNull();
  });
});

describe('guards', () => {
  it('ignores a second start while a run is in progress', () => {
    const s = tick(reduce(initialState(), { type: 'START' }), 500);
    expect(reduce(s, { type: 'START' })).toBe(s);
    expect(reduce(s, { type: 'RETRY' })).toBe(s);
    expect(reduce(s, { type: 'ROLLBACK' })).toBe(s);
  });

  it('does not change environment or scenario during a run', () => {
    const s = reduce(initialState(), { type: 'START' });
    expect(reduce(s, { type: 'SET_ENV', env: 'production' })).toBe(s);
    expect(reduce(s, { type: 'SET_SCENARIO', scenario: 'health-failure' })).toBe(s);
  });

  it('rejects impossible actions when idle', () => {
    const s = initialState();
    for (const e of [{ type: 'ROLLBACK' }, { type: 'RETRY' }, { type: 'PAUSE' }, { type: 'SKIP' }, { type: 'TICK', dt: 500 }] as SimEvent[]) {
      expect(reduce(s, e)).toBe(s);
    }
  });

  it('ignores ticks that are not positive numbers', () => {
    const s = reduce(initialState(), { type: 'START' });
    expect(tick(s, 0)).toBe(s);
    expect(tick(s, -10)).toBe(s);
    expect(tick(s, Number.NaN)).toBe(s);
  });
});

describe('controls', () => {
  it('pauses and resumes', () => {
    const s = tick(reduce(initialState(), { type: 'START' }), 300);
    const paused = reduce(s, { type: 'PAUSE' });
    expect(paused.paused).toBe(true);
    expect(tick(paused, 5000)).toBe(paused);
    const resumed = tick(reduce(paused, { type: 'RESUME' }), 100);
    expect(resumed.paused).toBe(false);
    expect(resumed.runElapsed).toBe(400);
  });

  it('skips to the outcome of the chosen scenario', () => {
    const start = reduce(reduce(initialState(), { type: 'SET_SCENARIO', scenario: 'health-failure' }), { type: 'START' });
    const skipped = reduce(start, { type: 'SKIP' });
    expect(skipped.phase).toBe('rollout-unhealthy');
    expect(skipped).toEqual(run('health-failure'));
  });

  it('resets everything', () => {
    const messy = settle(reduce(run('health-failure'), { type: 'ROLLBACK' }));
    const s = reduce(messy, { type: 'RESET' });
    const fresh = initialState(messy.env, messy.scenario);
    expect({ ...s, announcement: '' }).toEqual({ ...fresh, selected: messy.selected });
    expect(env(s).active.version).toBe('v1.2.0');
    expect(completedCount(s)).toBe(0);
  });

  it('keeps a separate release history per environment', () => {
    const staged = run('healthy');
    const prod = reduce(staged, { type: 'SET_ENV', env: 'production' });
    expect(prod.env).toBe('production');
    expect(prod.phase).toBe('idle');
    expect(env(prod).active.version).toBe('v1.2.0');
    expect(prod.envs.staging.active.version).toBe('v1.3.0');
    const shipped = run('healthy', prod);
    expect(env(shipped).active.version).toBe('v1.3.0');
    expect(shipped.logs[0].text).toMatch(/production/);
  });

  it('selects stages for inspection', () => {
    const s = reduce(initialState(), { type: 'SELECT_STAGE', stage: 'test' });
    expect(s.selected).toBe('test');
    expect(reduce(s, { type: 'SELECT_STAGE', stage: null }).selected).toBeNull();
  });
});

describe('determinism', () => {
  it('gives identical results for identical inputs', () => {
    const script: SimEvent[] = [
      { type: 'SET_SCENARIO', scenario: 'health-failure' },
      { type: 'START' },
      ...Array.from({ length: 120 }, () => ({ type: 'TICK', dt: 83 }) as SimEvent),
      { type: 'ROLLBACK' },
      ...Array.from({ length: 40 }, () => ({ type: 'TICK', dt: 83 }) as SimEvent),
      { type: 'RETRY' },
      { type: 'SKIP' },
    ];
    const a = script.reduce(reduce, initialState());
    const b = script.reduce(reduce, initialState());
    expect(a).toEqual(b);
    expect(a.phase).toBe('passed');
    expect(env(a).active.version).toBe('v1.3.1');
  });

  it('stage durations add up to the run duration', () => {
    expect(STAGES.reduce((t, id) => t + DURATIONS[id], 0)).toBe(RUN_DURATION);
  });
});
