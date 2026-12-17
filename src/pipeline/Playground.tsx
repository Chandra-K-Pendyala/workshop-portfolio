import {
  Activity,
  ChevronDown,
  CircleCheck,
  CircleX,
  Info,
  Layers,
  ListChecks,
  LoaderCircle,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Server,
  SkipForward,
  Undo2,
  Wrench,
  X,
} from 'lucide-react';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { play } from '@/audio/sound';
import {
  completedCount,
  ENV_LABELS,
  type Environment,
  formatClock,
  isBusy,
  retryKind,
  rollbackProgress,
  runProgress,
  SCENARIO_LABELS,
  type Scenario,
  STAGE_LABELS,
  STAGES,
  upcomingVersion,
} from '@/sim/model';
import { dispatch, useSim, useSimClock } from '@/sim/store';
import { canRollback, canStart, outcomeOf, primaryAction, STAGE_ICONS, STAGE_INFO, STATUS_WORDS } from './info';
import { Rail } from './Rail';

/** The full deployment playground: controls, live stages, outcome, status tiles, logs and recovery actions. */
export function Playground({ id, heading = 'h2' }: { id?: string; heading?: 'h2' | 'h3' }) {
  useSimClock();
  const root = useRef<HTMLElement>(null);
  const H = heading;
  const sim = useSim(
    useShallow((s) => ({
      phase: s.sim.phase,
      env: s.sim.env,
      scenario: s.sim.scenario,
      paused: s.sim.paused,
      runId: s.sim.runId,
    })),
  );
  const busy = sim.phase === 'running' || sim.phase === 'rolling-back';
  const startable = useSim((s) => canStart(s.sim));
  const upcoming = useSim((s) => upcomingVersion(s.sim));

  const runRef = useRef<HTMLButtonElement>(null);
  const retryRef = useRef<HTMLButtonElement>(null);
  const rollbackRef = useRef<HTMLButtonElement>(null);

  // Focus follows the outcome when the visitor is working inside the playground.
  const lastPhase = useRef(sim.phase);
  useEffect(() => {
    const before = lastPhase.current;
    lastPhase.current = sim.phase;
    if (before === sim.phase) return;
    const active = document.activeElement;
    const inside = root.current?.contains(active) || active === document.body;
    if (!inside) return;
    if (sim.phase === 'test-failed') retryRef.current?.focus();
    else if (sim.phase === 'rollout-unhealthy') rollbackRef.current?.focus();
    else if ((sim.phase === 'passed' || sim.phase === 'rolled-back' || sim.phase === 'idle') && active === document.body) runRef.current?.focus();
  }, [sim.phase]);

  const run = () => {
    if (!startable) return;
    play('tap');
    dispatch({ type: 'START' });
  };

  return (
    <section ref={root} id={id} className="panel playground" aria-labelledby={id ? `${id}-title` : undefined}>
      <div className="playground__head">
        <H className="playground__title" id={id ? `${id}-title` : undefined}>
          <Layers size={34} strokeWidth={1.7} aria-hidden="true" />
          Live deployment playground
        </H>
        <span className="sim-badge">
          <Info size={16} aria-hidden="true" /> Simulation · runs only in your browser
        </span>
      </div>

      <div className="controls">
        <div className="field">
          <label htmlFor={`${id ?? 'pg'}-env`}>Environment</label>
          <span className="select">
            <Server size={20} aria-hidden="true" />
            <select
              id={`${id ?? 'pg'}-env`}
              value={sim.env}
              disabled={busy}
              onChange={(e) => dispatch({ type: 'SET_ENV', env: e.target.value as Environment })}
            >
              {(Object.keys(ENV_LABELS) as Environment[]).map((env) => (
                <option key={env} value={env}>
                  {ENV_LABELS[env]} (simulated)
                </option>
              ))}
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </span>
        </div>
        <span className="controls__sep" aria-hidden="true" />
        <div className="field">
          <label htmlFor={`${id ?? 'pg'}-scenario`}>Scenario</label>
          <span className="select">
            <Activity size={20} aria-hidden="true" />
            <select
              id={`${id ?? 'pg'}-scenario`}
              value={sim.scenario}
              disabled={busy}
              onChange={(e) => dispatch({ type: 'SET_SCENARIO', scenario: e.target.value as Scenario })}
            >
              {(Object.keys(SCENARIO_LABELS) as Scenario[]).map((sc) => (
                <option key={sc} value={sc}>
                  {SCENARIO_LABELS[sc]}
                </option>
              ))}
            </select>
            <ChevronDown size={18} aria-hidden="true" />
          </span>
        </div>
        <button
          ref={runRef}
          type="button"
          className="btn btn--primary btn--lg"
          onClick={run}
          aria-disabled={!startable}
          aria-describedby={id ? `${id}-next` : undefined}
          data-testid="run"
        >
          {busy ? <LoaderCircle size={20} className="spin" aria-hidden="true" /> : <Play size={20} fill="currentColor" aria-hidden="true" />}
          {busy ? (sim.phase === 'rolling-back' ? 'Rolling back…' : 'Deployment running…') : 'Run deployment'}
        </button>
      </div>
      <p id={id ? `${id}-next` : undefined} className="sr-only">
        {startable ? `Builds ${upcoming}.` : 'Not available until the current step finishes or is resolved.'}
      </p>

      <div className="board">
        <Progress />
        <Rail size="lg" />
        <Inspect />
        <OutcomeLine />
        <div className="board__grid">
          <Tiles />
          <Logs />
          <Actions retryRef={retryRef} rollbackRef={rollbackRef} />
        </div>
      </div>

      <p className="footnote">
        <Info size={18} aria-hidden="true" />
        <span>
          This is a simulation only. It runs a safe, scripted CI/CD scenario in your browser: no real repositories, cloud accounts or
          servers are involved.
        </span>
      </p>
    </section>
  );
}

