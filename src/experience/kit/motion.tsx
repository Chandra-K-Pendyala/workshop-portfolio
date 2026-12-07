import { useFrame } from '@react-three/fiber';
import { useLayoutEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useWorkshop } from '@/store/workshop';
import { sphere } from './geometry';

type V3 = [number, number, number];

const m4 = new THREE.Matrix4();
const c1 = new THREE.Color();
const v1 = new THREE.Vector3();

const ledMaterial = new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false });

export interface Led {
  p: V3;
  color: string;
  /** Blinks per second; 0 or undefined stays lit. */
  blink?: number;
}

/** Status lights on one instanced mesh, each blinking on its own rhythm. */
export function Leds({ items, size = 0.009 }: { items: Led[]; size?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const reducedMotion = useWorkshop((s) => s.reducedMotion);
  const base = useMemo(() => items.map((i) => new THREE.Color(i.color).multiplyScalar(1.35)), [items]);

  useLayoutEffect(() => {
    items.forEach((it, i) => {
      m4.makeTranslation(it.p[0], it.p[1], it.p[2]);
      ref.current.setMatrixAt(i, m4);
      ref.current.setColorAt(i, base[i]);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [items, base]);

  useFrame(({ clock }) => {
    if (reducedMotion) return;
    const t = clock.elapsedTime;
    let changed = false;
    items.forEach((it, i) => {
      if (!it.blink) return;
      const phase = Math.sin(t * it.blink * Math.PI * 2 + i * 2.3) + Math.sin(t * 0.37 + i);
      c1.copy(base[i]).multiplyScalar(phase > -0.4 ? 1 : 0.22);
      ref.current.setColorAt(i, c1);
      changed = true;
    });
    if (changed && ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[sphere(size, 8, 6), ledMaterial, items.length]} />;
}

/** Small glowing dots that travel along curves: network traffic, requests, data. */
export function TrafficDots({
  paths,
  perPath = 3,
  speed = 0.35,
  color = '#c9a6ff',
  size = 0.014,
  active = true,
}: {
  paths: V3[][];
  perPath?: number;
  speed?: number;
  color?: string;
  size?: number;
  active?: boolean;
}) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const reducedMotion = useWorkshop((s) => s.reducedMotion);
  const curves = useMemo(
    () => paths.map((p) => new THREE.CatmullRomCurve3(p.map((q) => new THREE.Vector3(...q)))),
    [paths],
  );
  const count = curves.length * perPath;
  const material = useMemo(
    () => new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.4), toneMapped: false, transparent: true, opacity: 0.9 }),
    [color],
  );

  useFrame(({ clock }) => {
    const mesh = ref.current;
    mesh.visible = active;
    if (!active) return;
    const t = reducedMotion ? 0.3 : clock.elapsedTime * speed;
    let i = 0;
    curves.forEach((curve, ci) => {
      for (let k = 0; k < perPath; k++) {
        const u = (t + k / perPath + ci * 0.137) % 1;
        curve.getPointAt(u, v1);
        const s = Math.sin(u * Math.PI);
        m4.makeScale(s, s, s).setPosition(v1);
        mesh.setMatrixAt(i++, m4);
      }
    });
    mesh.instanceMatrix.needsUpdate = true;
  });

  return <instancedMesh ref={ref} args={[sphere(size, 10, 8), material, count]} frustumCulled={false} />;
}
