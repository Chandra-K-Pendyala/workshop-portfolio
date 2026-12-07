import { Bvh, useGLTF, useTexture } from '@react-three/drei';
import { type ThreeEvent, useFrame, useThree } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo } from 'react';
import * as THREE from 'three';
import { content } from '@/content';
import { useWorkshop, type StationId } from '@/store/workshop';
import { smallAtlases } from '../quality';
import { runNextCommand } from './deskTerminal';
import hotspots from './hotspots.json';
import { type ScreenId, screenMaterial, tickScreens } from './screens';
import { Steam } from './Steam';

/**
 * The workshop as modelled and lit in Blender (blender/bake.py): baked lighting on unlit
 * materials, so the browser shows the Blender look. Live parts (screens, LEDs, pods, glass)
 * and movers (drawers, rack doors, robot arm, packages) are separate nodes animated here.
 */

export const MODEL_URL = `/models/workshop.glb?v=${__MODEL_VERSION__}`;
/** The baked atlases (blender/bake.py GROUPS); half-size ones on phones and low-memory devices. */
const GROUPS = ['shell', 'desk', 'ops', 'k8s', 'homelab', 'bench', 'decor'] as const;
type Group = (typeof GROUPS)[number];

const atlasUrls = Object.fromEntries(
  GROUPS.map((g) => [g, `/models/bake_${g}${smallAtlases ? '_2k' : ''}.webp?v=${__MODEL_VERSION__}`]),
) as Record<Group, string>;

interface Toggle {
  open: boolean;
  t: number;
}
interface Drawer extends Toggle {
  obj: THREE.Object3D;
  rest: THREE.Vector3;
  slide: THREE.Vector3;
}
interface Hinge extends Toggle {
  pivot: THREE.Group;
  axis: THREE.Vector3;
  angle: number;
}

export interface WorkshopParts {
  stationMaterials: Map<string, THREE.MeshBasicMaterial[]>;
  drawers: Map<string, Drawer>;
  doors: Map<string, Hinge>;
  gate: Hinge | null;
  leds: { obj: THREE.Object3D; rate: number; phase: number }[];
  pods: Map<string, THREE.Mesh>;
  packages: { obj: THREE.Object3D; from: THREE.Vector3; to: THREE.Vector3; index: number }[];
  robot: { shoulder?: THREE.Object3D; elbow?: THREE.Object3D };
  floaters: { obj: THREE.Object3D; y: number; phase: number }[];
  glows: Map<string, THREE.MeshBasicMaterial>;
}

/** Shared handle so simulations and panels can drive the model (pods, packages, gate). */
export const workshopParts: { current: WorkshopParts | null } = { current: null };

/** setup() changes the scene it is given (materials, hinge groups), so it runs once per loaded scene. */
const partsByScene = new WeakMap<THREE.Object3D, WorkshopParts>();

function hash(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return (h >>> 0) / 4294967295;
}

function hingeFor(root: THREE.Object3D, objs: THREE.Object3D[], pivot: number[], axis: number[], angle: number): Hinge {
  const group = new THREE.Group();
  group.position.set(pivot[0], pivot[1], pivot[2]);
  root.add(group);
  group.updateMatrixWorld(true);
  objs.forEach((o) => group.attach(o));
  return { pivot: group, axis: new THREE.Vector3(axis[0], axis[1], axis[2]).normalize(), angle, open: false, t: 0 };
}

