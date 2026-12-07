import { describe, expect, it } from 'vitest';
import { deploy, initialK8s, type K8sState, kill, MAX_REPLICAS, NODES, PHASE_TIME, type Pod, readyCount, scale, schedule, SLOTS, tick } from './k8s';

/** Advance the simulation in 0.1 s steps, the way the page drives it. */
function advance(state: K8sState, seconds: number) {
  let s = state;
  for (let i = 0; i < Math.ceil(seconds / 0.1); i++) s = tick(s, 0.1);
  return s;
}

const live = (s: K8sState) => s.pods.filter((p) => p.phase !== 'terminating');

describe('Kubernetes simulation', () => {
  it('starts with nothing deployed', () => {
    const s = initialK8s();
    expect(s.deployed).toBe(false);
    expect(s.desired).toBe(0);
    expect(s.pods).toHaveLength(0);
  });

  it('deploys three pending pods, one on each node', () => {
    const s = deploy(initialK8s(), 3);
    expect(s.deployed).toBe(true);
    expect(s.desired).toBe(3);
    expect(s.pods.map((p) => p.node).sort()).toEqual([0, 1, 2]);
    expect(s.pods.every((p) => p.phase === 'pending')).toBe(true);
    expect(s.events.some((e) => e.includes('replicas: 3'))).toBe(true);
  });

  it('brings every pod to ready', () => {
    const s = advance(deploy(initialK8s(), 3), 4);
    expect(s.pods.every((p) => p.phase === 'ready')).toBe(true);
    expect(readyCount(s)).toBe(3);
  });

  it('scales up onto the least-loaded nodes', () => {
    const s = advance(scale(advance(deploy(initialK8s(), 3), 4), 5), 4);
    expect(s.pods).toHaveLength(5);
    expect(readyCount(s)).toBe(5);
    for (let node = 0; node < NODES; node++) expect(s.pods.filter((p) => p.node === node).length).toBeLessThanOrEqual(2);
  });

  it('clamps the replica count and ignores scaling before a deploy', () => {
    const empty = initialK8s();
    expect(scale(empty, 4)).toBe(empty);
    const s = deploy(initialK8s(), 3);
    expect(scale(s, 0).desired).toBe(1);
    expect(scale(s, MAX_REPLICAS + 5).desired).toBe(MAX_REPLICAS);
  });

  it('scales down by terminating the surplus pods, which then disappear', () => {
    const five = advance(scale(deploy(initialK8s(), 3), 5), 4);
    const down = scale(five, 2);
    expect(down.pods.filter((p) => p.phase === 'terminating')).toHaveLength(3);
    const after = advance(down, PHASE_TIME.terminating + 0.3);
    expect(after.pods).toHaveLength(2);
    expect(readyCount(after)).toBe(2);
  });

  it('replaces a crashed pod at once and heals back to the desired count', () => {
    const ready = advance(deploy(initialK8s(), 3), 4);
    const killed = kill(ready);
    const victims = killed.pods.filter((p) => p.phase === 'terminating');
    expect(victims).toHaveLength(1);
    expect(ready.pods.find((p) => p.id === victims[0].id)?.phase).toBe('ready');
    // The controller notices the gap straight away and starts a replacement.
    expect(live(killed)).toHaveLength(3);
    expect(live(killed).filter((p) => p.phase === 'pending')).toHaveLength(1);
    const healed = advance(killed, 4);
    expect(healed.pods).toHaveLength(3);
    expect(readyCount(healed)).toBe(3);
  });

  it('kills a named pod and ignores one that is already terminating', () => {
    const ready = advance(deploy(initialK8s(), 3), 4);
    const id = ready.pods[0].id;
    const killed = kill(ready, id);
    expect(killed.pods.find((p) => p.id === id)?.phase).toBe('terminating');
    expect(kill(killed, id)).toBe(killed);
  });

  it('cannot schedule when every slot is taken', () => {
    const full: Pod[] = [];
    for (let node = 0; node < NODES; node++) for (let slot = 0; slot < SLOTS; slot++) full.push({ id: `p${node}${slot}`, node, slot, phase: 'ready', age: 0 });
    expect(schedule(full)).toBeNull();
  });

  it('keeps only the last eight events', () => {
    let s = deploy(initialK8s(), 3);
    for (let i = 0; i < 6; i++) s = advance(scale(advance(scale(s, 5), 3), 2), 3);
    expect(s.events.length).toBeLessThanOrEqual(8);
  });
});
