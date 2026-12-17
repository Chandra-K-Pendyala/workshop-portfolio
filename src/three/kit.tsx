import { ContactShadows } from '@react-three/drei';
import { Canvas, useLoader, useThree } from '@react-three/fiber';
import { type ReactNode, type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import type { StageApi } from '@/scene/SceneStage';

export const DEG = Math.PI / 180;
export const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
/** 0..1 progress of `t` through [a, b]. */
export const seg = (t: number, a: number, b: number) => clamp((t - a) / (b - a), 0, 1);
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
export const smooth = (t: number) => t * t * (3 - 2 * t);

export const modelUrl = (name: string) => `/models/rbd/${name}.glb?v=${__MODEL_VERSION__}`;

/** Plain GLTFLoader: the models use no Draco or meshopt, so no decoder (and no WebAssembly) is needed. */
export function useModel(name: string) {
  return useLoader(GLTFLoader, modelUrl(name));
}

/**
 * Clones a loaded scene for one mount: the node tree and every material are copied (so this mount
 * can recolour them), the geometry stays shared with the loader cache.
 */
export function useSceneClone(source: THREE.Object3D, quality: 'high' | 'low') {
  const clone = useMemo(() => {
    const root = source.clone(true);
    const cache = new Map<THREE.Material, THREE.Material>();
    root.traverse((o) => {
      const mesh = o as THREE.Mesh;
      if (!mesh.isMesh) return;
      const swap = (m: THREE.Material) => {
        let c = cache.get(m);
        if (!c) {
          c = quality === 'low' ? toStandard(m) : m.clone();
          cache.set(m, c);
        }
        return c;
      };
      mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
    });
    for (const m of cache.values()) {
      // Blender's fabric sheen exports as full white, much stronger here than in Cycles.
      const p = m as THREE.MeshPhysicalMaterial;
      if (p.isMeshPhysicalMaterial && p.sheen > 0) p.sheenColor.multiplyScalar(0.22);
    }
    return { root, materials: [...cache.values()] };
  }, [source, quality]);

  useEffect(
    () => () => {
      for (const m of clone.materials) m.dispose();
    },
    [clone],
  );
  return clone.root;
}

/** Lite mode: physical materials (clearcoat, sheen) become standard ones. */
function toStandard(m: THREE.Material) {
  const p = m as THREE.MeshPhysicalMaterial;
  if (!p.isMeshPhysicalMaterial) return m.clone();
  const s = new THREE.MeshStandardMaterial({
    name: p.name,
    color: p.color,
    roughness: p.roughness,
    metalness: p.metalness,
    map: p.map,
    emissive: p.emissive,
    emissiveIntensity: p.emissiveIntensity,
    vertexColors: p.vertexColors,
    transparent: p.transparent,
    opacity: p.opacity,
    side: p.side,
  });
  return s;
}

export function findNode<T extends THREE.Object3D = THREE.Object3D>(root: THREE.Object3D, name: string) {
  const n = root.getObjectByName(name);
  if (!n) throw new Error(`model node not found: ${name}`);
  return n as T;
}

/** Every mesh material under `node`, cloned once so a module can be tinted on its own (hover, selection). */
export function isolateMaterials(node: THREE.Object3D) {
  const out: THREE.MeshStandardMaterial[] = [];
  const cache = new Map<THREE.Material, THREE.MeshStandardMaterial>();
  node.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const swap = (m: THREE.Material) => {
      let c = cache.get(m);
      if (!c) {
        c = m.clone() as THREE.MeshStandardMaterial;
        cache.set(m, c);
        out.push(c);
      }
      return c;
    };
    mesh.material = Array.isArray(mesh.material) ? mesh.material.map(swap) : swap(mesh.material);
  });
  return out;
}

/** Image-based light from three's built-in RoomEnvironment: no HDR file to download. */
export function RoomLight({ intensity = 0.55 }: { intensity?: number }) {
  const { gl, scene } = useThree();
  useEffect(() => {
    const pmrem = new THREE.PMREMGenerator(gl);
    const room = new RoomEnvironment();
    const env = pmrem.fromScene(room, 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = intensity;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
      room.traverse((o) => {
        const mesh = o as THREE.Mesh;
        if (mesh.isMesh) {
          mesh.geometry.dispose();
          (mesh.material as THREE.Material).dispose();
        }
      });
    };
  }, [gl, scene, intensity]);
  return null;
}