function setup(root: THREE.Object3D, maps: Record<Group, THREE.Texture>): WorkshopParts {
  const parts: WorkshopParts = {
    stationMaterials: new Map(),
    drawers: new Map(),
    doors: new Map(),
    gate: null,
    leds: [],
    pods: new Map(),
    packages: [],
    robot: {},
    floaters: [],
    glows: new Map(),
  };
  const baked = new Map<string, THREE.MeshBasicMaterial>();
  const bakedFor = (atlas: Group, station: string) => {
    const key = `${atlas}|${station}`;
    let m = baked.get(key);
    if (!m) {
      // Double-sided: leaves, curtains and paper are single sheets in the model.
      m = new THREE.MeshBasicMaterial({ map: maps[atlas], toneMapped: false, side: THREE.DoubleSide });
      baked.set(key, m);
      const list = parts.stationMaterials.get(station) ?? [];
      list.push(m);
      parts.stationMaterials.set(station, list);
    }
    return m;
  };
  const glowFor = (color: string) => {
    let m = parts.glows.get(color);
    if (!m) {
      m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.15), toneMapped: false });
      parts.glows.set(color, m);
    }
    return m;
  };
  // Rack glass: a faint tinted sheen, so the lit servers inside still glow through in the dark room.
  const glass = new THREE.MeshBasicMaterial({ color: '#9fc4c0', transparent: true, opacity: 0.06, depthWrite: false });
  const doorParts = new Map<string, THREE.Object3D[]>();
  const doorInfo = new Map<string, { pivot: number[]; axis: number[]; angle: number }>();
  const gateParts: THREE.Object3D[] = [];
  let gateInfo: { pivot: number[]; axis: number[] } | null = null;

  root.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    const ud = mesh.userData as Record<string, unknown>;
    const atlas = ud.atlas as Group | undefined;
    const dyn = (ud.dynamic as string | undefined) ?? '';
    const mover = (ud.mover as string | undefined) ?? '';
    const station = (ud.station as string | undefined) ?? 'shell';
    mesh.matrixAutoUpdate = Boolean(mover || dyn);
    if (!mesh.matrixAutoUpdate) mesh.updateMatrix();

    if (atlas && maps[atlas]) {
      mesh.material = bakedFor(atlas, station);
    } else if (dyn.startsWith('screen:')) {
      mesh.material = screenMaterial(dyn.slice(7) as ScreenId);
    } else if (dyn === 'glass') {
      mesh.material = glass;
      mesh.renderOrder = 2;
      const door = ud.door as string | undefined;
      if (door) doorParts.set(door, [...(doorParts.get(door) ?? []), mesh]);
    } else if (dyn === 'led') {
      mesh.material = glowFor((ud.color as string) ?? '#a9e8bd');
      parts.leds.push({ obj: mesh, rate: 0.4 + hash(mesh.name) * 2.2, phase: hash(mesh.name + 'p') * 10 });
    } else if (dyn.startsWith('pod:')) {
      mesh.material = new THREE.MeshBasicMaterial({ color: (ud.color as string) ?? '#bfeccd', toneMapped: false });
      parts.pods.set(dyn.slice(4), mesh);
    } else if (dyn === 'glow:scanner' || dyn === 'glow:dock' || dyn === 'button:approve' || dyn === 'glow:lamp' || dyn === 'glow:radio') {
      // Their own material: the CI/CD factory recolours these by pipeline state; the lamp and radio switch off.
      const m = new THREE.MeshBasicMaterial({ color: new THREE.Color((ud.color as string) ?? '#ffffff'), toneMapped: false });
      m.userData.base = m.color.clone();
      mesh.material = m;
      parts.glows.set(dyn, m);
    } else {
      mesh.material = glowFor((ud.color as string) ?? '#ffffff');
    }

    if (mover.startsWith('drawer:')) {
      const slide = (ud.slide as number[]) ?? [0, 0, 0.28];
      parts.drawers.set(mover, { obj: mesh, rest: mesh.position.clone(), slide: new THREE.Vector3(...slide), open: false, t: 0 });
    } else if (mover.startsWith('door:')) {
      doorParts.set(mover, [...(doorParts.get(mover) ?? []), mesh]);
      doorInfo.set(mover, { pivot: ud.pivot as number[], axis: ud.axis as number[], angle: (ud.angle as number) ?? -1.7 });
    } else if (mover === 'gate' || dyn === 'gate') {
      gateParts.push(mesh);
      if (ud.pivot) gateInfo = { pivot: ud.pivot as number[], axis: ud.axis as number[] };
    }
    if (dyn.startsWith('package:')) {
      const from = (ud.belt_from as number[]) ?? [0, 0, 0];
      const to = (ud.belt_to as number[]) ?? [0, 0, 0];
      parts.packages.push({ obj: mesh, from: new THREE.Vector3(...from), to: new THREE.Vector3(...to), index: Number(dyn.slice(8)) });
    }
    if (dyn === 'robot:shoulder') parts.robot.shoulder = mesh;
    if (dyn === 'robot:elbow') parts.robot.elbow = mesh;
    if (dyn.startsWith('cloud:') || mover === 'bubble' || dyn === 'bubble') {
      parts.floaters.push({ obj: mesh, y: mesh.position.y, phase: hash(mesh.name) * 6 });
    }
  });

  doorParts.forEach((objs, tag) => {
    const info = doorInfo.get(tag);
    if (info?.pivot) parts.doors.set(tag, hingeFor(root, objs, info.pivot, info.axis, info.angle));
  });
  if (gateParts.length && gateInfo) {
    const g = gateInfo as { pivot: number[]; axis: number[] };
    parts.gate = hingeFor(root, gateParts, g.pivot, g.axis, 1.35);
  }
  return parts;
}

