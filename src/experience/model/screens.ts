import * as THREE from 'three';
import { content } from '@/content';
import { quality } from '../quality';
import { screenState, type TerminalLine } from './screenState';

/**
 * Live screen content for the monitors baked into the workshop model. Each screen is a canvas
 * redrawn a few times a second. Colours match the Blender renders: pastel text on dark lavender.
 */

// Night-room monitors: deep teal-black glass with glowing mint text, like the reference image.
const BG = '#143536';
const CHROME = '#1a4344';
const TEXT = '#d8f3ec';
const DIM = 'rgba(216,243,236,0.55)';
const MINT = '#7ff0d6';
const LILAC = '#9fd8ff';
const PEACH = '#f5c27a';
const ROSE = '#f29a9a';
const SKY = '#8ad8ff';

export type ScreenId = 'desk-main' | 'desk-side' | 'mon-cpu' | 'mon-latency' | 'mon-memory' | 'mon-board' | 'aiops' | 'tv';

const SIZES: Record<ScreenId, [number, number]> = {
  'desk-main': [724, 400],
  'desk-side': [512, 310],
  'mon-cpu': [480, 298],
  'mon-latency': [512, 298],
  'mon-memory': [480, 300],
  'mon-board': [720, 250],
  aiops: [300, 190],
  tv: [512, 288],
};

function chrome(g: CanvasRenderingContext2D, w: number, title: string) {
  g.fillStyle = CHROME;
  g.fillRect(0, 0, w, 30);
  [ROSE, PEACH, MINT].forEach((c, i) => {
    g.fillStyle = c;
    g.beginPath();
    g.arc(18 + i * 16, 15, 5, 0, Math.PI * 2);
    g.fill();
  });
  g.fillStyle = DIM;
  g.font = '600 14px ui-sans-serif, system-ui, sans-serif';
  g.fillText(title, 72, 20);
}

function clear(g: CanvasRenderingContext2D, w: number, h: number) {
  g.fillStyle = BG;
  g.fillRect(0, 0, w, h);
}

const MONO = '600 17px ui-monospace, "SF Mono", Menlo, Consolas, monospace';

function intro(): TerminalLine[] {
  const user = content.person.firstName.toLowerCase();
  return [
    { text: '$ whoami', color: MINT },
    { text: `${user} · infrastructure, cloud & automation`, color: TEXT },
    { text: '$ kubectl get pods -n workshop', color: MINT },
    { text: 'web-7d9c4   1/1   Running   (demo)', color: TEXT },
    { text: 'api-5f2b8   1/1   Running   (demo)', color: TEXT },
    { text: '$ terraform plan', color: MINT },
    { text: 'Plan: 3 to add, 0 to change, 0 to destroy.', color: PEACH },
    { text: '$ echo "click around - everything here works"', color: MINT },
    { text: 'click around - everything here works', color: LILAC },
  ];
}

const typing = { lines: intro(), line: 0, char: 0, hold: 0 };

function drawTerminal(g: CanvasRenderingContext2D, w: number, h: number, t: number) {
  clear(g, w, h);
  chrome(g, w, `${content.person.firstName.toLowerCase()}@workshop: ~`);
  g.font = MONO;
  if (screenState.dropped) {
    if (typing.line >= typing.lines.length) typing.line = Math.max(typing.lines.length, typing.line - screenState.dropped);
    screenState.dropped = 0;
  }
  const all = typing.lines.concat(screenState.terminal);
  // Advance the typewriter.
  const cur = all[typing.line];
  if (cur) {
    if (typing.char < cur.text.length) typing.char += cur.text.startsWith('$') ? 1 : 5;
    else if ((typing.hold += 1) > 6) {
      typing.hold = 0;
      typing.line = Math.min(typing.line + 1, all.length);
      typing.char = 0;
    }
  }
  const shown = all.slice(0, typing.line).concat(cur ? [{ ...cur, text: cur.text.slice(0, typing.char) }] : []);
  const lineH = 25;
  const max = Math.floor((h - 50) / lineH);
  const visible = shown.slice(-max);
  visible.forEach((l, i) => {
    g.fillStyle = l.color ?? TEXT;
    g.fillText(l.text, 18, 58 + i * lineH);
  });
  if (Math.floor(t * 2) % 2 === 0) {
    const last = visible[visible.length - 1];
    const x = 18 + (last ? g.measureText(last.text).width : 0) + 4;
    g.fillStyle = LILAC;
    g.fillRect(x, 58 + (visible.length - 1) * lineH - 15, 10, 19);
  }
}

