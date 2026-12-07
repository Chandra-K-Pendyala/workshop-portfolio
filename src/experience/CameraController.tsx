import { CameraControls, CameraControlsImpl } from '@react-three/drei';
import { useThree } from '@react-three/fiber';
import { useCallback, useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useWorkshop } from '@/store/workshop';
import { panelCover } from '@/ui/layout';
import { HOME_VIEW, stationById, viewPosition } from './stations/registry';

const deg = (d: number) => (d * Math.PI) / 180;
const { ACTION } = CameraControlsImpl;

/** Station views pull back a little so each corner still reads as part of the miniature room. */
const STATION_ZOOM = 1.45;

/** Desktop layouts tuned at 16:10; narrower screens move the camera back to fit. */
export function fitFactor(aspect: number) {
  return aspect >= 1.45 ? 1 : Math.min(2.6, 1.45 / Math.max(aspect, 0.4));
}

export function CameraController() {
  const ref = useRef<CameraControlsImpl>(null!);
  const camera = useThree((s) => s.camera) as THREE.PerspectiveCamera;
  const size = useThree((s) => s.size);
  const phase = useWorkshop((s) => s.phase);
  const focused = useWorkshop((s) => s.focused);
  const exploring = useWorkshop((s) => s.exploring);
  const reducedMotion = useWorkshop((s) => s.reducedMotion);

  const aspect = size.width / Math.max(1, size.height);

  /** Shift the view so the room sits beside (desktop) or below (phone) the hero text. */
  const heroOffset = useCallback(
    (distance: number) => {
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance;
      const halfW = halfH * aspect;
      if (aspect >= 1.15) return { x: -halfW * 0.34, y: -halfH * 0.03 };
      return { x: 0, y: -halfH * 0.5 };
    },
    [aspect, camera.fov],
  );

  /** Shift a station view so it sits in the part of the screen the panel leaves free. */
  const panelOffset = useCallback(
    (distance: number) => {
      const halfH = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * distance;
      const halfW = halfH * aspect;
      const { width: w, height: h } = size;
      const cover = panelCover(w, h);
      const shiftX = cover.right / 2;
      const shiftY = h / 2 - (cover.top + (h - cover.bottom)) / 2;
      return { x: (shiftX * 2 * halfW) / w, y: (shiftY * 2 * halfH) / h };
    },
    [aspect, camera.fov, size],
  );

  const goHome = useCallback(
    (animate: boolean) => {
      const c = ref.current;
      const showHero = !useWorkshop.getState().exploring;
      // Beside the hero the whole room shows; once exploring, the camera comes in so the room fills the frame.
      const distance = HOME_VIEW.distance * fitFactor(aspect) * (aspect >= 1.15 ? 1 : 0.95) * (showHero ? 1.06 : 0.74);
      const pos = viewPosition(HOME_VIEW.target, HOME_VIEW.azimuth, HOME_VIEW.polar, distance);
      c.setLookAt(...pos, ...HOME_VIEW.target, animate);
      const off = showHero ? heroOffset(distance) : { x: 0, y: 0 };
      c.setFocalOffset(off.x, off.y, 0, animate);
    },
    [aspect, heroOffset],
  );

  const frameStation = useCallback(
    (id: NonNullable<ReturnType<typeof useWorkshop.getState>['focused']>, animate: boolean) => {
      const c = ref.current;
      const s = stationById[id];
      const distance = s.view.distance * (s.zoom ?? STATION_ZOOM) * fitFactor(aspect);
      const pos = viewPosition(s.target, s.view.azimuth, s.view.polar, distance);
      c.setLookAt(...pos, ...s.target, animate);
      const off = panelOffset(distance);
      c.setFocalOffset(off.x, off.y, 0, animate);
    },
    [aspect, panelOffset],
  );

  // Limits and controls, once.
  useEffect(() => {
    const c = ref.current;
    c.minPolarAngle = deg(22);
    c.maxPolarAngle = deg(82);
    c.minAzimuthAngle = deg(-4);
    c.maxAzimuthAngle = deg(94);
    c.minDistance = 2.6;
    c.maxDistance = 60;
    c.smoothTime = 0.5;
    c.draggingSmoothTime = 0.14;
    c.dollyToCursor = true;
    c.mouseButtons.left = ACTION.ROTATE;
    c.mouseButtons.right = ACTION.TRUCK;
    c.mouseButtons.wheel = ACTION.DOLLY;
    c.touches.one = ACTION.TOUCH_ROTATE;
    c.touches.two = ACTION.TOUCH_DOLLY_TRUCK;
    c.setBoundary(new THREE.Box3(new THREE.Vector3(-4.0, -0.6, -3.6), new THREE.Vector3(4.0, 3.2, 4.0)));
    // Take over from wherever the journey left the camera; from far away (no journey, or skipped
    // mid-tunnel) start just outside the room. Then glide into the home framing.
    const target = new THREE.Vector3(...HOME_VIEW.target);
    if (camera.position.distanceTo(target) > 40) {
      const from = viewPosition(HOME_VIEW.target, HOME_VIEW.azimuth + deg(12), HOME_VIEW.polar - deg(10), HOME_VIEW.distance * fitFactor(aspect) * 1.35);
      c.setLookAt(...from, ...HOME_VIEW.target, false);
    } else {
      c.setLookAt(camera.position.x, camera.position.y, camera.position.z, ...HOME_VIEW.target, false);
    }
    c.smoothTime = reducedMotion ? 0 : 1.1;
    goHome(!reducedMotion);
    const t = window.setTimeout(() => (c.smoothTime = 0.5), 1800);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Station focus and return.
  useEffect(() => {
    if (phase === 'loading') return;
    const animate = !reducedMotion;
    if (!focused) {
      goHome(animate);
      return;
    }
    frameStation(focused, animate);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focused]);

  // Hero collapse and resize keep the framing right.
  useEffect(() => {
    if (phase !== 'ready') return;
    if (focused) frameStation(focused, !reducedMotion);
    else goHome(!reducedMotion);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [exploring, size.width, size.height]);

  return <CameraControls ref={ref} makeDefault />;
}
