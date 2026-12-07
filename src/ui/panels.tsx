import {
  Bug,
  Check,
  ChevronLeft,
  ChevronRight,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Send,
  ShieldCheck,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { content } from "@/content";
import type { Project } from "@/content/types";
import { COMMANDS, runCommand } from "@/experience/model/deskTerminal";
import { AWS_HOP_LABELS } from "@/experience/sims/aws";
import {
  awsCopy,
  cicdCopy,
  incidentCopy,
  k8sCopy,
} from "@/experience/sims/copy";
import { MAX_REPLICAS, readyCount } from "@/experience/sims/k8s";
import { STAGES } from "@/experience/sims/pipeline";
import { useSims } from "@/experience/sims/store";
import { CAREER_TABS, useWorkshop } from "@/store/workshop";
import {
  Button,
  Chips,
  ContactLinks,
  DemoNote,
  ResumeButton,
  Section,
} from "./parts";

/* --------------------------------------------------------------------- desk */

export function DeskPanel() {
  const showToast = useWorkshop((s) => s.showToast);
  return (
    <>
      <p className="text-[0.95rem] leading-relaxed text-ink">
        {content.about.paragraphs[0]}
      </p>
      {content.about.paragraphs.slice(1).map((p) => (
        <p
          key={p}
          className="mt-2 text-[0.92rem] leading-relaxed text-ink-soft"
        >
          {p}
        </p>
      ))}
      <Section title="What I focus on">
        <Chips items={content.about.focusAreas} />
      </Section>
      <Section title="Try the terminal">
        <div className="flex flex-wrap gap-2">
          {COMMANDS.map((c, i) => (
            <Button
              key={c.cmd}
              onClick={() => {
                runCommand(i);
                showToast(
                  `Typed “${c.cmd}” into the terminal on the big monitor.`,
                );
              }}
            >
              <span className="font-mono text-[0.8rem]">$ {c.cmd}</span>
            </Button>
          ))}
        </div>
      </Section>
      <p className="mt-4 text-[0.82rem] text-ink-soft">
        Tip: things on the desk respond to clicks: the monitor, the lamp, the
        drawers (one hides an old engineering truth) and a small yellow helper.
      </p>
      <ResumeButton />
    </>
  );
}

/* --------------------------------------------------------------------- kubernetes */

export function KubernetesPanel() {
  const k8s = useSims((s) => s.k8s);
  const log = useRef<HTMLOListElement>(null);
  // Keep the newest cluster event in view, like a terminal.
  useEffect(() => {
    log.current?.scrollTo({ top: log.current.scrollHeight });
  }, [k8s.events]);
  const { k8sDeploy, k8sScale, k8sKill, k8sReset } = useSims.getState();
  const ready = readyCount(k8s);
  return (
    <>
      <p className="text-[0.93rem] leading-relaxed text-ink">{k8sCopy.intro}</p>
      <div className="mt-4 grid grid-cols-3 gap-2 text-center">
        {[
          ["Desired", k8s.desired],
          ["Ready", ready],
          ["Nodes", 3],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl bg-card px-2 py-2.5 ring-1 ring-line"
          >
            <div className="text-[1.35rem] font-bold text-ink">{value}</div>
            <div className="text-[0.72rem] font-semibold uppercase tracking-wide text-ink-soft">
              {label}
            </div>
          </div>
        ))}
      </div>
      <div className="mt-4 flex flex-wrap gap-2">
        {!k8s.deployed ? (
          <Button tone="primary" onClick={k8sDeploy}>
            <Play size={15} /> Deploy
          </Button>
        ) : (
          <>
            <Button onClick={() => k8sScale(-1)} disabled={k8s.desired <= 1}>
              <Minus size={15} /> Scale down
            </Button>
            <Button
              onClick={() => k8sScale(1)}
              disabled={k8s.desired >= MAX_REPLICAS}
            >
              <Plus size={15} /> Scale up
            </Button>
            <Button tone="danger" onClick={() => k8sKill()} disabled={!ready}>
              <Bug size={15} /> Break a pod
            </Button>
            <Button onClick={k8sReset}>
              <RotateCcw size={15} /> Reset
            </Button>
          </>
        )}
      </div>
      <Section title="Cluster events">
        <ol
          ref={log}
          className="max-h-40 space-y-1 overflow-auto rounded-xl bg-[#0f1517] ring-1 ring-line p-3 font-mono text-[0.74rem] leading-relaxed text-[#cdeee6]"
        >
          {k8s.events.map((e, i) => (
            <li key={i}>{e}</li>
          ))}
        </ol>
      </Section>
      <Section title="How it works">
        <dl className="space-y-2">
          {k8sCopy.concepts.map((c) => (
            <div key={c.term}>
              <dt className="text-[0.86rem] font-bold text-ink">{c.term}</dt>
              <dd className="text-[0.84rem] leading-snug text-ink-soft">
                {c.text}
              </dd>
            </div>
          ))}
        </dl>
      </Section>
      <DemoNote>
        A simulation in your browser, not a real cluster. The pods in the rack
        follow it.
      </DemoNote>
    </>
  );
}

