#!/usr/bin/env node
// Records a preview of the workshop's opening: the request's journey into the room, the arrival,
// and two station visits with data pulses running along the cables. Stills plus a video, both at
// Retina resolution (device pixel ratio 2), so the preview shows what a sharp screen shows.
//
//   node scripts/preview-journey.mjs [url] [outDir] [--video-only] [--tour] [--video-dpr=1]
//   defaults: http://127.0.0.1:5173/  shots/previews/journey
//
// --tour records tour.webm instead of the journey: it skips the opening, orbits the room slowly and
// visits the contact corner, the main desk, the bench and the homelab rack.
//
// The video is recorded frame by frame under Playwright's fake clock and encoded here as VP9, rather
// than by Playwright's recorder, whose low bitrate and DPR-1 capture blur the picture. Needs Playwright's ffmpeg:
//   npx playwright-core install ffmpeg
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { existsSync } from 'node:fs';
import { mkdir, readdir } from 'node:fs/promises';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';

const positional = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const videoOnly = process.argv.includes('--video-only');
const tour = process.argv.includes('--tour');
const videoDpr = Number(process.argv.find((a) => a.startsWith('--video-dpr='))?.slice(12) || 2); // 1 for a quick test
const [url = 'http://127.0.0.1:5173/', out = 'shots/previews/journey'] = positional;
await mkdir(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] });
const errors = [];

async function run(page, stills) {
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForFunction(() => window.__workshop?.phase === 'journey', null, { timeout: 60_000 });
  const shot = async (name) => stills && page.screenshot({ path: `${out}/${name}.png` });
  // Stills are timed by the journey's own clock, which slows down with slow frames.
  const at = async (sec, name) => {
    await page.waitForFunction((s) => (window.__journeyTime ?? 0) >= s || window.__workshop?.phase === 'ready', sec, { timeout: 60_000, polling: 16 });
    await shot(name);
  };
  await at(1.2, '1-your-browser');
  await at(3.2, '2-internet');
  await at(5.2, '3-tunnel');
  await at(7.9, '4-tunnel-exit');
  await at(9.6, '5-arrival');
  await page.waitForFunction(() => window.__workshop?.phase === 'ready', null, { timeout: 60_000 });
  await page.waitForTimeout(1600);
  await shot('6-workshop');
  // Navigation: each station visit sends a pulse from the homelab rack along the cables.
  await page.getByRole('button', { name: /^Explore/ }).click();
  await page.waitForTimeout(1400);
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'About' }).click();
  await page.waitForTimeout(650);
  await shot('7-pulse-to-desk');
  await page.waitForTimeout(2200);
  await shot('8-desk');
  await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Projects' }).click();
  await page.waitForTimeout(600);
  await shot('9-pulse-to-bench');
  await page.waitForTimeout(2500);
}

function ffmpegPath() {
  const root = join(homedir(), 'Library/Caches/ms-playwright');
  if (!existsSync(root)) return null;
  return (
    ['ffmpeg-1013', 'ffmpeg-1011']
      .flatMap((d) => ['ffmpeg-mac', 'ffmpeg-linux', 'ffmpeg-win64.exe'].map((f) => join(root, d, f)))
      .find((p) => existsSync(p)) ?? null
  );
}

/** Records the opening and two station visits (or, with tour, a tour of the room) frame by frame.
 *  Playwright's fake clock moves the page on by exactly one frame before each Retina screenshot, so the
 *  video is smooth at full resolution however long a screenshot takes. (Chrome's screencast only
 *  captures at device pixel ratio 1.) */