const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);
const q = new THREE.Quaternion();

/** Small props inside the joined, baked station meshes, found by where a click lands (blender/hotspots.py). */
type HotspotId = keyof typeof hotspots;
const HOT = (Object.entries(hotspots) as [HotspotId, { at: number[]; r: number }][]).map(([id, h]) => ({ id, at: new THREE.Vector3(h.at[0], h.at[1], h.at[2]), r: h.r }));

function hotspotAt(p: THREE.Vector3): HotspotId | null {
  let best: HotspotId | null = null;
  let bestD = Infinity;
  for (const h of HOT) {
    const d = p.distanceTo(h.at);
    if (d <= h.r * 1.1 && d < bestD) {
      best = h.id;
      bestD = d;
    }
  }
  return best;
}

/** The drawer that holds the "IT'S ALWAYS DNS" note (blender/wsstations.py DRAWER_CONTENTS). */
const DNS_DRAWER = 'drawer:drawers:3';
/** The radio in the contact corner; its dial glows while it plays. */
const radio = { on: true };

function stepToggle(t: Toggle, dt: number, speed = 2.2) {
  t.t = THREE.MathUtils.clamp(t.t + (t.open ? dt : -dt) * speed, 0, 1);
  return ease(t.t);
}

export function WorkshopModel() {
  // No Draco or meshopt: the model is plain glTF, so nothing compiles WebAssembly (the CSP forbids it).
  const { scene } = useGLTF(MODEL_URL, false, false);
  const maps = useTexture(atlasUrls) as Record<Group, THREE.Texture>;
  // Oblique surfaces (the floor, desk tops) stay sharp with the GPU's full anisotropic filtering.
  const anisotropy = useThree((s) => s.gl.capabilities.getMaxAnisotropy());
  const reducedMotion = useWorkshop((s) => s.reducedMotion);
  const parts = useMemo(() => {
    const known = partsByScene.get(scene);
    if (known) return known;
    Object.values(maps).forEach((t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.flipY = false;
      t.anisotropy = anisotropy;
      t.needsUpdate = true;
    });
    const p = setup(scene, maps);
    partsByScene.set(scene, p);
    return p;
  }, [scene, maps, anisotropy]);
  // Published after commit, so the simulations always drive the parts on screen.
  useLayoutEffect(() => {
    workshopParts.current = parts;
  }, [parts]);

  // Hover brightens a station, focus dims the others: the world itself shows what is clickable.
  const hovered = useWorkshop((s) => s.hovered);
  const focused = useWorkshop((s) => s.focused);
  const lampOn = useWorkshop((s) => s.lampOn);
  useEffect(() => {
    const lamp = parts.glows.get('glow:lamp');
    if (lamp) lamp.color.copy(lamp.userData.base as THREE.Color).multiplyScalar(lampOn ? 1 : 0.28);
    parts.stationMaterials.forEach((mats, station) => {
      let v = 1;
      // The lamp's light is baked in, so switching it off dims the desk corner instead.
      if (station === 'desk' && !lampOn) v *= 0.8;
      if (focused && station !== focused && station !== 'shell' && station !== 'clutter') v = 0.8;
      else if (focused && (station === 'shell' || station === 'clutter')) v = 0.88;
      if (!focused && hovered === station) v = 1.1;
      mats.forEach((m) => m.color.setScalar(v));
    });
  }, [hovered, focused, lampOn, parts]);

  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    tickScreens(dt, t, reducedMotion);
    const dial = parts.glows.get('glow:radio');
    if (dial) dial.color.copy(dial.userData.base as THREE.Color).multiplyScalar(radio.on ? (reducedMotion ? 1 : 0.92 + 0.08 * Math.sin(t * 2.4)) : 0.3);
    parts.drawers.forEach((d) => {
      const k = stepToggle(d, dt);
      d.obj.position.copy(d.rest).addScaledVector(d.slide, k);
    });
    parts.doors.forEach((h) => {
      const k = stepToggle(h, dt, 1.4);
      h.pivot.quaternion.copy(q.setFromAxisAngle(h.axis, h.angle * k));
    });
    if (parts.gate) {
      const k = stepToggle(parts.gate, dt, 2.5);
      parts.gate.pivot.quaternion.copy(q.setFromAxisAngle(parts.gate.axis, parts.gate.angle * k));
    }
    if (reducedMotion) return;
    parts.leds.forEach((l) => {
      l.obj.visible = Math.sin(t * l.rate * Math.PI * 2 + l.phase) + Math.sin(t * 0.37 + l.phase) > -0.6;
    });
    if (parts.robot.shoulder) parts.robot.shoulder.rotation.y = Math.sin(t * 0.7) * 0.35;
    if (parts.robot.elbow) parts.robot.elbow.rotation.z = Math.sin(t * 1.4) * 0.18;
    parts.floaters.forEach((f) => {
      f.obj.position.y = f.y + Math.sin(t * 1.1 + f.phase) * 0.018;
    });
  });

  const focus = useWorkshop((s) => s.focus);
  const setHovered = useWorkshop((s) => s.setHovered);
  const toast = useWorkshop((s) => s.showToast);
  const toggleLamp = useWorkshop((s) => s.toggleLamp);
  const openProject = useWorkshop((s) => s.openProject);

  const stationOf = (e: ThreeEvent<PointerEvent | MouseEvent>) => {
    let o: THREE.Object3D | null = e.object;
    while (o && !o.userData.station) o = o.parent;
    return (o?.userData.station as string | undefined) ?? null;
  };

  /** What a click on this spot does once its station is in view, or null when it only focuses the station. */
  const interaction = (e: ThreeEvent<PointerEvent | MouseEvent>, current: StationId | null): (() => void) | null => {
    const ud = e.object.userData as Record<string, string>;
    const mover = ud.mover ?? '';
    const dyn = ud.dynamic ?? '';
    const spot = hotspotAt(e.point);
    if (current === 'desk') {
      if (mover.startsWith('drawer:'))
        return () => {
          const d = parts.drawers.get(mover);
          if (!d) return;
          d.open = !d.open;
          if (d.open && mover === DNS_DRAWER) toast('🗒️ You found the oldest truth in operations: it’s always DNS.');
        };
      if (dyn === 'screen:desk-main') return () => toast(`⌨️ $ ${runNextCommand()}`);
      if (spot === 'duck') return () => toast('🦆 Rubber duck debugging: explain the bug out loud, and the answer often appears.');
      if (spot === 'mug') return () => toast('☕ Still warm. Coffee: the most reliable dependency in this workshop.');
      if (spot === 'lamp' || dyn === 'glow:lamp')
        return () => {
          toggleLamp();
          toast(useWorkshop.getState().lampOn ? '💡 Lamp on.' : '🌙 Lamp off. The monitors glow a little brighter now.');
        };
    }
    const door = ud.door ?? (mover.startsWith('door:') ? mover : '');
    if (door && (current === 'kubernetes' || current === 'homelab'))
      return () => {
        const h = parts.doors.get(door);
        if (h) h.open = !h.open;
      };
    if (current === 'contact') {
      if (spot === 'radio' || dyn === 'glow:radio')
        return () => {
          radio.on = !radio.on;
          toast(radio.on ? '📻 Radio on: lo-fi beats and the hum of a healthy server room.' : '📻 Radio off. Quiet hours, perfect for reading logs.');
        };
      if (spot === 'phone') return () => toast('☎️ This phone is a prop. The real lines are in the panel: GitHub, LinkedIn and email.');
    }
    if (current === 'projects' && spot) {
      const project = content.projects.find((p) => p.object === spot);
      if (project) return () => openProject(project.id);
    }
    return null;
  };

  const onClick = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; // a drag, not a click
    e.stopPropagation();
    const act = interaction(e, useWorkshop.getState().focused);
    if (act) {
      act();
      return;
    }
    const station = stationOf(e);
    if (station && station !== 'shell' && station !== 'clutter') focus(station as StationId);
  };

  return (
    <Bvh firstHitOnly>
      <primitive
        object={scene}
        onClick={onClick}
        onPointerMove={(e: ThreeEvent<PointerEvent>) => {
          e.stopPropagation();
          const st = stationOf(e);
          const valid = st && st !== 'shell' && st !== 'clutter' ? (st as StationId) : null;
          if (useWorkshop.getState().hovered !== valid) setHovered(valid);
          const current = useWorkshop.getState().focused;
          // Inside a station, only the things that respond show a pointer.
          const clickable = current ? current !== valid || interaction(e, current) !== null : valid !== null;
          document.body.style.cursor = clickable && valid ? 'pointer' : '';
        }}
        onPointerOut={() => {
          setHovered(null);
          document.body.style.cursor = '';
        }}
      />
      <Steam position={[-2.34, 0.9, -0.05]} />
      <Steam position={[2.2, 0.88, -2.04]} />
    </Bvh>
  );
}

useGLTF.preload(MODEL_URL, false, false);
