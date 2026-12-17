#!/usr/bin/env node
/**
 * Browser tests for the built site.
 *
 *   npm run build && npm run e2e
 *
 * Starts its own `vite preview` on port 4180 (stopped at the end) and drives the locally installed
 * Google Chrome through playwright-core (no browser download). Covers the entrance, routing and
 * navigation, every pipeline scenario, the 3D interactions, the no-WebGL and reduced-motion paths,
 * phones, layout at five widths and basic accessibility. Also fails on any console error and on
 * any request that leaves the machine (the site must make none), and loads the 3D pages under the
 * live server's Content-Security-Policy from deploy/nginx.conf (vite preview sends none).
 */
import { readFileSync } from 'node:fs';
import { chromium } from 'playwright-core';
import { GPU_ARGS, requireBuild, startPreview } from './lib/preview.mjs';

const PORT = Number(process.env.E2E_PORT || 4180);
const BASE = `http://127.0.0.1:${PORT}`;
const DESKTOP = { viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 };
const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true };
const CASES = ['/work/tls-automation/', '/work/cloud-cost/', '/work/infrastructure-modernization/', '/work/security-posture/', '/work/disaster-recovery/'];
const ROUTES = ['/', '/work/', ...CASES, '/work/srank-tls/', '/work/haproxy-analytics/', '/work/homelab/', '/work/memento/', '/work/ambient-home/', '/lab/', '/about/', '/resume/'];

// ----------------------------------------------------------------------------- harness

const results = [];
const consoleErrors = [];
const external = new Set();
let only = process.argv.slice(2);

