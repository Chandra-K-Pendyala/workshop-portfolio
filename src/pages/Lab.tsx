import { content } from '@/content';
import { ChallengePanel } from '@/pipeline/Challenge';
import { CHALLENGES } from '@/pipeline/challenges';
import { Playground } from '@/pipeline/Playground';
import { PipelineStage } from '@/scene/PipelineStage';
import { ProjectCard } from '@/ui/common';

/**
 * Lab experiments are data-driven: each entry names a working module, and optional challenges come
 * from CHALLENGES (src/pipeline/challenges.ts). Only finished ones are listed, so there are no
 * placeholder controls.
 */
const EXPERIMENTS = [{ id: 'deploy', title: 'Deploy, fail, recover' }] as const;

export function Lab() {
  const builds = content.projects;
  return (
    <div className="wrap">
      <header className="page-head">
        <div className="page-head__copy">
          <span className="eyebrow">Lab · {EXPERIMENTS[0].title}</span>
          <h1 className="display display--md">Try a deployment.</h1>
          <p className="lede" style={{ maxWidth: '38ch' }}>
            Run a simulated CI/CD deployment, see each stage in action, and handle a failure with a rollback.
          </p>
          {/* Beside the 3D model, so the playground stays right under it. */}
          {CHALLENGES.map((c) => (
            <ChallengePanel key={c.id} challenge={c} playgroundId="lab-playground" />
          ))}
        </div>
        <PipelineStage priority />
      </header>

      <Playground id="lab-playground" />

      <section className="section" aria-labelledby="builds-title">
        <div className="section__head">
          <div>
            <h2 id="builds-title" className="h2">
              Personal builds
            </h2>
            <p className="muted" style={{ marginTop: 8 }}>
              Real projects from my own time and hardware.
            </p>
          </div>
        </div>
        <div className="lab-builds">
          {builds.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      </section>
    </div>
  );
}
