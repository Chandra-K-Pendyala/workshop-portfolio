import { LoaderCircle } from 'lucide-react';
import { Component, type ComponentType, type ReactNode, type RefObject, Suspense, useEffect, useRef, useState } from 'react';
import { type Quality, useQuality, useReducedMotion } from '@/prefs';

export type SceneKind = 'pipeline' | 'terminal' | 'about';

/** What a stage's controls can ask the scene to do. */
export interface StageApi {
  rotate: (direction: -1 | 1) => void;
  reset: () => void;
}

export interface SceneProps {
  quality: Exclude<Quality, 'off'>;
  reducedMotion: boolean;
  onReady: () => void;
  apiRef: RefObject<StageApi | null>;
  /** Terminal only: the boot sequence lines to show on its screen. */
  lines?: string[];
}

// The 3D code is only ever loaded through these imports, after hydration: never on the server.
const loaders: Record<SceneKind, () => Promise<{ default: ComponentType<SceneProps> }>> = {
  pipeline: () => import('@/three/PipelineScene'),
  terminal: () => import('@/three/TerminalScene'),
  about: () => import('@/three/AboutScene'),
};

class Boundary extends Component<{ children: ReactNode; onError: () => void }, { failed: boolean }> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  componentDidCatch(error: unknown) {
    console.warn('[3d] the scene could not start; showing the still image instead.', error);
    this.props.onError();
  }

  render() {
    return this.state.failed ? null : this.props.children;
  }
}

type Phase = 'poster' | 'loading' | 'ready' | 'failed';

/**
 * A 3D scene with a still image first: the poster is in the prerendered HTML (fast, and the only
 * thing shown without WebGL, with "Static images" chosen, or if the scene fails), and the real
 * Three.js scene loads once the page is idle and the stage is on screen, then fades in over it.
 */
export function SceneStage({
  kind,
  poster,
  alt,
  active = true,
  priority = false,
  lines,
  children,
}: {
  kind: SceneKind;
  poster: string;
  alt: string;
  active?: boolean;
  priority?: boolean;
  lines?: string[];
  children?: (api: RefObject<StageApi | null>, ready: boolean) => ReactNode;
}) {
  const box = useRef<HTMLDivElement>(null);
  const api = useRef<StageApi | null>(null);
  const quality = useQuality();
  const reducedMotion = useReducedMotion();
  const [phase, setPhase] = useState<Phase>('poster');
  const [Scene, setScene] = useState<ComponentType<SceneProps> | null>(null);

  useEffect(() => {
    if (!active || quality === null || quality === 'off' || Scene) return;
    const el = box.current;
    if (!el) return;
    let cancelled = false;
    let idle = 0;
    const start = () => {
      setPhase('loading');
      loaders[kind]()
        .then((m) => !cancelled && setScene(() => m.default))
        .catch(() => !cancelled && setPhase('failed'));
    };
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        io.disconnect();
        const ric = window.requestIdleCallback ?? ((cb: () => void) => window.setTimeout(cb, 200));
        idle = ric(start, { timeout: 1200 }) as number;
      },
      { rootMargin: '240px' },
    );
    io.observe(el);
    return () => {
      cancelled = true;
      io.disconnect();
      (window.cancelIdleCallback ?? window.clearTimeout)(idle);
    };
  }, [active, quality, kind, Scene]);

  // Turning 3D off (Static images) unmounts the scene and frees the GPU.
  useEffect(() => {
    if (quality === 'off' && Scene) {
      setScene(null);
      setPhase('poster');
    }
  }, [quality, Scene]);

  const ready = phase === 'ready';
  const showScene = Scene && quality && quality !== 'off' && phase !== 'failed';

  return (
    <div ref={box} className={`stage stage--${kind}`} data-ready={ready} data-phase={phase}>
      <img
        className="stage__poster"
        src={poster}
        alt={alt}
        width={1600}
        height={kind === 'pipeline' ? 1040 : kind === 'terminal' ? 1200 : 1120}
        decoding="async"
        fetchPriority={priority ? 'high' : 'auto'}
        loading={priority ? 'eager' : 'lazy'}
        draggable={false}
      />
      {showScene && (
        <div className="stage__canvas" aria-hidden={kind !== 'pipeline' || undefined}>
          <Boundary onError={() => setPhase('failed')}>
            <Suspense fallback={null}>
              <Scene quality={quality} reducedMotion={reducedMotion} apiRef={api} lines={lines} onReady={() => setPhase('ready')} />
            </Suspense>
          </Boundary>
        </div>
      )}
      {phase === 'loading' && (
        <div className="stage__loading" role="status">
          <LoaderCircle size={16} aria-hidden="true" /> Loading 3D model…
        </div>
      )}
      {children?.(api, ready)}
    </div>
  );
}
