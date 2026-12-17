import { type AnchorHTMLAttributes, useSyncExternalStore } from 'react';

/**
 * A tiny History-API router: every page is also prerendered as /<route>/index.html, so links stay
 * real links (they work without JavaScript and open in new tabs), and the router only makes
 * same-origin navigation instant.
 */

let serverPath = '/';
let lastNavigation: 'initial' | 'push' | 'pop' = 'initial';
const listeners = new Set<() => void>();

export function normalizePath(path: string) {
  let p = (path.split(/[?#]/)[0] || '/').replace(/\/index\.html$/, '/');
  if (!p.startsWith('/')) p = `/${p}`;
  if (!p.endsWith('/')) p += '/';
  return p.replace(/\/{2,}/g, '/');
}

/** Used by the prerenderer before rendering each route. */
export function setServerPath(path: string) {
  serverPath = normalizePath(path);
}

function current() {
  return typeof window === 'undefined' ? serverPath : normalizePath(window.location.pathname);
}

function notify() {
  for (const l of listeners) l();
}

function onPop() {
  lastNavigation = 'pop';
  notify();
}

function subscribe(fn: () => void) {
  listeners.add(fn);
  if (listeners.size === 1) window.addEventListener('popstate', onPop);
  return () => {
    listeners.delete(fn);
    if (listeners.size === 0) window.removeEventListener('popstate', onPop);
  };
}

export function usePath() {
  return useSyncExternalStore(subscribe, current, current);
}

export function navigationKind() {
  return lastNavigation;
}

export function navigate(to: string, { replace = false } = {}) {
  const url = new URL(to, window.location.href);
  if (url.origin !== window.location.origin) {
    window.location.assign(url.href);
    return;
  }
  const samePage = normalizePath(url.pathname) === current();
  if (samePage && url.hash) {
    history.pushState(null, '', url.pathname + url.search + url.hash);
    document.getElementById(decodeURIComponent(url.hash.slice(1)))?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    return;
  }
  if (samePage && !replace) {
    window.scrollTo({ top: 0, behavior: 'smooth' });
    return;
  }
  history[replace ? 'replaceState' : 'pushState'](null, '', url.pathname + url.search + url.hash);
  lastNavigation = 'push';
  notify();
}

type LinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { to: string };

export function Link({ to, onClick, target, ...rest }: LinkProps) {
  return (
    <a
      href={to}
      target={target}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || target) return;
        e.preventDefault();
        navigate(to);
      }}
      {...rest}
    />
  );
}
