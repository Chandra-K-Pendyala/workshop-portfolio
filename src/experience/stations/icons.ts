import { Activity, BookOpen, Boxes, Cloud, FolderOpen, Monitor, Radio, Server, Workflow } from 'lucide-react';
import type { StationDef } from './registry';

/** The icon of each station, shared by the 3D labels and the panels. */
export const STATION_ICONS: Record<StationDef['icon'], typeof Monitor> = {
  monitor: Monitor,
  boxes: Boxes,
  workflow: Workflow,
  activity: Activity,
  server: Server,
  cloud: Cloud,
  folder: FolderOpen,
  book: BookOpen,
  radio: Radio,
};
