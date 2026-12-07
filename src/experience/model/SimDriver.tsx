import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { useWorkshop } from '@/store/workshop';
import { incidentCopy } from '../sims/copy';
import { beltPosition } from '../sims/pipeline';
import { useSims } from '../sims/store';
import { screenState } from './screenState';
import { workshopParts } from './WorkshopModel';

const PHASE_COLOR = {
  pending: '#d9cfe5',
  creating: '#ffd59e',
  running: '#f6e39a',
  ready: '#a9e8bd',
  terminating: '#f3a4b8',
} as const;

/** Request path over the cloud model (world coordinates, from blender/wsstations.py cloud_table). */
const AWS_PATH: [number, number, number][] = [
  [2.05, 0.7, 1.57], // the internet (globe)
  [2.05, 0.66, 1.5], // internet gateway
  [2.05, 0.68, 1.365], // load balancer
  [1.79, 0.7, 1.15], // EC2 instance
  [1.79, 0.68, 0.935], // RDS primary
  [1.79, 0.7, 1.15],
  [2.05, 0.68, 1.365],
  [2.05, 0.66, 1.5],
  [2.05, 0.7, 1.57],
];
const INCIDENT_LEVEL = [0.55, 0.8, 0.8, 0.85, 0.85, 0.15, 0];
const INCIDENT_LOGS: { level: 'ok' | 'warn' | 'err'; text: string }[][] = [
  [
    { level: 'warn', text: 'checkout p95 812ms > 800ms (5m)' },
    { level: 'ok', text: 'GET /health 200' },
  ],
  [
    { level: 'err', text: 'POST /checkout 504 upstream timeout' },
    { level: 'err', text: 'POST /checkout 503' },
  ],
  [{ level: 'warn', text: 'deploy checkout-api v2.4.0: db.pool 50 -> 5' }],
  [{ level: 'err', text: 'timeout acquiring db connection (5/5 busy)' }],
  [{ level: 'err', text: 'pool exhausted: 5 in use, 140 waiting' }],
  [{ level: 'ok', text: 'rollback to v2.3.9 complete; p95 190ms' }],
  [{ level: 'ok', text: 'postmortem drafted; alert on pool saturation' }],
];

