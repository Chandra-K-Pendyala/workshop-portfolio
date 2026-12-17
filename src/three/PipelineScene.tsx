import { Html } from '@react-three/drei';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { STATUS_WORDS } from '@/pipeline/info';
import type { SceneProps } from '@/scene/SceneStage';
import { feedback } from '@/audio/sound';
import { STAGE_LABELS, type StageId } from '@/sim/model';
import { dispatch, getSim, useSim } from '@/sim/store';
import {
  FONT,
  MONO,
  Stage3D,
  Studio,
  findNode,
  fovFromLens,
  isolateMaterials,
  makeCanvasTexture,
  useModel,
  useOnScreen,
  useOrbit,
  useSceneClone,
} from './kit';
import { type Led, type Pose, poseOf } from './pose';

/** The camera the poster was rendered with (Blender: azimuth 24°, elevation 25°, 72 mm lens). */
const VIEW = { azimuth: 24, elevation: 25, distance: 14.2, lens: 72, target: new THREE.Vector3(0.15, 0.95, 0) };
const ASPECT = 16 / 10.4;

/** Which parts of the model belong to each stage (hover, click, highlight) and where its label sits. */
const MODULES: { id: StageId; nodes: string[]; anchor: [number, number, number] }[] = [
  { id: 'commit', nodes: ['Engineer', 'Terminal', 'TerminalPedestal'], anchor: [-2.1, 1.55, 0.85] },
  { id: 'build', nodes: ['BuildModule', 'Cloud', 'Cloud_Pipe', 'Cloud_Ring'], anchor: [-1.15, 1.72, 0.3] },
  { id: 'test', nodes: ['TestModule'], anchor: [-0.12, 1.5, 0.1] },
  { id: 'package', nodes: ['PackageModule'], anchor: [0.62, 1.42, 0.1] },
  { id: 'deploy', nodes: ['RobotBase', 'ReleasePad'], anchor: [2.25, 1.25, 0.2] },
  { id: 'monitor', nodes: ['HealthMonitor'], anchor: [1.36, 1.1, 0.95] },
];

const LED_LOOK: Record<Led, { color: string; intensity: number }> = {
  off: { color: '#000000', intensity: 0 },
  idle: { color: '#bfe1f2', intensity: 1.2 },
  run: { color: '#58a6e0', intensity: 4.2 },
  ok: { color: '#5fc28d', intensity: 3.2 },
  fail: { color: '#e35d56', intensity: 4.2 },
  standby: { color: '#a9c1cf', intensity: 1.5 },
};

const LED_MATERIALS: Record<keyof Pose['leds'], string[]> = {
  build: ['LED_StatusLED_Build'],
  test: ['LED_StatusLED_Test'],
  package: ['LED_StatusLED_Package'],
  deploy: ['LED_StatusLED_Deploy'],
  live: ['LED_StatusLED_Live'],
  previous: ['LED_StatusLED_Previous'],
  health: ['LED_StatusLED_Health'],
  terminal: ['LED_Terminal_Beacon'],
};

const HIGHLIGHT = new THREE.Color('#4f86ad');
type Mat = THREE.MeshStandardMaterial;

interface Screen {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  texture: THREE.CanvasTexture;
  key: string;
}

function screen(material: Mat | undefined, width: number, height: number): Screen | null {
  if (!material) return null;
  const s = makeCanvasTexture(width, height);
  material.map = s.texture;
  material.emissiveMap = s.texture;
  material.emissive.set('#ffffff');
  material.emissiveIntensity = 0.85;
  material.color.set('#202020');
  material.roughness = 0.35;
  material.needsUpdate = true;
  return { ...s, key: '' };
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
}

// ----------------------------------------------------------------------------- screen drawings