async function test(name, fn) {
  if (only.length && !only.some((o) => name.toLowerCase().includes(o.toLowerCase()))) return;
  const t0 = Date.now();
  try {
    await fn();
    results.push({ name, ok: true });
    console.log(`  ✓ ${name} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
  } catch (e) {
    results.push({ name, ok: false, error: e });
    console.log(`  ✗ ${name}\n      ${String(e.message || e).split('\n').slice(0, 25).join('\n      ')}`);
  }
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

function track(page, label) {
  page.on('console', (m) => {
    if (m.type() === 'error') consoleErrors.push(`${label}: ${m.text()}`);
  });
  page.on('pageerror', (e) => consoleErrors.push(`${label}: ${e.message}`));
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (u.protocol === 'data:' || u.protocol === 'blob:') return;
    if (u.hostname !== '127.0.0.1' && u.hostname !== 'localhost') external.add(r.url());
  });
}

/** Opens a path in a new page; the home page skips the entrance unless intro is true. */
async function open(ctx, path, { intro = false } = {}) {
  const page = await ctx.newPage();
  track(page, path);
  const url = intro ? BASE + path : `${BASE}${path}${path.includes('?') ? '&' : '?'}intro=0`;
  await page.goto(url, { waitUntil: 'networkidle' });
  return page;
}

const text = (page, sel) => page.locator(sel).first().innerText();
const testid = (page, id) => page.getByTestId(id).first();

async function waitText(page, sel, want, timeout = 15000) {
  try {
    await page.waitForFunction(
      ([s, w]) => {
        const el = document.querySelector(s);
        return !!el && el.innerText.replace(/\s+/g, ' ').includes(w);
      },
      [sel, want],
      { timeout },
    );
  } catch {
    const now = await page.evaluate((s) => document.querySelector(s)?.innerText.replace(/\s+/g, ' ') ?? '(missing)', sel);
    throw new Error(`waited ${timeout} ms for ${sel} to contain "${want}"; it shows "${now.slice(0, 120)}"`);
  }
}

async function waitRelease(page, version, timeout = 15000) {
  await page.waitForFunction((v) => document.querySelector('[data-testid="active-release"]')?.textContent.trim() === v, version, { timeout });
}

async function playground(page) {
  return page.locator('.playground').first();
}

async function scenario(page, label) {
  await page.getByLabel('Scenario').first().selectOption({ label });
}

const outcome = (page) => text(page, '.playground .outcome__title');
const progress = (page) => page.locator('.playground [role="progressbar"]').first().getAttribute('aria-valuenow').then(Number);

async function stageReady(page, kind, timeout = 15000) {
  await page.waitForSelector(`.stage--${kind}[data-phase="ready"]`, { timeout });
}

let diffPage;
/** Mean absolute RGB difference (0..255) between two PNG screenshots, measured in a blank page. */
async function imageDiff(a, b) {
  return diffPage.evaluate(
    async ([a, b]) => {
      const load = (src) =>
        new Promise((res, rej) => {
          const i = new Image();
          i.onload = () => res(i);
          i.onerror = rej;
          i.src = src;
        });
      const [ia, ib] = await Promise.all([load(a), load(b)]);
      const w = Math.min(ia.width, ib.width);
      const h = Math.min(ia.height, ib.height);
      const c = new OffscreenCanvas(w, h);
      const g = c.getContext('2d');
      g.drawImage(ia, 0, 0);
      const da = g.getImageData(0, 0, w, h).data;
      g.clearRect(0, 0, w, h);
      g.drawImage(ib, 0, 0);
      const db = g.getImageData(0, 0, w, h).data;
      let sum = 0;
      for (let i = 0; i < da.length; i += 4) sum += Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      return sum / (w * h * 3);
    },
    [`data:image/png;base64,${a.toString('base64')}`, `data:image/png;base64,${b.toString('base64')}`],
  );
}

// Counts AudioContexts, so the tests can prove nothing makes sound until the visitor asks.
const COUNT_AUDIO = () => {
  window.__audioContexts = 0;
  const wrap = (Name) => {
    const Orig = window[Name];
    if (!Orig) return;
    window[Name] = class extends Orig {
      constructor(...args) {
        super(...args);
        window.__audioContexts += 1;
      }
    };
  };
  wrap('AudioContext');
  wrap('webkitAudioContext');
};

// ----------------------------------------------------------------------------- tests

async function introTests(browser) {
  console.log('\nEntrance');

  await test('the entrance shows on a first visit to the home page, sound off, boot text typed', async () => {
    const ctx = await browser.newContext(DESKTOP);
    await ctx.addInitScript(COUNT_AUDIO);
    const page = await open(ctx, '/', { intro: true });
    const dialog = page.getByRole('dialog', { name: 'Welcome to my portfolio.' });
    assert(await dialog.isVisible(), 'entrance dialog is not visible');
    assert((await dialog.getByRole('switch', { name: 'Sound' }).getAttribute('aria-checked')) === 'false', 'sound is not off by default');
    await waitText(page, '.intro__screen', 'Ready to explore.', 4000);
    const boot = await text(page, '.intro__screen');
    assert(/\$ whoami[\s\S]*chandra\.pendyala[\s\S]*Ready to explore\./.test(boot), `boot text wrong: ${boot}`);
    assert(await page.evaluate(() => document.activeElement?.classList.contains('intro')), 'focus is not on the dialog');
    assert((await page.evaluate(() => window.__audioContexts)) === 0, 'an AudioContext was created without a user gesture');

    // Enter continues, focus lands on the page heading, and the session remembers.
    const t0 = Date.now();
    await page.keyboard.press('Enter');
    await dialog.waitFor({ state: 'hidden', timeout: 2000 });
    const took = Date.now() - t0;
    assert(took < 1500, `entrance took ${took} ms to close`);
    assert((await page.evaluate(() => document.activeElement?.tagName)) === 'H1', 'focus did not move to the page heading');
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(600);
    assert(!(await dialog.isVisible()), 'entrance showed again in the same session');
    await ctx.close();
  });

  await test('clicking “Enter portfolio”, “Skip introduction” or pressing Escape all continue', async () => {
    for (const how of ['click', 'skip', 'escape']) {
      const ctx = await browser.newContext(DESKTOP);
      const page = await open(ctx, '/', { intro: true });
      const dialog = page.getByRole('dialog', { name: 'Welcome to my portfolio.' });
      assert(await dialog.isVisible(), `${how}: entrance not shown`);
      if (how === 'click') await page.getByTestId('enter').click();
      if (how === 'skip') await page.getByRole('button', { name: 'Skip introduction' }).click();
      if (how === 'escape') await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden', timeout: 2000 });
      await ctx.close();
    }
  });

  await test('deep links are never gated by the entrance', async () => {
    const ctx = await browser.newContext(DESKTOP);
    for (const path of ['/work/', '/lab/', '/about/', '/work/srank-tls/', '/resume/']) {
      const page = await open(ctx, path, { intro: true });
      await page.waitForTimeout(300);
      assert(!(await page.locator('.intro[data-open]').count()), `entrance shown on ${path}`);
      assert(await page.locator('h1').first().isVisible(), `no visible heading on ${path}`);
      await page.close();
    }
    await ctx.close();
  });

  await test('“Replay introduction” reopens it; Tab stays inside; sound starts only when switched on', async () => {
    const ctx = await browser.newContext(DESKTOP);
    await ctx.addInitScript(COUNT_AUDIO);
    const page = await open(ctx, '/work/');
    await page.getByRole('button', { name: 'Replay introduction' }).click();
    const dialog = page.getByRole('dialog', { name: 'Welcome to my portfolio.' });
    await dialog.waitFor({ state: 'visible', timeout: 2000 });
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press('Tab');
      assert(await page.evaluate(() => !!document.activeElement?.closest('.intro')), `Tab ${i + 1} left the dialog`);
    }
    assert((await page.evaluate(() => window.__audioContexts)) === 0, 'audio started before the switch');
    const sw = dialog.getByRole('switch', { name: 'Sound' });
    await sw.click();
    assert((await sw.getAttribute('aria-checked')) === 'true', 'sound switch did not turn on');
    assert((await page.evaluate(() => window.__audioContexts)) >= 1, 'no audio after switching sound on');
    await page.keyboard.press('Escape');
    await dialog.waitFor({ state: 'hidden', timeout: 2000 });
    await ctx.close();
  });

  await test('the 3D terminal replaces its poster in the entrance (WebGL)', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/', { intro: true });
    await stageReady(page, 'terminal');
    assert((await page.locator('.intro .stage--terminal canvas').count()) === 1, 'no terminal canvas');
    await ctx.close();
  });
}

async function routeTests(browser) {
  console.log('\nRoutes and navigation');

  await test('header navigation is client-side and marks the active tab', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/');
    await page.evaluate(() => (window.__marker = 42));
    const nav = page.locator('header nav[aria-label="Main"]');
    for (const [label, path, h1] of [
      ['Work', '/work/', 'Engineering work.'],
      ['Lab', '/lab/', 'Try a deployment.'],
      ['About', '/about/', 'Beyond the code.'],
      ['Home', '/', 'Reliable by design.'],
    ]) {
      await nav.getByRole('link', { name: label }).click();
      await page.waitForURL(`${BASE}${path}`);
      await waitText(page, 'main h1', h1, 4000);
      assert((await nav.getByRole('link', { name: label }).getAttribute('aria-current')) === 'page', `${label} not marked current`);
      assert((await page.evaluate(() => window.__marker)) === 42, `${label}: page reloaded instead of client navigation`);
    }
    await page.goBack();
    await waitText(page, 'main h1', 'Beyond the code.', 4000);
    await ctx.close();
  });

  await test('each route has its own title, description, canonical URL and social image', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const titles = new Set();
    for (const path of ROUTES) {
      const page = await open(ctx, path);
      const head = await page.evaluate(() => ({
        title: document.title,
        description: document.querySelector('meta[name="description"]')?.content ?? '',
        canonical: document.querySelector('link[rel="canonical"]')?.href ?? '',
        noindex: document.querySelector('meta[name="robots"]')?.content === 'noindex',
        image: document.querySelector('meta[property="og:image"]')?.content ?? '',
        lang: document.documentElement.lang,
      }));
      assert(head.title && !titles.has(head.title), `${path}: missing or duplicate title "${head.title}"`);
      titles.add(head.title);
      assert(head.description.length > 30, `${path}: no meta description`);
      if (path === '/resume/') assert(head.noindex && !head.canonical, '/resume/ should be noindex without a canonical link');
      else assert(head.canonical.endsWith(path) && !head.noindex, `${path}: canonical is "${head.canonical}"`);
      assert(/\/og\.(jpg|png|webp)$/.test(head.image), `${path}: og:image is ${head.image}`);
      assert(head.lang === 'en', `${path}: html lang is "${head.lang}"`);
      await page.close();
    }
    await ctx.close();
  });

  await test('unknown addresses show the not-found page', async () => {
    const ctx = await browser.newContext(DESKTOP);
    for (const path of ['/does-not-exist/', '/work/not-a-project/']) {
      const page = await open(ctx, path);
      await waitText(page, 'main h1', 'didn’t ship', 4000);
      assert(/not found/i.test(await page.title()), `${path}: title is "${await page.title()}"`);
      await page.close();
    }
    await ctx.close();
  });

  await test('sitemap.xml and robots.txt list the public routes', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const sitemap = await (await ctx.request.get(`${BASE}/sitemap.xml`)).text();
    for (const path of ROUTES.filter((p) => p !== '/resume/')) assert(sitemap.includes(`${path}</loc>`), `sitemap misses ${path}`);
    const robots = await (await ctx.request.get(`${BASE}/robots.txt`)).text();
    assert(/Sitemap: .*sitemap\.xml/.test(robots), 'robots.txt has no sitemap line');
    await ctx.close();
  });

  await test('project cards open case studies with problem, approach, architecture, technologies and result', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/work/');
    await page.getByRole('link', { name: /SRank-TLS/ }).first().click();
    await page.waitForURL(`${BASE}/work/srank-tls/`);
    for (const h of ['Problem', 'Approach', 'Architecture', 'Result and status']) {
      assert(await page.getByRole('heading', { name: h, exact: true }).isVisible(), `missing "${h}" section`);
    }
    assert(await page.getByText('Technologies', { exact: true }).isVisible(), 'missing technologies');
    await ctx.close();
  });

  await test('professional case studies have their own pages, with only the parts that have facts', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/work/');
    await page.getByRole('link', { name: /Automating TLS renewals at scale/ }).click();
    await page.waitForURL(`${BASE}/work/tls-automation/`);
    assert(await page.getByRole('heading', { level: 1, name: 'Automating TLS renewals at scale' }).isVisible(), 'case study title missing');
    for (const h of ['Problem', 'Approach', 'Results']) {
      assert(await page.getByRole('heading', { name: h, exact: true }).isVisible(), `missing "${h}" section`);
    }
    for (const h of ['Constraints', 'Trade-offs', 'Lessons learned', 'Testing and validation']) {
      assert((await page.getByRole('heading', { name: h, exact: true }).count()) === 0, `"${h}" shown with nothing verified to say`);
    }
    for (const path of CASES) {
      const res = await page.goto(`${BASE}${path}`);
      assert(res?.status() === 200, `${path} answered ${res?.status()}`);
      assert((await page.locator('h1').count()) === 1, `${path} has no single h1`);
      assert(await page.locator('.case-result__value').isVisible(), `${path} shows no result`);
    }
    await ctx.close();
  });

  await test('the home page keeps the hero and lists the sections in order; impact figures link to their evidence', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/');
    const h2 = await page.locator('main h2').evaluateAll((els) => els.map((el) => el.textContent.trim()));
    const order = ['Engineering impact.', 'Selected professional work', 'Personal projects', 'Certifications and expertise', 'Professional experience', 'Engineering philosophy', 'Let’s build something reliable.'];
    const found = order.map((h) => h2.indexOf(h));
    assert(found.every((i) => i >= 0) && found.every((i, n) => n === 0 || i > found[n - 1]), `home sections out of order: ${h2.join(' | ')}`);
    assert(await page.getByRole('heading', { level: 1, name: /Reliable by\s*design\./ }).isVisible(), 'hero headline changed');
    const certs = await page.locator('.cert-list').innerText();
    assert(!/\b(active|valid until|expires|current)\b/i.test(certs), `certifications claim validity: ${certs}`);
    await page.locator('.impact').getByRole('link', { name: /17,000\+/ }).click();
    await page.waitForURL(`${BASE}/work/tls-automation/`);
    await page.goBack();
    await page.locator('.impact').getByRole('link', { name: /9\+ years/ }).click();
    await page.waitForURL(`${BASE}/work/#experience-title`);
    await page.waitForFunction(() => {
      const r = document.getElementById('experience-title')?.getBoundingClientRect();
      return !!r && r.top >= 0 && r.top < innerHeight;
    }, null, { timeout: 3000 });
    await ctx.close();
  });

  await test('the Work page lists professional work first, then more work, projects, experience and education', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/work/');
    const h2 = await page.locator('main h2').evaluateAll((els) => els.map((el) => el.textContent.trim()));
    const order = ['Selected professional work', 'Additional engineering work', 'Personal projects', 'Professional experience', 'Education'];
    const found = order.map((h) => h2.indexOf(h));
    assert(found.every((i) => i >= 0) && found.every((i, n) => n === 0 || i > found[n - 1]), `Work sections out of order: ${h2.join(' | ')}`);
    await ctx.close();
  });

  await test('links: no placeholders, and new-tab links are rel=noopener', async () => {
    const ctx = await browser.newContext(DESKTOP);
    for (const path of ROUTES) {
      const page = await open(ctx, path);
      const bad = await page.evaluate(() =>
        [...document.querySelectorAll('a')]
          .filter((a) => {
            const href = a.getAttribute('href') ?? '';
            if (!href || href === '#' || href.startsWith('javascript:') || /example\.(com|org)/.test(href)) return true;
            return a.target === '_blank' && !(a.rel || '').includes('noopener');
          })
          .map((a) => `${a.textContent.trim().slice(0, 30)} → ${a.getAttribute('href')}`),
      );
      assert(bad.length === 0, `${path}: ${bad.join(', ')}`);
      await page.close();
    }
    await ctx.close();
  });

  await test('the email button opens mail and also copies the address, with a visible notice', async () => {
    const ctx = await browser.newContext(DESKTOP);
    await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: BASE });
    const page = await open(ctx, '/');
    const link = page.locator('main a[href^="mailto:"]').first();
    if ((await link.count()) === 0) {
      console.log('    (no email configured in this profile: nothing to check)');
      await ctx.close();
      return;
    }
    const href = (await link.getAttribute('href')) ?? '';
    assert(/^mailto:[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(href), `email link href: ${href}`);
    const address = href.slice('mailto:'.length);
    // Note whether the site cancels the click (it must not: that is what opens the mail app), then
    // cancel it here, so the test never hands mailto: to this computer's mail app.
    await page.evaluate(() => {
      window.addEventListener('click', (e) => {
        if (!(e.target instanceof Element) || !e.target.closest('a[href^="mailto:"]')) return;
        window.__siteCancelledMail = e.defaultPrevented;
        e.preventDefault();
      });
    });
    await link.click();
    assert((await page.evaluate(() => window.__siteCancelledMail)) === false, 'the site leaves the mail app to open');
    const toast = page.locator('.copy-toast');
    await toast.waitFor({ timeout: 3000 });
    assert((await toast.innerText()).includes(address), `the notice shows the address: ${await toast.innerText()}`);
    const copied = await page.evaluate(() => navigator.clipboard.readText());
    assert(copied === address, `the clipboard holds ${copied}`);
    const announced = await page.locator('[role="status"]').filter({ hasText: address }).count();
    assert(announced > 0, 'screen readers hear the notice');
    await ctx.close();
  });
}