/** The shared studio: soft key light with shadows (full quality), fill, and a contact shadow on the page. */
export function Studio({
  quality,
  shadowSize = 4,
  contact = { scale: 9, y: 0, opacity: 0.4, blur: 2.6, far: 1.4 },
  keyPos = [-4, 7, 5],
  groundShadow = 0.16,
}: {
  quality: 'high' | 'low';
  shadowSize?: number;
  contact?: { scale: number; y: number; opacity: number; blur: number; far: number };
  keyPos?: [number, number, number];
  /** Opacity of the key light's shadow on the (otherwise invisible) ground. */
  groundShadow?: number;
}) {
  return (
    <>
      {quality === 'high' && (
        // A shadow-only ground: the key light's soft shadow falls on the page itself.
        <mesh rotation-x={-Math.PI / 2} position={[0, contact.y + 0.0005, 0]} receiveShadow renderOrder={1}>
          <planeGeometry args={[shadowSize * 6, shadowSize * 6]} />
          <shadowMaterial transparent opacity={groundShadow} depthWrite={false} color="#24282b" />
        </mesh>
      )}
      <RoomLight intensity={0.6} />
      <ambientLight intensity={0.25} />
      <directionalLight
        position={keyPos}
        intensity={1.35}
        castShadow={quality === 'high'}
        shadow-mapSize={[2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.02}
        shadow-radius={5}
        shadow-camera-left={-shadowSize}
        shadow-camera-right={shadowSize}
        shadow-camera-top={shadowSize}
        shadow-camera-bottom={-shadowSize}
        shadow-camera-near={0.5}
        shadow-camera-far={30}
      />
      <directionalLight position={[5, 3, 4]} intensity={0.35} />
      {/* drei renders its blur pass on a plane at y = 0 seen from the shadow camera, so the shadow
          must sit just below the ground: above it, the blurred shadow comes out empty. */}
      <ContactShadows
        position={[0, contact.y - 0.001, 0]}
        scale={contact.scale}
        blur={contact.blur}
        opacity={contact.opacity}
        far={contact.far}
        resolution={quality === 'high' ? 1024 : 512}
        frames={1}
        color="#24282b"
      />
    </>
  );
}

/** The canvas every scene uses: transparent, on-demand, Neutral tone mapping, capped pixel ratio. */
export function Stage3D({
  quality,
  children,
  camera,
  label,
  active = true,
}: {
  quality: 'high' | 'low';
  children: ReactNode;
  camera: { fov: number; position: [number, number, number] };
  label?: string;
  active?: boolean;
}) {
  const [dpr] = useState(() => (quality === 'high' ? Math.min(window.devicePixelRatio || 1, 2) : 1));
  return (
    <Canvas
      frameloop={active ? 'demand' : 'never'}
      dpr={dpr}
      shadows={quality === 'high' ? 'percentage' : false}
      camera={{ fov: camera.fov, position: camera.position, near: 0.1, far: 100 }}
      gl={{ antialias: true, alpha: true, powerPreference: quality === 'high' ? 'high-performance' : 'low-power', preserveDrawingBuffer: false }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NeutralToneMapping;
        gl.toneMappingExposure = 1.0;
        gl.setClearColor(0x000000, 0);
      }}
      role={label ? 'img' : undefined}
      aria-label={label}
      style={{ touchAction: 'pan-y' }}
    >
      {children}
    </Canvas>
  );
}

/** Pauses rendering while the canvas is off screen. */
export function useOnScreen(ref: RefObject<HTMLElement | null>) {
  const [on, setOn] = useState(true);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => setOn(e.some((x) => x.isIntersecting)), { rootMargin: '80px' });
    io.observe(el);
    return () => io.disconnect();
  }, [ref]);
  return on;
}

export interface OrbitOptions {
  target: THREE.Vector3;
  azimuth: number;
  elevation: number;
  distance: number;
  /** Allowed swing around the default view, in degrees. */
  azRange: number;
  elRange: [number, number];
  reducedMotion: boolean;
  apiRef: RefObject<StageApi | null>;
}

/**
 * A constrained orbit: drag (mouse, pen, or a horizontal touch swipe) swings the view within limits,
 * vertical swipes keep scrolling the page (touch-action: pan-y), and reset glides back.
 * Returns `dragged()` so a click that ended a drag does not also select a module.
 */
