#!/usr/bin/env node
// Writes a static HTML file for every route, plus 404.html, sitemap.xml and robots.txt.
// Runs after `vite build` (client) and `vite build --ssr src/entry-server.tsx --outDir dist-ssr`.
// The pages hydrate in the browser; the 3D scenes load afterwards, client-side only.
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const dist = path.join(root, 'dist');
const ssrDir = path.join(root, 'dist-ssr');
const template = fs.readFileSync(path.join(dist, 'index.html'), 'utf8');
if (!template.includes('<div id="root"><!--app-html--></div>') || !template.includes('<!--app-head-->')) {
  throw new Error('dist/index.html has no <div id="root"><!--app-html--></div> / <!--app-head--> placeholders');
}

const { render, prerenderPaths, siteUrl } = await import(pathToFileURL(path.join(ssrDir, 'entry-server.js')).href);

// data-path tells the browser which route this HTML was rendered for (src/main.tsx hydrates only
// when it matches the address; otherwise, e.g. a host that falls back to index.html, it renders).
function page(route, key = route) {
  const { html, head } = render(route);
  return template
    .replace('<!--app-head-->', head)
    .replace('<div id="root"><!--app-html--></div>', `<div id="root" data-path="${key}">${html}</div>`);
}

const written = [];
for (const route of prerenderPaths()) {
  const file = route === '/' ? path.join(dist, 'index.html') : path.join(dist, route, 'index.html');
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, page(route));
  written.push(route);
}
fs.writeFileSync(path.join(dist, '404.html'), page('/404/', '*'));

const today = new Date().toISOString().slice(0, 10);
const indexable = written.filter((r) => r !== '/resume/');
fs.writeFileSync(
  path.join(dist, 'sitemap.xml'),
  `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${indexable
    .map((r) => `  <url><loc>${new URL(r.replace(/^\//, ''), siteUrl).href}</loc><lastmod>${today}</lastmod></url>`)
    .join('\n')}\n</urlset>\n`,
);
fs.writeFileSync(path.join(dist, 'robots.txt'), `User-agent: *\nAllow: /\n\nSitemap: ${new URL('sitemap.xml', siteUrl).href}\n`);
fs.rmSync(ssrDir, { recursive: true, force: true });
console.log(`prerendered ${written.length} pages + 404.html, sitemap.xml, robots.txt`);