async function simTests(browser) {
  console.log('\nDeployment simulation');

  await test('a healthy run deploys v1.3.0 through all six stages in 6–10 s, one run at a time', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    assert((await text(page, '[data-testid="active-release"]')).trim() === 'v1.2.0', 'did not start on v1.2.0');
    assert((await text(page, '[data-testid="stages-completed"]')).trim() === '0/6', 'did not start at 0/6');
    const run = testid(page, 'run');
    const t0 = Date.now();
    await run.click();
    await page.waitForTimeout(150);
    assert((await run.getAttribute('aria-disabled')) === 'true', 'run button still enabled during a run');
    assert((await run.innerText()).includes('Deployment running'), 'run button does not show the running state');
    const runId = await page.locator('[role="status"][data-run]').getAttribute('data-run');
    await run.click({ force: true });
    await page.waitForTimeout(150);
    assert((await page.locator('[role="status"][data-run]').getAttribute('data-run')) === runId, 'a second run started during the first');
    await waitRelease(page, 'v1.3.0');
    await waitText(page, '.playground .outcome__title', 'succeeded');
    const took = (Date.now() - t0) / 1000;
    assert(took >= 6 && took <= 11, `run took ${took.toFixed(1)} s`);
    assert((await text(page, '[data-testid="stages-completed"]')).trim() === '6/6', 'not 6/6 after success');
    assert((await text(page, '[data-testid="service-health"]')).includes('Healthy'), 'not healthy after success');
    const logs = await page.locator('#sim-log li').allInnerTexts();
    assert(logs.length >= 6 && logs.every((l) => /\[\d\d:\d\d\.\d\]/.test(l)), `logs missing timestamps: ${logs.slice(0, 3).join(' | ')}`);
    assert((await page.locator('[role="status"][data-run]').innerText()).length > 10, 'nothing announced to screen readers');
    await ctx.close();
  });

  await test('runs are deterministic; versions keep counting; reset restores v1.2.0', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    await testid(page, 'run').click();
    await testid(page, 'skip').click();
    await waitText(page, '.playground .outcome__title', 'succeeded', 3000);
    const first = await page.locator('#sim-log li').allInnerTexts();
    await testid(page, 'run').click();
    await testid(page, 'skip').click();
    await waitRelease(page, 'v1.4.0', 3000);
    assert((await text(page, '.tile__sub')).includes('previous v1.3.0'), 'previous release not tracked');
    await testid(page, 'reset').click();
    await waitRelease(page, 'v1.2.0', 2000);
    assert((await text(page, '[data-testid="stages-completed"]')).trim() === '0/6', 'reset did not clear the stages');
    assert(await testid(page, 'reset').isDisabled(), 'reset still enabled in the pristine state');
    await testid(page, 'run').click();
    await waitText(page, '.playground .outcome__title', 'succeeded');
    const again = await page.locator('#sim-log li').allInnerTexts();
    assert(JSON.stringify(first) === JSON.stringify(again), `the same scenario produced a different log:\n${first.join(' / ')}\n${again.join(' / ')}`);
    await ctx.close();
  });

  await test('a unit test failure stops at Test, keeps v1.2.0 live; retry ships the same v1.3.0', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    await scenario(page, 'Unit test failure');
    await testid(page, 'run').click();
    await page.getByTestId('retry').waitFor({ timeout: 10000 });
    assert(/fail/i.test(await outcome(page)), `outcome is "${await outcome(page)}"`);
    assert((await page.getByRole('button', { name: /^Test: Failed/ }).count()) === 1, 'Test stage is not marked failed');
    assert((await text(page, '[data-testid="active-release"]')).trim() === 'v1.2.0', 'live release changed after a test failure');
    assert((await page.evaluate(() => document.activeElement?.dataset.testid)) === 'retry', 'focus did not move to the retry action');
    await testid(page, 'retry').click();
    await waitRelease(page, 'v1.3.0');
    assert((await text(page, '.tile__sub')).includes('previous v1.2.0'), 'retry did not replace v1.2.0');
    await ctx.close();
  });

  await test('a service health failure leaves 5/6 and Degraded; rollback restores the previous release', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    await scenario(page, 'Service health failure');
    await testid(page, 'run').click();
    await page.getByTestId('rollback').waitFor({ timeout: 12000 });
    assert((await text(page, '[data-testid="service-health"]')).includes('Degraded'), 'health is not Degraded');
    assert((await text(page, '[data-testid="stages-completed"]')).trim() === '5/6', 'stages are not 5/6');
    assert((await text(page, '[data-testid="active-release"]')).trim() === 'v1.3.0', 'unhealthy release is not the live one');
    assert((await page.evaluate(() => document.activeElement?.dataset.testid)) === 'rollback', 'focus did not move to Rollback');
    await testid(page, 'rollback').click();
    await waitText(page, '[data-testid="service-health"]', 'Recovering', 2000);
    await waitRelease(page, 'v1.2.0', 6000);
    await waitText(page, '[data-testid="service-health"]', 'Healthy', 2000);
    assert(/rolled back/i.test(await outcome(page)), `outcome is "${await outcome(page)}"`);
    await ctx.close();
  });

  await test('pause holds the run, resume continues it, skip finishes it', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    await testid(page, 'run').click();
    await page.waitForTimeout(1200);
    await testid(page, 'pause').click();
    const p1 = await progress(page);
    await page.waitForTimeout(1000);
    const p2 = await progress(page);
    assert(p1 > 0 && p1 === p2, `progress moved while paused (${p1} → ${p2})`);
    assert((await testid(page, 'pause').innerText()).includes('Resume'), 'pause button does not offer Resume');
    await testid(page, 'pause').click();
    await page.waitForTimeout(800);
    assert((await progress(page)) > p2, 'progress did not continue after resume');
    await testid(page, 'skip').click();
    await waitRelease(page, 'v1.3.0', 1500);
    await ctx.close();
  });

  await test('environments keep separate state and cannot change mid-run', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    const env = page.getByLabel('Environment').first();
    await env.selectOption({ label: 'Production (simulated)' });
    await waitText(page, '.tile__sub', 'Production');
    const prodBefore = (await text(page, '[data-testid="active-release"]')).trim();
    await testid(page, 'run').click();
    await page.waitForTimeout(200);
    assert(await env.isDisabled(), 'environment can change during a run');
    await testid(page, 'skip').click();
    await page.waitForFunction((v) => document.querySelector('[data-testid="active-release"]')?.textContent.trim() !== v, prodBefore, { timeout: 2000 });
    await env.selectOption({ label: 'Staging (simulated)' });
    await waitText(page, '.tile__sub', 'Staging');
    assert((await text(page, '[data-testid="active-release"]')).trim() === 'v1.2.0', 'staging changed when production deployed');
    await ctx.close();
  });

  await test('keyboard: stages and actions work without a mouse', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    const build = page.locator('.playground').getByRole('button', { name: /^Build:/ });
    await build.focus();
    await page.keyboard.press('Space');
    assert((await build.getAttribute('aria-pressed')) === 'true', 'Space did not select the stage');
    await waitText(page, '.playground .inspect h3', 'Build', 2000);
    await testid(page, 'run').focus();
    await page.keyboard.press('Enter');
    await page.waitForTimeout(200);
    assert((await testid(page, 'run').getAttribute('aria-disabled')) === 'true', 'Enter did not start a run');
    await testid(page, 'skip').focus();
    await page.keyboard.press('Enter');
    await waitRelease(page, 'v1.3.0', 2000);
    await ctx.close();
  });

  await test('the home strip runs the same simulation and opens the playground in place', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/');
    const toggle = page.getByRole('button', { name: 'Explore pipeline' });
    assert((await toggle.getAttribute('aria-expanded')) === 'false', 'playground not collapsed by default');
    assert(await page.locator('#playground').evaluate((el) => !!el.closest('[inert]')), 'collapsed playground is not inert');
    const panelBox = () =>
      page.locator('.expand-panel').evaluate((el) => ({ visibility: getComputedStyle(el).visibility, height: el.getBoundingClientRect().height }));
    assert((await panelBox()).height < 2, 'the closed playground leaves a blank space');
    await testid(page, 'strip-action').click();
    await page.waitForTimeout(300);
    await toggle.click();
    assert((await page.getByRole('button', { name: 'Hide pipeline details' }).getAttribute('aria-expanded')) === 'true', 'toggle not expanded');
    assert(!(await page.locator('#playground').evaluate((el) => !!el.closest('[inert]'))), 'expanded playground is inert');
    assert((await page.locator('#playground [data-testid="run"]').getAttribute('aria-disabled')) === 'true', 'playground does not share the running state');
    await page.waitForTimeout(600);
    const open1 = await panelBox();
    assert(open1.visibility === 'visible', `the open playground is invisible (visibility: ${open1.visibility})`);
    assert(open1.height > 300, `the open playground is only ${open1.height}px tall`);
    const runButton = page.locator('#playground [data-testid="run"]');
    await runButton.scrollIntoViewIfNeeded();
    const painted = await runButton.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
      return !!hit && el.contains(hit);
    });
    assert(painted, 'the open playground takes up space but is not drawn (blank area)');
    await waitRelease(page, 'v1.3.0');
    await waitText(page, '.strip__title', 'succeeded', 3000);
    await page.getByRole('button', { name: 'Hide pipeline details' }).click();
    await page.waitForTimeout(700);
    assert(await page.locator('#playground').evaluate((el) => !!el.closest('[inert]')), 'playground not inert after collapsing');
    assert((await panelBox()).height < 2, 'the playground leaves a blank space after collapsing');
    await page.getByRole('button', { name: 'Explore pipeline' }).click();
    await page.waitForTimeout(600);
    assert((await panelBox()).visibility === 'visible', 'the playground does not reopen');
    await ctx.close();
  });

  await test('the Lab challenge: a release failing with HTTP 503 is restored by rollback, then explained', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    const panel = page.getByTestId('challenge');
    await testid(page, 'challenge-start').click();
    await waitText(page, '[data-testid="challenge-status"]', 'rolling out to production', 3000);
    assert((await page.locator('#lab-playground-env').inputValue()) === 'production', 'the challenge did not pick production');
    await testid(page, 'skip').click();
    await waitText(page, '[data-testid="challenge-status"]', 'HTTP 503', 3000);
    assert(!(await panel.getByRole('heading', { name: 'Service restored.' }).count()), 'solved before any rollback');
    await testid(page, 'rollback').click();
    await testid(page, 'skip').click();
    await waitRelease(page, 'v1.2.0', 3000);
    await panel.getByRole('heading', { name: 'Service restored.' }).waitFor({ timeout: 3000 });
    const explained = await page.locator('[data-testid="challenge-explain"] dt').allInnerTexts();
    assert(explained.length === 4, `expected four explanations, got ${explained.length}`);
    assert((await panel.innerText()).includes('Rolled back from v1.3.0 to v1.2.0'), 'the explanation names the wrong releases');
    // Shipping the fix afterwards keeps the explanation on screen.
    await testid(page, 'retry').click();
    await testid(page, 'skip').click();
    await waitRelease(page, 'v1.3.1', 3000);
    assert((await panel.innerText()).includes('Rolled back from v1.3.0 to v1.2.0'), 'the explanation was lost after shipping the fix');
    await panel.getByRole('button', { name: 'Close' }).click();
    assert(await testid(page, 'challenge-start').isVisible(), 'closing does not return to the brief');
    // A reset stops a running challenge.
    await testid(page, 'challenge-start').click();
    await testid(page, 'reset').click();
    await waitText(page, '[data-testid="challenge"]', 'The challenge stopped', 2000);
    await ctx.close();
  });

  await test('with sound on, every tap gives one soft click; scripted clicks and sound off stay silent', async () => {
    const ctx = await browser.newContext(DESKTOP);
    // Each note is one oscillator: count them.
    await ctx.addInitScript(() => {
      window.__tones = 0;
      const start = AudioScheduledSourceNode.prototype.start;
      AudioScheduledSourceNode.prototype.start = function (...args) {
        window.__tones++;
        return start.apply(this, args);
      };
    });
    const page = await open(ctx, '/');
    const taps = async (act) => {
      const before = await page.evaluate(() => window.__tones);
      await act();
      await page.waitForTimeout(150);
      return (await page.evaluate(() => window.__tones)) - before;
    };
    const sound = page.getByRole('switch', { name: 'Sound' }).first();
    const steps = [
      ['"Explore pipeline" with sound off', () => page.getByRole('button', { name: 'Explore pipeline' }).click(), 0],
      ['turning sound on', () => sound.click(), 1],
      ['"Hide pipeline details"', () => page.getByRole('button', { name: 'Hide pipeline details' }).click(), 1],
      ['a scripted click', () => page.evaluate(() => document.querySelector('.disclosure').click()), 0],
      ['the Work link', () => page.getByRole('link', { name: 'Work', exact: true }).first().click(), 1],
      ['a case study card', () => page.locator('a.case-card').first().click(), 1],
      ['turning sound off', () => sound.click(), 0],
      ['the Lab link with sound off', () => page.getByRole('link', { name: 'Lab', exact: true }).first().click(), 0],
    ];
    for (const [what, act, want] of steps) {
      const got = await taps(act);
      assert(got === want, `${what}: ${got} taps, expected ${want}`);
    }
    await ctx.close();
  });
}

