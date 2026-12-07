/**
 * Room dimensions, mirrored from blender/wsroom.py. Units are roughly metres; the corner of the two
 * walls is at (minX, minZ). The scene itself comes from the baked model (public/models/workshop.glb).
 */
export const ROOM = {
  minX: -3.0,
  maxX: 3.0,
  minZ: -2.6,
  maxZ: 2.6,
  wallT: 0.2,
  wallH: 2.6,
  baseY: -0.4,
} as const;
