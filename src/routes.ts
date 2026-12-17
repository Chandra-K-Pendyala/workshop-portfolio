import meta from '@content/meta.json';
import { content } from '@/content';
import { normalizePath } from './router';

export type Route =
  | { name: 'home' }
  | { name: 'work' }
  | { name: 'project'; id: string }
  | { name: 'case'; id: string }
  | { name: 'lab' }
  | { name: 'about' }
  | { name: 'resume' }
  | { name: 'notfound' };

export type NavId = 'home' | 'work' | 'lab' | 'about';

export const NAV: { id: NavId; label: string; path: string }[] = [
  { id: 'home', label: 'Home', path: '/' },
  { id: 'work', label: 'Work', path: '/work/' },
  { id: 'lab', label: 'Lab', path: '/lab/' },
  { id: 'about', label: 'About', path: '/about/' },
];

export function matchRoute(path: string): Route {
  const p = normalizePath(path);
  if (p === '/') return { name: 'home' };
  if (p === '/work/') return { name: 'work' };
  if (p === '/lab/') return { name: 'lab' };
  if (p === '/about/') return { name: 'about' };
  if (p === '/resume/') return { name: 'resume' };
  const m = /^\/work\/([a-z0-9-]+)\/$/.exec(p);
  if (m && content.projects.some((x) => x.id === m[1])) return { name: 'project', id: m[1] };
  if (m && content.caseStudies.some((x) => x.id === m[1])) return { name: 'case', id: m[1] };
  return { name: 'notfound' };
}

/** Which header tab a route belongs to. */
export function navFor(route: Route): NavId | null {
  if (route.name === 'project' || route.name === 'case') return 'work';
  if (route.name === 'home' || route.name === 'work' || route.name === 'lab' || route.name === 'about') return route.name;
  return null;
}

export interface RouteMeta {
  title: string;
  description: string;
  path: string;
  noindex?: boolean;
}

export function routeMeta(route: Route): RouteMeta {
  const { person } = content;
  const suffix = ` — ${person.name}`;
  switch (route.name) {
    case 'home':
      return { title: `${person.name} — ${person.role}`, description: meta.description, path: '/' };
    case 'work':
      return {
        title: `Work${suffix}`,
        description: `Production case studies, more engineering work and personal projects from ${person.firstName}'s infrastructure and DevOps career.`,
        path: '/work/',
      };
    case 'project': {
      const p = content.projects.find((x) => x.id === route.id)!;
      return { title: `${p.title}${suffix}`, description: p.summary, path: `/work/${p.id}/` };
    }
    case 'case': {
      const c = content.caseStudies.find((x) => x.id === route.id)!;
      return { title: `${c.title}${suffix}`, description: c.summary, path: `/work/${c.id}/` };
    }
    case 'lab':
      return {
        title: `Lab: try a deployment${suffix}`,
        description: 'Run a simulated CI/CD deployment in the browser, watch each stage, and recover from a failure with a rollback.',
        path: '/lab/',
      };
    case 'about':
      return { title: `About${suffix}`, description: content.about.lead, path: '/about/' };
    case 'resume':
      return { title: `Résumé${suffix}`, description: `Printable résumé of ${person.name}.`, path: '/resume/', noindex: true };
    case 'notfound':
      return { title: `Page not found${suffix}`, description: 'This page does not exist.', path: '/404/', noindex: true };
  }
}

/** Every page the prerenderer writes (the 404 page separately). */
export function prerenderPaths() {
  return [
    '/',
    '/work/',
    ...content.caseStudies.map((c) => `/work/${c.id}/`),
    ...content.projects.map((p) => `/work/${p.id}/`),
    '/lab/',
    '/about/',
    '/resume/',
  ];
}

export const siteUrl = meta.url.replace(/\/?$/, '/');

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** The per-page <head> tags written into each prerendered file. */
export function headTags(route: Route) {
  const m = routeMeta(route);
  const url = new URL(m.path.replace(/^\//, ''), siteUrl).href;
  return [
    `<title>${esc(m.title)}</title>`,
    `<meta name="description" content="${esc(m.description)}" />`,
    m.noindex ? '<meta name="robots" content="noindex" />' : `<link rel="canonical" href="${esc(url)}" />`,
    `<meta property="og:title" content="${esc(m.title)}" />`,
    `<meta property="og:description" content="${esc(m.description)}" />`,
    `<meta property="og:url" content="${esc(url)}" />`,
    `<meta name="twitter:title" content="${esc(m.title)}" />`,
    `<meta name="twitter:description" content="${esc(m.description)}" />`,
  ].join('\n    ');
}
