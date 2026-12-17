/**
 * The machine's pose as a pure function of the simulation state: every position, joint angle and
 * light in the 3D scene is derived from (phase, stage, progress), so the model can never drift from
 * the panel. Coordinates are three.js (Y up), in the units of the exported model.
 */
import {
  DURATIONS,
  ROLLBACK_DURATION,
  type Release,
  STAGES,
  type SimState,
  type StageId,
  type StageStatus,
} from '@/sim/model';

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export type Vec3 = [number, number, number];

// ----------------------------------------------------------------------------- layout (from the model)

export const BELT_Y = 0.6;
const BZ = -0.05;
const X = { buildOut: -0.33, test: -0.12, pkg: 0.62, end: 1.3 };
/** Where the build module swallows and returns items. */
const TUNNEL = { hideFrom: -1.5, hiddenAt: -1.25, exitInside: -0.78 };
/** Three queued commits at the start of the belt (scaled down a little so all three stay in view). */
export const QUEUE_X = [-2.27, -2.02, -1.77];
export const CUBE_SCALE = 0.85;
export const SLOTS = { live: [2.32, 0.312, 0.5] as Vec3, prev: [2.32, 0.312, -0.1] as Vec3, hist: [2.32, 0.932, -0.68] as Vec3 };
const ROBOT_BASE = { x: 1.78, z: -0.78 };
export const SHOULDER: Vec3 = [1.78, 0.65, -0.78];
export const ARM = { upper: 0.8, fore: 0.72, wristToGrip: 0.48 };
/** Press offsets above its modelled position (raised clears a container; down seals a package). */
export const PRESS = { up: 0.12, down: 0.045 };
export const GRIP = { open: 0.23, closed: 0.18 };

// ----------------------------------------------------------------------------- robot

/** A gripper target in cylindrical coordinates around the robot base: yaw (deg), reach, wrist height. */
interface ArmTarget {
  yaw: number;
  r: number;
  y: number;
}

function cyl(x: number, y: number, z: number, lift = ARM.wristToGrip): ArmTarget {
  const dx = x - ROBOT_BASE.x;
  const dz = z - ROBOT_BASE.z;
  return { yaw: (Math.atan2(-dz, dx) * 180) / Math.PI, r: Math.hypot(dx, dz), y: y + lift };
}

const A = {
  home: { ...cyl(X.end, BELT_Y, BZ), r: 0.78, y: 1.58 },
  pickAbove: { ...cyl(X.end, BELT_Y, BZ), y: BELT_Y + ARM.wristToGrip + 0.2 },
  pick: cyl(X.end, BELT_Y, BZ),
  // high enough that a carried container clears the ones parked in the other bays
  liveAbove: { ...cyl(SLOTS.live[0], SLOTS.live[1], SLOTS.live[2]), y: SLOTS.live[1] + ARM.wristToGrip + 0.42 },
  live: cyl(SLOTS.live[0], SLOTS.live[1], SLOTS.live[2]),
};

function mixTarget(a: ArmTarget, b: ArmTarget, t: number): ArmTarget {
  const k = ease(t);
  return { yaw: lerp(a.yaw, b.yaw, k), r: lerp(a.r, b.r, k), y: lerp(a.y, b.y, k) };
}

/** Piecewise path through keyframes [time, target]. */
function armPath(t: number, keys: [number, ArmTarget][]): ArmTarget {
  if (t <= keys[0][0]) return keys[0][1];
  for (let i = 1; i < keys.length; i++) {
    if (t <= keys[i][0]) return mixTarget(keys[i - 1][1], keys[i][1], seg(t, keys[i - 1][0], keys[i][0]));
  }
  return keys[keys.length - 1][1];
}

export interface Joints {
  turret: number;
  shoulder: number;
  elbow: number;
  wrist: number;
  /** Gripper roll that keeps the fingers square to the containers. */
  roll: number;
  grip: number;
}

/**
 * Two-link inverse kinematics in the arm plane (radians). The joints bend about the model's local Z
 * axis (Blender's Y): shoulder 0 = upper arm straight up, elbow 0 = forearm horizontal; the wrist keeps
 * the gripper pointing straight down.
 */
