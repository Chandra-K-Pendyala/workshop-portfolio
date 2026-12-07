import { useThree } from '@react-three/fiber';
import { useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { ROOM } from './layout';

function gradientTexture(size: number, draw: (g: CanvasRenderingContext2D, s: number) => void) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  draw(c.getContext('2d')!, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The dark backdrop behind the diorama (matches the Blender world colour of the night room as rendered). */
export function Backdrop() {
  const scene = useThree((s) => s.scene);
  const texture = useMemo(
    () =>
      gradientTexture(64, (g, s) => {
        const grad = g.createRadialGradient(s * 0.58, s * 0.52, 2, s * 0.55, s * 0.55, s * 0.82);
        grad.addColorStop(0, '#221f2e');
        grad.addColorStop(0.6, '#1b1926');
        grad.addColorStop(1, '#151320');
        g.fillStyle = grad;
        g.fillRect(0, 0, s, s);
      }),
    [],
  );
  useLayoutEffect(() => {
    const previous = scene.background;
    scene.background = texture;
    return () => {
      scene.background = previous;
    };
  }, [scene, texture]);
  return null;
}

/** A soft shadow under the diorama so it rests on the backdrop. */
export function GroundShadow() {
  const texture = useMemo(
    () =>
      gradientTexture(128, (g, s) => {
        const grad = g.createRadialGradient(s / 2, s / 2, 4, s / 2, s / 2, s / 2);
        grad.addColorStop(0, 'rgba(6,5,10,0.55)');
        grad.addColorStop(0.55, 'rgba(6,5,10,0.25)');
        grad.addColorStop(1, 'rgba(6,5,10,0)');
        g.fillStyle = grad;
        g.fillRect(0, 0, s, s);
      }),
    [],
  );
  return (
    <mesh position={[0.1, ROOM.baseY - 0.01, 0.2]} rotation={[-Math.PI / 2, 0, Math.PI / 4]} scale={[11.5, 9.5, 1]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial map={texture} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}
