import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import type { SceneProps } from '@/scene/SceneStage';
import {
  Stage3D,
  Studio,
  ease,
  findNode,
  fitDistance,
  fovFromLens,
  orbitPosition,
  seg,
  useModel,
  useOnScreen,
  useOrbit,
  useSceneClone,
} from './kit';

/** The About vignette, seen slightly from the left (as in the poster). */
const VIEW = { azimuth: -8, elevation: 12, lens: 85 };
const ASPECT = 10 / 7;
const FOV = fovFromLens(VIEW.lens, ASPECT);
const WAVE_MS = 1400;

function Vignette({ quality, reducedMotion, onReady, apiRef, active }: SceneProps & { active: boolean }) {
  const gltf = useModel('about');
  const root = useSceneClone(gltf.scene, quality);
  const { invalidate, gl } = useThree();
  const ready = useRef(false);
  const look = useRef({ x: 0, tx: 0 });
  const wave = useRef(-1);
  const time = useRef(0);
  const activeRef = useRef(active);
  activeRef.current = active;

  const rig = useMemo(() => {
    root.traverse((o) => {
      const m = o as THREE.Mesh;
      if (m.isMesh) {
        m.castShadow = true;
        m.receiveShadow = true;
      }
    });
    const node = (n: string) => findNode(root, n);
    const head = node('Engineer_Head');
    const armL = node('Engineer_ArmL');
    const armR = node('Engineer_ArmR');
    const cloud = node('Cloud');
    const led = findNode<THREE.Mesh>(root, 'StatusLED_About_Light').material as THREE.MeshStandardMaterial;
    const laptop = findNode<THREE.Mesh>(root, 'Engineer_LaptopScreen').material as THREE.MeshStandardMaterial;
    laptop.emissive.set('#8fb8d0');
    laptop.emissiveIntensity = 0.45;
    const engineer = node('Engineer');
    engineer.userData.wave = true;
    const box = new THREE.Box3().setFromObject(root);
    const target = box.getCenter(new THREE.Vector3());
    const distance = fitDistance(box, target, VIEW.azimuth, VIEW.elevation, FOV, ASPECT, 1.08);
    return {
      head,
      armL,
      armR,
      cloud,
      led,
      target,
      distance,
      rest: { head: head.rotation.clone(), armL: armL.rotation.clone(), armR: armR.rotation.clone(), cloud: cloud.position.clone() },
    };
  }, [root]);

  const orbit = useOrbit({
    target: rig.target,
    azimuth: VIEW.azimuth,
    elevation: VIEW.elevation,
    distance: rig.distance,
    azRange: 32,
    elRange: [2, 30],
    reducedMotion,
    apiRef,
  });

  useEffect(() => {
    if (active) invalidate();
  }, [active, invalidate]);

  // The engineer glances toward the pointer while it is over the vignette.
  useEffect(() => {
    const el = gl.domElement;
    const move = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      look.current.tx = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width - 0.5) * 2));
      invalidate();
    };
    const leave = () => {
      look.current.tx = 0;
      invalidate();
    };
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerleave', leave);
    el.style.cursor = 'grab';
    return () => {
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerleave', leave);
    };
  }, [gl, invalidate]);

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (orbit.dragged()) return;
    for (let n: THREE.Object3D | null = e.object; n; n = n.parent) {
      if (n.userData.wave) {
        e.stopPropagation();
        wave.current = 0;
        invalidate();
        return;
      }
    }
  };

  useFrame((_, delta) => {
    const dt = Math.min(delta, 0.1);
    const animate = !reducedMotion && activeRef.current;
    if (animate) time.current += dt;
    const t = time.current;
    const l = look.current;
    l.x += (l.tx - l.x) * (reducedMotion ? 1 : 1 - Math.exp(-dt * 6));

    rig.head.rotation.y = rig.rest.head.y + l.x * 0.35;
    // idle: a slow breath of typing, the cloud drifting, the status light breathing
    const typing = animate ? 1 : 0;
    rig.armL.rotation.x = rig.rest.armL.x + Math.sin(t * 15) * 0.05 * typing;
    rig.armR.rotation.x = rig.rest.armR.x + Math.sin(t * 15 + 1.9) * 0.05 * typing;
    rig.cloud.position.y = rig.rest.cloud.y + (animate ? Math.sin(t * 1.3) * 0.035 : 0);
    rig.led.emissive.set('#5fc28d');
    rig.led.emissiveIntensity = 2.6 + (animate ? Math.sin(t * 2.2) * 0.8 : 0);

    // a click on the engineer: a short wave with the right arm
    if (wave.current >= 0) {
      wave.current += dt * 1000;
      const k = wave.current / WAVE_MS;
      if (k >= 1 || reducedMotion) wave.current = -1;
      else {
        const up = ease(seg(k, 0, 0.25)) * (1 - ease(seg(k, 0.75, 1)));
        rig.armR.rotation.z = rig.rest.armR.z - up * 2.3;
        rig.armR.rotation.x = rig.rest.armR.x + up * Math.sin(k * Math.PI * 6) * 0.25;
      }
    }
    if (wave.current < 0) rig.armR.rotation.z = rig.rest.armR.z;

    const moving = orbit.update(dt);
    if ((animate || moving || wave.current >= 0 || Math.abs(l.tx - l.x) > 0.002) && activeRef.current) invalidate();
    if (!ready.current) {
      ready.current = true;
      requestAnimationFrame(() => onReady());
    }
  });

  return <primitive object={root} onClick={onClick} />;
}

export default function AboutScene(props: SceneProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(wrap);
  return (
    <div ref={wrap} className="stage__gl">
      <Stage3D quality={props.quality} camera={{ fov: FOV, position: orbitPosition(new THREE.Vector3(0, 0.6, 0), VIEW.azimuth, VIEW.elevation, 6) }}>
        <Suspense fallback={null}>
          <Studio quality={props.quality} shadowSize={1.8} keyPos={[-3, 5, 4]} contact={{ scale: 4, y: 0, opacity: 0.55, blur: 4, far: 0.35 }} groundShadow={0.16} />
          <Vignette {...props} active={onScreen} />
        </Suspense>
      </Stage3D>
    </div>
  );
}