function Progress() {
  const { value, tone, label } = useSim(
    useShallow((s) => {
      const sim = s.sim;
      if (sim.phase === 'rolling-back') return { value: rollbackProgress(sim), tone: 'run', label: 'Rollback progress' };
      const tone = sim.phase === 'test-failed' || sim.phase === 'rollout-unhealthy' ? 'fail' : sim.phase === 'passed' ? 'ok' : 'run';
      return { value: Math.round(runProgress(sim) * 200) / 200, tone, label: 'Deployment progress' };
    }),
  );
  const pct = Math.round(value * 100);
  return (
    <div className="progress" data-tone={tone} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={pct}>
      <span className="progress__bar" style={{ transform: `scaleX(${value})` }} />
    </div>
  );
}

function Inspect() {
  const { selected, status } = useSim(useShallow((s) => ({ selected: s.sim.selected, status: s.sim.selected ? s.sim.stages[s.sim.selected] : null })));
  if (!selected || !status) return null;
  const Icon = STAGE_ICONS[selected];
  return (
    <div className="inspect" aria-live="polite">
      <span className="inspect__icon" aria-hidden="true">
        <Icon size={22} />
      </span>
      <h3>
        {STAGE_LABELS[selected]} · {STATUS_WORDS[status]}
      </h3>
      <button type="button" className="icon-btn" aria-label="Close stage details" onClick={() => dispatch({ type: 'SELECT_STAGE', stage: null })}>
        <X size={18} aria-hidden="true" />
      </button>
      <p>
        {STAGE_INFO[selected].explain} <span className="muted">In the model: {STAGE_INFO[selected].machine}</span>
      </p>
    </div>
  );
}

function OutcomeLine() {
  const o = useSim(useShallow((s) => outcomeOf(s.sim)));
  const Icon = o.tone === 'fail' ? CircleX : o.tone === 'ok' ? CircleCheck : o.tone === 'run' ? LoaderCircle : Layers;
  return (
    <div className="outcome" data-tone={o.tone}>
      <Icon size={36} strokeWidth={1.8} className={`outcome__icon ${o.tone === 'run' ? 'spin' : ''}`} aria-hidden="true" />
      <div>
        <p className="outcome__title">{o.title}</p>
        <p className="outcome__detail">{o.detail}</p>
      </div>
    </div>
  );
}

function Tiles() {
  const t = useSim(
    useShallow((s) => {
      const sim = s.sim;
      const env = sim.envs[sim.env];
      const monitoring = sim.phase === 'running' && STAGES[sim.stageIndex] === 'monitor';
      const health =
        sim.phase === 'rolling-back'
          ? { tone: 'run', word: 'Recovering' }
          : monitoring
            ? { tone: 'run', word: 'Checking' }
            : env.health === 'healthy'
              ? { tone: 'ok', word: 'Healthy' }
              : { tone: 'fail', word: 'Degraded' };
      return {
        version: env.active.version,
        previous: env.previous?.version ?? 'none',
        env: ENV_LABELS[sim.env],
        healthTone: health.tone,
        healthWord: health.word,
        done: completedCount(sim),
      };
    }),
  );
  const HealthIcon = t.healthTone === 'ok' ? CircleCheck : t.healthTone === 'fail' ? CircleX : LoaderCircle;
  return (
    <>
      <div className="tile">
        <span className="tile__label">
          <Layers size={20} aria-hidden="true" /> Active release
        </span>
        <span className="tile__value" data-testid="active-release">
          {t.version}
        </span>
        <span className="tile__sub">
          {t.env} · previous {t.previous}
        </span>
      </div>
      <div className="tile">
        <span className="tile__label">
          <Activity size={20} aria-hidden="true" /> Service health
        </span>
        <span className="status-chip" data-tone={t.healthTone} data-testid="service-health">
          <HealthIcon size={18} aria-hidden="true" className={t.healthTone === 'run' ? 'spin' : undefined} />
          {t.healthWord}
        </span>
      </div>
      <div className="tile">
        <span className="tile__label">
          <ListChecks size={20} aria-hidden="true" /> Stages completed
        </span>
        <span className="tile__value" data-testid="stages-completed">
          {t.done}/6
        </span>
      </div>
    </>
  );
}

