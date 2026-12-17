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
  // 'suspended' until a gesture; iOS Safari also says 'interrupted' after a call or an app switch.
  if (ctx.state !== 'running') void ctx.resume().catch(() => {});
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

/**
 * A light haptic tick on phones, from inside the tap's own event handler. Android has the
 * Vibration API. iOS Safari has none, but switching a native switch control ticks (iOS 18 and
 * later), so a hidden one is switched. Elsewhere this does nothing.
 */
function buzz() {
  if (typeof window === 'undefined' || !window.matchMedia('(pointer: coarse)').matches) return;
  try {
    if (typeof navigator.vibrate === 'function') {
      navigator.vibrate(10);
      return;
    }
    const label = document.createElement('label');
    label.setAttribute('aria-hidden', 'true');
    label.style.display = 'none';
    const input = document.createElement('input');
    input.type = 'checkbox';
    input.setAttribute('switch', '');
    label.append(input);
    document.head.append(label);
    label.click();
    label.remove();
  } catch {
    /* no haptics on this device */
  }
}

/** A haptic tick, only with sound on (the sound switch covers both). */
export function haptic(force = false) {
  if (force || usePrefs.getState().sound) buzz();
}

let lastTap = 0;

/** Tap feedback: a soft click, plus a haptic tick on phones. Only with sound on, unless forced. */
export function feedback(force = false) {
  if (!force && !usePrefs.getState().sound) return;
  // One gesture can fire two clicks (a label, then its control): it gets one tap.
  const now = performance.now();
  if (now - lastTap < 80) return;
  lastTap = now;
  play('tap', true);
  buzz();
}

const INTERACTIVE =
  'a[href], button, label, summary, select, input[type="checkbox"], input[type="radio"], [role="button"], [role="switch"], [role="tab"], [role="menuitem"], [role="link"]';

/**
 * Tap feedback for every link and control, from one listener: any real click (mouse, touch or
 * keyboard) on something interactive. Scripted clicks don't count, disabled controls stay quiet,
 * and controls that play their own tone carry data-sound="own". Returns the unsubscribe function.
 */
export function bindUiSounds() {
  const onClick = (e: MouseEvent) => {
    if (!e.isTrusted || !usePrefs.getState().sound) return;
    const el = e.target instanceof Element ? e.target.closest(INTERACTIVE) : null;
    if (!el || el.closest('[data-sound="own"]') || el.getAttribute('aria-disabled') === 'true') return;
    feedback();
  };
  document.addEventListener('click', onClick, true);
  return () => document.removeEventListener('click', onClick, true);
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
