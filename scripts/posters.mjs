#!/usr/bin/env node
/**
 * Renders the still images shown before (or instead of) each 3D scene, from the live Three.js
 * scenes themselves, so the poster and the 3D view line up exactly when one fades into the other.
 *
 *   npm run build && npm run posters && npm run build
 *
 * Uses the system Chrome through playwright-core and its own `vite preview` on port 4179, which it
 * stops when done. Writes public/media/posters/{pipeline,terminal,about}.webp (1600 px wide,
 * transparent) and src/intro/screen-rect.json (where the terminal's screen sits in its poster).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { GPU_ARGS, requireBuild, root, startPreview } from './lib/preview.mjs';

const PORT = 4179;
const BASE = `http://127.0.0.1:${PORT}`;
const OUT = join(root, 'public/media/posters');

const TARGETS = [
  { name: 'pipeline', path: '/?intro=0&q=high', stage: '.stage--pipeline' },
  { name: 'about', path: '/about/?q=high', stage: '.stage--about' },
  { name: 'terminal', path: '/?poster=1&q=high', stage: '.intro .stage--terminal' },
];

// Only the one stage stays visible, on a transparent page, at 800 CSS px (1600 px at 2x).
const isolate = (stage) => `
  html, body, body * { background: transparent !important; background-image: none !important; box-shadow: none !important; }
  body * { visibility: hidden !important; }
  ${stage}, ${stage} * { visibility: visible !important; }
  .stage__poster, .stage__controls, .stage__hint, .stage__loading, .scene-label { display: none !important; }
  ${stage} { width: 800px !important; max-width: none !important; }
  .intro__device { width: 800px !important; }
`;

async function capture(browser, { path, stage }) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 2, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(BASE + path, { waitUntil: 'networkidle' });
  await page.waitForSelector(`${stage}[data-ready="true"]`, { timeout: 30000 });
  await page.addStyleTag({ content: isolate(stage) });
  await page.waitForTimeout(800); // resize, re-render, fonts
  const box = await page.locator(stage).boundingBox();
  const clip = { x: Math.round(box.x), y: Math.round(box.y), width: 800, height: Math.round(box.height) };
  const png = await page.screenshot({ clip, omitBackground: true, fullPage: true });
  if (errors.length) throw new Error(`${path}: ${errors.join('; ')}`);
  return { page, png };
}

/** PNG → WebP (alpha kept) with the browser's own encoder. */
async function toWebp(page, png, quality = 0.9) {
  const dataUrl = await page.evaluate(
    async ({ b64, quality }) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.naturalWidth;
      c.height = img.naturalHeight;
      c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/webp', quality);
    },
    { b64: png.toString('base64'), quality },
  );
  return Buffer.from(dataUrl.split(',')[1], 'base64');
}

/** Bounding box of the magenta screen, as percentages of the stage. */
async function measureMask(page, png) {
  return page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.naturalWidth;
    c.height = img.naturalHeight;
    const ctx = c.getContext('2d');
    ctx.drawImage(img, 0, 0);
    const { data, width, height } = ctx.getImageData(0, 0, c.width, c.height);
    let x0 = width, y0 = height, x1 = 0, y1 = 0;
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const i = (y * width + x) * 4;
        if (data[i] > 170 && data[i + 1] < 110 && data[i + 2] > 170 && data[i + 3] > 200) {
          if (x < x0) x0 = x;
          if (x > x1) x1 = x;
          if (y < y0) y0 = y;
          if (y > y1) y1 = y;
        }
      }
    }
    if (x1 <= x0) return null;
    const r = (v) => Math.round(v * 1000) / 10;
    return { left: r(x0 / width), top: r(y0 / height), width: r((x1 - x0) / width), height: r((y1 - y0) / height) };
  }, png.toString('base64'));
}

requireBuild();
const preview = await startPreview(PORT);
const browser = await chromium.launch({ channel: 'chrome', args: GPU_ARGS });
try {
  mkdirSync(OUT, { recursive: true });
  for (const t of TARGETS) {
    const { page, png } = await capture(browser, t);
    const webp = await toWebp(page, png);
    writeFileSync(join(OUT, `${t.name}.webp`), webp);
    console.log(`posters: ${t.name}.webp ${Math.round(webp.length / 1024)} KB`);
    await page.close();
  }
  const { page, png } = await capture(browser, { path: '/?poster=mask&q=high', stage: '.intro .stage--terminal' });
  const rect = await measureMask(page, png);
  await page.close();
  if (!rect) throw new Error('could not find the terminal screen in the mask render');
  writeFileSync(join(root, 'src/intro/screen-rect.json'), `${JSON.stringify(rect)}\n`);
  console.log('posters: terminal screen at', rect);
} finally {
  await browser.close();
  preview.stop();
}
