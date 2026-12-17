import '@fontsource-variable/dm-sans/opsz.css';
import './styles/index.css';
import { StrictMode } from 'react';
import { createRoot, hydrateRoot } from 'react-dom/client';
import { App } from './App';
import { normalizePath } from './router';
import { matchRoute } from './routes';

const root = document.getElementById('root')!;
const app = (
  <StrictMode>
    <App />
  </StrictMode>
);

// A prerendered page hydrates when it was rendered for this address (or is the 404 page and the
// address is unknown). Anything else (the dev server, or a host that answers every path with the
// home page) renders from scratch instead of mismatching.
const rendered = root.dataset.path;
const here = normalizePath(window.location.pathname);
const matches = rendered === here || (rendered === '*' && matchRoute(here).name === 'notfound');
if (root.firstElementChild && matches) hydrateRoot(root, app);
else {
  root.replaceChildren();
  createRoot(root).render(app);
}