export function solveArm(target: ArmTarget, grip: number): Joints {
  const { upper: L1, fore: L2 } = ARM;
  const r = target.r;
  const h = target.y - SHOULDER[1];
  const d = clamp(Math.hypot(r, h), Math.abs(L1 - L2) + 1e-3, L1 + L2 - 1e-3);
  const base = Math.atan2(h, r);
  const alpha = base + Math.acos(clamp((L1 * L1 + d * d - L2 * L2) / (2 * L1 * d), -1, 1));
  const ux = L1 * Math.cos(alpha);
  const uy = L1 * Math.sin(alpha);
  const beta = Math.atan2(h - uy, r - ux);
  const shoulder = alpha - Math.PI / 2;
  const elbow = beta - shoulder;
  const yaw = (target.yaw * Math.PI) / 180;
  return { turret: yaw, shoulder, elbow, wrist: -beta, roll: -yaw, grip };
}

// ----------------------------------------------------------------------------- pose

export type Led = 'off' | 'idle' | 'run' | 'ok' | 'fail' | 'standby';

export interface ContainerPose {
  version: string;
  pos: Vec3;
  scale: number;
  /** Attached to the gripper: the scene positions it from the gripper's world position. */
  carried?: boolean;
  degraded?: boolean;
}

export interface Pose {
  cubes: { pos: Vec3; scale: number }[];
  pkg: { pos: Vec3; scale: number };
  containers: ContainerPose[];
  arm: Joints;
  press: number;
  /** Test gate: scan beam offset (model units) and brightness 0..1. */
  beam: { y: number; glow: number; tone: Led };
  /** Conveyor belt speed, model units per second (scrolls the belt and spins the rollers). */
  belt: number;
  leds: Record<'build' | 'test' | 'package' | 'deploy' | 'live' | 'previous' | 'health' | 'terminal', Led>;
  /** Build module lights 0..1 while it works. */
  buildGlow: number;
  monitor: { mode: 'idle' | 'checking' | 'healthy' | 'degraded' | 'recovering'; errors: number };
  cloud: 'calm' | 'busy' | 'degraded';
  /** Engineer: typing (0..1) and head turn (radians). */
  engineer: { typing: number; look: number };
  terminal: { lines: string[]; busy: boolean };
  test: { mode: 'idle' | 'running' | 'pass' | 'fail'; done: number; total: number };
}

const statusLed = (s: StageStatus): Led => (s === 'running' ? 'run' : s === 'passed' ? 'ok' : s === 'failed' ? 'fail' : 'off');

function at(x: number): Vec3 {
  return [x, BELT_Y, BZ];
}

/** Position of queued commit `i` after the belt has carried them `travel` units. */
function cube(i: number, travel: number) {
  const x = QUEUE_X[i] + travel;
  const scale = CUBE_SCALE * (1 - seg(x, TUNNEL.hideFrom, TUNNEL.hiddenAt));
  return { pos: at(x), scale };
}

function queued(refill = 1) {
  return QUEUE_X.map((x, i) => ({ pos: at(x - (1 - ease(seg(refill, i * 0.18, i * 0.18 + 0.46))) * 0.25), scale: CUBE_SCALE * ease(seg(refill, i * 0.18, i * 0.18 + 0.46)) }));
}

function slide(from: Vec3, to: Vec3, t: number): Vec3 {
  const k = ease(t);
  return [lerp(from[0], to[0], k), lerp(from[1], to[1], k) + Math.sin(Math.PI * k) * 0.02, lerp(from[2], to[2], k)];
}

const HOME_ARM = (grip = GRIP.closed) => solveArm(A.home, grip);

/**
 * Reduced motion: each stage shows two still poses (its start, then its end) instead of a
 * continuous animation, so nothing glides or swings.
 */
const still = (t: number) => (t < 0.6 ? 0 : 1);

