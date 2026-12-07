import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useWorkshop } from '@/store/workshop';
import { polyline, ROUTES } from '../journey/route';
import { Spark, type SparkHandle } from '../journey/Spark';
import { pulseBus } from './pulseBus';

/**
 * Requests travelling the room's real cables (blender/wsnet.py ROUTES). When the visitor opens a
 * station, a pulse leaves the homelab rack, runs along the ladder, trays and drops, lights the cable
 * behind it and flashes at the station, while the camera flies there.
 */

interface Route {
  curve: THREE.CurvePath<THREE.Vector3>;
  length: number;
  mesh: THREE.Mesh;
  mat: THREE.ShaderMaterial;
}

interface Active {
  route: Route;
  name: string;
  start: number;
  duration: number;
  arrived: boolean;
}

const GLOW = new THREE.Color('#4fd1c5');

function buildRoute(points: number[][]): Route {
  const curve = polyline(points);
  const length = curve.getLength();
  const mat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uHead: { value: 0 }, uLen: { value: length }, uFade: { value: 0 }, uColor: { value: GLOW } },
    vertexShader: /* glsl */ `
      varying float vU;
      void main() { vU = uv.x; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      uniform float uHead; uniform float uLen; uniform float uFade; uniform vec3 uColor; varying float vU;
      void main() {
        float behind = (uHead - vU) * uLen;
        float tail = step(0.0, behind) * exp(-behind * 1.6);
        float head = exp(-pow((vU - uHead) * uLen / 0.12, 2.0));
        gl_FragColor = vec4(uColor * (tail * 0.9 + head * 1.6) * uFade, 1.0);
      }`,
  });
  const geo = new THREE.TubeGeometry(curve, Math.max(48, Math.round(length * 40)), 0.012, 6, false);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.visible = false;
  mesh.frustumCulled = false;
  return { curve, length, mesh, mat };
}

export function NetworkPulses() {
  const routes = useMemo(() => Object.fromEntries(Object.entries(ROUTES).map(([k, pts]) => [k, buildRoute(pts)])) as Record<string, Route>, []);
  const group = useMemo(() => {
    const g = new THREE.Group();
    Object.values(routes).forEach((r) => g.add(r.mesh));
    return g;
  }, [routes]);
  const active = useRef<Active | null>(null);
  const fading = useRef<{ route: Route; start: number }[]>([]);
  const spark = useRef<SparkHandle>({ pos: new THREE.Vector3(), size: 0 });
  const flash = useRef<{ mesh: THREE.Mesh; start: number } | null>(null);
  const flashMesh = useMemo(() => {
    const m = new THREE.Mesh(
      new THREE.RingGeometry(0.06, 0.09, 48),
      new THREE.MeshBasicMaterial({ color: GLOW.clone().multiplyScalar(2.5), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
    );
    m.visible = false;
    return m;
  }, []);
  const clock = useRef(0);

  useEffect(
    () =>
      pulseBus.attach({
        send: (name) => {
          const route = routes[name];
          if (!route) return;
          if (active.current) fading.current.push({ route: active.current.route, start: clock.current });
          route.mesh.visible = true;
          route.mat.uniforms.uFade.value = 1;
          active.current = { route, name, start: clock.current, duration: THREE.MathUtils.clamp(route.length / 5.5, 0.7, 1.7), arrived: false };
        },
        flash: (at) => {
          flashMesh.position.copy(at);
          flash.current = { mesh: flashMesh, start: clock.current };
        },
      }),
    [routes, flashMesh],
  );

  // A pulse runs to every station the visitor opens.
  useEffect(
    () =>
      useWorkshop.subscribe((s, prev) => {
        if (s.focused && s.focused !== prev.focused && s.phase === 'ready' && !s.reducedMotion) pulseBus.send(s.focused);
      }),
    [],
  );

  useFrame((state, dt) => {
    clock.current += dt;
    const now = clock.current;
    const a = active.current;
    if (a) {
      const u = Math.min(1, (now - a.start) / a.duration);
      const eased = u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2;
      a.route.mat.uniforms.uHead.value = eased;
      a.route.curve.getPointAt(eased, spark.current.pos);
      spark.current.size = u < 1 ? 0.4 : 0;
      if (u >= 1 && !a.arrived) {
        a.arrived = true;
        flashMesh.position.copy(spark.current.pos);
        flash.current = { mesh: flashMesh, start: now };
        fading.current.push({ route: a.route, start: now });
        active.current = null;
      }
    }
    fading.current = fading.current.filter((f) => {
      const k = 1 - (now - f.start) / 0.7;
      f.route.mat.uniforms.uFade.value = Math.max(0, k);
      if (k <= 0) f.route.mesh.visible = false;
      return k > 0;
    });
    const fl = flash.current;
    if (fl) {
      const k = (now - fl.start) / 0.9;
      fl.mesh.visible = k < 1;
      fl.mesh.scale.setScalar(1 + k * 4);
      (fl.mesh.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 1 - k);
      fl.mesh.quaternion.copy(state.camera.quaternion);
      if (k >= 1) flash.current = null;
    }
  });

  return (
    <>
      <primitive object={group} />
      <primitive object={flashMesh} />
      <Spark handle={spark} scale={0.4} trail={24} />
    </>
  );
}