export function SimDriver() {
  const acc = useRef(0);
  const reducedMotion = useWorkshop((s) => s.reducedMotion);
  const focused = useWorkshop((s) => s.focused);
  const dot = useRef<THREE.Mesh>(null!);
  const hopT = useRef(0);

  // Start with a running deployment so the Kubernetes rack looks alive from the first frame.
  useEffect(() => {
    useSims.getState().k8sDeploy();
  }, []);

  // The first visit to the factory or the cloud model starts something moving, so the station never looks idle.
  const started = useRef(new Set<string>());
  useEffect(() => {
    if (!focused || started.current.has(focused)) return;
    const sims = useSims.getState();
    const id = focused;
    const begin = (run: () => void) => () => {
      started.current.add(id);
      run();
    };
    if (id === 'cicd' && !sims.pipeline.running && sims.pipeline.result === 'none') {
      const t = window.setTimeout(begin(() => useSims.getState().pipelineRun()), 700);
      return () => window.clearTimeout(t);
    }
    if (id === 'cloud' && !sims.awsRunning) {
      const t = window.setTimeout(begin(() => useSims.getState().awsRequest()), 700);
      return () => window.clearTimeout(t);
    }
  }, [focused]);

  // A rack door swings open when its station is in view.
  useEffect(() => {
    const parts = workshopParts.current;
    if (!parts) return;
    parts.doors.forEach((h, tag) => {
      h.open = (tag === 'door:k8s' && focused === 'kubernetes') || (tag === 'door:hl' && focused === 'homelab');
    });
  }, [focused]);

  const incidentStep = useSims((s) => s.incidentStep);
  useEffect(() => {
    screenState.incident = INCIDENT_LEVEL[incidentStep] ?? 0;
    const lines = INCIDENT_LOGS.slice(0, incidentStep + 1).flat();
    screenState.logs = [
      { level: 'ok', text: 'GET /api/orders 200 41ms' },
      { level: 'ok', text: 'GET /api/cart 200 38ms' },
      ...lines,
    ];
  }, [incidentStep]);

  useFrame((_, dt) => {
    const parts = workshopParts.current;
    acc.current += dt;
    if (acc.current >= 0.1) {
      useSims.getState().tick(acc.current);
      acc.current = 0;
    }
    if (!parts) return;
    const { k8s, pipeline, awsRunning, awsHop } = useSims.getState();

    // Pods: one capsule per bay, coloured by phase; empty bays hide their capsule.
    parts.pods.forEach((mesh, key) => {
      const [node, slot] = key.split(':').map(Number);
      const pod = k8s.pods.find((p) => p.node === node && p.slot === slot);
      mesh.visible = Boolean(pod);
      if (pod) {
        const m = mesh.material as THREE.MeshBasicMaterial;
        m.color.set(PHASE_COLOR[pod.phase]);
        const pulse = pod.phase === 'creating' || pod.phase === 'pending' ? 0.85 + Math.sin(performance.now() / 160) * 0.15 : 1;
        const shrink = pod.phase === 'terminating' ? Math.max(0.15, 1 - pod.age / 0.9) : 1;
        mesh.scale.setScalar(shrink * pulse);
      }
    });

    // CI/CD: the first package carries the release; the others drift along while the line is idle.
    const runActive = pipeline.stage >= 0;
    parts.packages.forEach((p) => {
      if (runActive) {
        if (p.index === 0) {
          const u = beltPosition(pipeline);
          p.obj.position.lerpVectors(p.from, p.to, u);
          p.obj.position.y = p.from.y + (pipeline.result === 'failed' ? Math.sin(performance.now() / 60) * 0.004 : 0);
          p.obj.visible = true;
        } else p.obj.visible = false;
      } else if (!reducedMotion) {
        const u = (performance.now() / 9000 + p.index / 3) % 1;
        p.obj.position.lerpVectors(p.from, p.to, u);
        p.obj.visible = true;
      }
    });
    if (parts.gate) parts.gate.open = pipeline.status.approval === 'passed';
    const scanner = parts.glows.get('glow:scanner');
    if (scanner) {
      const st = pipeline.status.test;
      scanner.color.set(st === 'failed' ? '#f3a4b8' : st === 'passed' ? '#a9e8bd' : st === 'running' ? '#ffd59e' : '#b5d6ff');
    }
    const dock = parts.glows.get('glow:dock');
    if (dock) dock.color.set(pipeline.result === 'deployed' ? '#a9e8bd' : '#a8e6d6').multiplyScalar(pipeline.result === 'deployed' ? 1.3 : 1);
    const button = parts.glows.get('button:approve');
    if (button) {
      const waiting = pipeline.status.approval === 'waiting';
      button.color.set(waiting ? '#ffd59e' : '#f6cd96').multiplyScalar(waiting ? 1 + Math.sin(performance.now() / 180) * 0.25 : 0.9);
    }

    // AWS: a glowing request hops along the path.
    if (dot.current) {
      dot.current.visible = awsRunning;
      if (awsRunning) {
        hopT.current += dt * 1.6;
        const hop = Math.min(AWS_PATH.length - 2, awsHop);
        const a = new THREE.Vector3(...AWS_PATH[hop]);
        const b = new THREE.Vector3(...AWS_PATH[hop + 1]);
        dot.current.position.lerpVectors(a, b, Math.min(1, hopT.current));
        if (hopT.current >= 1) {
          hopT.current = 0;
          if (awsHop + 1 >= AWS_PATH.length - 1) useSims.setState({ awsRunning: false, awsHop: AWS_PATH.length - 1 });
          else useSims.setState({ awsHop: awsHop + 1 });
        }
      } else hopT.current = 0;
    }
  });

  return (
    <mesh ref={dot} visible={false}>
      <sphereGeometry args={[0.022, 16, 12]} />
      <meshBasicMaterial color={new THREE.Color('#ffd59e').multiplyScalar(1.6)} toneMapped={false} />
    </mesh>
  );
}

export { incidentCopy };
