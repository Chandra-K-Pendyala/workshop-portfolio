import { useEffect, useRef } from 'react';
import { bindSimSounds, bindUiSounds } from '@/audio/sound';
import { Intro, useIntro } from '@/intro/Intro';
import { About } from '@/pages/About';
import { Home } from '@/pages/Home';
import { Lab } from '@/pages/Lab';
import { NotFound } from '@/pages/NotFound';
import { ProjectPage } from '@/pages/Project';
import { CaseStudyPage } from '@/pages/CaseStudy';
import { ResumePage } from '@/pages/Resume';
import { Work } from '@/pages/Work';
import { loadPrefs } from '@/prefs';
import { navigationKind, usePath } from '@/router';
import { matchRoute, type Route, routeMeta } from '@/routes';
import { SimAnnouncer } from '@/ui/common';
import { Footer } from '@/ui/Footer';
import { Header } from '@/ui/Header';

function Page({ route }: { route: Route }) {
  switch (route.name) {
    case 'home':
      return <Home />;
    case 'work':
      return <Work />;
    case 'project':
      return <ProjectPage id={route.id} />;
    case 'case':
      return <CaseStudyPage id={route.id} />;
    case 'lab':
      return <Lab />;
    case 'about':
      return <About />;
    case 'resume':
      return <ResumePage />;
    case 'notfound':
      return <NotFound />;
  }
}

/** Title, scroll and focus on client-side navigation (the first load keeps the browser's own behaviour). */
function useRouteChange(path: string, route: Route) {
  const first = useRef(true);
  useEffect(() => {
    const meta = routeMeta(route);
    document.title = meta.title;
    document.querySelector('meta[name="description"]')?.setAttribute('content', meta.description);
    if (first.current) {
      first.current = false;
      return;
    }
    if (navigationKind() === 'push') {
      const hash = window.location.hash.slice(1);
      const target = hash ? document.getElementById(decodeURIComponent(hash)) : null;
      if (target) target.scrollIntoView();
      else window.scrollTo(0, 0);
    }
    const h1 = document.querySelector<HTMLElement>('main h1');
    if (h1) {
      h1.tabIndex = -1;
      h1.focus({ preventScroll: true });
    }
  }, [path]); // eslint-disable-line react-hooks/exhaustive-deps
}

export function App() {
  const path = usePath();
  const route = matchRoute(path);
  const introOpen = useIntro((s) => s.open);
  useRouteChange(path, route);

  useEffect(() => {
    loadPrefs();
    const offSim = bindSimSounds();
    const offUi = bindUiSounds();
    return () => {
      offSim();
      offUi();
    };
  }, []);

  if (route.name === 'resume') return <ResumePage />;

  return (
    <>
      <div className="app" inert={introOpen}>
        <a className="skip-link" href="#main">
          Skip to content
        </a>
        <Header route={route} />
        <main id="main" tabIndex={-1}>
          <Page route={route} />
        </main>
        <Footer />
      </div>
      <Intro />
      <SimAnnouncer />
    </>
  );
}
