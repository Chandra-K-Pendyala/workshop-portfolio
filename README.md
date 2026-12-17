# Reliable by Design

The portfolio of a senior DevOps and infrastructure engineer, built around one idea: a miniature automated software delivery machine. Visitors run a simulated deployment, watch each stage happen on the 3D model, and recover from a failure with a rollback. Everything runs in the browser. Nothing touches a real repository, cloud account or server.

## Pages

- `/` Home: the headline and intro, the interactive 3D machine and a compact pipeline strip with a Deploy button and the six stages (Commit, Build, Test, Package, Deploy, Monitor). "Explore pipeline" opens the full playground in place, below the strip. Then engineering impact (headline results, each linked to its evidence), selected professional work, personal projects, certifications and expertise, experience, engineering philosophy and contact.
- `/work/` Work: professional case studies, each on its own page at `/work/<id>/` (problem, role, approach, validation and results, showing only the parts the content fills in), additional engineering work, personal projects with their own case studies (problem, approach, architecture, technologies, result and status), experience and education. Case study and project ids share `/work/<id>/`, so the build stops if one repeats.
- `/lab/` Lab: the full deployment playground with an optional challenge (restore a release that fails its health checks without shipping another broken one, then read why the rollback worked), then personal builds. Challenges are entries in `src/pipeline/challenges.ts`.
- `/about/` About: a short bio, a small 3D character scene and four cards (Engineering journey, Everyday toolkit, Things I build, Always learning).
- `/resume/` Résumé: a printable page, hidden from search engines. The PDF download is printed from it.
- Any other address gets the not-found page, served with a real 404 status in production.

## The entrance

- It appears on the first visit to the home page in a browser session. Deep links never show it. `public/boot.js` decides before the first paint, so the home page never flashes first.
- A small 3D terminal types `$ whoami`, answers with the owner's name, then shows "Ready to explore."
- Enter, the "Enter portfolio" button, "Skip introduction" or Escape continues to the site.
- Sound is off by default. Once it's on, every tap on a link or control gives a soft click, with a light haptic tick on phones that allow one, and the deployment simulation has its own tones. They are synthesised in the browser (`src/audio/sound.ts`); there are no audio files.
- `?intro=0` skips it, and "Replay introduction" in the footer shows it again.

## The deployment simulation

- A pure, deterministic state machine in `src/sim/model.ts` (phases: idle, running, passed, test-failed, rollout-unhealthy, rolling-back and rolled-back), driven by one animation-frame clock in `src/sim/store.ts`.
- Scenarios: healthy deployment, unit test failure and service health failure. Environments: staging and production, both simulated.
- A healthy run takes 8.1 seconds and moves the live release from v1.2.0 to v1.3.0 through the six stages.
- A unit test failure stops at the Test stage and keeps the live release. A retry rebuilds the same version instead of inventing a new one.
- A service health failure leaves the new release live but degraded (5 of 6 stages) until you roll back. The rollback restores the previous release in 2.6 seconds.
- Pause, resume, skip and reset. One run at a time. Timestamped logs in simulated time. Screen-reader announcements. Every control works from the keyboard.
- The 3D machine, the strip and the playground all read the same state.

## The 3D scenes

- three.js with React Three Fiber and drei, in `src/three/`: `PipelineScene.tsx` (the machine), `TerminalScene.tsx` (the entrance) and `AboutScene.tsx` (the character).
- Each module of the machine belongs to a stage. Hovering shows its name and status, and a click selects that stage, the same as the stage buttons. Dragging turns the view within limits, and buttons rotate it left or right and reset it. The machine acts out every phase of a run.
- Each scene starts as a still picture from `public/media/posters/`, rendered from the scene itself, and the 3D fades in once it is ready. Without WebGL, with "Still images" chosen in the footer, or with `?q=off`, the pictures stay and everything else still works.
- The footer's Graphics setting offers Automatic, Full 3D, Lite 3D and Still images. Automatic picks Lite 3D on devices with 4 GB of memory or less, four or fewer processor cores, or Data Saver turned on. `?q=high`, `?q=low` and `?q=off` force a level.
- Frames render only when something changes. The pixel ratio is capped at 2 (1 in Lite 3D). The 3D code and models load after the page is interactive, and each scene releases its GPU resources when it closes.
- With reduced motion, the entrance shows its text at once and the machine moves between poses without animating.

