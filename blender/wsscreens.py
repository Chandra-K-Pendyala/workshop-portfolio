"""Screen images drawn with numpy: terminal, code, charts, logs, dashboard, chat and a lakeside TV.

They light the desks in the bake and stand in for the live canvases the website draws later.
All content is generic (no names or personal data).
"""

import math

import bpy
import numpy as np

import wslib as L
import wsmat as M


def _rgb(h):
    h = L.resolve(h).lstrip('#')
    return np.array([int(h[i : i + 2], 16) / 255 for i in (0, 2, 4)], dtype=np.float32)


class Canvas:
    def __init__(self, w, h, bg):
        self.w, self.h = w, h
        self.px = np.zeros((h, w, 4), dtype=np.float32)
        self.px[..., :3] = _rgb(bg)
        self.px[..., 3] = 1.0

    def rect(self, x, y, w, h, color, alpha=1.0):
        """Top-left origin, in pixels."""
        x0, y0 = max(0, int(x)), max(0, int(y))
        x1, y1 = min(self.w, int(x + w)), min(self.h, int(y + h))
        if x1 <= x0 or y1 <= y0:
            return
        c = _rgb(color)
        region = self.px[y0:y1, x0:x1, :3]
        region[:] = region * (1 - alpha) + c * alpha

    def dot(self, cx, cy, r, color, alpha=1.0):
        yy, xx = np.mgrid[0 : self.h, 0 : self.w]
        mask = (xx - cx) ** 2 + (yy - cy) ** 2 <= r * r
        self.px[mask, :3] = self.px[mask, :3] * (1 - alpha) + _rgb(color) * alpha

    def line(self, pts, color, width=3, alpha=1.0):
        for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
            steps = int(max(abs(x2 - x1), abs(y2 - y1)) / 1.5) + 1
            for k in range(steps + 1):
                t = k / steps
                self.rect(x1 + (x2 - x1) * t - width / 2, y1 + (y2 - y1) * t - width / 2, width, width, color, alpha)

    def area(self, pts, base_y, color, alpha=0.35):
        for (x1, y1), (x2, y2) in zip(pts, pts[1:]):
            for x in range(int(x1), int(x2) + 1):
                t = (x - x1) / max(1, (x2 - x1))
                y = y1 + (y2 - y1) * t
                self.rect(x, y, 1, base_y - y, color, alpha)

    def image(self, name):
        img = bpy.data.images.new(name, self.w, self.h, alpha=False)
        # Blender images start at the bottom row.
        img.pixels.foreach_set(np.flipud(self.px).ravel())
        img.pack()
        return img


def _window(c, title_color='#16201f'):
    c.rect(0, 0, c.w, 26, title_color)
    for i, col in enumerate(['#f3a4b8', '#f5d38f', '#9fdcb0']):
        c.dot(16 + i * 15, 13, 5, col)


def terminal(name='scr_terminal'):
    c = Canvas(640, 380, '#0b1413')
    _window(c)
    r = L.rng(5)
    y = 44
    while y < c.h - 24:
        prompt = r.random() < 0.35
        x = 18
        if prompt:
            c.rect(x, y, 14, 12, '#5fe8cf')
            x += 26
        for _ in range(r.randint(1, 4)):
            ln = r.randint(24, 120)
            col = r.choice(['#d9f2ee', '#d9f2ee', '#5fe8cf', '#ffb347', '#9fb4ff']) if prompt else r.choice(['#8fb5af', '#8fb5af', '#d9f2ee'])
            c.rect(x, y, ln, 11, col, 0.9)
            x += ln + 10
        y += 22
    c.rect(18, y - 22, 12, 14, '#5fe8cf')
    return c.image(name)


def code(name='scr_code'):
    c = Canvas(480, 300, '#121628')
    _window(c, '#1a1f36')
    r = L.rng(9)
    for row in range(11):
        y = 40 + row * 23
        c.rect(10, y, 16, 10, '#3d4466')
        x = 40 + 18 * r.randint(0, 3)
        for _ in range(r.randint(1, 4)):
            ln = r.randint(20, 90)
            c.rect(x, y, ln, 10, r.choice(['#c9b3ff', '#9fdcb0', '#f5d38f', '#f3a4b8', '#a9c8f5', '#e6def5']), 0.9)
            x += ln + 8
    return c.image(name)


def line_chart(name='scr_chart', color='#5fe8cf', bg='#0b1716', spike=False, seed=3):
    c = Canvas(480, 320, bg)
    _window(c, '#14201f')
    for i in range(5):
        c.rect(16, 60 + i * 48, c.w - 32, 1, '#2a3b39')
    r = L.rng(seed)
    pts = []
    for i in range(41):
        x = 16 + i * (c.w - 32) / 40
        v = 0.45 + math.sin(i * 0.45 + seed) * 0.12 + math.sin(i * 1.3) * 0.05 + r.uniform(-0.03, 0.03)
        if spike and i > 28:
            v += 0.3 * min(1, (i - 28) / 4)
        pts.append((x, 60 + 192 * (1 - v)))
    c.area(pts, 252, color, 0.22)
    c.line(pts, color, 4)
    for i, w in enumerate([60, 44, 70]):
        c.rect(16 + i * 90, 270, w, 12, '#8fb5af', 0.8)
    return c.image(name)