async function sceneTests(browser) {
  console.log('\n3D scenes');

  await test('hovering a module shows its label; clicking it selects the stage (and back)', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    await stageReady(page, 'pipeline');
    // Sound on first, so a module click can be checked for its one tap. (The switch is clicked before
    // anything is measured: Playwright scrolls the page when it clicks inside the pinned header.)
    await page.evaluate(() => {
      window.__tones = 0;
      const start = AudioScheduledSourceNode.prototype.start;
      AudioScheduledSourceNode.prototype.start = function (...args) {
        window.__tones++;
        return start.apply(this, args);
      };
    });
    await page.getByRole('switch', { name: 'Sound' }).first().click();
    const rail = page.locator('.playground');
    const found = {};
    for (const stage of ['Commit', 'Build', 'Test', 'Package', 'Deploy', 'Monitor']) {
      const btn = rail.getByRole('button', { name: new RegExp(`^${stage}:`) });
      await btn.click();
      const label = page.locator('.scene-label[data-selected]');
      await label.waitFor({ timeout: 2000 });
      assert((await label.innerText()).includes(stage), `${stage}: selected label shows "${await label.innerText()}"`);
      const box = await label.boundingBox();
      await btn.click(); // deselect
      await page.locator('.scene-label[data-selected]').waitFor({ state: 'detached', timeout: 2000 });
      // The label sits above its module: walk down from it until hovering shows this module's label.
      const cx = box.x + box.width / 2;
      for (let dy = 24; dy <= 200 && !found[stage]; dy += 16) {
        for (const dx of [0, -24, 24]) {
          await page.mouse.move(cx + dx, box.y + box.height / 2 + dy);
          await page.waitForTimeout(70);
          const names = await page.locator('.scene-label .scene-label__name').allInnerTexts();
          if (names.includes(stage)) {
            found[stage] = { x: cx + dx, y: box.y + box.height / 2 + dy };
            break;
          }
        }
      }
    }
    const stages = Object.keys(found);
    assert(stages.length >= 5, `hover labels found for only ${stages.join(', ') || 'no modules'}`);
    for (const stage of stages.slice(0, 3)) {
      const { x, y } = found[stage];
      const before = await page.evaluate(() => window.__tones);
      await page.mouse.click(x, y);
      const btn = rail.getByRole('button', { name: new RegExp(`^${stage}:`) });
      await page.waitForTimeout(150);
      assert((await btn.getAttribute('aria-pressed')) === 'true', `clicking the ${stage} module did not select it`);
      const taps = (await page.evaluate(() => window.__tones)) - before;
      assert(taps === 1, `clicking the ${stage} module with sound on gave ${taps} taps`);
      await page.mouse.click(x, y);
      await page.waitForTimeout(150);
      assert((await btn.getAttribute('aria-pressed')) === 'false', `clicking the ${stage} module again did not deselect it`);
    }
    await ctx.close();
  });

  await test('dragging and the rotate buttons turn the view; Reset view returns it', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    await stageReady(page, 'pipeline');
    const canvas = page.locator('.stage--pipeline canvas');
    const box = await canvas.boundingBox();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(400);
    const a = await canvas.screenshot();
    await page.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.55);
    await page.mouse.down();
    for (let i = 1; i <= 12; i++) await page.mouse.move(box.x + box.width * 0.5 + i * 18, box.y + box.height * 0.55, { steps: 2 });
    await page.mouse.up();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(1200);
    const b = await canvas.screenshot();
    const press = async (name) => {
      await page.getByRole('button', { name }).click();
      await page.mouse.move(5, 5);
      await page.waitForTimeout(1300);
      return canvas.screenshot();
    };
    const d = await press('Reset view');
    const left = await press('Rotate left');
    const back = await press('Rotate right');
    const right = await press('Rotate right');
    const ab = await imageDiff(a, b);
    const ad = await imageDiff(a, d);
    const al = await imageDiff(a, left);
    const aBack = await imageDiff(a, back);
    const ar = await imageDiff(a, right);
    assert(ab > 1.5, `drag barely changed the view (diff ${ab.toFixed(2)})`);
    assert(ad < ab / 4, `Reset view did not return (diff ${ad.toFixed(2)} vs drag ${ab.toFixed(2)})`);
    assert(al > 1.5 && ar > 1.5, `rotate buttons barely changed the view (left ${al.toFixed(2)}, right ${ar.toFixed(2)})`);
    assert(aBack < al / 4, `left then right did not come back (diff ${aBack.toFixed(2)})`);
    // The model never selects anything at the end of a drag.
    assert((await page.locator('.scene-label[data-selected]').count()) === 0, 'drag selected a module');
    await ctx.close();
  });

  await test('the 3D machine follows the simulation (labels and picture change with the run)', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    await stageReady(page, 'pipeline');
    const canvas = page.locator('.stage--pipeline canvas');
    await page.locator('.playground').getByRole('button', { name: /^Build:/ }).click();
    await page.mouse.move(5, 5);
    await page.waitForTimeout(300);
    const idle = await canvas.screenshot();
    await testid(page, 'run').click();
    await waitText(page, '.scene-label[data-selected] .scene-label__status', 'Running', 4000);
    const mid = await canvas.screenshot();
    assert((await imageDiff(idle, mid)) > 0.4, 'the 3D picture did not change during the run');
    await waitRelease(page, 'v1.3.0');
    await waitText(page, '.scene-label[data-selected] .scene-label__status', 'Passed', 2000);
    await ctx.close();
  });

  await test('the wheel scrolls the page over the model (no zoom trap)', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/lab/');
    await stageReady(page, 'pipeline');
    const box = await page.locator('.stage--pipeline canvas').boundingBox();
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.wheel(0, 400);
    await page.waitForTimeout(600);
    assert((await page.evaluate(() => window.scrollY)) > 100, 'page did not scroll over the 3D model');
    await ctx.close();
  });

  await test('low-quality mode and the “Still images” setting both work', async () => {
    const ctx = await browser.newContext(DESKTOP);
    let page = await open(ctx, '/lab/?q=low');
    await stageReady(page, 'pipeline');
    await page.close();
    page = await open(ctx, '/lab/');
    await stageReady(page, 'pipeline');
    await page.locator('footer select').selectOption('off');
    await page.waitForFunction(() => !document.querySelector('.stage--pipeline canvas'), null, { timeout: 3000 });
    assert(await page.locator('.stage--pipeline .stage__poster').isVisible(), 'poster not shown with still images');
    // Both fade out first (0.25 s and 0.3 s), then leave the page.
    await page.waitForFunction(
      () => ['.stage__controls', '.stage__hint'].every((s) => getComputedStyle(document.querySelector(`.stage--pipeline ${s}`)).visibility === 'hidden'),
      null,
      { timeout: 2000 },
    );
    assert((await page.getByRole('button', { name: 'Rotate left' }).count()) === 0, 'rotate buttons offered with still images');
    await page.locator('footer select').selectOption('auto');
    await stageReady(page, 'pipeline');
    await ctx.close();
  });

  await test('the About vignette loads with the four cards', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const page = await open(ctx, '/about/');
    await stageReady(page, 'about');
    for (const h of ['Engineering journey', 'Everyday toolkit', 'Things I build', 'Always learning']) {
      assert(await page.getByRole('heading', { name: h }).isVisible(), `missing card "${h}"`);
    }
    const tops = await page.locator('.pastel-grid > *').evaluateAll((els) => els.map((el) => Math.round(el.getBoundingClientRect().top)));
    assert(tops.length === 4 && tops[0] === tops[1] && tops[2] === tops[3] && tops[2] > tops[0], `About cards are not two by two: ${tops.join(', ')}`);
    await ctx.close();
  });

  await test('the live server’s security policy blocks nothing, 3D scenes included', async () => {
    // Every response gets the CSP header from deploy/nginx.conf. upgrade-insecure-requests is left out:
    // it would move this plain-http preview's own requests to https.
    const csp = readFileSync(new URL('../deploy/nginx.conf', import.meta.url), 'utf8')
      .match(/add_header Content-Security-Policy "([^"]+)"/)[1]
      .split(';')
      .map((d) => d.trim())
      .filter((d) => d && d !== 'upgrade-insecure-requests')
      .join('; ');
    const ctx = await browser.newContext(DESKTOP);
    await ctx.route('**/*', async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': csp } });
    });
    await ctx.addInitScript(() => {
      window.__blocked = [];
      document.addEventListener('securitypolicyviolation', (e) => window.__blocked.push(`${e.effectiveDirective} blocked ${e.blockedURI || 'inline code'}`));
    });
    const blocked = [];
    const collect = async (page, label) => blocked.push(...(await page.evaluate(() => window.__blocked)).map((b) => `${label}: ${b}`));
    let page = await open(ctx, '/', { intro: true });
    await stageReady(page, 'terminal');
    await page.getByRole('button', { name: 'Skip introduction' }).click();
    await stageReady(page, 'pipeline');
    await collect(page, '/');
    page = await open(ctx, '/lab/');
    await stageReady(page, 'pipeline');
    await testid(page, 'run').click();
    await waitRelease(page, 'v1.3.0');
    await collect(page, '/lab/');
    page = await open(ctx, '/about/');
    await stageReady(page, 'about');
    await collect(page, '/about/');
    await ctx.close();
    assert(blocked.length === 0, `the policy blocked:\n${blocked.join('\n')}`);
  });
}