/* --------------------------------------------------------------------- homelab */

export function HomelabPanel() {
  const openProject = useWorkshop((s) => s.openProject);
  const hl = content.homelab;
  const project = content.projects.find((p) => p.object === "minirack");
  return (
    <>
      <p className="text-[0.93rem] leading-relaxed text-ink">{hl.intro}</p>
      <Section title="What runs here">
        <ul className="space-y-2">
          {hl.services.map((s) => (
            <li
              key={s.name}
              className="rounded-2xl bg-card px-3 py-2.5 ring-1 ring-line"
            >
              <div className="text-[0.88rem] font-bold text-ink">{s.name}</div>
              <div className="text-[0.83rem] leading-snug text-ink-soft">
                {s.role}
              </div>
            </li>
          ))}
        </ul>
      </Section>
      {project && (
        <div className="mt-4">
          <Button tone="primary" onClick={() => openProject(project.id)}>
            Read the homelab story
          </Button>
        </div>
      )}
      <DemoNote>{hl.note}</DemoNote>
    </>
  );
}

/* --------------------------------------------------------------------- ci/cd */

const STAGE_LABEL = {
  code: "Code",
  build: "Build",
  test: "Test",
  approval: "Approval",
  deploy: "Deploy",
} as const;
const STATUS_STYLE = {
  idle: "bg-card text-ink-soft",
  running: "bg-peach/25 text-ink",
  passed: "bg-lilac-deep/15 text-ink",
  failed: "bg-rose/20 text-ink",
  waiting: "bg-[#8e86c9]/25 text-ink",
  skipped: "bg-card/60 text-ink-soft line-through",
} as const;

