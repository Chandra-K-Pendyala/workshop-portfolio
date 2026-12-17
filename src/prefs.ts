import { useEffect, useState } from 'react';
import { create } from 'zustand';

/**
 * Visitor preferences, kept in localStorage only (no cookies). Both start at the server-rendered
 * default and are read after hydration, so the first client render matches the prerendered HTML.
 */
export type Graphics = 'auto' | 'full' | 'lite' | 'off';
export type Quality = 'high' | 'low' | 'off';

interface Prefs {
  sound: boolean;
  graphics: Graphics;
  /** What the device can do: decided after hydration. */
  detected: Quality | null;
  setSound: (on: boolean) => void;
  setGraphics: (g: Graphics) => void;
}

const SOUND_KEY = 'rbd-sound';
const GRAPHICS_KEY = 'rbd-graphics';

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    /* private mode: preferences last for this page only */
  }
}

export const usePrefs = create<Prefs>()((set) => ({
  sound: false,
  graphics: 'auto',
  detected: null,
  setSound: (on) => {
    store(SOUND_KEY, on ? 'on' : 'off');
    set({ sound: on });
  },
  setGraphics: (g) => {
    store(GRAPHICS_KEY, g);
    set({ graphics: g });
  },
}));

function detect(): Quality {
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl2') || canvas.getContext('webgl')) as WebGLRenderingContext | null;
    if (!gl) return 'off';
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    return 'off';
  }
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const params = new URLSearchParams(window.location.search);
  // ?q=high|low|off forces a level (tests, the poster script, or a visitor's own choice of link).
  if (params.get('q') === 'high') return 'high';
  if (params.get('q') === 'low') return 'low';
  if (params.get('q') === 'off') return 'off';
  const weak =
    (nav.deviceMemory !== undefined && nav.deviceMemory <= 4) ||
    (nav.hardwareConcurrency !== undefined && nav.hardwareConcurrency <= 4) ||
    nav.connection?.saveData === true;
  return weak ? 'low' : 'high';
}

/** Call once after hydration. */
export function loadPrefs() {
  let sound = false;
  let graphics: Graphics = 'auto';
  try {
    sound = localStorage.getItem(SOUND_KEY) === 'on';
    const g = localStorage.getItem(GRAPHICS_KEY);
    if (g === 'full' || g === 'lite' || g === 'off' || g === 'auto') graphics = g;
  } catch {
    /* ignore */
  }
  usePrefs.setState({ sound, graphics, detected: detect() });
}

/** The quality the 3D scenes should use right now (null until known). */
export function useQuality(): Quality | null {
  return usePrefs((s) => {
    if (s.detected === null) return null;
    if (s.detected === 'off' || s.graphics === 'off') return 'off';
    if (s.graphics === 'lite') return 'low';
    if (s.graphics === 'full') return 'high';
    return s.detected;
  });
}

export function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/** False on the server and on the first client render; then follows the OS setting live. */
export function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setReduced(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}