async function noWebglTests() {
  console.log('\nWithout WebGL');
  const browser = await chromium.launch({ channel: 'chrome', args: ['--disable-3d-apis', '--disable-webgl', '--disable-webgl2'] });
  try {
    await test('posters stand in for every scene and the whole simulation still works', async () => {
      const ctx = await browser.newContext(DESKTOP);
      let page = await open(ctx, '/', { intro: true });
      assert(await page.getByRole('dialog', { name: 'Welcome to my portfolio.' }).isVisible(), 'no entrance without WebGL');
      await waitText(page, '.intro__screen', 'Ready to explore.', 4000);
      assert(await page.locator('.intro .stage__poster').isVisible(), 'entrance poster not visible');
      await page.keyboard.press('Enter');
      await page.waitForTimeout(800);
      assert((await page.locator('canvas').count()) === 0, 'a canvas was created without WebGL');
      assert(await page.locator('.stage--pipeline .stage__poster').isVisible(), 'home poster not visible');
      assert(await page.locator('.stage--pipeline .stage__hint').isHidden(), 'the drag hint shows without WebGL');
      assert((await page.getByRole('button', { name: 'Rotate left' }).count()) === 0, 'rotate buttons offered without WebGL');
      assert(await page.locator('footer select').isDisabled(), 'graphics setting offered without WebGL');
      await testid(page, 'strip-action').click();
      await waitRelease(page, 'v1.3.0');
      await page.close();
      page = await open(ctx, '/lab/');
      await scenario(page, 'Service health failure');
      await testid(page, 'run').click();
      await testid(page, 'skip').click();
      await page.getByTestId('rollback').waitFor({ timeout: 3000 });
      await testid(page, 'rollback').click();
      await testid(page, 'skip').click();
      await waitRelease(page, 'v1.2.0', 3000);
      await page.close();
      page = await open(ctx, '/about/');
      assert(await page.locator('.stage--about .stage__poster').isVisible(), 'about poster not visible');
      await ctx.close();
    });
  } finally {
    await browser.close();
  }
}

