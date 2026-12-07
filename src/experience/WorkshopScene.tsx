import { useProgress } from '@react-three/drei';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { useWorkshop } from '@/store/workshop';
import { Backdrop, GroundShadow } from './Backdrop';
import { CameraController } from './CameraController';
import { Journey, JourneyStars } from './journey/Journey';
import { NetworkPulses } from './model/NetworkPulses';
import { SimDriver } from './model/SimDriver';
import { WorkshopModel, workshopParts } from './model/WorkshopModel';
import { quality } from './quality';
import { ProjectLabels, StationLabels } from './StationLabels';

/** Marks the room ready once the model has rendered a few frames (the journey waits for it). */
function ReadySignal() {
  const frames = useRef(0);
  const gl = useThree((s) => s.gl);
  const get = useThree((s) => s.get);
  useEffect(() => {
    if (!quality.debug) return;
    const ctx = gl.getContext();
    const ext = ctx.getExtension('WEBGL_debug_renderer_info');
    (window as unknown as { __workshop: unknown }).__workshop = {
      get phase() {
        return useWorkshop.getState().phase;
      },
      skipJourney: () => useWorkshop.getState().skipJourney(),
      get journeyStep() {
        return useWorkshop.getState().journeyStep;
      },
      get focused() {
        return useWorkshop.getState().focused;
      },
      focus: (id: Parameters<ReturnType<typeof useWorkshop.getState>['focus']>[0]) => useWorkshop.getState().focus(id),
      explore: () => useWorkshop.getState().setExploring(true),
      renderer: ext ? ctx.getParameter(ext.UNMASKED_RENDERER_WEBGL) : 'unknown',
      info: () => ({ calls: gl.info.render.calls, triangles: gl.info.render.triangles, textures: gl.info.memory.textures }),
      // For scripts/interactions.mjs: where a world point or a named object appears on screen, in CSS pixels.
      project: (x: number, y: number, z: number) => {
        const { camera, size } = get();
        const v = new THREE.Vector3(x, y, z).project(camera);
        return { x: ((v.x + 1) / 2) * size.width, y: ((1 - v.y) / 2) * size.height };
      },
      objectCenter: (name: string) => {
        const o = get().scene.getObjectByName(name);
        if (!o) return null;
        const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
        return [c.x, c.y, c.z];
      },
      objectBox: (name: string) => {
        const o = get().scene.getObjectByName(name);
        if (!o) return null;
        const b = new THREE.Box3().setFromObject(o);
        return { min: b.min.toArray(), max: b.max.toArray() };
      },
      state: () => {
        const s = useWorkshop.getState();
        return { toast: s.toast, project: s.project, lampOn: s.lampOn, focused: s.focused };
      },
      // What a click at these CSS pixels would hit first (for checking click targets).
      pick: (px: number, py: number) => {
        const { camera, size, scene } = get();
        const ray = new THREE.Raycaster();
        ray.setFromCamera(new THREE.Vector2((px / size.width) * 2 - 1, -(py / size.height) * 2 + 1), camera);
        const hit = ray.intersectObjects(scene.children, true).find((h) => (h.object as THREE.Mesh).isMesh && h.object.visible);
        return hit ? { name: hit.object.name, mover: hit.object.userData.mover ?? null, point: hit.point.toArray().map((v) => Number(v.toFixed(3))) } : null;
      },
      drawers: () => [...(workshopParts.current?.drawers ?? new Map())].map(([k, d]) => ({ drawer: k, open: d.open, t: Number(d.t.toFixed(2)) })),
      doors: () => [...(workshopParts.current?.doors ?? new Map())].map(([k, h]) => ({ door: k, open: h.open, t: Number(h.t.toFixed(2)), y: Number(h.pivot.rotation.y.toFixed(2)) })),
    };
  }, [gl, get]);
  useFrame(() => {
    frames.current += 1;
    if (frames.current === 4 && !useWorkshop.getState().modelReady) useWorkshop.getState().setModelReady();
  });
  return null;
}

/** Starts the visitor's journey as soon as the scene draws; the room keeps loading meanwhile. */
function JourneyStarter() {
  const frames = useRef(0);
  useFrame(() => {
    frames.current += 1;
    const s = useWorkshop.getState();
    if (frames.current === 2 && s.wantsJourney && s.phase === 'loading') s.startJourney();
  });
  return null;
}

/** A gentle bloom so lamps, LEDs and screens glow softly; everything else is baked and unlit. */
function Bloom() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  const camera = useThree((s) => s.camera);
  const size = useThree((s) => s.size);
  const dpr = useThree((s) => s.viewport.dpr);
  const composer = useMemo(() => {
    const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: quality.low ? 0 : 4 });
    const c = new EffectComposer(gl, target);
    c.addPass(new RenderPass(scene, camera));
    // The night room: screens, LEDs and lamps glow; the baked surfaces stay below the threshold.
    c.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.45, 0.4, 0.8));
    c.addPass(new OutputPass());
    return c;
  }, [gl, scene, camera]);
  // The journey is light and glow, filmic; the room is baked, shown exactly as Blender rendered it.
  const phase = useWorkshop((s) => s.phase);
  const step = useWorkshop((s) => s.journeyStep);
  useEffect(() => {
    const bloom = composer.passes[1] as UnrealBloomPass;
    // The room's own look takes over as soon as the tunnel opens onto it (caption 3).
    const journey = phase === 'journey' && step < 3;
    bloom.strength = journey ? 0.6 : 0.45;
    bloom.radius = journey ? 0.5 : 0.4;
    bloom.threshold = journey ? 0.3 : 0.8;
    gl.toneMapping = journey ? THREE.ACESFilmicToneMapping : THREE.NoToneMapping;
  }, [composer, gl, phase, step]);
  useEffect(() => {
    composer.setPixelRatio(dpr);
    composer.setSize(size.width, size.height);
  }, [composer, size, dpr]);
  useEffect(() => () => composer.dispose(), [composer]);
  useFrame(() => composer.render(), 1);
  return null;
}

/** Feeds the loading screen, which lives outside this lazily loaded chunk. */
function ProgressReporter() {
  const { progress, active } = useProgress();
  useEffect(() => {
    useWorkshop.getState().setLoadProgress(active ? progress * 0.95 : progress);
  }, [progress, active]);
  return null;
}

export default function WorkshopScene() {
  const phase = useWorkshop((s) => s.phase);
  return (
    <>
      <ProgressReporter />
      <Canvas
        flat
        style={{ filter: 'saturate(1.08) contrast(1.04)' }}
        dpr={[1, Math.min(quality.maxDpr, quality.low ? 1.5 : 2)]}
        gl={{ antialias: true, powerPreference: 'high-performance' }}
        camera={{ fov: 24, near: 0.5, far: 160, position: [24, 20, 24] }}
      >
        <Backdrop />
        <GroundShadow />
        <JourneyStarter />
        <JourneyStars />
        <Journey />
        {/* The orbit controls take over once the request has arrived. */}
        {phase === 'ready' && <CameraController />}
        <Suspense fallback={null}>
          <WorkshopModel />
          <SimDriver />
          <NetworkPulses />
          <ReadySignal />
        </Suspense>
        <StationLabels />
        <ProjectLabels />
        {quality.ao && <Bloom />}
      </Canvas>
    </>
  );
}
