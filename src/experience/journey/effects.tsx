import { useFrame } from '@react-three/fiber';
import { useMemo, useRef } from 'react';
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { LOCAL_ROUTE as ROUTE, T_EXIT, T_MOUTH, YOU } from './route';

/** A small seeded random generator, so the network grows the same way on every visit. */
export function rng(seed: number) {
  let s = seed;
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const TEAL = new THREE.Color('#4fd1c5');
const AMBER = new THREE.Color('#f1c489');

/* ---------------------------------------------------------------- stars */

export function Stars({ count = 2600 }) {
  const geo = useMemo(() => {
    const r = rng(3);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const a = r() * Math.PI * 2;
      const rad = 9 + r() * 46;
      pos.set([Math.cos(a) * rad, Math.sin(a) * rad * 0.7, 18 - r() * 130], i * 3);
      seed[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('aSeed', new THREE.BufferAttribute(seed, 1));
    return g;
  }, [count]);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uDpr: { value: 1 } },
        vertexShader: /* glsl */ `
          attribute float aSeed; uniform float uTime; uniform float uDpr; varying float vA;
          void main() {
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            gl_Position = projectionMatrix * mv;
            // The size is in CSS pixels. Below two device pixels a star would be one hard square
            // pixel, so it stays two pixels wide and fades instead.
            float size = ((0.6 + aSeed * 2.2) * (30.0 / -mv.z) + 0.6) * uDpr;
            gl_PointSize = max(size, 2.0);
            float fade = min(1.0, size / 2.0);
            vA = (0.25 + 0.75 * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed * 1.7) + aSeed * 60.0))) * fade * fade;
          }`,
        fragmentShader: /* glsl */ `
          varying float vA;
          void main() {
            float d = length(gl_PointCoord - 0.5);
            float a = smoothstep(0.5, 0.0, d) * vA;
            gl_FragColor = vec4(vec3(0.55, 0.7, 0.85) * a * 0.6, 1.0);
          }`,
      }),
    [],
  );
  useFrame((s) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
    mat.uniforms.uDpr.value = s.gl.getPixelRatio();
  });
  return <points geometry={geo} material={mat} />;
}

/* ---------------------------------------------------------------- the living network */

/** Glowing threads that grow from the visitor's browser and funnel into the tunnel mouth. */
export function Network({ surge }: { surge: React.MutableRefObject<number> }) {
  const geo = useMemo(() => {
    const r = rng(7);
    const parts: THREE.BufferGeometry[] = [];
    for (let i = 0; i < 170; i++) {
      const a = r() * Math.PI * 2;
      const spread = 1.3 + r() * 5.8;
      const into = r() < 0.7;
      const swirl = (r() - 0.5) * 1.8;
      const pts = [
        new THREE.Vector3(Math.cos(a) * 0.1, Math.sin(a) * 0.1, 0),
        new THREE.Vector3(Math.cos(a + swirl * 0.3) * spread * 0.42, Math.sin(a + swirl * 0.3) * spread * 0.3 + 0.2, -3 - r() * 2),
        new THREE.Vector3(Math.cos(a + swirl * 0.6) * spread, Math.sin(a + swirl * 0.6) * spread * 0.62, -8 - r() * 3),
        new THREE.Vector3(Math.cos(a + swirl) * spread * (into ? 0.72 : 1.5), Math.sin(a + swirl) * spread * (into ? 0.52 : 1.1), -13.5 - r() * 2),
      ];
      if (into) {
        pts.push(new THREE.Vector3(Math.cos(a + swirl) * 2.0, Math.sin(a + swirl) * 1.6, -18.3));
        pts.push(new THREE.Vector3(Math.cos(a + swirl) * 1.52, Math.sin(a + swirl) * 1.52, -20.4));
      } else {
        pts.push(new THREE.Vector3(Math.cos(a + swirl) * spread * 2.4, Math.sin(a + swirl) * spread * 1.7, -16 - r() * 7));
      }
      const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 96, 0.005 + r() * 0.013, 5, false);
      g.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(r()), 1));
      g.setAttribute('aInto', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(into ? 1 : 0), 1));
      parts.push(g);
    }
    return mergeGeometries(parts)!;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 }, uTeal: { value: TEAL }, uAmber: { value: AMBER }, uSurge: { value: 0 } },
        vertexShader: /* glsl */ `
          attribute float aSeed; attribute float aInto;
          varying float vAlong; varying float vSeed; varying float vInto; varying float vNear;
          void main() {
            vAlong = uv.x; vSeed = aSeed; vInto = aInto;
            vec4 mv = modelViewMatrix * vec4(position, 1.0);
            // Threads that brush past the camera fade, so they never blow out the frame.
            vNear = smoothstep(0.4, 3.5, -mv.z);
            gl_Position = projectionMatrix * mv;
          }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform vec3 uTeal; uniform vec3 uAmber; uniform float uSurge;
          varying float vAlong; varying float vSeed; varying float vInto; varying float vNear;
          void main() {
            float base = 0.07 + 0.05 * sin(vSeed * 40.0 + uTime * 0.7);
            float head = fract(vSeed * 7.31 + uTime * (0.1 + vSeed * 0.12));
            float pulse = exp(-pow((vAlong - head) * 16.0, 2.0));
            // When the visitor's packet launches, a surge runs along every thread into the tunnel.
            float surge = exp(-pow((vAlong - uSurge) * 6.0, 2.0)) * step(0.001, uSurge) * vInto;
            vec3 accent = mix(uTeal, uAmber, step(0.86, fract(vSeed * 13.7)));
            vec3 col = uTeal * base + accent * pulse * 1.6 + uTeal * surge * 1.4;
            float ends = smoothstep(0.0, 0.05, vAlong) * mix(1.0 - smoothstep(0.7, 1.0, vAlong), 1.0, vInto);
            gl_FragColor = vec4(col * ends * vNear, 1.0);
          }`,
      }),
    [],
  );
  useFrame((s) => {
    mat.uniforms.uTime.value = s.clock.elapsedTime;
    mat.uniforms.uSurge.value = surge.current;
  });
  return <mesh geometry={geo} material={mat} />;
}

