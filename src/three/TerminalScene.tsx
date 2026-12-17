import { useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SceneProps } from '@/scene/SceneStage';
import { MONO, Stage3D, Studio, findNode, fitDistance, fovFromLens, makeCanvasTexture, orbitPosition, useModel, useOrbit, useSceneClone } from './kit';

/** The intro's terminal, seen slightly from the right and above (as in the poster). */
const VIEW = { azimuth: 16, elevation: 14, lens: 85 };
const ASPECT = 4 / 3;
const FOV = fovFromLens(VIEW.lens, ASPECT);
/**
 * scripts/posters.mjs renders the still image from this scene: `?poster` leaves the screen blank
 * (the page lays the boot text over it), `?poster=mask` paints it magenta to measure where it is.
 */
const POSTER = typeof window === 'undefined' ? null : new URLSearchParams(window.location.search).get('poster');

function Terminal({ quality, reducedMotion, onReady, apiRef, lines = [] }: SceneProps) {
  const gltf = useModel('terminal');
  const root = useSceneClone(gltf.scene, quality);
  const { invalidate, gl } = useThree();
  const ready = useRef(false);
  const caret = useRef(true);
  const tilt = useRef({ x: 0, y: 0, tx: 0, ty: 0 });

  const rig = useMemo(() => {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    const screenMesh = findNode<THREE.Mesh>(root, 'Terminal_Screen');
    const material = screenMesh.material as THREE.MeshStandardMaterial;
    const s = makeCanvasTexture(640, 358);
    material.map = s.texture;
    material.emissiveMap = s.texture;
    material.emissive.set('#ffffff');
    material.emissiveIntensity = 0.9;
    material.color.set('#202020');
    material.needsUpdate = true;
    const beacon = findNode<THREE.Mesh>(root, 'Terminal_Beacon_Light').material as THREE.MeshStandardMaterial;
    const dots = findNode<THREE.Mesh>(root, 'Terminal_Dots').material as THREE.MeshStandardMaterial;
    const box = new THREE.Box3().setFromObject(root);
    const target = box.getCenter(new THREE.Vector3());
    target.y += 0.02;
    const distance = fitDistance(box, target, VIEW.azimuth, VIEW.elevation, FOV, ASPECT, 1.06);
    return { ...s, beacon, dots, target, distance, key: '' };
  }, [root]);

  useEffect(() => () => rig.texture.dispose(), [rig]);

  const orbit = useOrbit({
    target: rig.target,
    azimuth: VIEW.azimuth,
    elevation: VIEW.elevation,
    distance: rig.distance,
    azRange: 28,
    elRange: [4, 30],
    reducedMotion,
    apiRef,
  });

  const done = lines.length >= 3;

  // The caret blinks (twice a second) while the intro is open; nothing else redraws.
  useEffect(() => {
    if (reducedMotion) return;
    const id = window.setInterval(() => {
      caret.current = !caret.current;
      invalidate();
    }, 530);
    return () => window.clearInterval(id);
  }, [reducedMotion, invalidate]);

  useEffect(() => {
    invalidate();
  }, [lines, invalidate]);

  // A gentle tilt toward the pointer, anywhere on the intro screen.
  useEffect(() => {
    if (reducedMotion) return;
    const move = (e: PointerEvent) => {
      tilt.current.tx = (e.clientX / window.innerWidth - 0.5) * 2;
      tilt.current.ty = (e.clientY / window.innerHeight - 0.5) * 2;
      invalidate();
    };
    window.addEventListener('pointermove', move, { passive: true });
    return () => window.removeEventListener('pointermove', move);
  }, [reducedMotion, invalidate]);

  useEffect(() => {
    gl.domElement.style.cursor = 'grab';
  }, [gl]);

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const t = tilt.current;
    const k = 1 - Math.exp(-dt * 5);
    t.x += (t.tx - t.x) * k;
    t.y += (t.ty - t.y) * k;
    root.rotation.y = t.x * 0.1;
    root.rotation.x = t.y * 0.05;
    const key = `${lines.join('|')}${caret.current}`;
    if (key !== rig.key) {
      rig.key = key;
      drawScreen(rig.ctx, rig.canvas, lines, caret.current || reducedMotion);
      rig.texture.needsUpdate = true;
    }
    rig.beacon.emissive.set(done ? '#5fc28d' : '#58a6e0');
    rig.beacon.emissiveIntensity = done ? 3.2 : 4;
    rig.dots.emissive.set('#bfe1f2');
    rig.dots.emissiveIntensity = 1.4;
    const moving = orbit.update(dt);
    if (moving || Math.abs(t.tx - t.x) > 0.002 || Math.abs(t.ty - t.y) > 0.002) invalidate();
    if (!ready.current) {
      ready.current = true;
      requestAnimationFrame(() => onReady());
    }
  });

  return <primitive object={root} />;
}

function drawScreen(ctx: CanvasRenderingContext2D, canvas: HTMLCanvasElement, lines: string[], caretOn: boolean) {
  ctx.fillStyle = POSTER === 'mask' ? '#ff00ff' : '#13232e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (POSTER !== null) return;
  // The same layout as .intro__screen in index.css (font 48/640 of the width, lines 84/358 apart).
  ctx.font = `600 48px ${MONO}`;
  ctx.textBaseline = 'top';
  const x = 46;
  lines.forEach((line, i) => {
    ctx.fillStyle = i === 0 ? '#9fd0e6' : '#cfe8f2';
    ctx.fillText(line, x, 64 + i * 84);
  });
  if (caretOn) {
    const last = lines.length ? lines[lines.length - 1] : '';
    const i = Math.max(0, lines.length - 1);
    const w = ctx.measureText(last).width;
    ctx.fillStyle = '#cfe8f2';
    ctx.fillRect(x + w + 6, 62 + i * 84, 26, 52);
  }
}

export default function TerminalScene(props: SceneProps) {
  return (
    <div className="stage__gl">
      <Stage3D quality={props.quality} camera={{ fov: FOV, position: orbitPosition(new THREE.Vector3(0, 0.4, 0), VIEW.azimuth, VIEW.elevation, 4) }}>
        <Suspense fallback={null}>
          <Studio quality={props.quality} shadowSize={1.2} keyPos={[-2.5, 4, 3]} contact={{ scale: 2.4, y: 0, opacity: 0.55, blur: 4, far: 0.25 }} groundShadow={0.16} />
          <Terminal {...props} />
        </Suspense>
      </Stage3D>
    </div>
  );
}
