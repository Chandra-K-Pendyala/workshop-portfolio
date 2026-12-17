import { StrictMode } from 'react';
import { renderToString } from 'react-dom/server';
import { App } from './App';
import { setServerPath } from './router';
import { headTags, matchRoute, prerenderPaths, siteUrl } from './routes';

/** Renders one route to HTML for the prerenderer (scripts/prerender.mjs). No 3D code is imported here. */
export function render(path: string) {
  setServerPath(path);
  const html = renderToString(
    <StrictMode>
      <App />
    </StrictMode>,
  );
  return { html, head: headTags(matchRoute(path)) };
}

export { prerenderPaths, siteUrl };