export function poseOf(s: SimState, reducedMotion = false): Pose {
  const env = s.envs[s.env];
  const st = s.stages;
  const pose: Pose = {
    cubes: queued(),
    pkg: { pos: at(X.test), scale: 0 },
    containers: [],
    arm: HOME_ARM(),
    press: PRESS.up,
    beam: { y: 0, glow: 0.15, tone: 'idle' },
    belt: 0,
    leds: {
      build: statusLed(st.build),
      test: statusLed(st.test),
      package: statusLed(st.package),
      deploy: statusLed(st.deploy),
      live: env.health === 'healthy' ? 'ok' : 'fail',
      previous: env.previous ? 'standby' : 'off',
      health: env.health === 'healthy' ? 'ok' : 'fail',
      terminal: 'idle',
    },
    buildGlow: 0,
    monitor: { mode: env.health === 'healthy' ? 'healthy' : 'degraded', errors: env.health === 'healthy' ? 0.02 : 0.6 },
    cloud: env.health === 'healthy' ? 'calm' : 'degraded',
    engineer: { typing: 0, look: 0 },
    terminal: { lines: ['$ git status', 'On branch main', 'nothing to commit'], busy: false },
    test: { mode: 'idle', done: 0, total: 48 },
  };

  const live = (r: Release, extra: Partial<ContainerPose> = {}): ContainerPose => ({ version: r.version, pos: SLOTS.live, scale: 1, ...extra });
  const prev = (r: Release | null, extra: Partial<ContainerPose> = {}): ContainerPose[] => (r ? [{ version: r.version, pos: SLOTS.prev, scale: 1, ...extra }] : []);

  switch (s.phase) {
    case 'idle':
    case 'passed':
    case 'rolled-back':
      pose.containers = [live(env.active), ...prev(env.previous)];
      if (s.phase === 'passed') pose.terminal = { lines: ['$ git push origin main', `✓ ${s.candidate?.version} deployed`, '$ _'], busy: false };
      if (s.phase === 'rolled-back') pose.terminal = { lines: ['$ pipeline rollback', `✓ ${env.active.version} restored`, '$ _'], busy: false };
      if (s.phase === 'passed') pose.test = { mode: 'pass', done: 48, total: 48 };
      return pose;

    case 'test-failed':
      pose.containers = [live(env.active), ...prev(env.previous)];
      pose.pkg = { pos: at(X.test), scale: 1 };
      pose.beam = { y: 0, glow: 0.9, tone: 'fail' };
      pose.test = { mode: 'fail', done: 47, total: 48 };
      pose.terminal = { lines: ['$ git push origin main', '✗ tests failed (1)', '$ _'], busy: false };
      return pose;

    case 'rollout-unhealthy':
      pose.containers = [live(env.active, { degraded: true }), ...prev(env.previous)];
      pose.monitor = { mode: 'degraded', errors: 0.62 };
      pose.test = { mode: 'pass', done: 48, total: 48 };
      pose.terminal = { lines: ['$ git push origin main', '! health check failed', '$ _'], busy: false };
      return pose;

    case 'rolling-back':
      return rollbackPose(s, pose, reducedMotion);

    case 'running':
      return runPose(s, pose, reducedMotion);
  }
}