export function CicdPanel() {
  const p = useSims((s) => s.pipeline);
  const { pipelineRun, pipelineFail, pipelineApprove } = useSims.getState();
  return (
    <>
      <p className="text-[0.93rem] leading-relaxed text-ink">
        {cicdCopy.intro}
      </p>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        <Button tone="primary" onClick={pipelineRun} disabled={p.running}>
          <Play size={15} />{" "}
          {p.result === "none" && !p.running ? "Run pipeline" : "Run again"}
        </Button>
        {p.status.approval === "waiting" && (
          <Button tone="primary" onClick={pipelineApprove}>
            <ShieldCheck size={15} /> Approve release
          </Button>
        )}
        <label className="ml-1 inline-flex cursor-pointer items-center gap-2 text-[0.84rem] font-semibold text-ink">
          <input
            type="checkbox"
            className="size-4 accent-[#5fd8c2]"
            checked={p.failTests}
            onChange={(e) => pipelineFail(e.target.checked)}
            disabled={p.running}
          />
          Include a failing test
        </label>
      </div>
      <ol className="mt-4 grid grid-cols-5 gap-1.5">
        {STAGES.map((id) => (
          <li
            key={id}
            className={`rounded-xl px-1.5 py-2 text-center text-[0.74rem] font-bold ${STATUS_STYLE[p.status[id]]}`}
          >
            {STAGE_LABEL[id]}
            <div className="mt-0.5 text-[0.66rem] font-semibold capitalize opacity-80">
              {p.status[id]}
            </div>
          </li>
        ))}
      </ol>
      {p.result === "failed" && (
        <p className="mt-3 rounded-xl bg-rose/20 px-3 py-2 text-[0.84rem] text-ink">
          {cicdCopy.failNote}
        </p>
      )}
      {p.result === "deployed" && (
        <p className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-lilac-deep/15 px-3 py-2 text-[0.84rem] text-ink">
          <Check size={15} /> Released. Watch the dock light up at the end of
          the line.
        </p>
      )}
      {p.log.length > 0 && (
        <Section title="Pipeline log">
          <ol className="space-y-1 rounded-xl bg-[#0f1517] ring-1 ring-line p-3 font-mono text-[0.74rem] leading-relaxed text-[#cdeee6]">
            {p.log.map((l, i) => (
              <li key={i}>{l}</li>
            ))}
          </ol>
        </Section>
      )}
      <Section title="The stages">
        <dl className="space-y-2">
          {cicdCopy.stages.map((s) => (
            <div key={s.name}>
              <dt className="text-[0.86rem] font-bold text-ink">{s.name}</dt>
              <dd className="text-[0.84rem] leading-snug text-ink-soft">
                {s.text}
              </dd>
            </div>
          ))}
        </dl>
      </Section>
      <DemoNote />
    </>
  );
}

/* --------------------------------------------------------------------- monitoring */

export function MonitoringPanel() {
  const step = useSims((s) => s.incidentStep);
  const setStep = useSims((s) => s.setIncidentStep);
  const openProject = useWorkshop((s) => s.openProject);
  const aiops = content.projects.find((p) => p.object === "terminal");
  const s = incidentCopy.steps[step];
  return (
    <>
      <p className="text-[0.93rem] leading-relaxed text-ink">
        {incidentCopy.intro}
      </p>
      <div className="mt-4 rounded-2xl bg-card p-4 ring-1 ring-line">
        <div className="text-[0.72rem] font-bold uppercase tracking-[0.12em] text-ink-soft">
          Step {step + 1} of {incidentCopy.steps.length}
        </div>
        <div className="mt-1 text-[1.02rem] font-bold text-ink">{s.title}</div>
        <p className="mt-1 text-[0.88rem] leading-relaxed text-ink-soft">
          {s.text}
        </p>
        <div className="mt-3 flex gap-2">
          <Button
            onClick={() => setStep(Math.max(0, step - 1))}
            disabled={step === 0}
          >
            <ChevronLeft size={15} /> Back
          </Button>
          <Button
            tone="primary"
            onClick={() =>
              setStep(Math.min(incidentCopy.steps.length - 1, step + 1))
            }
            disabled={step === incidentCopy.steps.length - 1}
          >
            Next <ChevronRight size={15} />
          </Button>
          {step === incidentCopy.steps.length - 1 && (
            <Button onClick={() => setStep(0)}>
              <RotateCcw size={15} /> Start over
            </Button>
          )}
        </div>
      </div>
      <p className="mt-3 text-[0.82rem] text-ink-soft">
        The screens behind the desk follow along: latency, errors and logs
        change with each step.
      </p>
      {aiops && (
        <div className="mt-4">
          <Button onClick={() => openProject(aiops.id)}>
            About the {aiops.title}
          </Button>
        </div>
      )}
      <DemoNote>A fictional incident with made-up data, for learning.</DemoNote>
    </>
  );
}

/* --------------------------------------------------------------------- cloud */

