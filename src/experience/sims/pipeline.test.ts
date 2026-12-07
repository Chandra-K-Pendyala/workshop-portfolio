import { describe, expect, it } from 'vitest';
import { approve, beltPosition, initialPipeline, type PipelineState, setFailTests, start, tick } from './pipeline';

/** Tick in 0.1 s steps until `done` holds (or a minute passes), recording the belt position on the way. */
function runUntil(state: PipelineState, done: (s: PipelineState) => boolean, belt: number[] = []) {
  let s = state;
  for (let i = 0; i < 600 && !done(s); i++) {
    s = tick(s, 0.1);
    belt.push(beltPosition(s));
  }
  return s;
}

const atApproval = (s: PipelineState) => s.status.approval === 'waiting';
const finished = (s: PipelineState) => !s.running;

describe('CI/CD pipeline simulation', () => {
  it('starts at the code stage', () => {
    const s = start(initialPipeline());
    expect(s.running).toBe(true);
    expect(s.stage).toBe(0);
    expect(s.status.code).toBe('running');
    expect(s.result).toBe('none');
    expect(s.log[0]).toContain('git push');
  });

  it('waits at approval until a person approves', () => {
    const waiting = runUntil(start(initialPipeline()), atApproval);
    expect(waiting.stage).toBe(3);
    expect(waiting.running).toBe(true);
    expect(waiting.status).toMatchObject({ code: 'passed', build: 'passed', test: 'passed', approval: 'waiting', deploy: 'idle' });
    let later = waiting;
    for (let i = 0; i < 50; i++) later = tick(later, 0.1);
    expect(later).toBe(waiting);
  });

  it('deploys after approval and turns every stage green', () => {
    const approved = approve(runUntil(start(initialPipeline()), atApproval));
    expect(approved.status.approval).toBe('passed');
    expect(approved.status.deploy).toBe('running');
    const done = runUntil(approved, finished);
    expect(done.result).toBe('deployed');
    expect(Object.values(done.status).every((v) => v === 'passed')).toBe(true);
  });

  it('stops the line when a test fails', () => {
    const done = runUntil(start(setFailTests(initialPipeline(), true)), finished);
    expect(done.result).toBe('failed');
    expect(done.status).toMatchObject({ code: 'passed', build: 'passed', test: 'failed', approval: 'skipped', deploy: 'skipped' });
  });

  it('ignores approval unless the pipeline is waiting for it', () => {
    const s = start(initialPipeline());
    expect(approve(s)).toBe(s);
    expect(approve(initialPipeline())).toEqual(initialPipeline());
  });

  it('starts a fresh run but keeps the failing-test switch', () => {
    const failed = runUntil(start(setFailTests(initialPipeline(), true)), finished);
    const again = start(failed);
    expect(again.failTests).toBe(true);
    expect(again.result).toBe('none');
    expect(again.status).toMatchObject({ code: 'running', build: 'idle', test: 'idle', approval: 'idle', deploy: 'idle' });
    expect(again.log).toHaveLength(1);
  });

  it('moves the package forward along the belt and never back', () => {
    const belt: number[] = [];
    const s0 = start(initialPipeline());
    expect(beltPosition(initialPipeline())).toBe(0);
    expect(beltPosition(s0)).toBe(0);
    const waiting = runUntil(s0, atApproval, belt);
    expect(beltPosition(waiting)).toBeCloseTo(0.75);
    const done = runUntil(approve(waiting), finished, belt);
    expect(beltPosition(done)).toBe(1);
    for (let i = 1; i < belt.length; i++) expect(belt[i]).toBeGreaterThanOrEqual(belt[i - 1]);
  });
});