def bars(name='scr_bars', color='#9fb4ff', bg='#0d1424'):
    c = Canvas(480, 320, bg)
    _window(c, '#151d33')
    r = L.rng(4)
    for i in range(10):
        h = r.uniform(0.3, 0.9) * 200
        c.rect(26 + i * 44, 260 - h, 28, h, color if i != 7 else '#ffb347', 0.9)
    c.rect(16, 262, c.w - 32, 2, '#2a3550')
    return c.image(name)


def logs(name='scr_logs'):
    c = Canvas(520, 320, '#0e1220')
    _window(c, '#161b2e')
    r = L.rng(12)
    for row in range(11):
        y = 40 + row * 25
        c.rect(14, y, 62, 11, '#4d5677')
        level = r.choice(['ok', 'ok', 'ok', 'warn', 'err'])
        col = {'ok': '#9fdcb0', 'warn': '#ffb347', 'err': '#ff7b7b'}[level]
        c.rect(88, y, 36, 11, col)
        c.rect(136, y, r.randint(120, 340), 11, '#cdd6f0', 0.85)
    return c.image(name)


def dashboard(name='scr_dash'):
    c = Canvas(720, 250, '#0e1220')
    _window(c, '#161b2e')
    r = L.rng(21)
    for i, col in enumerate(['#9fdcb0', '#5fe8cf', '#9fb4ff', '#ffb347']):
        x = 16 + i * 176
        c.rect(x, 40, 164, 192, '#171d33')
        c.rect(x + 14, 56, 80, 10, '#6d7699')
        c.rect(x + 14, 80, 110, 34, col, 0.95)
        pts = [(x + 14 + k * 9, 190 - (math.sin(k * 0.6 + i) * 14 + r.uniform(0, 10))) for k in range(16)]
        c.line(pts, col, 3)
    return c.image(name)


def status(name='scr_status'):
    c = Canvas(320, 200, '#0e1220')
    _window(c, '#161b2e')
    for i in range(5):
        y = 44 + i * 30
        c.rect(12, y, c.w - 24, 22, '#171d33')
        c.dot(28, y + 11, 6, '#9fdcb0' if i != 3 else '#ffb347')
        c.rect(44, y + 6, 90 + (i * 17) % 60, 10, '#cdd6f0', 0.85)
    return c.image(name)


def chat(name='scr_chat'):
    c = Canvas(300, 200, '#0b1413')
    _window(c)
    c.rect(14, 40, 170, 34, '#2b4d49')
    c.rect(116, 86, 170, 34, '#1f3d6a')
    c.rect(14, 132, 140, 34, '#2b4d49')
    c.line([(16, 186), (60, 186), (74, 168), (90, 196), (104, 180), (284, 180)], '#ffb347', 3)
    return c.image(name)


def lakeside(name='scr_lake'):
    c = Canvas(512, 288, '#f2b7a6')
    for y in range(int(c.h * 0.6)):
        t = y / (c.h * 0.6)
        col = (1 - t) * _rgb('#f2a99c') + t * _rgb('#fbd9b0')
        c.px[y, :, :3] = col
    c.dot(310, 120, 26, '#fff1d6')
    for (color, base, amp, ph) in [('#b98aa2', 0.57, 48, 0.6), ('#8a6f93', 0.6, 30, 2.4)]:
        for x in range(c.w):
            top = int(c.h * base - abs(math.sin(x * 0.011 + ph)) * amp)
            c.px[top : int(c.h * 0.6) + 1, x, :3] = _rgb(color)
    for y in range(int(c.h * 0.6), c.h):
        t = (y - c.h * 0.6) / (c.h * 0.4)
        c.px[y, :, :3] = (1 - t) * _rgb('#e3a99f') + t * _rgb('#6f6a99')
    for i in range(7):
        c.rect(290 + math.sin(i) * 12, 180 + i * 12, 60 - i * 6, 2, '#fff1d6', 0.6)
    return c.image(name)


_cache = {}


def screen(kind, strength=4.0):
    """An emissive material showing one of the generated screen images (UV-mapped planes)."""
    if kind in _cache:
        return _cache[kind]
    img = {
        'terminal': terminal,
        'code': code,
        'cpu': lambda: line_chart('scr_cpu', '#5fe8cf', '#0b1716', False, 3),
        'latency': lambda: line_chart('scr_latency', '#ffb347', '#16120b', True, 5),
        'memory': bars,
        'logs': logs,
        'dashboard': dashboard,
        'status': status,
        'chat': chat,
        'lake': lakeside,
    }[kind]()
    m = bpy.data.materials.new(f'screen_{kind}')
    if m.node_tree is None:
        m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Smart'
    em = nt.nodes.new('ShaderNodeEmission')
    em.inputs['Strength'].default_value = strength
    nt.links.new(tex.outputs['Color'], em.inputs['Color'])
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    m['glow'] = True
    _cache[kind] = m
    return m
