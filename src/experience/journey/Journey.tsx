import { Html } from '@react-three/drei';
import { useFrame, useThree } from '@react-three/fiber';
import { type ReactNode, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useWorkshop } from '@/store/workshop';
import { fitFactor } from '../CameraController';
import { HOME_VIEW, viewPosition } from '../stations/registry';
import { pulseBus } from '../model/pulseBus';
import { Network, Stars, Tunnel, YouNode } from './effects';
import { APPROACH_START, diveCurve, JOURNEY_MATRIX, LADDER_TO_CORE, LOCAL_ROUTE, ROOM_TARGET, T_EXIT, T_MOUTH, T_YOU, toWorld, YOU } from './route';
import { Spark, type SparkHandle } from './Spark';

/** Seconds into the journey when each part ends. */
const T = { hold: 2.4, mouth: 3.6, exit: 6.6, anchor: 7.4, dive: 9.5, core: 10.2, end: 10.8 };

const lerp = THREE.MathUtils.lerp;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const easeIn = (v: number) => v * v;
const easeOut = (v: number) => 1 - (1 - v) * (1 - v);
const easeInOut = (v: number) => (v < 0.5 ? 2 * v * v : 1 - Math.pow(-2 * v + 2, 2) / 2);
const smooth = (v: number) => v * v * (3 - 2 * v);

/** The journey's own space, placed so its tunnel opens toward the room. */
export function JourneySpace({ children }: { children: ReactNode }) {
  return (
    <group matrixAutoUpdate={false} matrix={JOURNEY_MATRIX}>
      {children}
    </group>
  );
}

/** A faint starfield around the whole scene, left over from the journey through the internet. */
export function JourneyStars() {
  return (
    <JourneySpace>
      <Stars />
    </JourneySpace>
  );
}

export function Journey() {
  const phase = useWorkshop((s) => s.phase);
  return phase === 'journey' ? <JourneyRun /> : null;
}