export function CloudPanel() {
  const hop = useSims((s) => s.awsHop);
  const running = useSims((s) => s.awsRunning);
  const awsRequest = useSims((s) => s.awsRequest);
  const [part, setPart] = useState("alb");
  const openProject = useWorkshop((s) => s.openProject);
  const storage = content.projects.find((p) => p.object === "drum");
  const current = awsCopy.parts.find((p) => p.id === part)!;
  return (
    <>
      <p className="text-[0.93rem] leading-relaxed text-ink">{awsCopy.intro}</p>
      <div className="mt-4">
        <Button tone="primary" onClick={awsRequest} disabled={running}>
          <Send size={15} /> Simulate a request
        </Button>
      </div>
      {hop >= 0 && (
        <ol className="mt-3 flex flex-wrap gap-1 text-[0.74rem] font-semibold">
          {AWS_HOP_LABELS.map((l, i) => (
            <li
              key={i}
              className={`rounded-full px-2 py-1 ${i <= hop ? "bg-peach/25 text-ink" : "bg-card/60 text-ink-soft"}`}
            >
              {l}
            </li>
          ))}
        </ol>
      )}
      <Section title="The parts">
        <div className="flex flex-wrap gap-1.5">
          {awsCopy.parts.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPart(p.id)}
              aria-pressed={part === p.id}
              className={`rounded-full px-2.5 py-1 text-[0.78rem] font-semibold ring-1 ring-line ${part === p.id ? "bg-lilac-deep text-on-accent" : "bg-card text-ink hover:bg-card-hover"}`}
            >
              {p.name}
            </button>
          ))}
        </div>
        <p className="mt-3 rounded-xl bg-card px-3 py-2.5 text-[0.86rem] leading-relaxed text-ink ring-1 ring-line">
          <strong>{current.name}.</strong> {current.text}
        </p>
      </Section>
      {storage && (
        <div className="mt-4">
          <Button onClick={() => openProject(storage.id)}>
            About the {storage.title}
          </Button>
        </div>
      )}
      <DemoNote>
        An illustrative model, not a copy of any real production environment.
      </DemoNote>
    </>
  );
}

/* --------------------------------------------------------------------- projects */

export function ProjectCard({ project }: { project: Project }) {
  const openProject = useWorkshop((s) => s.openProject);
  return (
    <button
      type="button"
      onClick={() => openProject(project.id)}
      className="w-full rounded-2xl bg-card p-3.5 text-left ring-1 ring-line transition hover:-translate-y-0.5 hover:bg-card-hover focus-visible:outline-2 focus-visible:outline-lilac-deep"
    >
      <div className="text-[0.95rem] font-bold text-ink">{project.title}</div>
      <div className="mt-0.5 text-[0.84rem] leading-snug text-ink-soft">
        {project.tagline}
      </div>
      <div className="mt-2">
        <Chips items={project.technologies.slice(0, 4)} />
      </div>
    </button>
  );
}

/** Work case studies, result first: what a hiring manager scans for. */
export function CaseStudies() {
  const studies = content.caseStudies ?? [];
  if (studies.length === 0) return null;
  return (
    <div className="grid gap-2.5">
      {studies.map((c) => (
        <article
          key={c.title}
          className="rounded-2xl bg-card p-3.5 ring-1 ring-line"
        >
          <div className="font-mono text-[1.02rem] font-bold tracking-[-0.01em] text-lilac-deep">
            {c.result}
          </div>
          <h4 className="mt-0.5 text-[0.95rem] font-bold text-ink">
            {c.title}
          </h4>
          <p className="mt-1.5 text-[0.84rem] leading-snug text-ink-soft">
            <span className="font-semibold text-ink">Challenge: </span>
            {c.problem}
          </p>
          <p className="mt-1 text-[0.84rem] leading-snug text-ink-soft">
            <span className="font-semibold text-ink">What I did: </span>
            {c.action}
          </p>
          <div className="mt-2">
            <Chips items={c.tags} />
          </div>
        </article>
      ))}
    </div>
  );
}