function runPose(s: SimState, pose: Pose, reducedMotion: boolean): Pose {
  const id: StageId = STAGES[s.stageIndex];
  const raw = clamp(s.stageElapsed / DURATIONS[id], 0, 1);
  const t = reducedMotion ? still(raw) : raw;
  const replaced = s.replaced!;
  const cand = s.candidate!;
  const failing = s.scenario === 'test-failure';
  const unhealthy = s.scenario === 'health-failure';
  pose.engineer = { typing: id === 'commit' ? 1 : 0.35, look: id === 'commit' ? 0 : 0.35 };
  pose.terminal = { lines: ['$ git push origin main', `→ pipeline: ${cand.version}`, `  ${id}…`], busy: true };
  pose.leds.terminal = id === 'commit' ? 'run' : 'idle';
  // Until the deploy stage completes, the live and previous releases are still the ones the run started with.
  const before = (): ContainerPose[] => [
    { version: replaced.active.version, pos: SLOTS.live, scale: 1 },
    ...(replaced.previous ? [{ version: replaced.previous.version, pos: SLOTS.prev, scale: 1 }] : []),
  ];
  pose.containers = before();
  pose.leds.live = 'ok';
  pose.leds.health = 'ok';
  pose.monitor = { mode: 'healthy', errors: 0.02 };
  pose.cloud = 'busy';

  // Belt travel for the queued commits during commit (0.5) and the first part of build (0.75).
  const travel = id === 'commit' ? ease(t) * 0.5 : id === 'build' ? 0.5 + ease(seg(t, 0, 0.55)) * 0.78 : 2;

  switch (id) {
    case 'commit': {
      pose.cubes = QUEUE_X.map((_, i) => cube(i, travel));
      pose.belt = 0.6;
      return pose;
    }
    case 'build': {
      pose.cubes = QUEUE_X.map((_, i) => cube(i, travel));
      pose.buildGlow = 0.35 + 0.65 * Math.sin(Math.PI * seg(t, 0.05, 0.95));
      const out = seg(t, 0.55, 1);
      pose.pkg = { pos: at(lerp(TUNNEL.exitInside, X.buildOut, ease(out))), scale: t >= 0.55 ? 1 : 0 };
      pose.belt = 0.6;
      return pose;
    }
    case 'test': {
      pose.cubes = queued(seg(t, 0.25, 1));
      const move = seg(t, 0, 0.22);
      pose.pkg = { pos: at(lerp(X.buildOut, X.test, ease(move))), scale: 1 };
      const scan = seg(t, 0.22, 0.86);
      pose.beam = { y: -0.13 * Math.sin(Math.PI * scan * 2) ** 2, glow: scan > 0 && scan < 1 ? 1 : 0.4, tone: 'run' };
      pose.test = { mode: 'running', done: Math.round(scan * (failing ? 47 : 48)), total: 48 };
      pose.belt = move < 1 ? 0.6 : 0;
      if (failing && scan >= 1) pose.beam.tone = 'fail';
      return pose;
    }
    case 'package': {
      const move = seg(t, 0, 0.32);
      const press = seg(t, 0.32, 0.5);
      const lift = seg(t, 0.5, 0.68);
      const out = seg(t, 0.68, 1);
      pose.test = { mode: 'pass', done: 48, total: 48 };
      pose.beam = { y: 0, glow: 0.5, tone: 'ok' };
      pose.press = t < 0.5 ? lerp(PRESS.up, PRESS.down, ease(press)) : lerp(PRESS.down, PRESS.up, ease(lift));
      if (t < 0.5) pose.pkg = { pos: at(lerp(X.test, X.pkg, ease(move))), scale: 1 };
      else pose.containers.push({ version: cand.version, pos: at(lerp(X.pkg, X.end, ease(out))), scale: 1 });
      pose.belt = move < 1 || (out > 0 && out < 1) ? 0.6 : 0;
      return pose;
    }
    case 'deploy': {
      pose.test = { mode: 'pass', done: 48, total: 48 };
      const keys: [number, ArmTarget][] = [
        [0, A.home],
        [0.16, A.pickAbove],
        [0.26, A.pick],
        [0.36, A.pick],
        [0.5, A.pickAbove],
        [0.78, A.liveAbove],
        [0.88, A.live],
        [0.94, A.live],
        [1, A.liveAbove],
      ];
      const target = armPath(t, keys);
      const grip = t < 0.28 ? GRIP.open : t < 0.33 ? lerp(GRIP.open, GRIP.closed, seg(t, 0.28, 0.33)) : t < 0.9 ? GRIP.closed : lerp(GRIP.closed, GRIP.open, seg(t, 0.9, 0.94));
      pose.arm = solveArm(target, grip);
      const carried = t >= 0.33 && t < 0.9;
      const placed = t >= 0.9;
      // The previous release is archived, the live one steps aside, the new one is placed.
      const out: ContainerPose[] = [];
      if (replaced.previous) {
        const k = seg(t, 0.04, 0.4);
        out.push({ version: replaced.previous.version, pos: slide(SLOTS.prev, [SLOTS.hist[0], SLOTS.prev[1], SLOTS.hist[2] + 0.05], k), scale: 1 - ease(seg(t, 0.25, 0.42)) });
      }
      out.push({ version: replaced.active.version, pos: slide(SLOTS.live, SLOTS.prev, seg(t, 0.42, 0.66)), scale: 1 });
      out.push({ version: cand.version, pos: placed ? SLOTS.live : at(X.end), scale: 1, carried });
      pose.containers = out.filter((c) => c.scale > 0.001);
      pose.leds.live = placed ? 'run' : 'off';
      pose.leds.previous = t > 0.66 ? 'standby' : 'off';
      return pose;
    }
    case 'monitor': {
      pose.test = { mode: 'pass', done: 48, total: 48 };
      pose.arm = solveArm(mixTarget(A.liveAbove, A.home, seg(t, 0, 0.35)), GRIP.closed);
      pose.containers = [
        { version: cand.version, pos: SLOTS.live, scale: 1 },
        { version: replaced.active.version, pos: SLOTS.prev, scale: 1 },
      ];
      const errors = unhealthy ? 0.02 + 0.6 * ease(seg(t, 0.35, 0.95)) : 0.02;
      pose.monitor = { mode: 'checking', errors };
      pose.leds.health = 'run';
      pose.leds.live = unhealthy && t > 0.6 ? 'fail' : 'run';
      pose.leds.previous = 'standby';
      return pose;
    }
  }
}