/** A glowing teal network schematic, like the big monitor in the night-room reference; packets travel the links. */
function drawSchematic(g: CanvasRenderingContext2D, w: number, h: number, t: number) {
  const bg = g.createRadialGradient(w * 0.5, h * 0.55, 10, w * 0.5, h * 0.55, w * 0.7);
  bg.addColorStop(0, '#2aa88f');
  bg.addColorStop(1, '#145f54');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  g.strokeStyle = 'rgba(220,255,245,0.1)';
  g.lineWidth = 1;
  for (let x = 0; x < w; x += 16) {
    g.beginPath();
    g.moveTo(x + 0.5, 30);
    g.lineTo(x + 0.5, h);
    g.stroke();
  }
  for (let y = 30; y < h; y += 16) {
    g.beginPath();
    g.moveTo(0, y + 0.5);
    g.lineTo(w, y + 0.5);
    g.stroke();
  }
  g.fillStyle = '#0f4a42';
  g.fillRect(0, 0, w, 30);
  g.fillStyle = 'rgba(220,255,245,0.75)';
  g.font = '600 14px ui-sans-serif, system-ui, sans-serif';
  g.fillText('network.drawio', 14, 20);
  type Node = { x: number; y: number; w: number; label: string };
  const nodes: Record<string, Node> = {
    web: { x: 26, y: 140, w: 86, label: 'internet' },
    lb: { x: 150, y: 140, w: 70, label: 'LB' },
    a1: { x: 262, y: 70, w: 74, label: 'app-1' },
    a2: { x: 262, y: 140, w: 74, label: 'app-2' },
    a3: { x: 262, y: 210, w: 74, label: 'app-3' },
    db: { x: 392, y: 104, w: 92, label: 'postgres' },
    cache: { x: 392, y: 186, w: 92, label: 'cache' },
  };
  const links: [string, string][] = [
    ['web', 'lb'], ['lb', 'a1'], ['lb', 'a2'], ['lb', 'a3'],
    ['a1', 'db'], ['a2', 'db'], ['a2', 'cache'], ['a3', 'cache'],
  ];
  const H = 34;
  const out = (n: Node) => [n.x + n.w, n.y + H / 2] as const;
  const inn = (n: Node) => [n.x, n.y + H / 2] as const;
  g.strokeStyle = 'rgba(225,255,247,0.7)';
  g.lineWidth = 2;
  links.forEach(([a, b], i) => {
    const [x1, y1] = out(nodes[a]);
    const [x2, y2] = inn(nodes[b]);
    const mx = (x1 + x2) / 2;
    g.beginPath();
    g.moveTo(x1, y1);
    g.lineTo(mx, y1);
    g.lineTo(mx, y2);
    g.lineTo(x2, y2);
    g.stroke();
    // A packet on each link, along the three segments.
    const len = Math.abs(mx - x1) + Math.abs(y2 - y1) + Math.abs(x2 - mx);
    let d = ((t * 60 + i * 37) % len + len) % len;
    let px = x1;
    let py = y1;
    if (d < mx - x1) px = x1 + d;
    else if ((d -= mx - x1) < Math.abs(y2 - y1)) {
      px = mx;
      py = y1 + Math.sign(y2 - y1) * d;
    } else {
      d -= Math.abs(y2 - y1);
      px = mx + d;
      py = y2;
    }
    g.fillStyle = '#f3fff9';
    g.beginPath();
    g.arc(px, py, 3.2, 0, Math.PI * 2);
    g.fill();
  });
  Object.values(nodes).forEach((n) => {
    g.fillStyle = 'rgba(12,64,56,0.55)';
    g.strokeStyle = 'rgba(230,255,248,0.9)';
    g.lineWidth = 2;
    g.beginPath();
    g.roundRect(n.x, n.y, n.w, H, 6);
    g.fill();
    g.stroke();
    g.fillStyle = '#e8fff8';
    g.font = '600 13px ui-monospace, "SF Mono", Menlo, Consolas, monospace';
    g.fillText(n.label, n.x + 9, n.y + 22);
  });
}

function lineChart(g: CanvasRenderingContext2D, w: number, h: number, t: number, title: string, color: string, spike: number) {
  clear(g, w, h);
  chrome(g, w, title);
  const top = 46;
  const ch = h - 80;
  g.strokeStyle = 'rgba(205,238,230,0.1)';
  for (let i = 0; i <= 4; i++) {
    g.beginPath();
    g.moveTo(16, top + (ch / 4) * i);
    g.lineTo(w - 16, top + (ch / 4) * i);
    g.stroke();
  }
  const pts: [number, number][] = [];
  for (let i = 0; i <= 48; i++) {
    const x = 16 + ((w - 32) / 48) * i;
    let v = 0.42 + Math.sin(i * 0.35 + t) * 0.1 + Math.sin(i * 0.9 + t * 1.7) * 0.05;
    if (i > 32) v += spike * 0.42 * Math.min(1, (i - 32) / 6);
    pts.push([x, top + ch * (1 - Math.min(0.96, v))]);
  }
  const grad = g.createLinearGradient(0, top, 0, top + ch);
  grad.addColorStop(0, color + '66');
  grad.addColorStop(1, color + '00');
  g.fillStyle = grad;
  g.beginPath();
  g.moveTo(pts[0][0], top + ch);
  pts.forEach(([x, y]) => g.lineTo(x, y));
  g.lineTo(pts[pts.length - 1][0], top + ch);
  g.fill();
  g.strokeStyle = color;
  g.lineWidth = 3.5;
  g.beginPath();
  pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y)));
  g.stroke();
  g.fillStyle = DIM;
  g.font = '600 13px ui-sans-serif, system-ui, sans-serif';
  g.fillText('demo data', 16, h - 14);
}

