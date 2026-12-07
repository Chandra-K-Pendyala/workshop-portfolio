#!/usr/bin/env node
// Clicks through the workshop's interactions in headless Chrome and reports what responded.
//
//   node scripts/interactions.mjs [url]        (default http://127.0.0.1:5173/; needs the dev server or ?debug)
//
// It uses the debug hooks on window.__workshop (project, objectCenter, state, doors), so it runs
// against the dev server, or against a production build with ?debug in the address.
import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';

const url = process.argv[2] ?? 'http://127.0.0.1:5173/';
const hotspots = JSON.parse(await readFile(new URL('../src/experience/model/hotspots.json', import.meta.url), 'utf8'));
const results = [];
const check = (name, ok, detail = '') => {
  results.push({ name, ok, detail });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=metal'] });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
const target = new URL(url);
target.searchParams.set('nojourney', '');
await page.goto(target.href, { waitUntil: 'load' });
await page.waitForFunction(() => window.__workshop?.phase === 'ready', null, { timeout: 60_000 });

const W = () => page.evaluate(() => window.__workshop.state());
const focus = async (id) => {
  await page.evaluate((s) => window.__workshop.focus(s), id);
  await page.waitForTimeout(2600);
};
/** Click a world point (or a named object's centre) on the canvas, unless an overlay covers it. */
const clickWorld = async (label, at) => {
  const p = await page.evaluate(([x, y, z]) => window.__workshop.project(x, y, z), at);
  const covered = await page.evaluate(({ x, y }) => document.elementFromPoint(x, y)?.tagName !== 'CANVAS', p);
  if (covered) {
    check(label, false, `covered by the page UI at ${Math.round(p.x)},${Math.round(p.y)}`);
    return false;
  }
  await page.mouse.click(p.x, p.y);
  await page.waitForTimeout(120);
  return true;
};
const centre = (name) => page.evaluate((n) => window.__workshop.objectCenter(n), name);
const spot = (id) => hotspots[id].at;

// Main desk: monitor, duck, mug, lamp, the DNS drawer.
await focus('desk');
if (await clickWorld('desk monitor types a command', await centre('desk_main_screen')))
  check('desk monitor types a command', (await W()).toast?.startsWith('⌨️ $') ?? false, (await W()).toast ?? 'no toast');
if (await clickWorld('rubber duck', spot('duck'))) check('rubber duck', /duck/i.test((await W()).toast ?? ''), (await W()).toast ?? 'no toast');
if (await clickWorld('coffee mug', spot('mug'))) check('coffee mug', /coffee/i.test((await W()).toast ?? ''), (await W()).toast ?? 'no toast');
if (await clickWorld('desk lamp switches off', spot('lamp'))) {
  const s = await W();
  check('desk lamp switches off', s.lampOn === false && /lamp off/i.test(s.toast ?? ''), s.toast ?? 'no toast');
  await clickWorld('desk lamp switches on', spot('lamp'));
  check('desk lamp switches on', (await W()).lampOn === true);
}
// The drawers slide out along +x, so their fronts face the room at the box's largest x.
const box = await page.evaluate(() => window.__workshop.objectBox('drawer_drawers_3'));
const front = [box.max[0] - 0.005, (box.min[1] + box.max[1]) / 2, (box.min[2] + box.max[2]) / 2];
if (await clickWorld('DNS drawer', front)) check('DNS drawer opens with its note', /DNS/.test((await W()).toast ?? ''), (await W()).toast ?? 'no toast');

// Contact corner: radio and phone.
await focus('contact');
if (await clickWorld('radio', spot('radio'))) check('radio', /radio/i.test((await W()).toast ?? ''), (await W()).toast ?? 'no toast');
if (await clickWorld('phone', spot('phone'))) check('phone', /prop/i.test((await W()).toast ?? ''), (await W()).toast ?? 'no toast');

// Prototype bench: a model opens its story; Escape closes it.
await focus('projects');
if (await clickWorld('bench TV opens its project', spot('tv'))) {
  check('bench TV opens its project', (await W()).project !== null, String((await W()).project));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(200);
  check('Escape closes the project story', (await W()).project === null);
}

// Kubernetes rack: the door swings open; breaking a pod is noticed and healed.
await focus('kubernetes');
const door = (await page.evaluate(() => window.__workshop.doors())).find((d) => d.door === 'door:k8s');
check('rack door opens', door?.open === true && door.t > 0.95, JSON.stringify(door));
await page.getByRole('button', { name: 'Break a pod' }).click();
await page.waitForTimeout(400);
check('breaking a pod is logged', /crashed/.test(await page.locator('aside ol').first().innerText()));

// CI/CD: the line starts by itself, waits for approval, then releases.
await focus('cicd');
const approve = page.getByRole('button', { name: 'Approve release' });
await approve.waitFor({ timeout: 12_000 }).then(
  async () => {
    await approve.click();
    await page.getByText('Released.', { exact: false }).waitFor({ timeout: 8000 });
    check('pipeline runs, waits for approval and releases', true);
  },
  () => check('pipeline runs, waits for approval and releases', false, 'no approval button'),
);

// A typed secret.
await page.keyboard.type('sudo');
await page.waitForTimeout(100);
check('typing "sudo" answers', /least privilege/.test((await W()).toast ?? ''), (await W()).toast ?? 'no toast');

// Navigation: Skills opens the career shelf on its Skills tab.
await page.getByRole('navigation', { name: 'Main' }).getByRole('button', { name: 'Skills' }).click();
await page.waitForTimeout(600);
const skillsTab = await page.getByRole('tab', { name: 'Skills' }).getAttribute('aria-selected');
check('nav Skills → career shelf, Skills tab', (await W()).focused === 'career' && skillsTab === 'true');

// Text version and back.
await page.getByRole('button', { name: 'Text version' }).first().click();
await page.waitForTimeout(400);
check('text version opens', page.url().includes('view=classic') && (await page.getByRole('heading', { name: 'Experience' }).count()) > 0);
await page.getByRole('button', { name: 'Open the 3D workshop' }).click();
await page.waitForTimeout(1500);
check('back to the 3D workshop', !page.url().includes('view=classic') && (await page.locator('canvas').count()) > 0);

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} interactions passed`);
process.exit(failed ? 1 : 0);
