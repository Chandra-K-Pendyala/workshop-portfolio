#!/usr/bin/env node
/**
 * Prints the site's résumé page (/resume/) to a PDF, from the content the site is built with.
 *
 *   npm run build && npm run resume && npm run build
 *
 * The second build puts the new PDF into dist/. Writes content/resume.pdf, or the path given as
 * the first argument. The page is built only from content/site.ts: no phone number and no
 * address, and this script refuses to write a PDF whose text looks like it has a phone number.
 * Uses the system Chrome through playwright-core and its own `vite preview` on port 4182.
 */
import { stat } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { requireBuild, root, startPreview } from './lib/preview.mjs';

const out = process.argv[2] ?? join(root, 'content/resume.pdf');
requireBuild();
const server = await startPreview(4182);
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage();
  const problems = [];
  page.on('pageerror', (e) => problems.push(e.message));
  await page.goto(`${server.url}/resume/`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.emulateMedia({ media: 'print' });
  const text = await page.locator('.resume-sheet').innerText();
  if (!text.trim()) throw new Error('the résumé page rendered no content');
  // A last guard: the résumé must never carry a phone number (date ranges are not phone numbers).
  if (/(\+?\d[\d\s().-]{8,}\d)/.test(text.replace(/\b(19|20)\d{2}\s*[–-]\s*((19|20)\d{2}|Present)\b/g, ''))) {
    throw new Error('the résumé text looks like it contains a phone number; check content/site.ts');
  }
  if (problems.length) throw new Error(`page errors: ${problems.join('; ')}`);
  await page.pdf({ path: out, format: 'Letter', printBackground: true, preferCSSPageSize: true, tagged: true, outline: true });
  console.log(`wrote ${out} (${Math.round((await stat(out)).size / 1024)} KB)`);
} finally {
  await browser.close();
  server.stop();
}
