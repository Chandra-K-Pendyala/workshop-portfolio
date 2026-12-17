import { usePrefs } from '@/prefs';
import { getSim, useSim } from '@/sim/store';
import type { SimState } from '@/sim/model';

/**
 * Short UI tones synthesised with the Web Audio API: no audio files, nothing third-party.
 * Silent unless the visitor turns sound on, and never started without a user gesture.
 */
export type Tone = 'tap' | 'enter' | 'boot' | 'start' | 'step' | 'pass' | 'fail' | 'rollback';

let ctx: AudioContext | null = null;

function audio() {
  if (typeof window === 'undefined') return null;
  if (!ctx) {
    const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctor) return null;
    ctx = new Ctor();
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

/** One soft note: frequency glide, quick attack, exponential release. */
function note(ac: AudioContext, at: number, freq: number, dur: number, opts: { to?: number; type?: OscillatorType; gain?: number } = {}) {
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  const filter = ac.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 3200;
  osc.type = opts.type ?? 'sine';
  osc.frequency.setValueAtTime(freq, at);
  if (opts.to) osc.frequency.exponentialRampToValueAtTime(opts.to, at + dur);
  const peak = opts.gain ?? 0.08;
  gain.gain.setValueAtTime(0.0001, at);
  gain.gain.exponentialRampToValueAtTime(peak, at + 0.012);
  gain.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  osc.connect(filter).connect(gain).connect(ac.destination);
  osc.start(at);
  osc.stop(at + dur + 0.02);
}

export function play(tone: Tone, force = false) {
  if (!force && !usePrefs.getState().sound) return;
  const ac = audio();
  if (!ac) return;
  const t = ac.currentTime + 0.01;
  switch (tone) {
    case 'tap':
      note(ac, t, 880, 0.06, { type: 'triangle', gain: 0.05 });
      break;
    case 'step':
      note(ac, t, 740, 0.09, { type: 'triangle', gain: 0.05 });
      break;
    case 'start':
      note(ac, t, 523.25, 0.12, { type: 'triangle' });
      note(ac, t + 0.08, 659.25, 0.14, { type: 'triangle' });
      break;
    case 'boot':
      note(ac, t, 392, 0.08, { type: 'square', gain: 0.025 });
      note(ac, t + 0.09, 587.33, 0.08, { type: 'square', gain: 0.025 });
      break;
    case 'enter':
      note(ac, t, 523.25, 0.16);
      note(ac, t + 0.07, 783.99, 0.2);
      note(ac, t + 0.14, 1046.5, 0.28, { gain: 0.06 });
      break;
    case 'pass':
      note(ac, t, 659.25, 0.16);
      note(ac, t + 0.1, 987.77, 0.3, { gain: 0.07 });
      break;
    case 'fail':
      note(ac, t, 311.13, 0.22, { type: 'triangle', to: 277.18, gain: 0.08 });
      note(ac, t + 0.16, 233.08, 0.3, { type: 'triangle', gain: 0.07 });
      break;
    case 'rollback':
      note(ac, t, 880, 0.35, { to: 440, gain: 0.05 });
      break;
  }
}

/** Plays tones on simulation transitions. Returns the unsubscribe function. */
export function bindSimSounds() {
  let prev: SimState = getSim();
  return useSim.subscribe(({ sim }) => {
    const before = prev;
    prev = sim;
    if (sim === before) return;
    if (sim.runId !== before.runId) {
      play(sim.phase === 'rolling-back' ? 'rollback' : 'start');
      return;
    }
    if (sim.phase !== before.phase) {
      if (sim.phase === 'passed' || sim.phase === 'rolled-back') play('pass');
      else if (sim.phase === 'test-failed' || sim.phase === 'rollout-unhealthy') play('fail');
      return;
    }
    if (sim.phase === 'running' && sim.stageIndex !== before.stageIndex) play('step');
  });
}
