import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { useWorkshop } from '@/store/workshop';

let puff: THREE.CanvasTexture | null = null;
function puffTexture() {
  if (puff) return puff;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,0.9)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  puff = new THREE.CanvasTexture(c);
  return puff;
}

/** Wisps of steam rising from a mug: a few soft sprites that drift up, sway and fade. */
export function Steam({ position, count = 7 }: { position: [number, number, number]; count?: number }) {
  const group = useRef<THREE.Group>(null!);
  const reducedMotion = useWorkshop((s) => s.reducedMotion);
  const sprites = useMemo(
    () =>
      Array.from({ length: count }, (_, i) => {
        const m = new THREE.SpriteMaterial({ map: puffTexture(), transparent: true, depthWrite: false, opacity: 0, toneMapped: false });
        const s = new THREE.Sprite(m);
        s.userData.offset = i / count;
        return s;
      }),
    [count],
  );
  useFrame(({ clock }) => {
    if (reducedMotion) {
      group.current.visible = false;
      return;
    }
    group.current.visible = true;
    const t = clock.elapsedTime * 0.35;
    sprites.forEach((s, i) => {
      const u = (t + s.userData.offset) % 1;
      s.position.set(Math.sin(u * 6 + i) * 0.018, u * 0.22, Math.cos(u * 5 + i) * 0.012);
      const size = 0.035 + u * 0.06;
      s.scale.set(size, size, size);
      (s.material as THREE.SpriteMaterial).opacity = Math.sin(u * Math.PI) * 0.35;
    });
  });
  return (
    <group ref={group} position={position}>
      {sprites.map((s, i) => (
        <primitive key={i} object={s} />
      ))}
    </group>
  );
}
