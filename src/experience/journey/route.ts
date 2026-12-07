import * as THREE from 'three';
import network from '../model/network.json';
import { HOME_VIEW, viewPosition } from '../stations/registry';

/**
 * The visitor's request, from their browser to the workshop.
 *
 * The journey is modelled in its own "local" space (the route runs along -Z, as in the first
 * prototype) and placed in the world so that the tunnel exits straight toward the room: after the
 * exit the camera dollies in along the home view, and the packet dives into the cable ladder over
 * the racks and down into the homelab rack, the server that answers.
 */
export const LOCAL_ROUTE = new THREE.CatmullRomCurve3(
  [
    new THREE.Vector3(0, 2.6, 11),
    new THREE.Vector3(0, 0.9, 4.5),
    new THREE.Vector3(0, 0.15, 0),
    new THREE.Vector3(0.7, 0.35, -6),
    new THREE.Vector3(-0.9, 0.6, -13),
    new THREE.Vector3(0, 0, -20),
    new THREE.Vector3(-2.4, 1.1, -32),
    new THREE.Vector3(2.1, -0.9, -45),
    new THREE.Vector3(-1.5, 0.7, -58),
    new THREE.Vector3(0, 0, -70),
    new THREE.Vector3(0, 0.4, -78),
  ],
  false,
  'centripetal',
);

export const YOU = new THREE.Vector3(0, 0, 0);

function tAtZ(z: number) {
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (lo + hi) / 2;
    if (LOCAL_ROUTE.getPointAt(mid).z > z) lo = mid;
    else hi = mid;
  }
  return (lo + hi) / 2;
}

export const T_YOU = tAtZ(0);
export const T_MOUTH = tAtZ(-20);
export const T_EXIT = tAtZ(-70);

export const ROOM_TARGET = new THREE.Vector3(...HOME_VIEW.target);
export const HOME_POS = new THREE.Vector3(...viewPosition(HOME_VIEW.target, HOME_VIEW.azimuth, HOME_VIEW.polar, HOME_VIEW.distance));
const OUT = HOME_POS.clone().sub(ROOM_TARGET).normalize();
/** Where the camera leaves the journey space and starts dollying in toward the room. */
export const APPROACH_START = ROOM_TARGET.clone().addScaledVector(OUT, 36);

/** Local journey space → world: the route's end lands on APPROACH_START, heading at the room. */
export const JOURNEY_MATRIX = (() => {
  const rot = new THREE.Matrix4().lookAt(APPROACH_START, ROOM_TARGET, new THREE.Vector3(0, 1, 0));
  const anchor = new THREE.Vector3(0, 0.4, -78).applyMatrix4(rot);
  return rot.clone().setPosition(APPROACH_START.clone().sub(anchor));
})();

export const toWorld = (local: THREE.Vector3, out = new THREE.Vector3()) => out.copy(local).applyMatrix4(JOURNEY_MATRIX);

type Routes = Record<string, number[][]>;
export const ROUTES = network as Routes;
export const CORE = new THREE.Vector3(...(ROUTES.kubernetes[0] as [number, number, number]));

/** A polyline as a curve (cables run straight and turn at corners). */
export function polyline(points: number[][]) {
  const path = new THREE.CurvePath<THREE.Vector3>();
  for (let i = 0; i < points.length - 1; i++) {
    path.add(new THREE.LineCurve3(new THREE.Vector3(...(points[i] as [number, number, number])), new THREE.Vector3(...(points[i + 1] as [number, number, number]))));
  }
  return path;
}

/** After the tunnel: the packet's flight from beyond the exit, down into the ladder over the racks. */
export function diveCurve(from: THREE.Vector3) {
  const junction = new THREE.Vector3(...(ROUTES.homelab[0] as [number, number, number]));
  const overLadder = new THREE.Vector3(junction.x, junction.y, -1.7);
  return new THREE.CatmullRomCurve3(
    [
      from.clone(),
      from.clone().lerp(ROOM_TARGET, 0.35).add(new THREE.Vector3(0, 3, 0)),
      ROOM_TARGET.clone().addScaledVector(OUT, 6).add(new THREE.Vector3(0, 3.5, 0)),
      overLadder.clone().add(new THREE.Vector3(0, 1.6, 0.6)),
      overLadder.clone().add(new THREE.Vector3(0, 0.12, 0)),
    ],
    false,
    'centripetal',
  );
}

/** From the ladder, along the cables into the core rack. */
export const LADDER_TO_CORE = polyline([[ROUTES.homelab[0][0], ROUTES.homelab[0][1] + 0.12, -1.7], ...ROUTES.homelab.slice(1)]);
