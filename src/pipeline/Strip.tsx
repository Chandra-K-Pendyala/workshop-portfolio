import { ArrowRight, ChevronDown, Layers, Undo2, Wrench } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { play } from '@/audio/sound';
import { ENV_LABELS } from '@/sim/model';
import { dispatch, useSim, useSimClock } from '@/sim/store';
import { outcomeOf, primaryAction } from './info';
import { Rail } from './Rail';

/** The compact deployment strip under the home page model: status, one action, the six stages. */
export function Strip({ expanded, onToggle, controls }: { expanded: boolean; onToggle: () => void; controls: string }) {
  useSimClock();
  const view = useSim(
    useShallow((s) => {
      const o = outcomeOf(s.sim);
      const a = primaryAction(s.sim);
      return { tone: o.tone, title: o.title, action: a.kind, label: a.label, live: s.sim.envs[s.sim.env].active.version, env: s.sim.env };
    }),
  );

  const act = () => {
    if (view.action === 'busy') return;
    play('tap');
    if (view.action === 'start') dispatch({ type: 'START' });
    else if (view.action === 'retry') dispatch({ type: 'RETRY' });
    else dispatch({ type: 'ROLLBACK' });
  };

  const Icon = view.action === 'rollback' ? Undo2 : view.action === 'retry' ? Wrench : ArrowRight;

  return (
    <section className="panel strip" aria-label="Deployment pipeline (simulated)">
      <div className="strip__head">
        <h2 className="strip__title">
          <Layers size={26} strokeWidth={1.8} aria-hidden="true" />
          <span>{view.title}</span>
        </h2>
        <button
          type="button"
          className="btn btn--primary btn--sm"
          onClick={act}
          aria-disabled={view.action === 'busy'}
          data-testid="strip-action"
        >
          {view.label}
          {view.action !== 'busy' && <Icon size={18} aria-hidden="true" />}
        </button>
      </div>
      <Rail caption />
      <div className="strip__foot">
        <button type="button" className="disclosure" aria-expanded={expanded} aria-controls={controls} onClick={onToggle}>
          <ChevronDown size={20} aria-hidden="true" />
          {expanded ? 'Hide pipeline details' : 'Explore pipeline'}
        </button>
        <span className="strip__version">
          {view.live} live · {ENV_LABELS[view.env]} (simulated)
        </span>
      </div>
    </section>
  );
}