function bars(g: CanvasRenderingContext2D, w: number, h: number, t: number) {
  clear(g, w, h);
  chrome(g, w, 'Memory · demo');
  for (let i = 0; i < 10; i++) {
    const v = 0.35 + 0.3 * (0.5 + 0.5 * Math.sin(i * 1.3 + t * 0.6));
    const bh = v * (h - 90);
    g.fillStyle = i === 7 ? PEACH : LILAC;
    g.globalAlpha = 0.9;
    g.fillRect(24 + i * ((w - 48) / 10), h - 30 - bh, (w - 48) / 10 - 12, bh);
  }
  g.globalAlpha = 1;
}

function logs(g: CanvasRenderingContext2D, w: number, h: number, t: number) {
  clear(g, w, h);
  chrome(g, w, 'Logs · demo');
  const rows = screenState.logs.length
    ? screenState.logs.slice(-9)
    : Array.from({ length: 9 }, (_, i) => ({ level: (i + Math.floor(t)) % 7 === 0 ? 'warn' : 'ok', text: '' }) as const);
  g.font = '600 14px ui-monospace, Menlo, monospace';
  rows.forEach((r, i) => {
    const y = 48 + i * 26;
    g.fillStyle = 'rgba(205,238,230,0.35)';
    g.fillRect(14, y, 56, 11);
    g.fillStyle = r.level === 'ok' ? MINT : r.level === 'warn' ? PEACH : ROSE;
    g.fillRect(82, y, 34, 11);
    if (r.text) {
      g.fillStyle = TEXT;
      g.fillText(r.text, 128, y + 11);
    } else {
      g.fillStyle = 'rgba(205,238,230,0.75)';
      g.fillRect(128, y, 120 + ((i * 53 + Math.floor(t * 2) * 17) % 200), 11);
    }
  });
}

function dashboard(g: CanvasRenderingContext2D, w: number, h: number, t: number) {
  clear(g, w, h);
  chrome(g, w, 'Workshop status · demo data');
  const s = screenState.incident;
  const tiles: [string, string, string][] = [
    ['Availability', s > 0.5 ? '98.1%' : '99.9%', s > 0.5 ? ROSE : MINT],
    ['p95 latency', `${Math.round(180 + s * 720)} ms`, s > 0.3 ? PEACH : SKY],
    ['Containers', '24 / 24', LILAC],
    ['Alerts', s > 0.3 ? '2' : '0', s > 0.3 ? ROSE : PEACH],
  ];
  tiles.forEach(([label, value, color], i) => {
    const x = 16 + i * ((w - 16) / 4);
    const tw = (w - 16) / 4 - 16;
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(x, 42, tw, h - 58);
    g.fillStyle = DIM;
    g.font = '600 14px ui-sans-serif, system-ui, sans-serif';
    g.fillText(label, x + 12, 66);
    g.fillStyle = color;
    g.font = '700 30px ui-sans-serif, system-ui, sans-serif';
    g.fillText(value, x + 12, 106);
    g.strokeStyle = color;
    g.lineWidth = 2.5;
    g.beginPath();
    for (let k = 0; k < 16; k++) {
      const px = x + 12 + k * ((tw - 24) / 15);
      const py = h - 40 - (Math.sin(k * 0.7 + t + i) * 10 + 12 + (i === 1 ? s * 30 * (k / 15) : 0));
      if (k) g.lineTo(px, py);
      else g.moveTo(px, py);
    }
    g.stroke();
  });
}

function chat(g: CanvasRenderingContext2D, w: number, h: number) {
  clear(g, w, h);
  chrome(g, w, 'ops assistant');
  g.fillStyle = '#1d4a48';
  g.fillRect(14, 42, 170, 34);
  g.fillStyle = '#1a4250';
  g.fillRect(w - 184, 86, 170, 34);
  g.fillStyle = '#1d4a48';
  g.fillRect(14, 130, 140, 34);
}

