import { Hand, LocateFixed, RotateCcw, RotateCw } from 'lucide-react';
import { SceneStage } from './SceneStage';

/** The interactive miniature pipeline with its view controls (the DOM equivalent of dragging). */
export function PipelineStage({ priority = false }: { priority?: boolean }) {
  return (
    <SceneStage
      kind="pipeline"
      poster="/media/posters/pipeline.webp"
      alt="A miniature software delivery machine: an engineer at a laptop beside a terminal, a CI/CD build module, a test gate, a packaging press, a robot arm and shipping containers on a release pad, with a small cloud above."
      priority={priority}
    >
      {(api, ready) => (
        <>
          <p className="stage__hint" aria-hidden="true">
            <Hand size={16} /> Drag to rotate · select a module
          </p>
          <div className="stage__controls" role="group" aria-label="3D view">
            <button type="button" className="icon-btn" aria-label="Rotate left" title="Rotate left" disabled={!ready} onClick={() => api.current?.rotate(-1)}>
              <RotateCcw size={18} aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn" aria-label="Rotate right" title="Rotate right" disabled={!ready} onClick={() => api.current?.rotate(1)}>
              <RotateCw size={18} aria-hidden="true" />
            </button>
            <button type="button" className="icon-btn" aria-label="Reset view" title="Reset view" disabled={!ready} onClick={() => api.current?.reset()}>
              <LocateFixed size={18} aria-hidden="true" />
            </button>
          </div>
        </>
      )}
    </SceneStage>
  );
}