export function ProjectsPanel() {
  const hasStudies = (content.caseStudies ?? []).length > 0;
  return (
    <>
      {hasStudies && (
        <Section title="Results at work">
          <CaseStudies />
        </Section>
      )}
      <Section title={hasStudies ? "Projects on the bench" : "Projects"}>
        <p className="text-[0.93rem] leading-relaxed text-ink">
          Each prototype on the bench is a project. Pick one to read its story;
          the racks, the factory and the cloud model nearby are working models
          too.
        </p>
        <div className="mt-4 grid gap-2.5">
          {content.projects.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      </Section>
    </>
  );
}

/* --------------------------------------------------------------------- career */

export function CareerPanel() {
  const tab = useWorkshop((s) => s.careerTab);
  const setTab = useWorkshop((s) => s.setCareerTab);
  return (
    <>
      <div role="tablist" className="flex flex-wrap gap-1.5">
        {CAREER_TABS.map((t) => (
          <button
            key={t}
            role="tab"
            type="button"
            aria-selected={tab === t}
            onClick={() => setTab(t)}
            className={`rounded-full px-3 py-1.5 text-[0.82rem] font-semibold ring-1 ring-line ${tab === t ? "bg-lilac-deep text-on-accent" : "bg-card text-ink hover:bg-card-hover"}`}
          >
            {t}
          </button>
        ))}
      </div>
      <div className="mt-4" role="tabpanel">
        {tab === "Experience" && <Experience />}
        {tab === "Skills" && (
          <div className="space-y-3">
            {content.skills.map((g) => (
              <div key={g.group}>
                <div className="mb-1.5 text-[0.84rem] font-bold text-ink">
                  {g.group}
                </div>
                <Chips items={g.items} />
              </div>
            ))}
          </div>
        )}
        {tab === "Certifications" && (
          <ul className="space-y-2">
            {content.certifications.map((c) => (
              <li
                key={c.name}
                className="rounded-2xl bg-card px-3 py-2.5 ring-1 ring-line"
              >
                <div className="text-[0.9rem] font-bold text-ink">{c.name}</div>
                <div className="text-[0.82rem] text-ink-soft">{c.issuer}</div>
              </li>
            ))}
          </ul>
        )}
        {tab === "Interests" && <Chips items={content.interests} />}
      </div>
      <ResumeButton />
    </>
  );
}

export function Experience() {
  return (
    <ol className="relative space-y-4 border-l-2 border-lilac pl-4">
      {content.experience.map((job) => (
        <li key={job.company}>
          <span
            className="absolute -left-[7px] mt-1.5 size-3 rounded-full bg-lilac-deep"
            aria-hidden="true"
          />
          <div className="text-[0.95rem] font-bold text-ink">
            {job.company}
            {job.client && (
              <span className="font-semibold text-ink-soft">
                {" "}
                · for {job.client}
              </span>
            )}
          </div>
          {job.roles.map((r) => (
            <div
              key={r.title}
              className="text-[0.84rem] font-semibold text-ink-soft"
            >
              {r.title} · {r.start} – {r.end}
            </div>
          ))}
          <ul className="mt-1.5 list-disc space-y-1 pl-4 text-[0.84rem] leading-snug text-ink">
            {job.highlights.map((h) => (
              <li key={h}>{h}</li>
            ))}
          </ul>
        </li>
      ))}
    </ol>
  );
}

/* --------------------------------------------------------------------- contact */

export function ContactPanel() {
  return (
    <>
      <p className="text-[0.93rem] leading-relaxed text-ink">
        The radio is on. If you would like to talk about infrastructure, cloud
        or automation, these are the best ways to reach me.
      </p>
      <div className="mt-4">
        <ContactLinks />
      </div>
      <ResumeButton />
    </>
  );
}