async function recordVideo(path, { width = 1280, height = 800, dpr = 2, fps = 30, tour = false } = {}) {
  const ffmpeg = ffmpegPath();
  if (!ffmpeg) throw new Error('Playwright ffmpeg not installed (npx playwright-core install ffmpeg)');
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  const t0 = Date.now();
  await page.clock.install({ time: t0 });
  await page.clock.pauseAt(t0 + 1000);
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Animation.enable');
  await page.goto(url, { waitUntil: 'load' });
  // Playwright's ffmpeg build reads stdin only as pipe:0 (not '-').
  const enc = spawn(ffmpeg, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(fps), '-c:v', 'mjpeg', '-i', 'pipe:0',
    '-c:v', 'libvpx-vp9', '-pix_fmt', 'yuv420p', '-crf', '20', '-b:v', '0', '-row-mt', '1', '-deadline', 'good', '-cpu-used', '3', path], { stdio: ['pipe', 'inherit', 'inherit'] });
  const click = (label, nav) =>
    page.evaluate(([l, n]) => {
      const root = n ? document.querySelector('nav[aria-label="Main"]') : document;
      const button = [...(root?.querySelectorAll('button') ?? [])].find((b) => b.textContent?.trim().startsWith(l));
      button?.click();
      return Boolean(button);
    }, [label, nav]);
  // A drag across the empty canvas near the bottom of the window, spread over several frames, which
  // orbits the camera. It returns a gesture that the frame loop moves on by one step per frame.
  const drag = (x0, dx, seconds) => async () => {
    const frames = Math.max(1, Math.round(seconds * fps));
    const y = height - 60;
    await page.mouse.move(x0, y);
    await page.mouse.down();
    let i = 0;
    return {
      frames,
      step: () => page.mouse.move(x0 + (dx * ++i) / frames, y),
      end: () => page.mouse.up(),
    };
  };
  // [seconds after the previous cue (or gesture) ends, action]; a null action ends the video.
  const script = tour
    ? [
        [0.8, () => click('Explore', false)],
        // About 25 degrees each way (300 px of drag turns the camera about 50 degrees).
        [1.6, drag(1000, -160, 2.0)],
        [0.3, drag(440, 320, 3.0)],
        [0.3, drag(1000, -160, 1.8)],
        [0.8, () => click('Contact', true)],
        [2.6, () => click('About', true)],
        [2.6, () => click('Projects', true)],
        [2.6, () => click('Back to workshop', false)],
        [1.5, () => click('Homelab Rack', false)],
        [2.8, null],
      ]
    : // After the journey: stay on the workshop, explore, open the desk, then the bench.
      [[1.6, () => click('Explore', false)], [1.4, () => click('About', true)], [2.85, () => click('Projects', true)], [3.1, null]];
  const step = 1000 / fps;
  const real0 = Date.now();
  let frames = 0;
  let cue = 0;
  let cueAt = null;
  let gesture = null;
  let skipped = false;
  for (;;) {
    await page.clock.runFor(step);
    if (gesture) {
      await gesture.step();
      gesture.done = (gesture.done ?? 0) + 1;
    }
    // A generous timeout: a frame can take long when the GPU is busy (a bake running alongside).
    const shot = await page.screenshot({ type: 'jpeg', quality: 93, timeout: 180_000 });
    if (!enc.stdin.write(shot)) await once(enc.stdin, 'drain');
    frames += 1;
    // CSS animations (caption fades) run on real time: slow them to the video's pace.
    if (frames % 10 === 0) await cdp.send('Animation.setPlaybackRate', { playbackRate: Math.min(1, step / ((Date.now() - real0) / frames)) });
    const now = (frames * step) / 1000;
    if (cueAt === null) {
      const phase = await page.evaluate(() => window.__workshop?.phase);
      if (tour && phase === 'journey' && !skipped) skipped = await page.evaluate(() => (window.__workshop?.skipJourney(), true));
      if (phase === 'ready') cueAt = now;
      else if (now > 40) throw new Error('the journey did not finish');
      continue;
    }
    if (gesture) {
      if (gesture.done < gesture.frames) continue;
      await gesture.end();
      gesture = null;
      cueAt = now;
      continue;
    }
    if (now - cueAt < script[cue][0]) continue;
    const action = script[cue][1];
    if (!action) break;
    const result = await action();
    if (result && typeof result === 'object') gesture = result;
    cue += 1;
    cueAt = now;
  }
  enc.stdin.end();
  const [code] = await once(enc, 'close');
  await ctx.close();
  if (code !== 0) throw new Error(`ffmpeg exited with ${code}`);
  return { frames, seconds: frames / fps, realSeconds: (Date.now() - real0) / 1000 };
}

// Stills at 1440 x 900, device pixel ratio 2 (skipped with --video-only or --tour).
if (!videoOnly && !tour) {
  const sctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  await run(await sctx.newPage(), true);
  await sctx.close();
}

// The same run as a video.
let video = null;
try {
  const name = tour ? 'tour.webm' : 'journey.webm';
  const info = await recordVideo(`${out}/${name}`, { tour, dpr: videoDpr });
  video = name;
  console.log(`video: ${info.frames} frames, ${info.seconds.toFixed(1)} s at 30 fps (recorded in ${info.realSeconds.toFixed(0)} s)`);
} catch (err) {
  console.log('video skipped:', err.message.split('\n')[0]);
}
await browser.close();

const stills = (await readdir(out)).filter((f) => /^\d-.*\.png$/.test(f)).sort();
console.log(`stills: ${stills.length}${video ? `, video: ${video}` : ''}`);
console.log(errors.length ? `page errors:\n${[...new Set(errors)].join('\n')}` : 'page errors: none');
