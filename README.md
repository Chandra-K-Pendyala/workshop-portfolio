# Workshop portfolio

An interactive 3D portfolio set in a small night-time developer room. The room is isometric and built with React and three.js. The site opens with the visitor's own request travelling into the room. Visitors then orbit the room and click stations to open panels.

## The opening

The visitor's request leaves "your browser", crosses a glowing network and passes through a tunnel. It then dives into the cable ladder above the racks and runs along it into the homelab rack, which answers with "200 OK". The captions show the visitor's real timings from the browser (DNS lookup, connection, time to first byte) and which Cloudflare data centre served the page. The room keeps loading during the flight; if it is not ready, the camera waits at the tunnel exit.

The opening plays once per browser session. "Skip intro" is always on screen, and "Replay the journey" sits under the introduction. It is skipped when the visitor prefers reduced motion, or when the address has `?nojourney`.

After that, every station the visitor opens sends a pulse from the homelab rack to that station along the room's modelled cables: the ladder, the wall trays, the conduits and the floor ducts.

## Stations

The room contains nine stations. Each one opens a panel with interactive content.

- Main Desk holds an About section and a terminal that types commands.
- Kubernetes Rack simulates a cluster. You can deploy, scale and break a pod, and the cluster heals itself.
- Homelab Rack shows self-hosted services.
- CI/CD Factory shows a release moving through code, build, test, approval and deploy. An optional failing test stops the line.
- Monitoring Desk plays a step-by-step sample incident. Its screens follow along.
- Cloud Model is a miniature three-tier AWS architecture. A simulated request travels through it.
- Prototype Bench holds projects as physical objects. Click one to read its case study.
- Career Shelf shows experience, skills, certifications and interests.
- Contact Corner has the ways to get in touch.

All simulations run in the browser with made-up data.

Small surprises are scattered around: drawers that open, a lamp that switches off, a radio, a rubber duck, and words you can type.

## For visitors in a hurry

The opening can be skipped at once ("Skip intro"), and the résumé and the text version are on screen throughout it. Then a top bar links to About, Projects, Experience, Skills and Contact, next to a résumé download. A text version of everything is at `?view=classic`; it also loads automatically when the browser cannot show 3D or the scene fails. A printable résumé page is at `?view=resume`.

## Accessibility

All panels are reachable by keyboard, and Escape closes them. Reduced-motion settings are respected: the opening and the cable pulses are skipped. The text version works well with screen readers.

## How the room is made

The whole room is modelled by Python scripts in `blender/` for Blender 5.2; nothing in it is a hand-made or downloaded asset.

`blender/bake.py` bakes the lighting (Cycles) into seven texture atlases and exports a glTF model to `public/models/`. In the browser the baked surfaces are unlit, so the page matches the Blender render. Screens, LEDs, pods and glass are live.

The bake spends its pixels on what can be seen:

- Before unwrapping, it deletes faces nothing can see: faces covered by another surface, or buried inside one.
- The stations are grouped into atlases so that each station gets at least as many texture pixels per metre as its close-up shows on a high-resolution screen.
- The furniture and decor between the stations (`blender/wsdecor.py`: chairs, the reading nook, the coffee cart, plants) bake into an atlas of their own, so filling the room does not soften the stations.
- Each atlas is 4096 pixels square. Phones, and devices with 4 GB of memory or less, get 2048-pixel versions.
- The texels along the edge of each UV island bake slightly darker, which shows as thin dark lines along the seams of smooth shapes. The bake maps which texels each island covers and replaces each island's outer two rings with colour grown from its interior, through the island's own texels only, so a neighbouring island's colour can't fill a sharp corner and show as a dark speck. Then it fills the padding around each island with colour grown from the island's edge.
- Each atlas is denoised with OpenImageDenoise, guided by albedo and normal bakes of the same atlas. The denoised images stay in `blender/cache/`, so `--encode-only` can re-encode the WebP files without baking again.

A full bake (4096-pixel atlases, 64 samples) takes about an hour on an Apple M4 GPU.

`blender/wsnet.py` models the cable network: an overhead ladder, wall trays, conduits and floor ducts. `blender/hotspots.py` writes its routes to `src/experience/model/network.json`, and the website's pulses follow them. It also writes the positions of small clickable props to `src/experience/model/hotspots.json`.

## Running it

Install dependencies:

```sh
npm install
```

Start the development server at http://127.0.0.1:5173:

```sh
npm run dev
```

Build for production:

```sh
npm run build
```

Run the tests:

```sh
npm test
```

Take screenshots into `shots/` (add `-- --dpr=2` for Retina resolution):

```sh
npm run shots
```

Record a preview of the opening and two station visits (stills and a VP9 video at Retina resolution; the video needs Playwright's ffmpeg, `npx playwright-core install ffmpeg`):

```sh
node scripts/preview-journey.mjs
```

Click through every interaction (desk props, drawers, rack doors, simulations, navigation, text version) and report what responded; it needs the dev server running:

```sh
npm run interactions
```

Print the résumé page to `content/resume.pdf`:

```sh
node scripts/resume.mjs
```

### Blender commands

Render views:

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P blender/build.py -- --render shots/{view}.png --view home,desk
```

Bake the lighting and export the model:

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P blender/bake.py -- --out <folder> --size 4096 --samples 64
```

Then copy `workshop.glb`, `manifest.json` and `bake_*.webp` into `public/models/`.

Re-encode the atlases from the cached denoised images, for example at another WebP quality:

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P blender/bake.py -- --out public/models --encode-only --webp-quality 92
```

Add `--rebleed` to clean the island edges of the cached images again after a change to that step. It reads the islands from the UVs of the `workshop.glb` in `--out`, so that must be the bake the cache holds. It also updates the cache.

After changing the cable routes, update `network.json` and `hotspots.json`:

```sh
/Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P blender/hotspots.py -- --out src/experience/model/hotspots.json
```

## Stack

- React 19 and TypeScript, built with Vite
- three.js with React Three Fiber and drei
- Zustand
- Tailwind CSS 4
- Lucide icons
- Vitest
- Playwright, driving the installed Google Chrome, for screenshots and the résumé PDF

## Using your own content

The profile (name, career, projects, contact) lives in `content/`, a separate private repository cloned into the folder and ignored by git. Without it, the site builds from the sample profile in `content.example/`.

To use your own profile, copy `content.example/` to `content/` and edit `site.ts` and `meta.json`.

The email address is stored in two parts and joined in the browser. There is no phone number anywhere.

## Performance

The 3D engine is a separate chunk that loads only for the workshop view; the text version and the résumé page do not load it. Model and texture URLs carry a content hash.

## Deployment

A Docker image (Node builds the site, an unprivileged nginx serves it) runs with a Cloudflare Tunnel connector. Every step is in `DEPLOY.md`.

## License

MIT (see `LICENSE`). That covers the code, the Blender scripts and the sample content in `content.example/`. Your own `content/` stays yours.
