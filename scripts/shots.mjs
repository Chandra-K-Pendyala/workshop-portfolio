#!/usr/bin/env node
// Screenshots of the workshop in headless Chrome, for visual review.
//
//   node scripts/shots.mjs [url] [outDir] [--explore] [--stations] [--project] [--mobile] [--classic] [--resume] [--dpr=2]
//
// --dpr=2 takes the desktop shots at Retina resolution (2880 x 1800 for the 1440 x 900 window).
//
// Needs Google Chrome installed (Playwright drives it; no browser download).
import { mkdir } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const args = process.argv.slice(2);
const flags = new Set(args.filter((a) => a.startsWith('--')));
const [url = 'http://127.0.0.1:5173/', outDir = 'shots'] = args.filter((a) => !a.startsWith('--'));
const DPR = Number(args.find((a) => a.startsWith('--dpr='))?.slice(6) || 1);
/** The page address; the journey is skipped unless --journey is given, so shots stay quick. */
const pageUrl = (query = '') => {
  const u = new URL(url);
  if (!flags.has('--journey')) u.searchParams.set('nojourney', '');
  for (const [k, v] of new URLSearchParams(query)) u.searchParams.set(k, v);
  return u.href;
};
const STATIONS = ['desk', 'projects', 'kubernetes', 'cicd', 'monitoring', 'cloud', 'homelab', 'career', 'contact'];

await mkdir(outDir, { recursive: true });
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'],
});

async function open(viewport, { dpr = 1, mobile = false, query = '' } = {}) {
  const page = await browser.newPage({ viewport, deviceScaleFactor: dpr, isMobile: mobile, hasTouch: mobile });
  const logs = [];
  page.on('console', (m) => {
    if (m.type() === 'error' || m.type() === 'warning') logs.push(`[${m.type()}] ${m.text()}`);
  });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.stack ?? e.message}`));
  const t0 = Date.now();
  await page.goto(pageUrl(query), { waitUntil: 'load' });
  if (query) {
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    return { page, logs };
  }
  try {
    await page.waitForFunction(() => window.__workshop?.phase === 'ready', null, { timeout: 60_000 });
  } catch (err) {
    const phase = await page.evaluate(() => window.__workshop?.phase ?? document.body.dataset.phase ?? 'no hook');
    await page.screenshot({ path: `${outDir}/timeout-${viewport.width}.png` });
    console.log(`not ready after 60 s (phase: ${phase})\nconsole:\n${logs.join('\n') || '(empty)'}`);
    await browser.close();
    throw err;
  }
  console.log(`${viewport.width}x${viewport.height}: ready in ${Date.now() - t0} ms`);
  await page.waitForTimeout(1500);
  return { page, logs };
}

async function fps(page) {
  return page.evaluate(
    () =>
      new Promise((resolve) => {
        let frames = 0;
        const start = performance.now();
        const tick = () => {
          frames += 1;
          if (performance.now() - start < 2000) requestAnimationFrame(tick);
          else resolve(Math.round(frames / 2));
        };
        requestAnimationFrame(tick);
      }),
  );
}

const { page, logs } = await open({ width: 1440, height: 900 }, { dpr: DPR });
console.log('renderer:', await page.evaluate(() => window.__workshop.renderer));
console.log('render info:', JSON.stringify(await page.evaluate(() => window.__workshop.info())));
console.log('fps (headless, rough):', await fps(page));
await page.screenshot({ path: `${outDir}/home-1440.png` });

if (flags.has('--explore')) {
  await page.evaluate(() => window.__workshop.explore());
  await page.waitForTimeout(1800);
  await page.screenshot({ path: `${outDir}/explore-1440.png` });
}

if (flags.has('--stations')) {
  for (const id of STATIONS) {
    await page.evaluate((s) => window.__workshop.focus(s), id);
    await page.waitForTimeout(2300);
    await page.screenshot({ path: `${outDir}/station-${id}.png` });
  }
  await page.evaluate(() => window.__workshop.focus(null));
}

if (flags.has('--project')) {
  await page.evaluate(() => window.__workshop.focus('projects'));
  await page.waitForTimeout(1500);
  await page.getByRole('button', { name: /Ambient Home/ }).first().click();
  await page.waitForTimeout(900);
  await page.screenshot({ path: `${outDir}/project-modal.png` });
  await page.keyboard.press('Escape');
  await page.evaluate(() => window.__workshop.focus(null));
}

if (flags.has('--mobile')) {
  const phone = await open({ width: 390, height: 844 }, { dpr: 2, mobile: true });
  await phone.page.screenshot({ path: `${outDir}/home-phone.png` });
  await phone.page.evaluate(() => window.__workshop.focus('desk'));
  await phone.page.waitForTimeout(2300);
  await phone.page.screenshot({ path: `${outDir}/station-desk-phone.png` });
  await phone.page.evaluate(() => window.__workshop.focus('kubernetes'));
  await phone.page.waitForTimeout(2300);
  await phone.page.screenshot({ path: `${outDir}/station-kubernetes-phone.png` });
  await phone.page.evaluate(() => window.__workshop.focus(null));
  await phone.page.waitForTimeout(1500);
  await phone.page.getByRole('button', { name: 'Open the menu' }).click();
  await phone.page.waitForTimeout(500);
  await phone.page.screenshot({ path: `${outDir}/menu-phone.png` });
  logs.push(...phone.logs);
}

/** Screens of a scrolling page (the text version and the résumé scroll inside their own box). */
async function pageShots(name, query, viewport, opts = {}) {
  const { page: p, logs: l } = await open(viewport, { ...opts, query });
  for (const [i, frac] of [0, 0.33, 0.66].entries()) {
    await p.evaluate((f) => {
      const box = document.querySelector('#root > div');
      if (box) box.scrollTop = (box.scrollHeight - box.clientHeight) * f;
    }, frac);
    await p.waitForTimeout(250);
    await p.screenshot({ path: `${outDir}/${name}-${viewport.width}-${i}.png` });
  }
  logs.push(...l);
  await p.close();
}

if (flags.has('--classic')) {
  await pageShots('classic', '?view=classic', { width: 1440, height: 900 });
  await pageShots('classic', '?view=classic', { width: 390, height: 844 }, { dpr: 2, mobile: true });
}

if (flags.has('--resume')) await pageShots('resume', '?view=resume', { width: 1100, height: 1300 });

if (logs.length) console.log(`console:\n${[...new Set(logs)].join('\n')}`);
else console.log('console: clean');
await browser.close();
