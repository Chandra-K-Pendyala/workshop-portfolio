/**
 * A small, honest Kubernetes simulation: a Deployment with a desired replica count, a
 * ReplicaSet-style controller that creates and removes pods, a scheduler that picks the node with
 * the fewest pods, readiness before traffic, and self-healing when a pod dies.
 * It runs entirely in the browser; nothing talks to a real cluster.
 */

export type PodPhase = 'pending' | 'creating' | 'running' | 'ready' | 'terminating';

export interface Pod {
  id: string;
  node: number;
  slot: number;
  phase: PodPhase;
  /** Seconds spent in the current phase. */
  age: number;
}

export interface K8sState {
  deployed: boolean;
  desired: number;
  pods: Pod[];
  events: string[];
  nextId: number;
}

export const NODES = 3;
export const SLOTS = 3;
export const MAX_REPLICAS = NODES * SLOTS - 2;

/** Seconds each phase lasts before the next (ready and terminating are handled separately). */
export const PHASE_TIME: Record<Exclude<PodPhase, 'ready'>, number> = {
  pending: 0.6,
  creating: 1.1,
  running: 0.8,
  terminating: 0.9,
};

const NEXT: Partial<Record<PodPhase, PodPhase>> = { pending: 'creating', creating: 'running', running: 'ready' };

export function initialK8s(): K8sState {
  return { deployed: false, desired: 0, pods: [], events: ['Cluster ready: 3 worker nodes, no workloads yet.'], nextId: 1 };
}

const podName = (n: number) => `web-${(0x7d9c0 + n * 2917).toString(16).slice(-5)}`;

function log(s: K8sState, line: string): K8sState {
  return { ...s, events: [...s.events, line].slice(-8) };
}

/** The node with the fewest live pods that still has a free slot (ties go to the lowest index). */
export function schedule(pods: Pod[]): { node: number; slot: number } | null {
  let best: { node: number; slot: number; load: number } | null = null;
  for (let node = 0; node < NODES; node++) {
    const used = pods.filter((p) => p.node === node);
    if (used.length >= SLOTS) continue;
    const slot = [0, 1, 2].find((s) => !used.some((p) => p.slot === s));
    if (slot === undefined) continue;
    if (!best || used.length < best.load) best = { node, slot, load: used.length };
  }
  return best ? { node: best.node, slot: best.slot } : null;
}

/** The ReplicaSet controller: make the number of live pods match the desired count. */
export function reconcile(s: K8sState): K8sState {
  if (!s.deployed) return s;
  let state = s;
  const live = state.pods.filter((p) => p.phase !== 'terminating');
  if (live.length < state.desired) {
    for (let i = live.length; i < state.desired; i++) {
      const place = schedule(state.pods);
      if (!place) break;
      const pod: Pod = { id: podName(state.nextId), ...place, phase: 'pending', age: 0 };
      state = log({ ...state, pods: [...state.pods, pod], nextId: state.nextId + 1 }, `ReplicaSet created ${pod.id}; scheduled on node-${place.node + 1}.`);
    }
  } else if (live.length > state.desired) {
    const surplus = live.length - state.desired;
    // Remove the newest pods first, the way a scale-down usually goes.
    const victims = [...live].sort((a, b) => b.id.localeCompare(a.id)).slice(0, surplus).map((p) => p.id);
    state = {
      ...state,
      pods: state.pods.map((p) => (victims.includes(p.id) ? { ...p, phase: 'terminating', age: 0 } : p)),
    };
    state = log(state, `Scaled down: terminating ${victims.join(', ')}.`);
  }
  return state;
}

/** Advance time: pods move through their phases, terminated pods disappear, the controller reacts. */
export function tick(s: K8sState, dt: number): K8sState {
  if (!s.pods.length && !s.deployed) return s;
  let state = s;
  const pods: Pod[] = [];
  const events: string[] = [];
  for (const p of state.pods) {
    const age = p.age + dt;
    if (p.phase === 'ready') {
      pods.push({ ...p, age });
    } else if (p.phase === 'terminating') {
      if (age < PHASE_TIME.terminating) pods.push({ ...p, age });
      else events.push(`${p.id} terminated.`);
    } else if (age >= PHASE_TIME[p.phase]) {
      const next = NEXT[p.phase]!;
      pods.push({ ...p, phase: next, age: 0 });
      if (next === 'ready') events.push(`${p.id} passed its readiness probe; the Service now sends it traffic.`);
    } else {
      pods.push({ ...p, age });
    }
  }
  state = { ...state, pods };
  for (const e of events) state = log(state, e);
  return reconcile(state);
}

export function deploy(s: K8sState, replicas = 3): K8sState {
  const state = log({ ...s, deployed: true, desired: replicas }, `kubectl apply -f deployment.yaml (replicas: ${replicas})`);
  return reconcile(state);
}

export function scale(s: K8sState, replicas: number): K8sState {
  if (!s.deployed) return s;
  const desired = Math.max(1, Math.min(MAX_REPLICAS, replicas));
  if (desired === s.desired) return s;
  return reconcile(log({ ...s, desired }, `kubectl scale deployment web --replicas=${desired}`));
}

/** A pod crashes. The controller notices the gap on the next reconcile and starts a replacement. */
export function kill(s: K8sState, podId?: string): K8sState {
  const candidates = s.pods.filter((p) => p.phase === 'ready');
  const victim = podId ? s.pods.find((p) => p.id === podId) : candidates[Math.floor(candidates.length / 2)];
  if (!victim || victim.phase === 'terminating') return s;
  const state = log(
    { ...s, pods: s.pods.map((p) => (p.id === victim.id ? { ...p, phase: 'terminating', age: 0 } : p)) },
    `${victim.id} crashed (simulated failure).`,
  );
  return reconcile(state);
}

export function readyCount(s: K8sState) {
  return s.pods.filter((p) => p.phase === 'ready').length;
}