let lakeImage: HTMLImageElement | null = null;

function lake(g: CanvasRenderingContext2D, w: number, h: number, t: number) {
  if (lakeImage?.complete && lakeImage.naturalWidth) {
    g.drawImage(lakeImage, 0, 0, w, h);
    return;
  }
  const sky = g.createLinearGradient(0, 0, 0, h * 0.6);
  sky.addColorStop(0, '#f2a99c');
  sky.addColorStop(1, '#fbd9b0');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  g.fillStyle = '#fff1d6';
  g.beginPath();
  g.arc(w * 0.62, h * 0.42, 24, 0, Math.PI * 2);
  g.fill();
  const ridge = (c: string, base: number, amp: number, ph: number) => {
    g.fillStyle = c;
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x += 6) g.lineTo(x, base - Math.abs(Math.sin(x * 0.011 + ph)) * amp);
    g.lineTo(w, h);
    g.fill();
  };
  ridge('#b98aa2', h * 0.57, 46, 0.6);
  ridge('#8a6f93', h * 0.6, 30, 2.4);
  const water = g.createLinearGradient(0, h * 0.6, 0, h);
  water.addColorStop(0, '#e3a99f');
  water.addColorStop(1, '#6f6a99');
  g.fillStyle = water;
  g.fillRect(0, h * 0.6, w, h * 0.4);
  g.fillStyle = 'rgba(255,241,214,0.6)';
  for (let i = 0; i < 7; i++) g.fillRect(w * 0.56 + Math.sin(i + t) * 10, h * 0.64 + i * 12, 56 - i * 6, 2);
  g.fillStyle = 'rgba(255,255,255,0.9)';
  g.font = '600 32px ui-sans-serif, system-ui, sans-serif';
  const d = new Date();
  g.fillText(`${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`, 24, 50);
}

/** Use a real screenshot for the TV (from the private content, when provided). */
export function setTvImage(url: string | undefined) {
  if (!url) return;
  lakeImage = new Image();
  lakeImage.src = url;
}

const DRAW: Record<ScreenId, (g: CanvasRenderingContext2D, w: number, h: number, t: number) => void> = {
  'desk-main': drawTerminal,
  'desk-side': drawSchematic,
  'mon-cpu': (g, w, h, t) => lineChart(g, w, h, t, 'CPU · demo', MINT, 0),
  'mon-latency': logs,
  'mon-memory': bars,
  'mon-board': dashboard,
  aiops: (g, w, h) => chat(g, w, h),
  tv: lake,
};

/** How often each screen redraws (seconds); static screens draw once. */
const EVERY: Record<ScreenId, number> = {
  'desk-main': 0.06,
  'desk-side': 0.08,
  'mon-cpu': 0.15,
  'mon-latency': 0.4,
  'mon-memory': 0.3,
  'mon-board': 0.25,
  aiops: 0,
  tv: 20,
};

/** Screens draw at twice their size on sharp (high-DPR) displays, so their text stays crisp up close. */
const SCALE = typeof window !== 'undefined' && !quality.low && window.devicePixelRatio >= 1.5 ? 2 : 1;

interface Screen {
  id: ScreenId;
  g: CanvasRenderingContext2D;
  /** The size the drawing code works in; the canvas is SCALE times larger. */
  w: number;
  h: number;
  texture: THREE.CanvasTexture;
  material: THREE.MeshBasicMaterial;
  acc: number;
}

const screens = new Map<ScreenId, Screen>();

export function screenMaterial(id: ScreenId): THREE.MeshBasicMaterial {
  let s = screens.get(id);
  if (!s) {
    const [w, h] = SIZES[id] ?? [512, 320];
    const canvas = document.createElement('canvas');
    canvas.width = w * SCALE;
    canvas.height = h * SCALE;
    const g = canvas.getContext('2d')!;
    g.setTransform(SCALE, 0, 0, SCALE, 0, 0);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.flipY = false; // glTF UVs
    texture.anisotropy = 4;
    DRAW[id]?.(g, w, h, 0);
    texture.needsUpdate = true;
    const material = new THREE.MeshBasicMaterial({ map: texture, toneMapped: false });
    s = { id, g, w, h, texture, material, acc: Infinity };
    screens.set(id, s);
  }
  return s.material;
}

/** Redraw the screens that are due; call once per frame. */
export function tickScreens(dt: number, t: number, reducedMotion: boolean) {
  screens.forEach((s) => {
    const every = EVERY[s.id];
    if (!every) return;
    s.acc += dt;
    if (s.acc < (reducedMotion ? every * 8 : every)) return;
    s.acc = 0;
    DRAW[s.id](s.g, s.w, s.h, reducedMotion ? 0 : t);
    s.texture.needsUpdate = true;
  });
}
