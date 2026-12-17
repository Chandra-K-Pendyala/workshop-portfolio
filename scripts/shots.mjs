#!/usr/bin/env node
/**
 * Screenshots of every route, the entrance and the key pipeline states, at desktop (1440 × 900)
 * and phone (390 × 844) sizes, both at 2x, plus an optional screen recording of the playground.
 * Writes shots/review/ (git-ignored) with an index.html gallery to open in a browser.
 *
 *   npm run build && npm run shots            stills only
 *   npm run build && npm run shots -- --video stills and a 1440 × 1240 recording (about 90 s more)
 *
 * Uses the system Chrome through playwright-core and its own `vite preview` on port 4183.
 * The recording is captured with the DevTools screencast and encoded in the browser itself
 * (MediaRecorder), so no ffmpeg or other video tools are needed.
 */
import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { GPU_ARGS, requireBuild, root, startPreview } from './lib/preview.mjs';

const OUT = join(root, 'shots/review');
const VIDEO = process.argv.includes('--video');
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };

requireBuild();
rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT, { recursive: true });
const server = await startPreview(4183);
const browser = await chromium.launch({ channel: 'chrome', args: GPU_ARGS });
const shots = [];
const errors = [];

async function page(ctx, path, { intro = false } = {}) {
  const p = await ctx.newPage();
  p.on('pageerror', (e) => errors.push(`${path}: ${e.message}`));
  p.on('console', (m) => m.type() === 'error' && errors.push(`${path}: ${m.text()}`));
  await p.goto(`${server.url}${path}${intro ? '' : `${path.includes('?') ? '&' : '?'}intro=0`}`, { waitUntil: 'networkidle' });
  return p;
}

/** Lets lazy images load, settles the 3D scenes, then returns to the top. */
async function settle(p) {
  await p.evaluate(async () => {
    for (let y = 0; y < document.documentElement.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 90));
    }
    window.scrollTo(0, 0);
  });
  await p.waitForFunction(() => [...document.querySelectorAll('.stage')].every((s) => s.dataset.phase !== 'loading'), null, { timeout: 20000 });
  await p.mouse.move(2, 2);
  await p.waitForTimeout(900);
}

async function snap(p, name, caption, { full = false } = {}) {
  const file = `${name}.png`;
  await p.screenshot({ path: join(OUT, file), fullPage: full });
  shots.push({ file, caption });
  console.log('  ', file);
}

const release = (p, v) => p.waitForFunction((v) => document.querySelector('[data-testid="active-release"]')?.textContent.trim() === v, v, { timeout: 15000 });

