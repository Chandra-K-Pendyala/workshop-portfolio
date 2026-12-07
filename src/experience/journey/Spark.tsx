import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';

/**
 * A data pulse: a bright core, a soft halo and a fading trail drawn from where it has just been.
 * The journey's packet and the pulses that run along the room's cables both use it.
 */

let haloTexture: THREE.Texture | null = null;
function halo() {
  if (haloTexture) return haloTexture;
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(160,245,235,0.55)');
  grad.addColorStop(1, 'rgba(79,209,197,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  haloTexture = new THREE.CanvasTexture(c);
  haloTexture.colorSpace = THREE.SRGBColorSpace;
  return haloTexture;
}

export interface SparkHandle {
  /** Where the pulse is now (world). */
  pos: THREE.Vector3;
  /** 0 hides it; 1 is full size. */
  size: number;
}

export function Spark({ handle, scale = 1, trail = 48 }: { handle: React.MutableRefObject<SparkHandle>; scale?: number; trail?: number }) {
  const core = useRef<THREE.Mesh>(null!);
  const sprite = useRef<THREE.Sprite>(null!);
  const history = useMemo(() => Array.from({ length: trail }, () => new THREE.Vector3()), [trail]);
  const seeded = useRef(false);
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(trail * 3), 3));
    const k = new Float32Array(trail);
    for (let i = 0; i < trail; i++) k[i] = 1 - i / trail;
    g.setAttribute('aK', new THREE.BufferAttribute(k, 1));
    return g;
  }, [trail]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uScale: { value: scale }, uSize: { value: 1 }, uDpr: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute float aK; uniform float uScale; uniform float uSize; uniform float uDpr; varying float vK;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            // CSS pixels, as for the stars: at least two device pixels, fading below that.
            float size = (2.0 + 16.0 * aK) * uScale * uSize * (6.0 / -mv.z) * uDpr;
            gl_PointSize = max(size, 2.0);
            vK = aK * min(1.0, size / 2.0);
          }`,
        fragmentShader: /* glsl */ `
          varying float vK;
          void main() { float d = length(gl_PointCoord - 0.5); gl_FragColor = vec4(vec3(0.45, 1.3, 1.2) * smoothstep(0.5, 0.0, d) * vK * vK, 1.0); }`,
      }),
    [scale],
  );
  const coreMat = useMemo(() => new THREE.MeshBasicMaterial({ color: new THREE.Color('#e9fffb').multiplyScalar(4) }), []);

  useFrame((s) => {
    const h = handle.current;
    if (!seeded.current || h.size === 0) {
      history.forEach((p) => p.copy(h.pos));
      seeded.current = h.size > 0;
    }
    for (let i = trail - 1; i > 0; i--) history[i].copy(history[i - 1]);
    history[0].copy(h.pos);
    const attr = geo.attributes.position as THREE.BufferAttribute;
    history.forEach((p, i) => attr.setXYZ(i, p.x, p.y, p.z));
    attr.needsUpdate = true;
    mat.uniforms.uSize.value = h.size;
    mat.uniforms.uDpr.value = s.gl.getPixelRatio();
    core.current.position.copy(h.pos);
    core.current.scale.setScalar(scale * h.size);
    sprite.current.position.copy(h.pos);
    sprite.current.scale.setScalar(0.9 * scale * h.size * (1 + Math.sin(s.clock.elapsedTime * 6) * 0.08));
    const visible = h.size > 0.001;
    core.current.visible = visible;
    sprite.current.visible = visible;
  });

  return (
    <>
      <mesh ref={core} material={coreMat}>
        <sphereGeometry args={[0.06, 20, 20]} />
      </mesh>
      <sprite ref={sprite}>
        <spriteMaterial map={halo()} blending={THREE.AdditiveBlending} depthWrite={false} transparent />
      </sprite>
      <points geometry={geo} material={mat} frustumCulled={false} />
    </>
  );
}
