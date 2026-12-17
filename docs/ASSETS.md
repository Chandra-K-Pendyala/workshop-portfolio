# Assets and provenance

Every 3D model and rendered picture on the site was made for it, from scripts in this repository. Nothing was downloaded, bought, traced or generated from someone else's artwork, and no brand logo appears anywhere. The pipeline the models show is fictional.

## What exists and what makes it

| File | Made by | What it is |
| --- | --- | --- |
| `public/models/rbd/pipeline.glb` | `blender/rbd/hero.py` | The delivery machine: 2.5 MB, 143 meshes, one small texture (the platform's baked shading) |
| `public/models/rbd/terminal.glb` | `blender/rbd/assets.py terminal` | The entrance terminal: 0.14 MB, no textures |
| `public/models/rbd/about.glb` | `blender/rbd/assets.py about` | The About vignette (the engineer, a cloud device and a cloud): 0.87 MB, no textures |
| `public/media/icons/*.webp` | `blender/rbd/assets.py icons` | Eight icons: `srank`, `haproxy`, `homelab`, `memento`, `journey`, `toolkit`, `build`, `learning` |
| `public/media/posters/*.webp` | `scripts/posters.mjs` | Stills of the three live three.js scenes, shown before the 3D loads and instead of it |
| `src/intro/screen-rect.json` | `scripts/posters.mjs` | Where the terminal's screen sits in its poster, so the entrance text lines up with it |
| `content/og.jpg` | `scripts/og-image.mjs` | The share card, built from the home page's text and poster (private content repo) |
| `content/resume.pdf` | `scripts/resume.mjs` | Printed from `/resume/` (private content repo) |

The screens, the release tags on the containers and the belt surface are drawn in the browser on canvas textures, so they can show the live version and status.

Everything else:

- Font: DM Sans (variable) from `@fontsource-variable/dm-sans`, under the SIL Open Font License 1.1, bundled with the site.
- Interface icons: Lucide (`lucide-react`, ISC licence), drawn as inline SVG.
- Sounds: synthesised at run time with the Web Audio API in `src/audio/sound.ts`. There are no audio files.

## How the models are built

All scripts run headless in Blender 5.2 with `--factory-startup`, so no add-ons or user settings change the result. The commands are in the README.

- `lib.py`: shared helpers. Everything is built from scripted primitives with real bevels, then shaded smooth with weighted normals. The scripts use Blender's axes (Z up); the glTF exporter converts to three.js's Y-up axes, so Blender (x, y, z) arrives as (x, z, −y).
- `mats.py`: one shared material set. Its colours are the site's design tokens or mixes of them; skin and hair are the only natural colours.
- `parts.py`: reusable parts: glyphs, packages, containers, beacons, screens and the terminal device.
- `engineer.py`: the engineer, a softened voxel figure in a navy hoodie sitting on a block with a laptop. A generic stylised character, not a likeness of anyone.
- `hero.py`: the machine, laid out left to right: the engineer and the commit terminal, the CI/CD build module with the belt running through its tunnel, the test scanner gate, the packaging press, the robot arm, and the release pad with its LIVE, PREVIOUS and HISTORY bays. A cloud floats above the build module.
- `ao.py`: bakes ambient occlusion into the export, so the real-time scene keeps soft contact shading. Static parts get per-vertex AO with the moving parts hidden, so nothing that moves leaves a ghost shadow. Moving parts get per-vertex AO in their resting places. The platform top gets the one small texture, because a flat slab has no vertices in the middle to store AO on.
- `assets.py`: the entrance terminal, the About vignette and the icons. The icons use generic shapes only: a certificate and padlock, a traffic dashboard, a small home lab, a note card with a sparkle and a bell (after Memento's own app icon), mountains, a toolbox, building blocks, and books with a lamp.
- `fade.py`: fades each icon's faint ground shadow to nothing before the image border, so no box shows around the picture on the page. `assets.py` runs it after every icon render.
- `sheet.py`: a contact sheet for reviewing renders. The site does not use it.

## Named parts the site animates

The scenes find parts by name, so renaming one in Blender breaks the part of the site that uses it.

In `pipeline.glb` (`src/three/PipelineScene.tsx`):

| Stage | Parts | What the site does with them |
| --- | --- | --- |
| Commit | `Engineer`, `Terminal`, `TerminalPedestal`, `Source_01` to `Source_03` | The engineer types (`Engineer_Head`, `Engineer_ArmL`, `Engineer_ArmR`); the terminal screen shows the push and its result; the source cubes queue at the start of the belt |
| Build | `BuildModule`, `Cloud`, `Cloud_Pipe`, `Cloud_Ring`, `Conveyor`, `Roller_01` to `Roller_09` | The belt and rollers move items into the build tunnel; the build lights pulse |
| Test | `TestModule`, `TestModule_Beam` | The scanner beam sweeps and its screen shows the test results |
| Package | `PackageModule`, `PackageModule_Press`, `Package_01` | The press seals the package |
| Deploy | `RobotBase`, `RobotTurret`, `RobotShoulder`, `RobotElbow`, `RobotWrist`, `Gripper`, `Gripper_FingerL`, `Gripper_FingerR`, `ReleasePad`, `Container_01` to `Container_03` | The arm places the new release in the LIVE bay, the live release steps aside to PREVIOUS and the older one is archived. A rollback takes the bad release back to the belt, where it is withdrawn, moves the previous release back to LIVE and returns the archived one to PREVIOUS |
| Monitor | `HealthMonitor` | Its screen shows service health |

The groups in the Parts column are also what hover and selection highlight. Status lights are found by material name: `LED_StatusLED_Build`, `LED_StatusLED_Test`, `LED_StatusLED_Package`, `LED_StatusLED_Deploy`, `LED_StatusLED_Live`, `LED_StatusLED_Previous`, `LED_StatusLED_Health` and `LED_Terminal_Beacon`, plus `LED_BuildBars`, `LED_BuildTunnel`, `LED_BuildStrip`, `LED_TestBeam` and `LED_Terminal_Dots`. Screens are found by the materials `TerminalScreen`, `TestScreen` and `HealthScreen`.

The empties `Path_*`, `Slot_Live`, `Slot_Previous` and `Slot_History` mark the belt route and the release bays. Their positions are copied into the layout constants at the top of `src/three/pose.ts`, so moving one in Blender means updating those numbers too.

In `terminal.glb` (`src/three/TerminalScene.tsx`): `Terminal_Screen` (the boot text is drawn on it), `Terminal_Beacon_Light` and `Terminal_Dots`.

In `about.glb` (`src/three/AboutScene.tsx`): `Engineer`, `Engineer_Head`, `Engineer_ArmL`, `Engineer_ArmR`, `Engineer_LaptopScreen`, `Cloud` and `StatusLED_About_Light`.