try {
  console.log('Desktop');
  let ctx = await browser.newContext(DESKTOP);
  let p = await page(ctx, '/', { intro: true });
  await p.waitForSelector('.intro .stage--terminal[data-phase="ready"]', { timeout: 15000 });
  await p.waitForTimeout(2200);
  await snap(p, 'desktop-01-entrance', 'Entrance: the 3D terminal types whoami; Enter, click or Skip continue');
  await p.keyboard.press('Enter');
  await p.waitForTimeout(800);
  await settle(p);
  await snap(p, 'desktop-02-home', 'Home: headline, intro and the interactive delivery machine with its pipeline strip');
  await p.getByRole('button', { name: 'Explore pipeline' }).click();
  await p.waitForTimeout(700);
  await snap(p, 'desktop-03-home-full', 'Home, whole page, with the playground opened in place', { full: true });
  await p.close();

  for (const [path, name, caption] of [
    ['/work/', 'desktop-04-work', 'Work: personal projects, production results from the résumé, and experience'],
    ['/work/srank-tls/', 'desktop-05-case-study', 'A case study: problem, approach, architecture, technologies, status'],
    ['/about/', 'desktop-09-about', 'About: the character vignette, a short bio and the four pastel cards'],
    ['/resume/', 'desktop-10-resume', 'Résumé page (printable; the PDF is made from it)'],
    ['/nope/', 'desktop-11-not-found', 'Not-found page'],
  ]) {
    p = await page(ctx, path);
    await settle(p);
    await snap(p, name, caption, { full: true });
    await p.close();
  }

  p = await page(ctx, '/lab/');
  await settle(p);
  await snap(p, 'desktop-06-lab', 'Lab: the full playground below the machine', { full: true });
  // A run in progress, then a failed rollout with its rollback, framed on the machine and the board.
  await p.getByLabel('Scenario').selectOption({ label: 'Service health failure' });
  await p.evaluate(() => window.scrollTo(0, 120));
  await p.getByTestId('run').click();
  await p.waitForFunction(() => /^Deploy ·/.test(document.querySelector('.playground .outcome__title')?.textContent ?? ''), null, { timeout: 10000 });
  await p.waitForTimeout(850);
  await snap(p, 'desktop-07-lab-running', 'A deployment running: the robot arm carries v1.3.0 to the release pad');
  await p.getByTestId('rollback').waitFor({ timeout: 12000 });
  await p.waitForTimeout(600);
  await snap(p, 'desktop-08a-lab-unhealthy', 'Service health failure: v1.3.0 live but degraded (5/6), rollback offered');
  await p.getByTestId('rollback').click();
  await release(p, 'v1.2.0');
  await p.waitForTimeout(700);
  await snap(p, 'desktop-08b-lab-rolled-back', 'After the rollback: v1.2.0 restored and healthy');
  await p.close();
  await ctx.close();

  console.log('Phone');
  ctx = await browser.newContext(PHONE);
  p = await page(ctx, '/', { intro: true });
  await p.waitForTimeout(2600);
  await snap(p, 'phone-01-entrance', 'Phone: entrance');
  await p.getByTestId('enter').tap();
  await p.waitForTimeout(800);
  await settle(p);
  await snap(p, 'phone-02-home', 'Phone: home');
  await p.getByRole('button', { name: 'Open menu' }).tap();
  await p.waitForTimeout(500);
  await snap(p, 'phone-03-menu', 'Phone: menu');
  await p.close();
  for (const [path, name, caption] of [
    ['/', 'phone-04-home-full', 'Phone: home, whole page'],
    ['/lab/', 'phone-05-lab-full', 'Phone: Lab, whole page'],
    ['/about/', 'phone-06-about-full', 'Phone: About, whole page'],
    ['/work/srank-tls/', 'phone-07-case-study-full', 'Phone: a case study, whole page'],
  ]) {
    p = await page(ctx, path);
    await settle(p);
    await snap(p, name, caption, { full: true });
    await p.close();
  }
  await ctx.close();

  let video = null;
  if (VIDEO) {
    console.log('Recording');
    video = await record();
    console.log('  ', video);
  }

  writeFileSync(join(OUT, 'index.html'), gallery(video));
  console.log(`\n${shots.length} screenshots${video ? ' and a recording' : ''} in shots/review/ — open shots/review/index.html`);
  if (errors.length) {
    console.log(`page errors:\n${errors.join('\n')}`);
    process.exitCode = 1;
  }
} finally {
  await browser.close();
  server.stop();
}