/* ---------------------------------------------------------------- the visitor */

export function YouNode() {
  const ring = useRef<THREE.Mesh>(null!);
  useFrame((s) => {
    const k = 1 + Math.sin(s.clock.elapsedTime * 2.2) * 0.06;
    ring.current.scale.setScalar(k);
  });
  return (
    <group position={YOU}>
      <mesh ref={ring}>
        <torusGeometry args={[0.34, 0.012, 12, 96]} />
        <meshBasicMaterial color={new THREE.Color('#8ff5e9').multiplyScalar(2.2)} />
      </mesh>
      <mesh>
        <torusGeometry args={[0.52, 0.004, 8, 96]} />
        <meshBasicMaterial color={new THREE.Color('#4fd1c5').multiplyScalar(1.2)} transparent opacity={0.6} />
      </mesh>
    </group>
  );
}

/* ---------------------------------------------------------------- the tunnel */

const tunnelCurve = (() => {
  const pts: THREE.Vector3[] = [];
  for (let i = 0; i < 240; i++) pts.push(ROUTE.getPointAt(T_MOUTH + ((T_EXIT - T_MOUTH) * i) / 239));
  return new THREE.CatmullRomCurve3(pts, false, 'centripetal');
})();

export const TUNNEL_RADIUS = 1.6;

/** The encrypted Cloudflare Tunnel: rings of light rushing past, faint ribs, data streaks. */
export function Tunnel() {
  const geo = useMemo(() => new THREE.TubeGeometry(tunnelCurve, 700, TUNNEL_RADIUS, 64, false), []);
  const len = useMemo(() => tunnelCurve.getLength(), []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        side: THREE.DoubleSide,
        uniforms: { uTime: { value: 0 }, uLength: { value: len }, uTeal: { value: TEAL }, uAmber: { value: AMBER } },
        vertexShader: /* glsl */ `
          varying vec2 vUv;
          void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          uniform float uTime; uniform float uLength; uniform vec3 uTeal; uniform vec3 uAmber; varying vec2 vUv;
          float hash(float n) { return fract(sin(n) * 43758.5453); }
          void main() {
            float along = vUv.x * uLength;
            float around = vUv.y;
            float rings = pow(abs(sin((along - uTime * 3.0) * 0.55)), 260.0);
            float bigRing = pow(abs(sin((along - uTime * 3.0) * 0.1)), 1600.0);
            float ribs = pow(abs(cos(around * 3.14159 * 14.0)), 160.0);
            float lane = floor(around * 56.0);
            float streak = step(0.82, hash(lane * 7.1)) * pow(fract((along * 0.12) + uTime * (0.5 + hash(lane) * 0.9) + hash(lane * 3.3)), 18.0);
            vec3 col = uTeal * (rings * 0.75 + ribs * 0.09 + streak * 1.3) + uAmber * bigRing * 0.4;
            col += vec3(0.006, 0.009, 0.016);
            float ends = smoothstep(0.0, 0.02, vUv.x) * smoothstep(1.0, 0.97, vUv.x);
            col *= mix(0.25, 1.0, ends);
            if (gl_FrontFacing) col *= 0.35;
            gl_FragColor = vec4(col, 1.0);
          }`,
      }),
    [len],
  );
  useFrame((s) => (mat.uniforms.uTime.value = s.clock.elapsedTime));
  return <mesh geometry={geo} material={mat} />;
}