export function useOrbit(opts: OrbitOptions) {
  const { camera, gl, invalidate } = useThree();
  const state = useRef({ az: opts.azimuth, el: opts.elevation, taz: opts.azimuth, tel: opts.elevation, dragging: false, moved: 0, x: 0, y: 0, id: -1 });
  const o = useRef(opts);
  o.current = opts;

  useEffect(() => {
    const s = state.current;
    const el = gl.domElement;
    const minAz = opts.azimuth - opts.azRange;
    const maxAz = opts.azimuth + opts.azRange;
    const down = (e: PointerEvent) => {
      if (e.button !== 0) return;
      s.dragging = true;
      s.moved = 0;
      s.x = e.clientX;
      s.y = e.clientY;
      s.id = e.pointerId;
    };
    const move = (e: PointerEvent) => {
      if (!s.dragging || e.pointerId !== s.id) return;
      const dx = e.clientX - s.x;
      const dy = e.clientY - s.y;
      s.x = e.clientX;
      s.y = e.clientY;
      s.moved += Math.abs(dx) + Math.abs(dy);
      if (s.moved > 4 && !el.hasPointerCapture(e.pointerId)) el.setPointerCapture(e.pointerId);
      s.taz = clamp(s.taz - dx * 0.28, minAz, maxAz);
      if (e.pointerType !== 'touch') s.tel = clamp(s.tel + dy * 0.2, o.current.elRange[0], o.current.elRange[1]);
      invalidate();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== s.id) return;
      s.dragging = false;
      if (el.hasPointerCapture(e.pointerId)) el.releasePointerCapture(e.pointerId);
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.style.cursor = 'grab';
    opts.apiRef.current = {
      rotate: (dir) => {
        s.taz = clamp(s.taz + dir * 22, minAz, maxAz);
        invalidate();
      },
      reset: () => {
        s.taz = o.current.azimuth;
        s.tel = o.current.elevation;
        invalidate();
      },
    };
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      opts.apiRef.current = null;
    };
  }, [gl, invalidate, opts.apiRef, opts.azimuth, opts.azRange]);

  /** Call every frame; returns true while the camera is still moving. */
  const update = (dt: number) => {
    const s = state.current;
    const k = o.current.reducedMotion ? 1 : 1 - Math.exp(-dt * 9);
    s.az += (s.taz - s.az) * k;
    s.el += (s.tel - s.el) * k;
    const settled = Math.abs(s.taz - s.az) < 0.02 && Math.abs(s.tel - s.el) < 0.02;
    if (settled) {
      s.az = s.taz;
      s.el = s.tel;
    }
    const a = s.az * DEG;
    const e = s.el * DEG;
    const t = o.current.target;
    const d = o.current.distance;
    camera.position.set(t.x + d * Math.sin(a) * Math.cos(e), t.y + d * Math.sin(e), t.z + d * Math.cos(a) * Math.cos(e));
    camera.lookAt(t);
    return !settled;
  };

  return { update, dragged: () => state.current.moved > 6, dragging: () => state.current.dragging };
}

/** Vertical field of view for a Blender camera (horizontal sensor fit) at a given aspect. */
export function fovFromLens(lensMm: number, aspect: number, sensorMm = 36) {
  const h = 2 * Math.atan(sensorMm / 2 / lensMm);
  return (2 * Math.atan(Math.tan(h / 2) / aspect)) / DEG;
}

/**
 * Distance at which a camera looking at `target` from (azimuth, elevation) fits `box` in a view of
 * the given vertical field of view and aspect, with `margin` (1 = touching the edges).
 */
export function fitDistance(box: THREE.Box3, target: THREE.Vector3, azimuth: number, elevation: number, vfov: number, aspect: number, margin = 1.1) {
  const a = azimuth * DEG;
  const e = elevation * DEG;
  const back = new THREE.Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e));
  const right = new THREE.Vector3(Math.cos(a), 0, -Math.sin(a));
  const up = new THREE.Vector3().crossVectors(back, right);
  const tv = Math.tan((vfov * DEG) / 2);
  const th = tv * aspect;
  let d = 0;
  const c = new THREE.Vector3();
  for (let i = 0; i < 8; i++) {
    c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z).sub(target);
    const f = c.dot(back);
    d = Math.max(d, f + Math.abs(c.dot(right)) * margin / th, f + Math.abs(c.dot(up)) * margin / tv);
  }
  return d;
}

/** Camera position for an orbit view. */
export function orbitPosition(target: THREE.Vector3, azimuth: number, elevation: number, distance: number): [number, number, number] {
  const a = azimuth * DEG;
  const e = elevation * DEG;
  return [target.x + distance * Math.sin(a) * Math.cos(e), target.y + distance * Math.sin(e), target.z + distance * Math.cos(a) * Math.cos(e)];
}

/** A canvas texture drawn by `draw`, redrawn on demand. */
export function makeCanvasTexture(width: number, height: number) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.flipY = false; // glTF UVs
  texture.anisotropy = 4;
  return { canvas, ctx, texture };
}

export const FONT = '"DM Sans Variable", ui-sans-serif, system-ui, sans-serif';
export const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace';
