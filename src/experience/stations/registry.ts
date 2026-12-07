import type { StationId } from '@/store/workshop';

type V3 = [number, number, number];

export interface StationDef {
  id: StationId;
  /** Label shown on the pill above the station. */
  name: string;
  /** One line describing what the visitor finds there. */
  blurb: string;
  icon: 'monitor' | 'boxes' | 'workflow' | 'activity' | 'server' | 'cloud' | 'folder' | 'book' | 'radio';
  /** Where the label floats, in world units. */
  anchor: V3;
  /** What the camera looks at when the station is selected. */
  target: V3;
  /** Camera angles (radians) and distance used when the station is selected. */
  view: { azimuth: number; polar: number; distance: number };
  /** How far the camera pulls back from `view.distance` in the browser (default 1.45). */
  zoom?: number;
}

const deg = (d: number) => (d * Math.PI) / 180;

/** Mirrors blender/wsroom.py VIEWS and the layout in blender/wsstations.py. */
export const STATIONS: StationDef[] = [
  {
    id: 'desk',
    name: 'Main Desk',
    blurb: 'About me, and a terminal that answers',
    icon: 'monitor',
    anchor: [-2.7, 1.95, -0.3],
    target: [-2.55, 1.0, -0.35],
    view: { azimuth: deg(74), polar: deg(64), distance: 6.4 },
  },
  {
    id: 'kubernetes',
    name: 'Kubernetes Rack',
    blurb: 'Deploy, scale and break a tiny cluster',
    icon: 'boxes',
    anchor: [-0.38, 2.32, -0.7],
    target: [-0.12, 1.0, -0.95],
    view: { azimuth: deg(30), polar: deg(66), distance: 5.2 },
  },
  {
    id: 'homelab',
    name: 'Homelab Rack',
    blurb: 'What runs on my self-hosted servers',
    icon: 'server',
    anchor: [0.92, 2.44, -0.7],
    target: [0.63, 1.0, -0.95],
    view: { azimuth: deg(30), polar: deg(66), distance: 5.2 },
  },
  {
    id: 'cicd',
    name: 'CI/CD Factory',
    blurb: 'Watch a release go from code to deploy',
    icon: 'workflow',
    anchor: [-1.65, 2.42, -2.3],
    target: [-1.65, 1.15, -2.2],
    view: { azimuth: deg(4), polar: deg(64), distance: 5.4 },
    zoom: 1.2,
  },
  {
    id: 'monitoring',
    name: 'Monitoring Desk',
    blurb: 'Investigate a sample incident',
    icon: 'activity',
    anchor: [1.9, 2.12, -2.3],
    target: [1.9, 1.15, -2.2],
    view: { azimuth: deg(18), polar: deg(64), distance: 5.6 },
  },
  {
    id: 'career',
    name: 'Career Shelf',
    blurb: 'Experience, skills and certifications',
    icon: 'book',
    anchor: [-2.75, 2.6, -2.0],
    target: [-2.75, 1.15, -2.03],
    view: { azimuth: deg(70), polar: deg(70), distance: 5.8 },
  },
  {
    id: 'projects',
    name: 'Prototype Bench',
    blurb: 'Things I have built',
    icon: 'folder',
    anchor: [0.1, 1.32, 1.0],
    target: [0.1, 0.8, 1.0],
    view: { azimuth: deg(30), polar: deg(58), distance: 5.2 },
    zoom: 0.95,
  },
  {
    id: 'cloud',
    name: 'Cloud Model',
    blurb: 'A miniature AWS architecture',
    icon: 'cloud',
    anchor: [2.05, 1.48, 1.15],
    target: [2.05, 0.6, 1.15],
    view: { azimuth: deg(42), polar: deg(50), distance: 4.6 },
    zoom: 1.15,
  },
  {
    id: 'contact',
    name: 'Contact Corner',
    blurb: 'Say hello',
    icon: 'radio',
    anchor: [-2.7, 1.3, 1.95],
    target: [-2.7, 0.75, 1.95],
    view: { azimuth: deg(66), polar: deg(60), distance: 4.6 },
  },
];

export const stationById = Object.fromEntries(STATIONS.map((s) => [s.id, s])) as Record<StationId, StationDef>;

/** The full-workshop view. */
export const HOME_VIEW = {
  target: [0, 0.8, 0] as V3,
  azimuth: deg(45),
  polar: deg(57),
  distance: 20.5,
};

export function viewPosition(target: V3, azimuth: number, polar: number, distance: number): V3 {
  return [
    target[0] + distance * Math.sin(polar) * Math.sin(azimuth),
    target[1] + distance * Math.cos(polar),
    target[2] + distance * Math.sin(polar) * Math.cos(azimuth),
  ];
}