async function reducedMotionTests(browser) {
  console.log('\nReduced motion');
  await test('the entrance shows its text at once and closes instantly; runs still complete', async () => {
    const ctx = await browser.newContext({ ...DESKTOP, reducedMotion: 'reduce' });
    let page = await open(ctx, '/', { intro: true });
    const boot = await text(page, '.intro__screen');
    assert(boot.includes('Ready to explore.'), `boot text not complete at once: ${boot}`);
    const t0 = Date.now();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: 'Welcome to my portfolio.' }).waitFor({ state: 'hidden', timeout: 1000 });
    assert(Date.now() - t0 < 400, 'entrance animated its exit with reduced motion');
    await page.close();
    page = await open(ctx, '/lab/');
    await stageReady(page, 'pipeline');
    await testid(page, 'run').click();
    await waitRelease(page, 'v1.3.0');
    await ctx.close();
  });
}

async function phoneTests(browser) {
  console.log('\nPhone (390 × 844, touch)');

  await test('with sound on, a tap gives a soft click and a haptic tick', async () => {
    const ctx = await browser.newContext(PHONE);
    await ctx.addInitScript(() => {
      window.__tones = 0;
      const start = AudioScheduledSourceNode.prototype.start;
      AudioScheduledSourceNode.prototype.start = function (...args) {
        window.__tones++;
        return start.apply(this, args);
      };
      window.__buzz = 0;
      navigator.vibrate = () => (window.__buzz++, true);
    });
    const page = await open(ctx, '/work/');
    const count = async () => (await page.evaluate(() => [window.__tones, window.__buzz])).join(' tones, ') + ' haptics';
    await page.getByRole('button', { name: 'Open menu' }).tap();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await menu.waitFor({ timeout: 2000 });
    assert((await count()) === '0 tones, 0 haptics', `with sound off a tap gave ${await count()}`);
    await menu.getByRole('switch', { name: 'Sound' }).tap();
    await page.waitForTimeout(150);
    assert((await count()) === '1 tones, 1 haptics', `turning sound on gave ${await count()}`);
    await menu.getByRole('link', { name: 'Lab', exact: true }).tap();
    await page.waitForTimeout(150);
    assert((await count()) === '2 tones, 2 haptics', `after a menu link: ${await count()} in total`);
    await ctx.close();
  });

  await test('the menu opens with focus inside, closes on Escape and navigates', async () => {
    const ctx = await browser.newContext(PHONE);
    const page = await open(ctx, '/work/');
    const openBtn = page.getByRole('button', { name: 'Open menu' });
    await openBtn.tap();
    const menu = page.getByRole('dialog', { name: 'Menu' });
    await menu.waitFor({ timeout: 2000 });
    assert(await page.evaluate(() => !!document.activeElement?.closest('#mobile-menu')), 'focus is not inside the menu');
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden', timeout: 2000 });
    assert((await page.evaluate(() => document.activeElement?.getAttribute('aria-label'))) === 'Open menu', 'focus did not return to the menu button');
    await openBtn.tap();
    await menu.getByRole('link', { name: 'Lab' }).tap();
    await page.waitForURL(`${BASE}/lab/`);
    await menu.waitFor({ state: 'hidden', timeout: 2000 });
    await ctx.close();
  });

  await test('a vertical swipe over the 3D model scrolls the page; a sideways one turns the model', async () => {
    const ctx = await browser.newContext(PHONE);
    const page = await open(ctx, '/lab/');
    await stageReady(page, 'pipeline');
    const canvas = page.locator('.stage--pipeline canvas');
    const box = await canvas.boundingBox();
    const cdp = await ctx.newCDPSession(page);
    const before = await canvas.screenshot();
    const x = box.x + box.width / 2;
    const y = box.y + box.height / 2;
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [{ x, y }] });
    for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: x + i * 14, y }] });
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    await page.waitForTimeout(1200);
    const after = await canvas.screenshot();
    assert((await imageDiff(before, after)) > 1, 'a sideways swipe did not turn the model');
    await cdp.send('Input.synthesizeScrollGesture', { x, y: y + 40, yDistance: -320, gestureSourceType: 'touch', speed: 900 });
    await page.waitForTimeout(500);
    assert((await page.evaluate(() => window.scrollY)) > 100, 'a vertical swipe over the model did not scroll the page');
    await ctx.close();
  });

  await test('tapping Deploy on the home strip runs the pipeline', async () => {
    const ctx = await browser.newContext(PHONE);
    const page = await open(ctx, '/');
    await testid(page, 'strip-action').tap();
    await waitText(page, '.strip__version', 'v1.3.0 live', 15000);
    await ctx.close();
  });
}

