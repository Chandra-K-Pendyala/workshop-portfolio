import { useEffect } from 'react';
import { create } from 'zustand';
import { initialState, isBusy, reduce, type SimEvent, type SimState } from './model';

/**
 * The one store both the pipeline panel and the 3D machine read.
 *
 * Time comes from a requestAnimationFrame clock that runs only while a run or rollback is in
 * progress, the simulation is not paused, and at least one view of it is on screen. Leaving the
 * page or unmounting every view stops the clock, so no timer outlives the UI that needs it.
 */
interface SimStore {
  sim: SimState;
  dispatch: (e: SimEvent) => void;
}

export const useSim = create<SimStore>()((set, get) => ({
  sim: initialState(),
  dispatch: (e) => {
    const current = get().sim;
    const next = reduce(current, e);
    if (next !== current) set({ sim: next });
    if (e.type !== 'TICK') syncClock();
  },
}));

export const dispatch = (e: SimEvent) => useSim.getState().dispatch(e);
export const getSim = () => useSim.getState().sim;

// ----------------------------------------------------------------------------- clock

let frame = 0;
let last = 0;
let viewers = 0;
/** Longest step one frame may take: a background tab never jumps a run to its end. */
const MAX_STEP = 250;

function loop(now: number) {
  frame = 0;
  const sim = getSim();
  if (viewers === 0 || sim.paused || !isBusy(sim)) return;
  const dt = last ? Math.min(MAX_STEP, now - last) : 16;
  last = now;
  useSim.getState().dispatch({ type: 'TICK', dt });
  frame = requestAnimationFrame(loop);
}

function syncClock() {
  if (typeof window === 'undefined') return;
  const sim = getSim();
  const shouldRun = viewers > 0 && !sim.paused && isBusy(sim);
  if (shouldRun && !frame) {
    last = 0;
    frame = requestAnimationFrame(loop);
  } else if (!shouldRun && frame) {
    cancelAnimationFrame(frame);
    frame = 0;
  }
}

/** Mount in every component that shows the simulation: the clock runs only while one is mounted. */
export function useSimClock() {
  useEffect(() => {
    viewers++;
    syncClock();
    return () => {
      viewers--;
      syncClock();
    };
  }, []);
}

/** For tests and the Reset button's "stop everything" guarantee. */
export function clockRunning() {
  return frame !== 0;
}