function drawTerminal(s: Screen, lines: string[], busy: boolean) {
  const key = `${lines.join('|')}${busy}`;
  if (s.key === key) return;
  s.key = key;
  const { ctx, canvas } = s;
  ctx.fillStyle = '#13232e';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.font = `600 38px ${MONO}`;
  ctx.textBaseline = 'top';
  lines.forEach((line, i) => {
    ctx.fillStyle = line.startsWith('✓') ? '#8fd6ad' : line.startsWith('✗') || line.startsWith('!') ? '#f19a93' : i === 0 ? '#dce7ed' : '#a9c1cf';
    ctx.fillText(line, 34, 52 + i * 86);
  });
  s.texture.needsUpdate = true;
}

function drawTests(s: Screen, test: Pose['test']) {
  const key = `${test.mode}${test.done}`;
  if (s.key === key) return;
  s.key = key;
  const { ctx, canvas } = s;
  const w = canvas.width;
  ctx.fillStyle = '#13232e';
  ctx.fillRect(0, 0, w, canvas.height);
  ctx.textBaseline = 'top';
  ctx.font = `700 30px ${FONT}`;
  ctx.fillStyle = '#a9c1cf';
  ctx.fillText('TESTS', 28, 24);
  const tone = test.mode === 'pass' ? '#8fd6ad' : test.mode === 'fail' ? '#f19a93' : '#dce7ed';
  ctx.font = `700 64px ${FONT}`;
  ctx.fillStyle = tone;
  const big = test.mode === 'idle' ? '—' : test.mode === 'pass' ? `✓ ${test.total}` : test.mode === 'fail' ? '✗ 1' : `${test.done}/${test.total}`;
  ctx.fillText(big, 28, 70);
  ctx.font = `600 28px ${FONT}`;
  ctx.fillStyle = '#a9c1cf';
  const small = test.mode === 'pass' ? 'passed' : test.mode === 'fail' ? 'failed' : test.mode === 'running' ? 'running' : 'waiting';
  ctx.fillText(small, 30, 146);
  roundRect(ctx, 28, 196, w - 56, 16, 8);
  ctx.fillStyle = '#2a3e4b';
  ctx.fill();
  const k = test.mode === 'idle' ? 0 : test.mode === 'running' ? test.done / test.total : 1;
  if (k > 0) {
    roundRect(ctx, 28, 196, Math.max(16, (w - 56) * k), 16, 8);
    ctx.fillStyle = tone === '#dce7ed' ? '#58a6e0' : tone;
    ctx.fill();
  }
  s.texture.needsUpdate = true;
}

