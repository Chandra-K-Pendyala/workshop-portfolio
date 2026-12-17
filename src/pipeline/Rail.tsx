import { Check, X } from 'lucide-react';
import { useShallow } from 'zustand/react/shallow';
import { STAGE_LABELS, STAGES, stageProgress, type StageId } from '@/sim/model';
import { dispatch, useSim } from '@/sim/store';
import { STAGE_ICONS, STAGE_INFO, STATUS_WORDS } from './info';

/** The six stages as buttons: live status, and selecting one inspects it here and in the 3D machine. */
export function Rail({ size = 'sm', caption = false }: { size?: 'sm' | 'lg'; caption?: boolean }) {
  const { stages, phase, stageIndex, selected } = useSim(
    useShallow((s) => ({ stages: s.sim.stages, phase: s.sim.phase, stageIndex: s.sim.stageIndex, selected: s.sim.selected })),
  );
  // Rounded so the connectors animate smoothly without re-rendering on every frame.
  const progress = useSim((s) => Math.round(stageProgress(s.sim) * 40) / 40);

  const fillInto = (i: number) => {
    const prev = stages[STAGES[i - 1]];
    if (prev === 'passed') return 100;
    if (prev === 'running') return progress * 100;
    return 0;
  };

  return (
    <div>
      <ol className={`rail ${size === 'lg' ? 'rail--lg' : ''}`} aria-label="Pipeline stages">
        {STAGES.map((id, i) => {
          const Icon = STAGE_ICONS[id];
          const status = stages[id];
          const current = phase === 'running' && stageIndex === i;
          return (
            <li key={id} className="rail__item" style={i > 0 ? ({ '--fill': `${fillInto(i)}%` } as React.CSSProperties) : undefined}>
              <button
                type="button"
                className="stage-btn"
                data-status={status}
                data-current={current || undefined}
                aria-pressed={selected === id}
                aria-label={`${STAGE_LABELS[id]}: ${STATUS_WORDS[status]}. ${selected === id ? 'Selected.' : 'Select to inspect.'}`}
                onClick={() => dispatch({ type: 'SELECT_STAGE', stage: selected === id ? null : id })}
              >
                <span className="stage-tile">
                  <Icon size={size === 'lg' ? 28 : 24} strokeWidth={1.8} aria-hidden="true" />
                  {(status === 'passed' || status === 'failed') && (
                    <span className="stage-badge" aria-hidden="true">
                      {status === 'passed' ? <Check size={13} strokeWidth={3.2} /> : <X size={13} strokeWidth={3.2} />}
                    </span>
                  )}
                </span>
                <span className="stage-label">{STAGE_LABELS[id]}</span>
              </button>
            </li>
          );
        })}
      </ol>
      {caption && <RailCaption selected={selected} />}
    </div>
  );
}

function RailCaption({ selected }: { selected: StageId | null }) {
  const { phase, stageIndex, stages } = useSim(useShallow((s) => ({ phase: s.sim.phase, stageIndex: s.sim.stageIndex, stages: s.sim.stages })));
  if (selected) {
    return (
      <p className="rail-caption">
        <strong>{STAGE_LABELS[selected]}</strong> · {STATUS_WORDS[stages[selected]]}. {STAGE_INFO[selected].explain}
      </p>
    );
  }
  if (phase === 'running') {
    const id = STAGES[stageIndex];
    return (
      <p className="rail-caption">
        Stage {stageIndex + 1} of 6 · <strong>{STAGE_LABELS[id]}</strong>
      </p>
    );
  }
  return <p className="rail-caption">Select a stage, or a part of the machine, to see what it does.</p>;
}