## How the models are made

- The three models (`public/models/rbd/`) and the eight icons (`public/media/icons/`) come from Python scripts in `blender/rbd/` for Blender 5.2, run from the command line. There are no downloaded or third-party assets. `docs/ASSETS.md` covers provenance and the named parts the site animates.
- With Blender on the PATH as `blender`:

```sh
blender -b --factory-startup -P blender/rbd/hero.py -- --export public/models/rbd/pipeline.glb
blender -b --factory-startup -P blender/rbd/assets.py -- terminal --export public/models/rbd/terminal.glb
blender -b --factory-startup -P blender/rbd/assets.py -- about --export public/models/rbd/about.glb
blender -b --factory-startup -P blender/rbd/assets.py -- icons --out public/media/icons
```

- After changing a model, render the still pictures again with `npm run build && npm run posters && npm run build`.

## Running it

```sh
npm install
npm run dev       # development server at http://127.0.0.1:5173
npm run build     # type check, client and server builds, then a static page for every route
npm run preview   # serves dist/ at http://127.0.0.1:4173
```

## Checks

- `npm run typecheck` runs the TypeScript check, and `npm test` runs 27 unit tests of the simulation (every scenario, retry, rollback, version numbers, pause and skip, timing).
- `npm run e2e` runs 40 browser checks against the build in the installed Google Chrome: the entrance, routes and navigation, page order, case study pages, every scenario and the Lab challenge, the 3D interactions, the no-WebGL and reduced-motion paths, the phone menu and touch, the email button, layout from 360 to 1440 pixels wide, landmarks, names and text contrast, no console errors, no requests that leave the machine, and nothing blocked by the live server's security policy (the CSP in `deploy/nginx.conf`). Add words to run only the tests whose names contain them, for example `npm run e2e -- entrance`.
- `npm run shots` takes screenshots of every page at 2x into `shots/review/`, with an `index.html` gallery. Add `-- --video` for a 1440 × 1240 recording of the playground.
- Both start their own preview of the build, so run `npm run build` first.

## Other scripts

- `npm run posters` renders the still pictures from the live 3D scenes.
- `npm run resume` prints `/resume/` to `content/resume.pdf`, and stops if anything on the page looks like a phone number.
- `npm run og` renders the 1200 × 630 share card to `content/og.jpg` from the home page's own text and picture.
- Each starts its own preview of the build: run `npm run build` first, and again afterwards to include the new file.

## Using your own content

- The profile (name, career, projects, contact) lives in `content/`, a separate private repository cloned into that folder and ignored by git. Without it, the site builds from the sample profile in `content.example/`.
- To use your own, copy `content.example/` to `content/` and edit `site.ts` and `meta.json`. The shapes are in `src/content/types.ts`.
- The email address is stored as a user and a domain and joined in the browser after the page loads. A click on Email opens the visitor's mail app and also copies the address, with a short notice that shows it: where no mail app is set up, the link alone does nothing visible. There is no phone number anywhere.
- A link set to `null` is left out of the page, never guessed.

## Privacy and security

- No backend, no cookies, no analytics and no third-party requests. The font, the models and every image are served from the site itself.
- The sound and graphics choices are kept in localStorage. The entrance remembers itself in sessionStorage.
- `deploy/nginx.conf` sets a strict Content Security Policy (scripts from the site only) and the other security headers.
- The deployment pipeline is fictional and never calls real repositories, cloud APIs or credentials.

## Stack

- React 19 and TypeScript 7, built with Vite 8 and prerendered by a small custom router (no framework)
- three.js, React Three Fiber and drei
- Zustand, Tailwind CSS 4 with hand-written design tokens, Lucide icons and the DM Sans font, self-hosted
- Vitest, and playwright-core driving the installed Google Chrome

## Deployment

A Docker image (Node builds the site, an unprivileged nginx serves it) runs behind a Cloudflare Tunnel. Every step is in `DEPLOY.md`.

## License

MIT (see `LICENSE`). That covers the code, the Blender scripts and the sample content in `content.example/`. Your own `content/` stays yours. DM Sans is under the SIL Open Font License 1.1.
