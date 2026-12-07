import { create } from 'zustand';
import type { Visit } from '@/experience/journey/measure';

export type StationId =
  | 'desk'
  | 'kubernetes'
  | 'cicd'
  | 'monitoring'
  | 'homelab'
  | 'cloud'
  | 'projects'
  | 'career'
  | 'contact';

/** loading: the 3D chunk and first frames; journey: the visitor's request travels to the room; ready: explore. */
export type Phase = 'loading' | 'journey' | 'ready';

/** '3d' is the workshop; 'classic' is the plain text version; 'resume' is the printable résumé. */
export type View = '3d' | 'classic' | 'resume';

export const CAREER_TABS = ['Experience', 'Skills', 'Certifications', 'Interests'] as const;
export type CareerTab = (typeof CAREER_TABS)[number];

interface WorkshopState {
  phase: Phase;
  /** The station the camera is framing, or null for the whole workshop. */
  focused: StationId | null;
  hovered: StationId | null;
  /** True once the visitor pressed Explore (the hero collapses). */
  exploring: boolean;
  reducedMotion: boolean;
  lampOn: boolean;
  /** A short message the world shows when the visitor finds something (the duck, a drawer note...). */
  toast: string | null;
  showToast: (message: string) => void;
  /** The project whose story is open, by id. */
  project: string | null;
  openProject: (id: string | null) => void;
  view: View;
  /** Why the text version is showing instead of the workshop (for example, no WebGL). */
  fallback: string | null;
  setView: (view: View, fallback?: string) => void;
  careerTab: CareerTab;
  setCareerTab: (tab: CareerTab) => void;
  /** 0..100 while the model and textures download (reported by the 3D chunk once it loads). */
  loadProgress: number;
  setLoadProgress: (pct: number) => void;
  setPhase: (phase: Phase) => void;
  /** The room's model has loaded and rendered (the journey waits for it before arriving). */
  modelReady: boolean;
  setModelReady: () => void;
  /** Whether this visit opens with the request's journey (not for reduced motion or a second visit). */
  wantsJourney: boolean;
  /** Which caption the journey shows: 0 browser, 1 internet, 2 tunnel, 3 arrival, 4 waiting for the room. */
  journeyStep: number;
  setJourneyStep: (step: number) => void;
  startJourney: () => void;
  finishJourney: () => void;
  skipJourney: () => void;
  replayJourney: () => void;
  /** The visitor's own page load, measured by their browser (journey captions and the hero). */
  visit: Visit | null;
  setVisit: (visit: Visit) => void;
  focus: (id: StationId | null) => void;
  setHovered: (id: StationId | null) => void;
  setExploring: (on: boolean) => void;
  toggleLamp: () => void;
}

const prefersReducedMotion =
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let toastTimer = 0;

function webglAvailable() {
  try {
    const c = document.createElement('canvas');
    return Boolean(c.getContext('webgl2') || c.getContext('webgl'));
  } catch {
    return false;
  }
}

export function webglAvailableNow() {
  return webglAvailable();
}

function initialView(): { view: View; fallback: string | null } {
  if (typeof window === 'undefined') return { view: '3d', fallback: null };
  const asked = new URLSearchParams(window.location.search).get('view');
  if (asked === 'classic' || asked === 'resume') return { view: asked, fallback: null };
  return webglAvailable() ? { view: '3d', fallback: null } : { view: 'classic', fallback: 'This browser cannot show 3D graphics, so here is the text version of the workshop.' };
}

const start = initialView();

const JOURNEY_SEEN = 'workshop-journey-seen';

function journeyWanted() {
  if (typeof window === 'undefined' || prefersReducedMotion) return false;
  if (new URLSearchParams(window.location.search).has('nojourney')) return false;
  try {
    return window.sessionStorage.getItem(JOURNEY_SEEN) !== '1';
  } catch {
    return true;
  }
}

function rememberJourney() {
  try {
    window.sessionStorage.setItem(JOURNEY_SEEN, '1');
  } catch {
    // Private windows may refuse storage; the journey then plays again next time.
  }
}

export const useWorkshop = create<WorkshopState>((set, get) => ({
  phase: 'loading',
  focused: null,
  hovered: null,
  exploring: false,
  reducedMotion: Boolean(prefersReducedMotion),
  lampOn: true,
  toast: null,
  project: null,
  openProject: (project) => set({ project }),
  view: start.view,
  fallback: start.fallback,
  setView: (view, fallback) => {
    set({ view, fallback: fallback ?? null });
    // A fallback (no WebGL, a crash) is not remembered in the address, so a reload tries the workshop again.
    if (fallback) return;
    const url = new URL(window.location.href);
    if (view !== '3d') url.searchParams.set('view', view);
    else url.searchParams.delete('view');
    window.history.replaceState(null, '', url);
    window.scrollTo(0, 0);
  },
  careerTab: 'Experience',
  setCareerTab: (careerTab) => set({ careerTab }),
  showToast: (toast) => {
    set({ toast });
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(() => set({ toast: null }), 4200);
  },
  loadProgress: 0,
  setLoadProgress: (loadProgress) => set({ loadProgress }),
  setPhase: (phase) => set({ phase }),
  modelReady: false,
  setModelReady: () => {
    set({ modelReady: true });
    // Without a journey, the workshop opens as soon as the room is ready.
    if (get().phase === 'loading' && !get().wantsJourney) set({ phase: 'ready' });
  },
  wantsJourney: journeyWanted(),
  journeyStep: 0,
  setJourneyStep: (journeyStep) => set({ journeyStep }),
  startJourney: () => set({ phase: 'journey', journeyStep: 0, focused: null, exploring: false, project: null }),
  finishJourney: () => {
    rememberJourney();
    set({ phase: 'ready', wantsJourney: false });
  },
  skipJourney: () => {
    rememberJourney();
    set({ wantsJourney: false, phase: get().modelReady ? 'ready' : 'loading' });
  },
  replayJourney: () => set({ phase: 'journey', journeyStep: 0, focused: null, exploring: false, project: null }),
  visit: null,
  setVisit: (visit) => set({ visit }),
  focus: (focused) => set({ focused, exploring: true }),
  setHovered: (hovered) => set({ hovered }),
  setExploring: (exploring) => set({ exploring }),
  toggleLamp: () => set((s) => ({ lampOn: !s.lampOn })),
}));
