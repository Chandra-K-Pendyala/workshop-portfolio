import * as THREE from 'three';

/**
 * Shared materials. Every surface is a soft, matte MeshStandardMaterial, cached by its
 * settings so a hundred drawers share one material instead of a hundred.
 */

export interface MatOptions {
  roughness?: number;
  metalness?: number;
  emissive?: string;
  emissiveIntensity?: number;
  map?: THREE.Texture | null;
  roughnessMap?: THREE.Texture | null;
  transparent?: boolean;
  opacity?: number;
  side?: THREE.Side;
  depthWrite?: boolean;
  envMapIntensity?: number;
}

const materialCache = new Map<string, THREE.MeshStandardMaterial>();

function textureKey(t: THREE.Texture | null | undefined) {
  return t ? t.uuid : '-';
}

export function mat(color: string, o: MatOptions = {}): THREE.MeshStandardMaterial {
  const key = [
    color,
    o.roughness ?? 0.74,
    o.metalness ?? 0,
    o.emissive ?? '-',
    o.emissiveIntensity ?? 1,
    textureKey(o.map),
    textureKey(o.roughnessMap),
    o.transparent ? 1 : 0,
    o.opacity ?? 1,
    o.side ?? THREE.FrontSide,
    o.depthWrite ?? true,
    o.envMapIntensity ?? 1,
  ].join('|');
  let m = materialCache.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({
      color,
      roughness: o.roughness ?? 0.74,
      metalness: o.metalness ?? 0,
      emissive: o.emissive ? new THREE.Color(o.emissive) : new THREE.Color('#000000'),
      emissiveIntensity: o.emissiveIntensity ?? 1,
      map: o.map ?? null,
      roughnessMap: o.roughnessMap ?? null,
      transparent: o.transparent ?? false,
      opacity: o.opacity ?? 1,
      side: o.side ?? THREE.FrontSide,
      depthWrite: o.depthWrite ?? true,
      envMapIntensity: o.envMapIntensity ?? 1,
    });
    materialCache.set(key, m);
  }
  return m;
}

const glowCache = new Map<string, THREE.MeshBasicMaterial>();

/** An unlit glowing material for bulbs, LEDs and window light. */
export function glow(color: string, strength = 1): THREE.MeshBasicMaterial {
  const key = `${color}|${strength}`;
  let m = glowCache.get(key);
  if (!m) {
    m = new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(strength), toneMapped: false });
    glowCache.set(key, m);
  }
  return m;
}

/** A small deterministic random generator, so procedural details look the same on every visit. */
export function seeded(seed: number) {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function canvasTexture(
  width: number,
  height: number,
  draw: (g: CanvasRenderingContext2D, w: number, h: number) => void,
  opts: { repeat?: boolean; srgb?: boolean } = {},
): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext('2d')!;
  draw(g, width, height);
  const t = new THREE.CanvasTexture(canvas);
  if (opts.srgb !== false) t.colorSpace = THREE.SRGBColorSpace;
  if (opts.repeat) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.anisotropy = 4;
  return t;
}

let woodGrain: THREE.CanvasTexture | null = null;

/**
 * A light, greyscale wood grain. Materials tint it with their own colour, so one texture
 * serves the floor planks, desks and the beams on top of the walls.
 */
export function woodGrainTexture(): THREE.CanvasTexture {
  if (woodGrain) return woodGrain;
  const rand = seeded(7);
  woodGrain = canvasTexture(
    512,
    512,
    (g, w, h) => {
      g.fillStyle = '#ffffff';
      g.fillRect(0, 0, w, h);
      // Long soft bands of tone.
      for (let i = 0; i < 9; i++) {
        const y = rand() * h;
        const band = 18 + rand() * 46;
        const grad = g.createLinearGradient(0, y - band, 0, y + band);
        grad.addColorStop(0, 'rgba(120,80,50,0)');
        grad.addColorStop(0.5, `rgba(120,80,50,${0.03 + rand() * 0.04})`);
        grad.addColorStop(1, 'rgba(120,80,50,0)');
        g.fillStyle = grad;
        g.fillRect(0, y - band, w, band * 2);
      }
      // Fine grain lines that drift along the board.
      for (let i = 0; i < 70; i++) {
        const y0 = rand() * h;
        const amp = 1.5 + rand() * 5;
        const freq = 0.004 + rand() * 0.01;
        const phase = rand() * 10;
        g.strokeStyle = `rgba(110,70,45,${0.05 + rand() * 0.11})`;
        g.lineWidth = 0.6 + rand() * 1.8;
        g.beginPath();
        for (let x = -8; x <= w + 8; x += 8) {
          const y = y0 + Math.sin(x * freq + phase) * amp + Math.sin(x * freq * 3.3 + phase * 2) * amp * 0.25;
          if (x < 0) g.moveTo(x, y);
          else g.lineTo(x, y);
        }
        g.stroke();
      }
      // A few knots.
      for (let i = 0; i < 3; i++) {
        const cx = rand() * w;
        const cy = rand() * h;
        for (let r = 3; r < 16; r += 3) {
          g.strokeStyle = `rgba(110,70,45,${0.12 - r * 0.005})`;
          g.lineWidth = 1;
          g.beginPath();
          g.ellipse(cx, cy, r * 2.6, r, 0, 0, Math.PI * 2);
          g.stroke();
        }
      }
    },
    { repeat: true },
  );
  return woodGrain;
}

/** A wood material tinted from the shared grain texture. */
export function woodMat(color: string, repeat = 1): THREE.MeshStandardMaterial {
  const base = woodGrainTexture();
  let map: THREE.Texture = base;
  if (repeat !== 1) {
    const key = `wood-repeat-${repeat}`;
    const cached = repeatedTextures.get(key);
    if (cached) map = cached;
    else {
      const t = base.clone();
      t.repeat.set(repeat, repeat);
      t.needsUpdate = true;
      repeatedTextures.set(key, t);
      map = t;
    }
  }
  return mat(color, { map, roughness: 0.68 });
}

const repeatedTextures = new Map<string, THREE.Texture>();