async function layoutTests(browser) {
  console.log('\nLayout and accessibility');

  await test('no horizontal overflow at 360, 390, 768, 1024 and 1440 px', async () => {
    const problems = [];
    for (const width of [360, 390, 768, 1024, 1440]) {
      const ctx = await browser.newContext({ viewport: { width, height: 900 }, isMobile: width < 800, hasTouch: width < 800 });
      for (const path of [...ROUTES, '/nope/']) {
        const page = await open(ctx, path);
        const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
        if (over > 0) problems.push(`${width}px ${path} +${over}px`);
        await page.close();
      }
      await ctx.close();
    }
    assert(problems.length === 0, problems.join(', '));
  });

  await test('landmarks, headings, names, labels, ids, skip link and text contrast on every route', async () => {
    const ctx = await browser.newContext(DESKTOP);
    const problems = [];
    for (const path of [...ROUTES, '/nope/']) {
      const page = await open(ctx, path);
      await page.keyboard.press('Tab');
      await page.waitForTimeout(350);
      const skip = await page.evaluate(() => {
        const el = document.activeElement;
        const r = el?.getBoundingClientRect();
        return { text: el?.textContent.trim(), visible: !!r && r.width > 0 && r.top >= 0 && r.bottom <= innerHeight };
      });
      if (path !== '/resume/' && !(skip.text === 'Skip to content' && skip.visible)) problems.push(`${path}: first Tab is "${skip.text}" (visible ${skip.visible})`);
      const found = await page.evaluate(() => {
        const out = [];
        const visible = (el) => {
          const s = getComputedStyle(el);
          if (s.visibility === 'hidden' || s.display === 'none') return false;
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        };
        if (document.querySelectorAll('main').length !== 1) out.push(`main landmarks: ${document.querySelectorAll('main').length}`);
        const h1s = [...document.querySelectorAll('h1')].filter(visible);
        if (h1s.length !== 1) out.push(`visible h1s: ${h1s.length}`);
        for (const img of document.querySelectorAll('img')) if (!img.hasAttribute('alt')) out.push(`img without alt: ${img.src}`);
        const name = (el) =>
          (el.getAttribute('aria-label') || el.getAttribute('title') || el.textContent || [...el.querySelectorAll('img[alt]')].map((i) => i.alt).join('')).trim();
        for (const el of document.querySelectorAll('button, a[href], [role="switch"]')) {
          if (el.closest('[inert]') || el.closest('[hidden]')) continue;
          if (!name(el)) out.push(`unnamed ${el.tagName.toLowerCase()} ${el.className}`);
        }
        for (const el of document.querySelectorAll('select, input, textarea')) {
          const labelled = el.labels?.length || el.getAttribute('aria-label') || el.getAttribute('aria-labelledby');
          if (!labelled) out.push(`unlabelled ${el.tagName.toLowerCase()}#${el.id}`);
        }
        const ids = {};
        for (const el of document.querySelectorAll('[id]')) ids[el.id] = (ids[el.id] || 0) + 1;
        for (const [id, n] of Object.entries(ids)) if (n > 1) out.push(`duplicate id #${id} ×${n}`);

        // Text contrast against the nearest solid background (WCAG AA: 4.5, or 3 for large text).
        const parse = (c) => {
          const m = /rgba?\(([^)]+)\)/.exec(c);
          if (!m) return null;
          const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
          return { rgb: p.slice(0, 3), a: p.length > 3 ? p[3] : 1 };
        };
        const lum = ([r, g, b]) => {
          const f = (v) => ((v /= 255) <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
          return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b);
        };
        const mix = (top, a, bottom) => top.map((v, i) => v * a + bottom[i] * (1 - a));
        const background = (el) => {
          const layers = [];
          for (let n = el; n; n = n.parentElement) {
            const s = getComputedStyle(n);
            if (s.backgroundImage !== 'none' && !n.matches('html, body, .intro')) return null;
            const c = parse(s.backgroundColor);
            if (c && c.a > 0) {
              layers.push(c);
              if (c.a >= 0.99) break;
            }
          }
          let rgb = [255, 255, 255];
          for (const l of layers.reverse()) rgb = mix(l.rgb, l.a, rgb);
          return rgb;
        };
        const seen = new Set();
        const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        for (let t = walker.nextNode(); t; t = walker.nextNode()) {
          const el = t.parentElement;
          if (!t.textContent.trim() || !el || seen.has(el)) continue;
          seen.add(el);
          if (!visible(el) || el.closest('.sr-only, [aria-hidden="true"], [inert], [disabled], [aria-disabled="true"], canvas, .scene-label, .stage')) continue;
          const s = getComputedStyle(el);
          const fg = parse(s.color);
          const pill = el.closest('.segmented [aria-current="page"]') && document.querySelector('.segmented__indicator');
          const bg = pill ? parse(getComputedStyle(pill).backgroundColor)?.rgb : background(el);
          if (!fg || !bg) continue;
          const color = mix(fg.rgb, fg.a * Number(s.opacity || 1), bg);
          const [l1, l2] = [lum(color), lum(bg)].sort((x, y) => y - x);
          const ratio = (l1 + 0.05) / (l2 + 0.05);
          const size = parseFloat(s.fontSize);
          const large = size >= 24 || (size >= 18.66 && Number(s.fontWeight) >= 700);
          if (ratio < (large ? 3 : 4.5)) out.push(`contrast ${ratio.toFixed(2)} "${t.textContent.trim().slice(0, 40)}" (${s.color} on rgb(${bg.map(Math.round)}))`);
        }
        return out;
      });
      problems.push(...found.map((p) => `${path}: ${p}`));
      await page.close();
    }
    await ctx.close();
    assert(problems.length === 0, problems.slice(0, 20).join('\n') + (problems.length > 20 ? `\n… ${problems.length - 20} more` : ''));
  });
}

// ----------------------------------------------------------------------------- run

requireBuild();
const server = await startPreview(PORT);
let browser;
try {
  browser = await chromium.launch({ channel: 'chrome', args: GPU_ARGS });
  diffPage = await browser.newPage();
  console.log(`Testing ${BASE} with ${browser.version()}`);
  await introTests(browser);
  await routeTests(browser);
  await simTests(browser);
  await sceneTests(browser);
  await noWebglTests();
  await reducedMotionTests(browser);
  await phoneTests(browser);
  await layoutTests(browser);

  console.log('\nWhole run');
  await test('no console errors on any page', async () => {
    assert(consoleErrors.length === 0, [...new Set(consoleErrors)].slice(0, 10).join('\n'));
  });
  await test('no requests left this machine (no analytics, fonts or APIs from elsewhere)', async () => {
    assert(external.size === 0, [...external].slice(0, 10).join('\n'));
  });
} finally {
  await browser?.close();
  server.stop();
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length} passed, ${failed.length} failed`);
process.exit(failed.length ? 1 : 0);
