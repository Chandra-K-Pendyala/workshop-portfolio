/**
 * What the visitor's own page load looked like, measured by their browser (Navigation Timing) and,
 * on the live site, by Cloudflare's trace endpoint. Nothing here is made up or sent anywhere.
 */
export interface Visit {
  dns: number;
  connect: number;
  tls: boolean;
  ttfb: number;
  total: number;
  protocol: string;
  /** Cloudflare data centre that served the visitor, e.g. "YYZ · Toronto" (live site only). */
  edge: string | null;
  /** True on a development machine, where the numbers are local and tiny. */
  local: boolean;
}

const CITIES: Record<string, string> = {
  YYZ: 'Toronto', YUL: 'Montréal', YVR: 'Vancouver', YYC: 'Calgary', YOW: 'Ottawa', IAD: 'Ashburn', EWR: 'Newark',
  ORD: 'Chicago', DFW: 'Dallas', ATL: 'Atlanta', MIA: 'Miami', SEA: 'Seattle', SJC: 'San Jose', LAX: 'Los Angeles',
  LHR: 'London', MAN: 'Manchester', DUB: 'Dublin', AMS: 'Amsterdam', FRA: 'Frankfurt', CDG: 'Paris', MAD: 'Madrid',
  BOM: 'Mumbai', DEL: 'Delhi', HYD: 'Hyderabad', MAA: 'Chennai', BLR: 'Bengaluru', SIN: 'Singapore', NRT: 'Tokyo',
  HKG: 'Hong Kong', SYD: 'Sydney', GRU: 'São Paulo', JNB: 'Johannesburg', DXB: 'Dubai',
};

async function edgeLocation(): Promise<string | null> {
  try {
    const ctrl = new AbortController();
    const timer = window.setTimeout(() => ctrl.abort(), 1500);
    const res = await fetch('/cdn-cgi/trace', { signal: ctrl.signal, cache: 'no-store' });
    window.clearTimeout(timer);
    if (!res.ok) return null;
    const colo = /^colo=(\w+)$/m.exec(await res.text())?.[1];
    if (!colo) return null;
    return CITIES[colo] ? `${colo} · ${CITIES[colo]}` : colo;
  } catch {
    return null;
  }
}

export async function measureVisit(): Promise<Visit> {
  const nav = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
  const local = ['localhost', '127.0.0.1', '::1'].includes(window.location.hostname);
  const edge = local ? null : await edgeLocation();
  if (!nav) return { dns: 0, connect: 0, tls: false, ttfb: 0, total: 0, protocol: 'unknown', edge, local };
  return {
    dns: nav.domainLookupEnd - nav.domainLookupStart,
    connect: nav.connectEnd - nav.connectStart,
    tls: nav.secureConnectionStart > 0,
    ttfb: nav.responseStart - nav.requestStart,
    total: nav.responseEnd - nav.startTime,
    protocol: nav.nextHopProtocol || 'unknown',
    edge,
    local,
  };
}

export const ms = (v: number) => `${v < 10 ? v.toFixed(1) : Math.round(v)} ms`;