function Logs() {
  const logs = useSim((s) => s.sim.logs);
  const [expanded, setExpanded] = useState(false);
  const list = useRef<HTMLOListElement>(null);
  const stick = useRef(true);

  useLayoutEffect(() => {
    const el = list.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [logs, expanded]);

  return (
    <div className="terminal" data-expanded={expanded}>
      <div className="terminal__bar">
        <span>Logs · simulated time</span>
        <button type="button" aria-expanded={expanded} aria-controls="sim-log" onClick={() => setExpanded((e) => !e)}>
          {expanded ? <Minimize2 size={16} aria-hidden="true" /> : <Maximize2 size={16} aria-hidden="true" />}
          {expanded ? 'Collapse' : 'Expand'}
        </button>
      </div>
      <ol
        id="sim-log"
        ref={list}
        className="terminal__log"
        tabIndex={0}
        aria-label="Pipeline log"
        onScroll={(e) => {
          const el = e.currentTarget;
          stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24;
        }}
      >
        {logs.length === 0 ? (
          <li className="terminal__empty">
            <span className="p">›</span>
            <span className="t">[00:00.0]</span>
            <span className="m">Waiting for a deployment. Choose a scenario and run it.</span>
          </li>
        ) : (
          logs.map((l, i) => (
            <li key={`${i}-${l.t}`} data-level={l.level}>
              <span className="p" aria-hidden="true">
                ›
              </span>
              <span className="t">[{formatClock(l.t)}]</span>
              <span className="m">{l.text}</span>
            </li>
          ))
        )}
      </ol>
    </div>
  );
}

function Actions({ retryRef, rollbackRef }: { retryRef: React.RefObject<HTMLButtonElement | null>; rollbackRef: React.RefObject<HTMLButtonElement | null> }) {
  const a = useSim(
    useShallow((s) => {
      const sim = s.sim;
      return {
        busy: isBusy(sim),
        paused: sim.paused,
        retry: retryKind(sim),
        rollback: canRollback(sim),
        previous: sim.envs[sim.env].previous?.version,
        primary: primaryAction(sim, true).label,
        pristine: sim.phase === 'idle' && sim.runId === 0 && sim.env === 'staging',
        unhealthy: sim.phase === 'rollout-unhealthy',
      };
    }),
  );
  return (
    <div className="actions">
      {a.retry && (
        <button ref={retryRef} type="button" className="btn btn--primary" onClick={() => (play('tap'), dispatch({ type: 'RETRY' }))} data-testid="retry">
          <Wrench size={18} aria-hidden="true" /> {a.primary}
        </button>
      )}
      {a.rollback && (
        <button
          ref={rollbackRef}
          type="button"
          className={a.unhealthy ? 'btn btn--primary btn--lg' : 'btn btn--secondary'}
          onClick={() => (play('tap'), dispatch({ type: 'ROLLBACK' }))}
          data-testid="rollback"
        >
          <Undo2 size={20} aria-hidden="true" /> {a.unhealthy ? 'Rollback' : `Roll back to ${a.previous}`}
        </button>
      )}
      {a.busy && (
        <div className="actions__row">
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => dispatch({ type: a.paused ? 'RESUME' : 'PAUSE' })} data-testid="pause">
            {a.paused ? <Play size={17} aria-hidden="true" /> : <Pause size={17} aria-hidden="true" />}
            {a.paused ? 'Resume' : 'Pause'}
          </button>
          <button type="button" className="btn btn--secondary btn--sm" onClick={() => dispatch({ type: 'SKIP' })} data-testid="skip">
            <SkipForward size={17} aria-hidden="true" /> Skip
          </button>
        </div>
      )}
      <button
        type="button"
        className="btn btn--secondary btn--sm"
        onClick={() => (play('tap'), dispatch({ type: 'RESET' }))}
        disabled={a.pristine}
        data-testid="reset"
      >
        <RotateCcw size={17} aria-hidden="true" /> Reset
      </button>
    </div>
  );
}