/** Records the Lab: a healthy run, a failed rollout and its rollback, and a failed test and its retry. */
async function record() {
  // Tall enough to show the machine and the whole playground without scrolling. The DevTools
  // screencast delivers CSS-pixel frames, so the video is 1440 × 1240 (the stills are 2x).
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 1240 }, deviceScaleFactor: 2 });
  const p = await page(ctx, '/lab/');
  await settle(p);
  const cdp = await ctx.newCDPSession(p);
  const frames = [];
  cdp.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
    frames.push({ data, t: metadata.timestamp });
    cdp.send('Page.screencastFrameAck', { sessionId }).catch(() => {});
  });
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: 1440, maxHeight: 1240 });
  const beat = (ms) => p.waitForTimeout(ms);
  const outcome = (re) => p.waitForFunction((src) => new RegExp(src).test(document.querySelector('.playground .outcome__title')?.textContent ?? ''), re, { timeout: 15000 });
  const cursorTo = async (sel) => {
    const box = await p.locator(sel).first().boundingBox();
    await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 12 });
  };
  await beat(800);
  // A gentle look around the model.
  const stage = await p.locator('.stage--pipeline canvas').boundingBox();
  await p.mouse.move(stage.x + stage.width * 0.45, stage.y + stage.height * 0.6, { steps: 8 });
  await p.mouse.down();
  await p.mouse.move(stage.x + stage.width * 0.62, stage.y + stage.height * 0.6, { steps: 30 });
  await p.mouse.up();
  await beat(600);
  await cursorTo('[aria-label="Reset view"]');
  await p.getByRole('button', { name: 'Reset view' }).click();
  await beat(900);
  // Healthy run.
  await cursorTo('[data-testid="run"]');
  await p.getByTestId('run').click();
  await outcome('succeeded');
  await beat(1400);
  // Service health failure, then rollback.
  await p.getByLabel('Scenario').selectOption({ label: 'Service health failure' });
  await cursorTo('[data-testid="run"]');
  await p.getByTestId('run').click();
  await p.getByTestId('rollback').waitFor({ timeout: 15000 });
  await beat(1500);
  await cursorTo('[data-testid="rollback"]');
  await p.getByTestId('rollback').click();
  await outcome('Rolled back');
  await beat(1500);
  // Unit test failure, then retry.
  await p.getByLabel('Scenario').selectOption({ label: 'Unit test failure' });
  await cursorTo('[data-testid="run"]');
  await p.getByTestId('run').click();
  await p.getByTestId('retry').waitFor({ timeout: 15000 });
  await beat(1400);
  await cursorTo('[data-testid="retry"]');
  await p.getByTestId('retry').click();
  await outcome('succeeded');
  await beat(1600);
  await cdp.send('Page.stopScreencast');
  await ctx.close();

  // Encode in a blank page: replay the frames at their own timing onto a canvas and record it.
  const enc = await browser.newPage();
  const chunks = [];
  await enc.exposeFunction('frameData', (i) => frames[i].data);
  await enc.exposeFunction('pushChunk', (b64) => chunks.push(Buffer.from(b64, 'base64')));
  const type = await enc.evaluate(
    async ({ times }) => {
      const types = ['video/mp4;codecs=avc1.640033', 'video/mp4;codecs=avc1', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8'];
      const mimeType = types.find((t) => MediaRecorder.isTypeSupported(t));
      const first = new Image();
      first.src = `data:image/jpeg;base64,${await window.frameData(0)}`;
      await first.decode();
      const canvas = document.createElement('canvas');
      canvas.width = first.naturalWidth;
      canvas.height = first.naturalHeight;
      const g = canvas.getContext('2d');
      g.drawImage(first, 0, 0);
      const rec = new MediaRecorder(canvas.captureStream(30), { mimeType, videoBitsPerSecond: 14_000_000 });
      const pending = [];
      rec.ondataavailable = (e) => {
        if (!e.data.size) return;
        pending.push(
          new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(window.pushChunk(String(reader.result).split(',')[1]));
            reader.readAsDataURL(e.data);
          }),
        );
      };
      const stopped = new Promise((r) => (rec.onstop = r));
      rec.start(1000);
      const t0 = performance.now();
      for (let i = 1; i < times.length; i++) {
        const img = new Image();
        img.src = `data:image/jpeg;base64,${await window.frameData(i)}`;
        await img.decode();
        const wait = (times[i] - times[0]) * 1000 - (performance.now() - t0);
        if (wait > 0) await new Promise((r) => setTimeout(r, wait));
        g.drawImage(img, 0, 0);
      }
      await new Promise((r) => setTimeout(r, 600));
      rec.stop();
      await stopped;
      await Promise.all(pending);
      return mimeType;
    },
    { times: frames.map((f) => f.t) },
  );
  await enc.close();
  const file = `lab-recording.${type.startsWith('video/mp4') ? 'mp4' : 'webm'}`;
  writeFileSync(join(OUT, file), Buffer.concat(chunks));
  return file;
}

function gallery(video) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const items = shots
    .map((s) => `<figure><a href="${s.file}"><img src="${s.file}" alt="" loading="lazy"></a><figcaption>${esc(s.caption)}</figcaption></figure>`)
    .join('\n');
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><title>Reliable by Design — review</title>
<style>
  body { margin: 0; padding: 32px; font: 16px/1.5 system-ui, sans-serif; background: #e7e9e5; color: #24282b; }
  h1 { margin: 0 0 4px; font-size: 26px; } p { margin: 0 0 24px; color: #59717d; }
  video { display: block; width: 100%; max-width: 1200px; margin: 0 0 32px; border-radius: 12px; box-shadow: 0 8px 30px rgb(0 0 0 / 0.12); }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: 24px; align-items: start; }
  figure { margin: 0; background: #fff; border-radius: 12px; overflow: hidden; box-shadow: 0 4px 16px rgb(0 0 0 / 0.08); }
  figure img { display: block; width: 100%; max-height: 560px; object-fit: cover; object-position: top; }
  figcaption { padding: 10px 14px; font-size: 14px; }
</style></head><body>
<h1>Reliable by Design — screenshots</h1>
<p>Taken ${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC from the production build. Click any picture for full size.</p>
${video ? `<video src="${video}" controls muted playsinline></video>` : ''}
<div class="grid">
${items}
</div>
</body></html>
`;
}
