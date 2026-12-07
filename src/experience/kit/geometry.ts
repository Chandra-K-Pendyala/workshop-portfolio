import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Cached geometry builders. Soft, bevelled shapes everywhere: rounded boxes, lathed pots
 * and mugs, curved leaves. Identical sizes share one geometry.
 */

const cache = new Map<string, THREE.BufferGeometry>();

function cached(key: string, make: () => THREE.BufferGeometry) {
  let g = cache.get(key);
  if (!g) {
    g = make();
    cache.set(key, g);
  }
  return g;
}

const f = (n: number) => n.toFixed(4);

export function roundedBox(w: number, h: number, d: number, radius = 0.03, segments = 3) {
  const r = Math.max(0.0005, Math.min(radius, w / 2 - 0.0005, h / 2 - 0.0005, d / 2 - 0.0005));
  return cached(`rb|${f(w)}|${f(h)}|${f(d)}|${f(r)}|${segments}`, () => new RoundedBoxGeometry(w, h, d, segments, r));
}

/** Lathe from [radius, height] pairs, rotated around the Y axis. */
export function lathe(key: string, points: [number, number][], segments = 32) {
  return cached(`lathe|${key}|${segments}`, () =>
    new THREE.LatheGeometry(
      points.map(([x, y]) => new THREE.Vector2(x, y)),
      segments,
    ),
  );
}

export function cylinder(rt: number, rb: number, h: number, seg = 24) {
  return cached(`cyl|${f(rt)}|${f(rb)}|${f(h)}|${seg}`, () => new THREE.CylinderGeometry(rt, rb, h, seg));
}

export function sphere(r: number, w = 24, h = 16) {
  return cached(`sph|${f(r)}|${w}|${h}`, () => new THREE.SphereGeometry(r, w, h));
}

export function capsule(r: number, len: number, cap = 6, radial = 16) {
  return cached(`cap|${f(r)}|${f(len)}|${cap}|${radial}`, () => new THREE.CapsuleGeometry(r, len, cap, radial));
}

export function torus(r: number, tube: number, radial = 12, tubular = 32, arc = Math.PI * 2) {
  return cached(`tor|${f(r)}|${f(tube)}|${radial}|${tubular}|${f(arc)}`, () => new THREE.TorusGeometry(r, tube, radial, tubular, arc));
}

export function cone(r: number, h: number, seg = 16) {
  return cached(`cone|${f(r)}|${f(h)}|${seg}`, () => new THREE.ConeGeometry(r, h, seg));
}

export function plane(w: number, h: number) {
  return cached(`plane|${f(w)}|${f(h)}`, () => new THREE.PlaneGeometry(w, h));
}

/** A soft rounded disc (a lathe with rounded rim), for rugs, coasters and plates. */
export function softDisc(radius: number, thickness: number, segments = 64) {
  const r = radius;
  const t = thickness;
  const e = Math.min(t * 0.6, r * 0.2);
  return lathe(
    `disc-${f(r)}-${f(t)}`,
    [
      [0, 0],
      [r - e, 0],
      [r - e * 0.25, t * 0.15],
      [r, t * 0.5],
      [r - e * 0.25, t * 0.85],
      [r - e, t],
      [0, t],
    ],
    segments,
  );
}

/**
 * A curved leaf pointing up +Y: pointed at both ends, cupped across its width and bent
 * back along its length. Used for every plant in the room.
 */
export function leafGeometry(len = 1, width = 0.42, cup = 0.16, bend = 0.22, segU = 10, segV = 4) {
  return cached(`leaf|${f(len)}|${f(width)}|${f(cup)}|${f(bend)}|${segU}|${segV}`, () => {
    const pos: number[] = [];
    const uv: number[] = [];
    const idx: number[] = [];
    for (let i = 0; i <= segU; i++) {
      const u = i / segU;
      const half = width * 0.5 * Math.pow(Math.sin(Math.PI * Math.pow(u, 0.85)), 0.8);
      for (let j = 0; j <= segV; j++) {
        const v = (j / segV) * 2 - 1;
        // Edges curl toward -Z (up once the leaf tilts outward); the tip droops toward +Z.
        pos.push(v * half, u * len, -cup * v * v * half * 2 + bend * u * u * len);
        uv.push(j / segV, u);
      }
    }
    const row = segV + 1;
    for (let i = 0; i < segU; i++) {
      for (let j = 0; j < segV; j++) {
        const a = i * row + j;
        const b = a + row;
        idx.push(a, b, a + 1, b, b + 1, a + 1);
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  });
}

/** A heart-shaped pothos leaf: wide near the base, pointed at the tip. */
export function heartLeafGeometry(len = 1) {
  return cached(`heart|${f(len)}`, () => {
    const s = new THREE.Shape();
    s.moveTo(0, 0);
    s.bezierCurveTo(-0.55, 0.1, -0.6, 0.62, 0, 1);
    s.bezierCurveTo(0.6, 0.62, 0.55, 0.1, 0, 0);
    const g = new THREE.ShapeGeometry(s, 10);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setXYZ(i, x * len, y * len, (x * x * 0.5 - y * y * 0.15) * len);
    }
    g.computeVertexNormals();
    return g;
  });
}

/** A tube along points, for cables, vines and lamp arms. */
export function tube(key: string, points: [number, number, number][], radius: number, segments = 32) {
  return cached(`tube|${key}|${f(radius)}|${segments}`, () => {
    const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p)));
    return new THREE.TubeGeometry(curve, segments, radius, 8, false);
  });
}

/** A rounded rectangle outline extruded into a soft frame (picture frames, signs). */
export function roundedRectShape(w: number, h: number, r: number) {
  const s = new THREE.Shape();
  const x = -w / 2;
  const y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}

/** A puffy cloud made of overlapping spheres, merged into one geometry. */
export function cloudGeometry(seed = 1) {
  return cached(`cloud|${seed}`, () => {
    const blobs: [number, number, number, number][] = [
      [0, 0, 0, 0.32],
      [-0.3, -0.06, 0.02, 0.24],
      [0.32, -0.05, 0, 0.26],
      [-0.12, 0.16, -0.02, 0.24],
      [0.16, 0.14, 0.04, 0.22],
      [0.55, -0.12, 0.02, 0.16],
      [-0.52, -0.13, 0, 0.15],
    ];
    const parts = blobs.map(([x, y, z, r]) => {
      const g = new THREE.SphereGeometry(r, 24, 16);
      g.translate(x, y, z);
      return g;
    });
    return mergeGeometries(parts);
  });
}

function mergeGeometries(parts: THREE.BufferGeometry[]) {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  let offset = 0;
  for (const g of parts) {
    const p = g.attributes.position as THREE.BufferAttribute;
    const n = g.attributes.normal as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      positions.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
    }
    const index = g.index!;
    for (let i = 0; i < index.count; i++) indices.push(index.getX(i) + offset);
    offset += p.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(normals, 3));
  out.setIndex(indices);
  return out;
}
