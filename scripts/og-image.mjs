#!/usr/bin/env node
/**
 * Renders the link-preview card (1200 × 630) shown when the site is shared: name, role, headline
 * and intro on the left, the delivery machine on the right (its poster, which is rendered from the
 * 3D scene itself). The words come from the built page, so they follow content/site.ts.
 *
 *   npm run build && npm run og && npm run build
 *
 * The second build copies the new card into dist/. Writes content/og.jpg, or the path given as
 * the first argument. Uses the system Chrome through playwright-core and its own `vite preview`
 * on port 4181; captured at 2x and scaled down for crisp text.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { requireBuild, root, startPreview } from './lib/preview.mjs';

const out = process.argv[2] ?? join(root, 'content/og.jpg');
requireBuild();
const server = await startPreview(4181);
const browser = await chromium.launch({ channel: 'chrome' });
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 2 });
  await page.goto(`${server.url}/?intro=0&q=off`, { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);

  // Built with DOM and CSSOM calls (no inline HTML styles), on the page itself so fonts and the
  // poster load from the same origin.
  await page.evaluate(async () => {
    const pick = (sel) => document.querySelector(sel)?.innerText.replace(/\s+/g, ' ').trim() ?? '';
    const copy = {
      initials: pick('.brand .monogram'),
      name: pick('.brand .brand__name'),
      role: pick('.hero__copy .eyebrow'),
      headline: pick('main h1'),
      intro: pick('.hero__copy .lede'),
    };
    const el = (tag, css, text) => {
      const n = document.createElement(tag);
      Object.assign(n.style, css);
      if (text) n.textContent = text;
      return n;
    };
    const card = el('div', {
      position: 'fixed',
      inset: '0',
      zIndex: '1000',
      overflow: 'hidden',
      backgroundColor: '#F2F3EE',
      backgroundImage:
        'linear-gradient(rgb(41 70 88 / 0.045) 1px, transparent 1px), linear-gradient(90deg, rgb(41 70 88 / 0.045) 1px, transparent 1px)',
      backgroundSize: '48px 48px',
      fontFamily: '"DM Sans Variable", system-ui, sans-serif',
      color: '#24282B',
    });
    const poster = el('img', { position: 'absolute', right: '-36px', top: '50%', width: '700px', transform: 'translateY(-46%)' });
    poster.src = '/media/posters/pipeline.webp';
    poster.alt = '';
    const left = el('div', {
      position: 'absolute',
      left: '72px',
      top: '0',
      bottom: '0',
      width: '520px',
      display: 'flex',
      flexDirection: 'column',
      justifyContent: 'center',
    });
    const brand = el('div', { display: 'flex', alignItems: 'center', gap: '14px', marginBottom: '46px' });
    brand.append(
      el(
        'span',
        {
          display: 'grid',
          placeItems: 'center',
          width: '46px',
          height: '46px',
          borderRadius: '12px',
          background: '#294658',
          color: '#fff',
          fontWeight: '700',
          fontSize: '18px',
          letterSpacing: '0.02em',
        },
        copy.initials,
      ),
      el('span', { fontSize: '25px', fontWeight: '650', color: '#294658' }, copy.name),
    );
    left.append(
      brand,
      el('div', { fontSize: '16px', fontWeight: '700', letterSpacing: '0.16em', textTransform: 'uppercase', color: '#294658' }, copy.role),
      el(
        'div',
        { marginTop: '14px', fontSize: '80px', lineHeight: '0.98', fontWeight: '700', letterSpacing: '-0.045em', color: '#1f3a4b' },
        copy.headline,
      ),
      el('div', { marginTop: '26px', fontSize: '23px', lineHeight: '1.4', color: '#3d4a52', maxWidth: '470px' }, copy.intro),
    );
    card.append(poster, left);
    document.body.append(card);
    await poster.decode();
  });
  await page.waitForTimeout(200);
  const png = await page.screenshot({ clip: { x: 0, y: 0, width: 1200, height: 630 } });

  // Scale the 2x capture to 1200 × 630 and encode a JPEG in the browser (no image tools needed).
  const blank = await browser.newPage();
  const jpeg = await blank.evaluate(async (src) => {
    const img = new Image();
    img.src = src;
    await img.decode();
    const canvas = document.createElement('canvas');
    canvas.width = 1200;
    canvas.height = 630;
    const g = canvas.getContext('2d');
    g.imageSmoothingQuality = 'high';
    g.drawImage(img, 0, 0, 1200, 630);
    return canvas.toDataURL('image/jpeg', 0.9).split(',')[1];
  }, `data:image/png;base64,${png.toString('base64')}`);
  writeFileSync(out, Buffer.from(jpeg, 'base64'));
  console.log(`wrote ${out} (${Math.round(Buffer.from(jpeg, 'base64').length / 1024)} KB, 1200 × 630)`);
} finally {
  await browser.close();
  server.stop();
}
