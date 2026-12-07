#!/usr/bin/env node
// Prints the site's résumé page (?view=resume) to a PDF, using the content the site is running with.
//
//   node scripts/resume.mjs [siteUrl] [outFile]
//   defaults: http://127.0.0.1:5173/  content/resume.pdf
//
// The page is built only from content/site.ts: no phone number and no address.
// Needs Google Chrome installed (Playwright drives it; no browser download).
import { stat } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const [site = 'http://127.0.0.1:5173/', out = 'content/resume.pdf'] = process.argv.slice(2);
const url = new URL('?view=resume', site).href;

const browser = await chromium.launch({ channel: 'chrome', headless: true });
try {
  const page = await browser.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(url, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print' });
  const text = await page.locator('article').innerText();
  if (!text.trim()) throw new Error('the résumé page rendered no content');
  // A last guard: the résumé must never carry a phone number.
  if (/(\+?\d[\d\s().-]{8,}\d)/.test(text.replace(/\b(19|20)\d{2}\s*[–-]\s*((19|20)\d{2}|Present)\b/g, ''))) {
    throw new Error('the résumé text looks like it contains a phone number; check content/site.ts');
  }
  if (problems.length) throw new Error(`page errors: ${problems.join('; ')}`);
  await page.pdf({ path: out, format: 'Letter', printBackground: true, preferCSSPageSize: true, tagged: true });
  const pages = await page.evaluate(() => Math.ceil(document.querySelector('article').scrollHeight / (11 * 96 - 2 * 0.55 * 96)));
  console.log(`wrote ${out} (${Math.round((await stat(out)).size / 1024)} KB, about ${pages} page${pages === 1 ? '' : 's'}) from ${url}`);
} finally {
  await browser.close();
}