function drawHealth(s: Screen, monitor: Pose['monitor'], scroll: number) {
  const key = `${monitor.mode}${monitor.errors.toFixed(2)}${Math.floor(scroll)}`;
  if (s.key === key) return;
  s.key = key;
  const { ctx, canvas } = s;
  const w = canvas.width;
  const h = canvas.height;
  ctx.fillStyle = '#13232e';
  ctx.fillRect(0, 0, w, h);
  ctx.textBaseline = 'top';
  ctx.font = `700 28px ${FONT}`;
  ctx.fillStyle = '#a9c1cf';
  ctx.fillText('SERVICE HEALTH', 26, 22);
  const tone = monitor.mode === 'degraded' ? '#f19a93' : monitor.mode === 'healthy' ? '#8fd6ad' : '#8cc4ec';
  const word = { idle: 'Waiting', checking: 'Checking', healthy: 'Healthy', degraded: 'Degraded', recovering: 'Recovering' }[monitor.mode];
  ctx.beginPath();
  ctx.arc(36, 82, 9, 0, Math.PI * 2);
  ctx.fillStyle = tone;
  ctx.fill();
  ctx.font = `700 40px ${FONT}`;
  ctx.fillText(word, 56, 62);
  // a sparkline of the simulated error rate: calm noise, rising when the release misbehaves
  const n = 36;
  const top = 128;
  const bottom = h - 26;
  ctx.beginPath();
  for (let i = 0; i < n; i++) {
    const j = i + Math.floor(scroll);
    const noise = (Math.sin(j * 1.7) + Math.sin(j * 0.63 + 1.1)) * 0.012;
    const level = i > n * 0.55 ? monitor.errors : Math.min(monitor.errors, 0.04);
    const v = Math.max(0, Math.min(1, 0.04 + level + noise));
    const x = 26 + (i / (n - 1)) * (w - 52);
    const y = bottom - v * (bottom - top);
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.lineWidth = 6;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = tone;
  ctx.stroke();
  s.texture.needsUpdate = true;
}

function drawTag(s: Screen, version: string, degraded: boolean) {
  const key = `${version}${degraded}`;
  if (s.key === key) return;
  s.key = key;
  const { ctx, canvas } = s;
  ctx.fillStyle = degraded ? '#f5e1df' : '#f7f8f5';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.fillStyle = degraded ? '#a23b36' : '#294658';
  ctx.font = `700 62px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(degraded ? `! ${version}` : version, canvas.width / 2, canvas.height / 2 + 3);
  ctx.textAlign = 'start';
  s.texture.needsUpdate = true;
}

function beltTexture() {
  const s = makeCanvasTexture(64, 16);
  const { ctx } = s;
  ctx.fillStyle = '#2b363d';
  ctx.fillRect(0, 0, 64, 16);
  ctx.fillStyle = '#1d262b';
  ctx.fillRect(0, 0, 7, 16);
  ctx.fillStyle = '#3b4851';
  ctx.fillRect(7, 0, 2, 16);
  s.texture.wrapS = THREE.RepeatWrapping;
  s.texture.wrapT = THREE.RepeatWrapping;
  return s.texture;
}

// ----------------------------------------------------------------------------- rig

function buildRig(root: THREE.Object3D) {
  const owned: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];

  root.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.isMesh) {
      m.castShadow = true;
      m.receiveShadow = true;
    }
  });

  const modules = MODULES.map((def) => {
    const mats: Mat[] = [];
    for (const name of def.nodes) {
      const node = root.getObjectByName(name);
      if (!node) continue;
      node.userData.stage = def.id;
      const own = isolateMaterials(node);
      owned.push(...own);
      mats.push(...own.filter((m) => !m.name.startsWith('LED_') && !/Screen$/.test(m.name)));
    }
    return { ...def, mats };
  });

  const containers = ['Container_01', 'Container_02', 'Container_03'].map((name) => {
    const node = findNode(root, name);
    const own = isolateMaterials(node);
    owned.push(...own);
    const tagMat = (findNode<THREE.Mesh>(node, `${name}_Tag`).material as Mat) ?? undefined;
    const tag = screen(tagMat, 264, 100)!;
    textures.push(tag.texture);
    return { node, tag };
  });

  const byName = new Map<string, Mat[]>();
  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
      const list = byName.get(m.name) ?? [];
      if (!list.includes(m as Mat)) list.push(m as Mat);
      byName.set(m.name, list);
    }
  });
  const mats = (name: string) => byName.get(name) ?? [];

  const terminal = screen(mats('TerminalScreen')[0], 640, 360);
  const tests = screen(mats('TestScreen')[0], 384, 240);
  const health = screen(mats('HealthScreen')[0], 392, 240);
  for (const s of [terminal, tests, health]) if (s) textures.push(s.texture);

  const belt = beltTexture();
  textures.push(belt);
  for (const m of mats('BeltSurface')) {
    m.map = belt;
    m.color.set('#ffffff');
    m.needsUpdate = true;
  }

  for (const m of mats('LaptopScreen')) {
    m.emissive.set('#8fb8d0');
    m.emissiveIntensity = 0.35;
  }

  const leds = Object.fromEntries(
    Object.entries(LED_MATERIALS).map(([k, names]) => [k, names.flatMap(mats)]),
  ) as Record<keyof Pose['leds'], Mat[]>;

  const rollers: THREE.Object3D[] = [];
  root.traverse((o) => {
    if (/^Roller_\d+$/.test(o.name)) rollers.push(o);
  });

  const node = (n: string) => findNode(root, n);
  const engineerHead = node('Engineer_Head');
  const armL = node('Engineer_ArmL');
  const armR = node('Engineer_ArmR');
  const cloud = node('Cloud');

  return {
    root,
    owned,
    textures,
    modules,
    containers,
    leds,
    rollers,
    belt,
    screens: { terminal, tests, health },
    buildLights: ['LED_BuildBars', 'LED_BuildTunnel', 'LED_BuildStrip'].flatMap(mats),
    beamLights: mats('LED_TestBeam'),
    dots: mats('LED_Terminal_Dots'),
    cloudMats: mats('Cloud'),
    cloudColor: mats('Cloud')[0]?.color.clone() ?? new THREE.Color('#e9eef0'),
    arm: {
      turret: node('RobotTurret'),
      shoulder: node('RobotShoulder'),
      elbow: node('RobotElbow'),
      wrist: node('RobotWrist'),
      gripper: node('Gripper'),
      fingerL: node('Gripper_FingerL'),
      fingerR: node('Gripper_FingerR'),
    },
    press: { node: node('PackageModule_Press'), rest: node('PackageModule_Press').position.y },
    beam: { node: node('TestModule_Beam'), rest: node('TestModule_Beam').position.y },
    cubes: ['Source_01', 'Source_02', 'Source_03'].map(node),
    pkg: node('Package_01'),
    engineer: {
      head: engineerHead,
      armL,
      armR,
      rest: { head: engineerHead.rotation.clone(), armL: armL.rotation.clone(), armR: armR.rotation.clone() },
    },
    cloud: { node: cloud, rest: cloud.position.y },
  };
}

type Rig = ReturnType<typeof buildRig>;

function setLed(mats: Mat[], led: Led, time: number, steady: boolean) {
  const look = LED_LOOK[led];
  let k = 1;
  if (!steady && led === 'run') k = 0.72 + 0.28 * Math.sin(time * 7);
  for (const m of mats) {
    m.emissive.set(look.color);
    m.emissiveIntensity = look.intensity * k;
  }
}

const tmp = new THREE.Vector3();

function applyPose(rig: Rig, pose: Pose, time: number, steady: boolean, scroll: number) {
  const { arm } = rig;
  arm.turret.rotation.set(0, pose.arm.turret, 0);
  arm.shoulder.rotation.set(0, 0, pose.arm.shoulder);
  arm.elbow.rotation.set(0, 0, pose.arm.elbow);
  arm.wrist.rotation.set(0, 0, pose.arm.wrist);
  arm.gripper.rotation.set(0, pose.arm.roll, 0);
  arm.fingerL.position.z = -pose.arm.grip;
  arm.fingerR.position.z = pose.arm.grip;

  rig.press.node.position.y = rig.press.rest + pose.press;
  rig.beam.node.position.y = rig.beam.rest + pose.beam.y;

  pose.cubes.forEach((c, i) => {
    const n = rig.cubes[i];
    n.visible = c.scale > 0.001;
    n.position.set(...c.pos);
    n.scale.setScalar(Math.max(c.scale, 0.001));
  });
  rig.pkg.visible = pose.pkg.scale > 0.001;
  rig.pkg.position.set(...pose.pkg.pos);
  rig.pkg.scale.setScalar(Math.max(pose.pkg.scale, 0.001));

  rig.root.updateMatrixWorld(true);
  arm.gripper.getWorldPosition(tmp);
  rig.containers.forEach((c, i) => {
    const p = pose.containers[i];
    c.node.visible = !!p;
    if (!p) return;
    if (p.carried) c.node.position.set(tmp.x, tmp.y - 0.33, tmp.z);
    else c.node.position.set(...p.pos);
    c.node.scale.setScalar(Math.max(p.scale, 0.001));
    drawTag(c.tag, p.version, !!p.degraded);
  });

  for (const [k, mats] of Object.entries(rig.leds)) setLed(mats, pose.leds[k as keyof Pose['leds']], time, steady);
  const beam = LED_LOOK[pose.beam.tone];
  for (const m of rig.beamLights) {
    m.emissive.set(pose.beam.tone === 'idle' ? '#bfd9e8' : beam.color);
    m.emissiveIntensity = 0.6 + pose.beam.glow * 3.4;
  }
  for (const m of rig.buildLights) {
    m.emissive.set('#8cc8f0');
    m.emissiveIntensity = 0.5 + pose.buildGlow * 3;
  }
  for (const m of rig.dots) {
    m.emissive.set(pose.terminal.busy ? '#8cc8f0' : '#bfe1f2');
    m.emissiveIntensity = pose.terminal.busy ? 2.2 : 1;
  }
  for (const m of rig.cloudMats) {
    m.color.copy(rig.cloudColor);
    if (pose.cloud === 'degraded') m.color.multiplyScalar(0.84);
  }

  const { terminal, tests, health } = rig.screens;
  if (terminal) drawTerminal(terminal, pose.terminal.lines, pose.terminal.busy);
  if (tests) drawTests(tests, pose.test);
  if (health) drawHealth(health, pose.monitor, scroll);

  const e = rig.engineer;
  const typing = steady ? 0 : pose.engineer.typing;
  e.armL.rotation.x = e.rest.armL.x + Math.sin(time * 17) * 0.06 * typing;
  e.armR.rotation.x = e.rest.armR.x + Math.sin(time * 17 + 1.7) * 0.06 * typing;
  e.head.rotation.y = e.rest.head.y + pose.engineer.look * 0.6;
  rig.cloud.node.position.y = rig.cloud.rest + (pose.cloud === 'busy' && !steady ? Math.sin(time * 1.8) * 0.03 : 0);
}

// ----------------------------------------------------------------------------- scene

function Machine({ quality, reducedMotion, onReady, apiRef, active }: SceneProps & { active: boolean }) {
  const gltf = useModel('pipeline');
  const root = useSceneClone(gltf.scene, quality);
  const rig = useMemo(() => buildRig(root), [root]);
  const { invalidate, gl } = useThree();
  const [hover, setHover] = useState<StageId | null>(null);
  const selected = useSim((s) => s.sim.selected);
  const stages = useSim((s) => s.sim.stages);
  const ready = useRef(false);
  const motion = useRef({ belt: 0, scroll: 0 });
  const activeRef = useRef(active);
  activeRef.current = active;

  const orbit = useOrbit({
    target: VIEW.target,
    azimuth: VIEW.azimuth,
    elevation: VIEW.elevation,
    distance: VIEW.distance,
    azRange: 42,
    elRange: [12, 46],
    reducedMotion,
    apiRef,
  });

  // Free what this mount created (the geometry stays cached for the next visit).
  useEffect(
    () => () => {
      for (const m of rig.owned) m.dispose();
      for (const t of rig.textures) t.dispose();
    },
    [rig],
  );

  // Every state change (a tick while running, a click in the panel) asks for one new frame.
  useEffect(() => {
    const unsub = useSim.subscribe((s, prev) => {
      if (s.sim !== prev.sim && activeRef.current) invalidate();
    });
    return unsub;
  }, [invalidate]);

  useEffect(() => {
    if (active) invalidate();
  }, [active, invalidate]);

  // Canvas text first draws with a fallback font; redraw once the web font is in.
  useEffect(() => {
    let live = true;
    document.fonts?.ready.then(() => {
      if (!live) return;
      for (const s of [rig.screens.terminal, rig.screens.tests, rig.screens.health, ...rig.containers.map((c) => c.tag)]) if (s) s.key = '';
      invalidate();
    });
    return () => {
      live = false;
    };
  }, [rig, invalidate]);

  // Highlight the hovered and the selected module.
  useEffect(() => {
    for (const m of rig.modules) {
      const k = m.id === selected ? 0.26 : m.id === hover ? 0.14 : 0;
      for (const mat of m.mats) {
        mat.emissive.copy(HIGHLIGHT);
        mat.emissiveIntensity = k;
      }
    }
    gl.domElement.style.cursor = hover ? 'pointer' : 'grab';
    invalidate();
  }, [rig, hover, selected, gl, invalidate]);

  useFrame((state, delta) => {
    const sim = getSim();
    const dt = Math.min(delta, 0.1);
    const pose = poseOf(sim, reducedMotion);
    const moving = sim.phase === 'running' || sim.phase === 'rolling-back';
    if (moving && !sim.paused && !reducedMotion) {
      motion.current.belt += pose.belt * dt;
      motion.current.scroll += dt * 6;
    }
    rig.belt.offset.x = -motion.current.belt / 0.12;
    for (const r of rig.rollers) r.rotation.z = -motion.current.belt / 0.042;
    applyPose(rig, pose, state.clock.elapsedTime, reducedMotion || sim.paused, motion.current.scroll);
    const cameraMoving = orbit.update(dt);
    if ((cameraMoving || (moving && !sim.paused)) && activeRef.current) invalidate();
    if (!ready.current) {
      ready.current = true;
      requestAnimationFrame(() => onReady());
    }
  });

  const stageOf = (o: THREE.Object3D | null): StageId | null => {
    for (let n = o; n; n = n.parent) if (n.userData.stage) return n.userData.stage as StageId;
    return null;
  };

  const onMove = (e: ThreeEvent<PointerEvent>) => {
    if (e.pointerType === 'touch' || orbit.dragging()) return;
    const id = stageOf(e.object);
    setHover((h) => (h === id ? h : id));
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (orbit.dragged()) return;
    const id = stageOf(e.object);
    if (!id) return;
    e.stopPropagation();
    dispatch({ type: 'SELECT_STAGE', stage: getSim().selected === id ? null : id });
    feedback();
  };

  const labels = [...new Set([selected, hover].filter(Boolean))] as StageId[];

  return (
    <>
      <primitive object={rig.root} onPointerMove={onMove} onPointerOut={() => setHover(null)} onClick={onClick} />
      {labels.map((id) => {
        const def = MODULES.find((m) => m.id === id)!;
        return (
          <Html key={id} position={def.anchor} center zIndexRange={[20, 10]} style={{ pointerEvents: 'none' }}>
            <div className="scene-label" data-status={stages[id]} data-selected={id === selected || undefined} aria-hidden="true">
              <span className="scene-label__name">{STAGE_LABELS[id]}</span>
              <span className="scene-label__status">{STATUS_WORDS[stages[id]]}</span>
            </div>
          </Html>
        );
      })}
    </>
  );
}

export default function PipelineScene(props: SceneProps) {
  const wrap = useRef<HTMLDivElement>(null);
  const onScreen = useOnScreen(wrap);
  const camera = useMemo(() => {
    const a = (VIEW.azimuth * Math.PI) / 180;
    const e = (VIEW.elevation * Math.PI) / 180;
    const t = VIEW.target;
    return {
      fov: fovFromLens(VIEW.lens, ASPECT),
      position: [
        t.x + VIEW.distance * Math.sin(a) * Math.cos(e),
        t.y + VIEW.distance * Math.sin(e),
        t.z + VIEW.distance * Math.cos(a) * Math.cos(e),
      ] as [number, number, number],
    };
  }, []);
  return (
    <div ref={wrap} className="stage__gl">
      <Stage3D quality={props.quality} camera={camera} label="Interactive 3D model of the delivery machine. The stage buttons below the model do the same as clicking it.">
        <Suspense fallback={null}>
          <Studio
            quality={props.quality}
            shadowSize={4}
            keyPos={[-5.5, 8, 6]}
            contact={{ scale: 9, y: 0, opacity: 0.45, blur: 3.2, far: 0.5 }}
            groundShadow={0.14}
          />
          <Machine {...props} active={onScreen} />
        </Suspense>
      </Stage3D>
    </div>
  );
}
