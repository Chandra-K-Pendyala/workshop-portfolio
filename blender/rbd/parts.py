"""Reusable parts: glyphs, packages, containers, beacons, screens and the terminal device."""

import math

import bmesh
import bpy
from mathutils import Vector

import lib as L
from mats import led


def uv_plane(name, w, h, mat, pos=(0, 0, 0), rot=(0, 0, 0), parent=None):
    """A quad in the local XZ plane facing -Y, UV-mapped 0..1 so a texture reads upright from
    the front. The website draws live text onto these (terminal, tags, health screen)."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new('UVMap')
    vs = [bm.verts.new(p) for p in ((-w / 2, 0, -h / 2), (w / 2, 0, -h / 2), (w / 2, 0, h / 2), (-w / 2, 0, h / 2))]
    f = bm.faces.new(vs)
    for loop, (u, v) in zip(f.loops, ((0, 0), (1, 0), (1, 1), (0, 1))):
        loop[uv].uv = (u, v)
    obj = L.mesh_object(name, bm, mat, pos, rot, parent)
    return obj


def bar(name, p, q, thick, depth, mat, r=None, parent=None):
    """A softened bar from p to q in the local XZ plane (y = 0), `depth` deep along Y."""
    p, q = Vector((p[0], 0, p[1])), Vector((q[0], 0, q[1]))
    d = q - p
    length = d.length + thick
    angle = math.degrees(math.atan2(d.z, d.x))
    mid = (p + q) / 2
    return L.rbox(name, (length, depth, thick), mat, pos=tuple(mid), rot=(0, -angle, 0),
                  r=r if r is not None else thick * 0.45, seg=2, parent=parent)


def cube_glyph(name, size, mat, pos=(0, 0, 0), rot=(0, 0, 0), parent=None, thick=None, depth=None):
    """The isometric cube icon: a hexagon outline with a Y inside. Lies in XZ, facing -Y."""
    holder = L.pivot(name + '_tmp', pos, parent, rot)
    R = size / 2
    t = thick or size * 0.085
    dp = depth or size * 0.05
    pts = [(R * math.cos(math.radians(a)), R * math.sin(math.radians(a))) for a in (90, 150, 210, 270, 330, 30)]
    bars = []
    for i in range(6):
        bars.append(bar(f'{name}_e{i}', pts[i], pts[(i + 1) % 6], t, dp, mat, parent=holder))
    for k in (1, 3, 5):  # centre to upper-left, bottom and upper-right
        bars.append(bar(f'{name}_y{k}', (0, 0), pts[k] if k != 3 else pts[3], t, dp, mat, parent=holder))
    obj = L.join(bars, name)
    L.reparent(obj, holder.parent)
    bpy.data.objects.remove(holder)
    return obj


def beacon(name, pos, M, parent=None, r=0.045, h=0.035, lit=None):
    """A small status beacon: a navy collar with a glass-like dome (the light)."""
    root = L.pivot(name, pos, parent)
    L.cyl(f'{name}_Collar', r * 1.25, h, M['navyDeep'], pos=(0, 0, h / 2), parent=root, seg=32, bev=0.008)
    dome_mat = lit or led(name)
    dome = L.sphere(f'{name}_Light', r, dome_mat, pos=(0, 0, h * 0.95), parent=root, scale=(1, 1, 1.15), subdiv=3)
    return root, dome


def package(name, M, pos=(0, 0, 0), parent=None, size=0.26):
    """A built package: an off-white box with the cube icon on two faces."""
    root = L.pivot(name, pos, parent)
    body = L.rbox(f'{name}_Box', (size, size, size), M['package'], pos=(0, 0, size / 2), r=size * 0.12, seg=3, parent=root)
    g1 = cube_glyph(f'{name}_GlyphF', size * 0.46, M['glyph'], pos=(0, -size / 2 - 0.002, size / 2), parent=root)
    g2 = cube_glyph(f'{name}_GlyphS', size * 0.46, M['glyph'], pos=(size / 2 + 0.002, 0, size / 2), rot=(0, 0, 90), parent=root)
    body = L.join([body, g1, g2], f'{name}_Mesh')
    L.set_parent(body, root)
    return root


def source_cube(name, M, pos=(0, 0, 0), parent=None, size=0.26):
    """An unbuilt change: a navy wire cube (12 edges), drawn before the build step."""
    root = L.pivot(name, pos, parent)
    s = size / 2
    t = size * 0.075
    edges = []
    for x in (-s, s):
        for y in (-s, s):
            edges.append(L.rbox(f'{name}_z{len(edges)}', (t, t, size), M['navy'], pos=(x, y, s), r=t * 0.4, seg=2, parent=root))
    for z in (-s, s):
        for y in (-s, s):
            edges.append(L.rbox(f'{name}_x{len(edges)}', (size, t, t), M['navy'], pos=(0, y, s + z), r=t * 0.4, seg=2, parent=root))
        for x in (-s, s):
            edges.append(L.rbox(f'{name}_y{len(edges)}', (t, size, t), M['navy'], pos=(x, 0, s + z), r=t * 0.4, seg=2, parent=root))
    core = L.rbox(f'{name}_core', (size * 0.42, size * 0.42, size * 0.42), M['glow'], pos=(0, 0, s), r=size * 0.08, parent=root)
    mesh = L.join(edges, f'{name}_Frame')
    L.set_parent(mesh, root)
    core.name = f'{name}_Core'
    return root


def container(name, M, pos=(0, 0, 0), parent=None, size=(0.52, 0.30, 0.30), rot=(0, 0, 0), tag=True):
    """A shipping container: corrugated navy body, corner castings, doors with the cube icon,
    and a tag plate the website writes the release version on."""
    root = L.pivot(name, pos, parent, rot)
    lx, ly, lz = size
    body = L.rbox(f'{name}_Body', (lx, ly, lz), M['navy'], pos=(0, 0, lz / 2), r=0.018, seg=2, parent=root)
    parts = [body]
    ribs = 7
    for side in (-1, 1):
        for i in range(ribs):
            x = -lx / 2 + 0.06 + i * (lx - 0.12) / (ribs - 1)
            parts.append(L.rbox(f'{name}_rib{side}{i}', (0.022, 0.012, lz * 0.78), M['navyDeep'],
                                pos=(x, side * (ly / 2 + 0.004), lz / 2), r=0.005, seg=1, parent=root))
    for sx in (-1, 1):
        for sy in (-1, 1):
            for sz in (0, 1):
                parts.append(L.rbox(f'{name}_corner{sx}{sy}{sz}', (0.036, 0.036, 0.036), M['steel'],
                                    pos=(sx * (lx / 2 - 0.012), sy * (ly / 2 - 0.012), 0.014 + sz * (lz - 0.028)),
                                    r=0.006, seg=1, parent=root))
    # door end (+X): two panels, lock bars, and the icon
    parts.append(L.rbox(f'{name}_door', (0.012, ly * 0.86, lz * 0.84), M['navySoft'], pos=(lx / 2 + 0.002, 0, lz / 2), r=0.004, seg=1, parent=root))
    for sy in (-1, 1):
        parts.append(L.rbox(f'{name}_lock{sy}', (0.016, 0.01, lz * 0.66), M['metal'], pos=(lx / 2 + 0.01, sy * ly * 0.36, lz / 2), r=0.003, seg=1, parent=root))
    glyph = cube_glyph(f'{name}_Glyph', lz * 0.42, M['label'], pos=(lx / 2 + 0.012, 0, lz * 0.5), rot=(0, 0, 90), parent=root,
                       thick=lz * 0.042, depth=0.008)
    parts.append(glyph)
    mesh = L.join(parts, f'{name}_Mesh')
    L.set_parent(mesh, root)
    if tag:
        # A label plate on the front long side, facing -Y.
        plate = L.rbox(f'{name}_TagPlate', (0.2, 0.01, 0.085), M['label'], pos=(-0.02, -ly / 2 - 0.012, lz * 0.55), r=0.004, seg=1, parent=root)
        plate.name = f'{name}_TagPlate'
        uv_plane(f'{name}_Tag', 0.184, 0.07, L.material('TagLabel', '#F7F8F5', rough=0.5), pos=(-0.02, -ly / 2 - 0.0185, lz * 0.55), parent=root)
    return root


def vent(name, M, n, pos, w, h, gap, parent=None, axis='x', mat=None):
    """A row of recessed-looking slots (dark bars)."""
    bars = []
    for i in range(n):
        off = (i - (n - 1) / 2) * gap
        p = (pos[0] + (off if axis == 'x' else 0), pos[1] + (off if axis == 'y' else 0), pos[2] + (off if axis == 'z' else 0))
        bars.append(L.rbox(f'{name}{i}', (w[0], w[1], h), mat or M['navyDeep'], pos=p, r=min(w[0], w[1], h) * 0.45, seg=2, parent=parent))
    return L.join(bars, name)


def terminal_device(name, M, pos=(0, 0, 0), rot=(0, 0, 0), parent=None, scale=1.0, base=True, keys=True, lit_beacon=None):
    """The little retro terminal (entrance screen and the hero's commit station).
    Origin at the bottom centre; it faces -Y. Children:
      <name>_Screen  live screen (UV quad)   <name>_Beacon  status light   <name>_Dots  LED dots"""
    root = L.pivot(name, pos, parent, rot)
    s = scale
    z0 = 0.0
    if base:
        L.rslab(f'{name}_Base', 1.0 * s, 0.82 * s, 0.07 * s, 0.1 * s, M['metal'], pos=(0, 0, 0), edge=0.02 * s, parent=root)
        z0 = 0.07 * s
    # monitor housing (back) and keyboard deck (front)
    housing = L.rbox(f'{name}_Housing', (0.74 * s, 0.46 * s, 0.56 * s), M['navy'], pos=(0, 0.1 * s, z0 + 0.04 * s),
                     r=0.085 * s, seg=4, parent=root, origin='bottom')
    deck = L.rbox(f'{name}_Deck', (0.84 * s, 0.4 * s, 0.13 * s), M['navy'], pos=(0, -0.2 * s, z0),
                  r=0.05 * s, seg=4, parent=root, origin='bottom')
    foot = L.rbox(f'{name}_Foot', (0.8 * s, 0.7 * s, 0.05 * s), M['navyDeep'], pos=(0, -0.04 * s, z0),
                  r=0.02 * s, seg=2, parent=root, origin='bottom')
    body = L.join([housing, deck, foot], f'{name}_Body')
    L.set_parent(body, root)
    # bezel and screen on the housing front (y = 0.1 - 0.23 = -0.13)
    front = 0.1 * s - 0.23 * s
    bezel = L.rbox(f'{name}_Bezel', (0.6 * s, 0.03 * s, 0.38 * s), M['navyDeep'], pos=(0, front - 0.004 * s, z0 + 0.36 * s),
                   r=0.05 * s, seg=4, parent=root)
    glass = L.rbox(f'{name}_Glass', (0.53 * s, 0.02 * s, 0.31 * s), M['screen'], pos=(0, front - 0.014 * s, z0 + 0.36 * s),
                   r=0.035 * s, seg=3, parent=root)
    L.join([bezel], f'{name}_Bezel')
    glass.name = f'{name}_Glass'
    uv_plane(f'{name}_Screen', 0.5 * s, 0.28 * s, L.material('TerminalScreen', '#13232E', rough=0.3, emission='#13232E', strength=0.0),
             pos=(0, front - 0.0255 * s, z0 + 0.36 * s), parent=root)
    # side vents (+X side)
    v = vent(f'{name}_Vents', M, 4, (0.37 * s + 0.004 * s, 0.1 * s, z0 + 0.34 * s), (0.012 * s, 0.022 * s), 0.17 * s, 0.045 * s,
             parent=root, axis='y')
    L.set_parent(v, root)
    if keys:
        kp = []
        deck_top = z0 + 0.13 * s
        rows = [(-0.27, 8), (-0.19, 8), (-0.11, 7)]
        for ry, n in rows:
            for i in range(n):
                x = (i - (n - 1) / 2) * 0.068 * s - 0.03 * s
                kp.append(L.rbox(f'{name}_k{len(kp)}', (0.056 * s, 0.056 * s, 0.03 * s), M['key'],
                                 pos=(x, ry * s, deck_top + 0.008 * s), r=0.012 * s, seg=2, parent=root))
        kp.append(L.rbox(f'{name}_space', (0.3 * s, 0.05 * s, 0.03 * s), M['key'], pos=(-0.05 * s, -0.34 * s, deck_top + 0.006 * s),
                         r=0.012 * s, seg=2, parent=root))
        keys_obj = L.join(kp, f'{name}_Keys')
        L.set_parent(keys_obj, root)
        dots = []
        for i in range(3):
            dots.append(L.sphere(f'{name}_d{i}', 0.014 * s, led(f'{name}_Dots'), pos=((0.27 + i * 0.045) * s, -0.07 * s, deck_top + 0.004 * s),
                                 parent=root, scale=(1, 1, 0.6), subdiv=2))
        d = L.join(dots, f'{name}_Dots')
        L.set_parent(d, root)
    beacon(f'{name}_Beacon', (0.24 * s, 0.16 * s, z0 + 0.6 * s), M, parent=root, r=0.05 * s, h=0.04 * s, lit=lit_beacon)
    return root