function rollbackPose(s: SimState, pose: Pose, reducedMotion: boolean): Pose {
  const rb = s.rollback!;
  const env = s.envs[s.env];
  const raw = clamp(rb.elapsed / ROLLBACK_DURATION, 0, 1);
  const t = reducedMotion ? still(raw) : raw;
  // During the rollback the env still lists the bad release as active; the one after "previous"
  // (history[0]) comes back to the previous bay at the end.
  const back = env.history[0] ?? null;
  const keys: [number, ArmTarget][] = [
    [0, A.home],
    [0.14, A.liveAbove],
    [0.24, A.live],
    [0.3, A.live],
    [0.4, A.liveAbove],
    [0.6, A.pickAbove],
    [0.68, A.pick],
    [0.72, A.pick],
    [0.9, A.home],
  ];
  const grip = t < 0.25 ? GRIP.open : t < 0.3 ? lerp(GRIP.open, GRIP.closed, seg(t, 0.25, 0.3)) : t < 0.68 ? GRIP.closed : lerp(GRIP.closed, GRIP.open, seg(t, 0.68, 0.72));
  pose.arm = solveArm(armPath(t, keys), grip);
  const carried = t >= 0.3 && t < 0.69;
  const returned = t >= 0.69;
  const out: ContainerPose[] = [];
  // The bad release goes back to the belt and is withdrawn.
  const gone = seg(t, 0.74, 1);
  out.push({
    version: rb.from.version,
    pos: returned ? at(lerp(X.end, X.end - 0.35, ease(gone))) : SLOTS.live,
    scale: 1 - ease(seg(t, 0.8, 1)),
    carried,
    degraded: !rb.voluntary,
  });
  // The last stable release moves back into the live bay.
  out.push({ version: rb.to.version, pos: slide(SLOTS.prev, SLOTS.live, seg(t, 0.42, 0.64)), scale: 1 });
  // The one before it returns from the archive to the previous bay.
  if (back) {
    const k = seg(t, 0.62, 0.86);
    out.push({ version: back.version, pos: slide([SLOTS.hist[0], SLOTS.prev[1], SLOTS.hist[2] + 0.05], SLOTS.prev, k), scale: ease(seg(t, 0.62, 0.8)) });
  }
  pose.containers = out.filter((c) => c.scale > 0.001);
  pose.leds.live = t < 0.64 ? 'run' : 'ok';
  pose.leds.health = t < 0.88 ? 'run' : 'ok';
  pose.leds.previous = back && t > 0.86 ? 'standby' : 'off';
  pose.monitor = { mode: t < 0.88 ? 'recovering' : 'healthy', errors: lerp(rb.voluntary ? 0.02 : 0.62, 0.02, ease(seg(t, 0.45, 0.9))) };
  pose.cloud = t < 0.88 ? 'busy' : 'calm';
  pose.test = { mode: 'pass', done: 48, total: 48 };
  pose.terminal = { lines: ['$ pipeline rollback', `→ restoring ${rb.to.version}`, '  …'], busy: true };
  pose.engineer = { typing: 0.5, look: 0.4 };
  return pose;
}
