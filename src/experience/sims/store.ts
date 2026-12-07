import { create } from 'zustand';
import * as K from './k8s';
import * as P from './pipeline';

/** Live state of the station simulations, shared by the 3D model and the panels. */
interface SimState {
  k8s: K.K8sState;
  pipeline: P.PipelineState;
  incidentStep: number;
  awsHop: number;
  awsRunning: boolean;
  k8sDeploy: () => void;
  k8sScale: (delta: number) => void;
  k8sKill: (podId?: string) => void;
  k8sReset: () => void;
  pipelineRun: () => void;
  pipelineFail: (on: boolean) => void;
  pipelineApprove: () => void;
  setIncidentStep: (n: number) => void;
  awsRequest: () => void;
  tick: (dt: number) => void;
}

export const useSims = create<SimState>((set, get) => ({
  k8s: K.initialK8s(),
  pipeline: P.initialPipeline(),
  incidentStep: 0,
  awsHop: -1,
  awsRunning: false,
  k8sDeploy: () => set((s) => ({ k8s: s.k8s.deployed ? s.k8s : K.deploy(s.k8s, 3) })),
  k8sScale: (delta) => set((s) => ({ k8s: K.scale(s.k8s, s.k8s.desired + delta) })),
  k8sKill: (podId) => set((s) => ({ k8s: K.kill(s.k8s, podId) })),
  k8sReset: () => set({ k8s: K.initialK8s() }),
  pipelineRun: () => set((s) => ({ pipeline: P.start(s.pipeline) })),
  pipelineFail: (on) => set((s) => ({ pipeline: P.setFailTests(s.pipeline, on) })),
  pipelineApprove: () => set((s) => ({ pipeline: P.approve(s.pipeline) })),
  setIncidentStep: (incidentStep) => set({ incidentStep }),
  awsRequest: () => set({ awsHop: 0, awsRunning: true }),
  tick: (dt) => {
    const s = get();
    const k8s = K.tick(s.k8s, dt);
    const pipeline = P.tick(s.pipeline, dt);
    if (k8s !== s.k8s || pipeline !== s.pipeline) set({ k8s, pipeline });
  },
}));
