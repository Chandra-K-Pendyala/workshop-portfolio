#!/usr/bin/env node
// Renders the link-preview card (1200 x 630, saved at 2x and scaled down) from the running site:
// the real 3D room on the right, name, title and the hero stats on the left.
//   node scripts/og-image.mjs [siteUrl] [outFile]   defaults: http://127.0.0.1:4173/  content/og.jpg
import { execFileSync } from 'node:child_process';
import { chromium } from 'playwright-core';
const [site = 'http://127.0.0.1:4173/', out = 'content/og.jpg'] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] });
const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
await page.goto(new URL('?debug&nojourney', site).href, { waitUntil: 'load' });
await page.waitForFunction(() => window.__workshop?.phase === 'ready', null, { timeout: 120_000 });
await page.waitForTimeout(3500);
await page.evaluate(() => {
  const hero = document.querySelector('section[aria-labelledby="hero-name"]');
  const name = document.getElementById('hero-name')?.textContent ?? '';
  const headline = hero?.querySelector('p.uppercase')?.textContent ?? '';
  const stats = [...document.querySelectorAll('.stat-panel')].map((p) => p.cloneNode(true));
  for (const el of document.querySelectorAll('#root > * *:not(canvas)')) {
    if (!el.querySelector('canvas') && el.tagName !== 'CANVAS') el.style.visibility = 'hidden';
  }
  const card = document.createElement('div');
  card.style.cssText = 'position:fixed;left:52px;top:0;bottom:0;width:455px;display:flex;flex-direction:column;justify-content:center;z-index:99;visibility:visible';
  card.innerHTML = `<div style="font:600 13px/1.2 var(--font-sans);letter-spacing:.11em;text-transform:uppercase;color:#5fd8c2">${headline}</div>
    <div style="margin-top:10px;font:600 50px/1.02 var(--font-sans);letter-spacing:-.025em;color:#f1ece3">${name}</div>
    <div id="og-stats" style="margin-top:22px;display:grid;grid-template-columns:1fr 1fr;gap:10px"></div>`;
  document.body.appendChild(card);
  const grid = card.querySelector('#og-stats');
  for (const s of stats) { s.classList.remove('fade-up'); s.style.animation = 'none'; s.style.visibility = 'visible'; s.querySelectorAll('*').forEach((c) => (c.style.visibility = 'visible')); grid.appendChild(s); }
});
await page.waitForTimeout(300);
const png = out.replace(/\.jpg$/, '.png');
await page.screenshot({ path: png });
await browser.close();
// 2x capture, scaled to 1200 x 630 for a crisp card.
execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '88', '-z', '630', '1200', png, '--out', out], { stdio: 'ignore' });
execFileSync('rm', [png]);
console.log('wrote', out);