function JourneyRun() {
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  // Arrive where the explorable view will start, fitted to this screen's shape.
  const homePos = useMemo(() => {
    const aspect = size.width / Math.max(1, size.height);
    const d = HOME_VIEW.distance * fitFactor(aspect) * (aspect >= 1.15 ? 1 : 0.95);
    return new THREE.Vector3(...viewPosition(HOME_VIEW.target, HOME_VIEW.azimuth, HOME_VIEW.polar, d));
  }, [size.width, size.height]);
  // Journey time advances by at most 50 ms a frame, so a slow first frame (shader compilation)
  // slows the flight down instead of skipping the opening.
  const elapsed = useRef(0);
  const surge = useRef(0);
  const launchedAt = useRef<number | null>(null);
  const finished = useRef(false);
  const flashed = useRef(false);
  const step = useRef(-1);
  const spark = useRef<SparkHandle>({ pos: toWorld(YOU), size: 1 });
  const v = useMemo(() => ({ a: new THREE.Vector3(), b: new THREE.Vector3(), look: new THREE.Vector3(), you: toWorld(YOU) }), []);
  const dive = useMemo(() => diveCurve(toWorld(LOCAL_ROUTE.getPointAt(Math.min(1, T_EXIT + 0.035)))), []);

  // A wide lens for the flight; it narrows to the diorama's tight lens while the camera dollies in.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    return () => {
      cam.fov = 24;
      cam.near = 0.5;
      cam.updateProjectionMatrix();
    };
  }, [camera]);

  useFrame((state, dt) => {
    const store = useWorkshop.getState();
    // The room must be loaded before the camera arrives: wait at the tunnel exit if it is not.
    const next = elapsed.current + Math.min(dt, 0.05);
    elapsed.current = next > T.anchor && !store.modelReady ? T.anchor : next;
    const t = elapsed.current;
    if (import.meta.env.DEV) (window as unknown as { __journeyTime?: number }).__journeyTime = t;

    // Camera: along the route, then a dolly-in to the home view.
    let lt = 1;
    if (t < T.hold) lt = lerp(0, T_YOU * 0.5, easeOut(t / T.hold));
    else if (t < T.mouth) lt = lerp(T_YOU * 0.5, T_MOUTH, easeIn((t - T.hold) / (T.mouth - T.hold)));
    else if (t < T.exit) lt = lerp(T_MOUTH, T_EXIT, (t - T.mouth) / (T.exit - T.mouth));
    else if (t < T.anchor) lt = lerp(T_EXIT, 1, easeOut((t - T.exit) / (T.anchor - T.exit)));
    if (t < T.anchor) {
      toWorld(LOCAL_ROUTE.getPointAt(lt, v.a), camera.position);
      toWorld(LOCAL_ROUTE.getPointAt(Math.min(1, lt + 0.02), v.b), v.look);
      v.look.lerp(v.you, 1 - THREE.MathUtils.smoothstep(lt, 0, T_YOU * 0.95));
    } else {
      const u = smooth(clamp01((t - T.anchor) / (T.end - T.anchor)));
      camera.position.copy(APPROACH_START).lerp(homePos, u);
      v.look.copy(APPROACH_START).lerp(ROOM_TARGET, 1);
    }
    camera.lookAt(v.look);
    const cam = camera as THREE.PerspectiveCamera;
    const fov = t < T.anchor ? 52 : lerp(52, 24, smooth(clamp01((t - T.anchor) / (T.end - T.anchor))));
    const near = t < T.anchor ? 0.08 : 0.5;
    if (Math.abs(cam.fov - fov) > 0.001 || cam.near !== near) {
      cam.fov = fov;
      cam.near = near;
      cam.updateProjectionMatrix();
    }

    // The packet: waits at the visitor's browser, leads the camera through the tunnel, then dives
    // into the ladder over the racks and runs along the cables into the homelab rack.
    const s = spark.current;
    if (t < T.exit) {
      const pt = Math.max(T_YOU, lt + 0.035);
      toWorld(LOCAL_ROUTE.getPointAt(Math.min(1, pt), v.a), s.pos);
      if (pt <= T_YOU + 0.001) s.pos.y += Math.sin(state.clock.elapsedTime * 2) * 0.03;
      if (pt > T_YOU + 0.001 && launchedAt.current === null) launchedAt.current = state.clock.elapsedTime;
      s.size = 1;
    } else if (t < T.dive) {
      dive.getPointAt(easeInOut((t - T.exit) / (T.dive - T.exit)), s.pos);
      s.size = lerp(1, 0.55, clamp01((t - T.exit) / (T.dive - T.exit)));
    } else if (t < T.core) {
      LADDER_TO_CORE.getPointAt(clamp01((t - T.dive) / (T.core - T.dive)), s.pos);
      s.size = 0.5;
    } else {
      s.size = 0;
      if (!flashed.current) {
        flashed.current = true;
        pulseBus.flash(s.pos.clone());
      }
    }
    surge.current = launchedAt.current === null ? 0 : Math.min(1.2, (state.clock.elapsedTime - launchedAt.current) / 1.6);

    // Captions follow the packet.
    const caption = t < 2.6 ? 0 : t < 3.8 ? 1 : t < 6.8 ? 2 : !store.modelReady ? 4 : 3;
    if (caption !== step.current) {
      step.current = caption;
      store.setJourneyStep(caption);
    }

    if (t >= T.end && !finished.current) {
      finished.current = true;
      store.finishJourney();
    }
  });

  return (
    <>
      <JourneySpace>
        <Network surge={surge} />
        <YouNode />
        <Tunnel />
        <Html position={[0.78, 0.3, 0]} center={false} zIndexRange={[5, 0]}>
          <div className="pointer-events-none whitespace-nowrap rounded-full border border-[#4fd1c5]/40 bg-[#05060b]/70 px-2.5 py-1 font-mono text-[11px] tracking-wide text-[#bdf3ec]">
            your browser
          </div>
        </Html>
      </JourneySpace>
      <Spark handle={spark} />
    </>
  );
}
