"""Smaller assets: the entrance terminal, the About vignette and the 3D icons.

    blender -b --factory-startup -P blender/rbd/assets.py -- terminal [--export path] [--render path]
    blender -b --factory-startup -P blender/rbd/assets.py -- about    [--export path] [--render path]
    blender -b --factory-startup -P blender/rbd/assets.py -- icons    --out public/media/icons [--only srank,...]

Icons use generic shapes only (no third-party logos): a certificate and padlock, a traffic
dashboard, a small home lab, a note card with a sparkle and a bell, mountains, a toolbox,
building blocks and books with a lamp.
Each icon's soft ground shadow is faded out before the image border (fade.py).
"""

import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bmesh  # noqa: E402
import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import lib as L  # noqa: E402
import parts as P  # noqa: E402
from engineer import build_engineer  # noqa: E402
from fade import fade_edges  # noqa: E402
from mats import all_materials, lit_led  # noqa: E402


# ----------------------------------------------------------------------------- shared shapes

def _cloud_outline_points(w, n=160):
    """Outline of a cloud (three bumps on a rounded base) as the boundary of a union of shapes."""
    circles = [(-0.25 * w, 0.34 * w, 0.25 * w), (0.04 * w, 0.47 * w, 0.32 * w), (0.29 * w, 0.31 * w, 0.21 * w)]
    bx0, bx1, bz0, bz1, br = -0.45 * w, 0.45 * w, 0.0, 0.28 * w, 0.13 * w

    def in_rect(x, z, eps):
        cx = min(max(x, bx0 + br), bx1 - br)
        cz = min(max(z, bz0 + br), bz1 - br)
        return (x - cx) ** 2 + (z - cz) ** 2 < (br - eps) ** 2

    def inside(x, z, skip, eps=1e-4):
        for k, (cx, cz, r) in enumerate(circles):
            if k != skip and (x - cx) ** 2 + (z - cz) ** 2 < (r - eps) ** 2:
                return True
        return skip != 'rect' and in_rect(x, z, eps)

    pts = []
    for k, (cx, cz, r) in enumerate(circles):
        for i in range(n):
            a = TAU * i / n
            x, z = cx + r * math.cos(a), cz + r * math.sin(a)
            if not inside(x, z, k):
                pts.append((x, z))
    # rounded-rectangle outline
    for i in range(n * 2):
        a = TAU * i / (n * 2)
        dx, dz = math.cos(a), math.sin(a)
        cx = bx1 - br if dx > 0 else bx0 + br
        cz = bz1 - br if dz > 0 else bz0 + br
        x, z = cx + br * dx, cz + br * dz
        pts.append((x, z))
    for i in range(n):
        t = i / n
        pts += [(bx0 + br + t * (bx1 - bx0 - 2 * br), bz0), (bx0 + br + t * (bx1 - bx0 - 2 * br), bz1),
                (bx0, bz0 + br + t * (bz1 - bz0 - 2 * br)), (bx1, bz0 + br + t * (bz1 - bz0 - 2 * br))]
    pts = [(x, z) for (x, z) in pts if not inside(x, z, 'rect') or False]
    pts = [(x, z) for (x, z) in pts if not any((x - cx) ** 2 + (z - cz) ** 2 < (r - 1e-4) ** 2 for cx, cz, r in circles) or z <= bz0 + 1e-6]
    cxm, czm = 0.0, 0.22 * w
    pts.sort(key=lambda p: math.atan2(p[1] - czm, p[0] - cxm))
    out = []
    for p in pts:
        if not out or (p[0] - out[-1][0]) ** 2 + (p[1] - out[-1][1]) ** 2 > (0.006 * w) ** 2:
            out.append(p)
    return out


TAU = math.pi * 2


def cloud_badge(name, w, mat, pos=(0, 0, 0), rot=(0, 0, 0), parent=None, depth=0.012):
    """A flat cloud glyph: one clean outline polygon extruded along -Y, edges softened."""
    pts = _cloud_outline_points(w)
    bm = bmesh.new()
    verts = [bm.verts.new((x, 0.0, z)) for x, z in pts]
    face = bm.faces.new(verts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=Vector((0, -depth, 0)), verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = L.mesh_object(name, bm, mat)
    L.bevel(obj, depth * 0.35, 2, angle=60)
    L.finalize(obj)
    L.place(obj, pos, rot, parent)
    return obj


def cloud_outline(name, w, outer, inner=None, pos=(0, 0, 0), rot=(0, 0, 0), parent=None):
    """The cloud icon: a filled cloud glyph standing on a face (facing -Y)."""
    holder = L.pivot(name, pos, parent, rot)
    a = cloud_badge(f'{name}_Glyph', w, outer, depth=0.014)
    L.place(a, (0, 0, 0), (0, 0, 0), holder)
    return holder


def metaball_cloud(name, M, pos, scale=1.0, parent=None):
    mb = bpy.data.metaballs.new(name + 'Balls')
    mb.resolution = 0.04 * scale
    mb.render_resolution = 0.04 * scale
    mb.threshold = 0.6
    for (x, y, z), r in [((0, 0, 0.04), 0.36), ((-0.32, 0.02, -0.06), 0.27), ((0.33, -0.02, -0.05), 0.29), ((0.12, 0.08, 0.16), 0.3),
                         ((-0.14, -0.06, 0.13), 0.26), ((-0.52, 0.0, -0.12), 0.18), ((0.56, 0.02, -0.12), 0.19), ((0.0, 0.1, -0.1), 0.3)]:
        e = mb.elements.new()
        e.co = (x * scale, y * scale, z * scale)
        e.radius = r * scale
    obj = bpy.data.objects.new(name + 'Balls', mb)
    L._link(obj)
    L.place(obj, pos, (0, 0, 0), parent)
    mesh = L.to_mesh(obj, M['cloud'])
    mesh.name = name
    for v in mesh.data.vertices:
        if v.co.z < -0.16 * scale:
            v.co.z = -0.16 * scale + (v.co.z + 0.16 * scale) * 0.25
    dec = mesh.modifiers.new('Decimate', 'DECIMATE')
    dec.ratio = 0.4
    L.finalize(mesh, weighted=False)
    return mesh


def base_slab(M, w, d, name='IconBase', mat=None):
    return L.rslab(name, w, d, 0.06, 0.07, mat or M['shellLight'], pos=(0, 0, 0), edge=0.02)


# ----------------------------------------------------------------------------- terminal + about

def build_terminal():
    L.reset_scene()
    M = all_materials()
    with L.into('Terminal'):
        P.terminal_device('Terminal', M, pos=(0, 0, 0), scale=1.0, base=True)
    return M


def build_about():
    L.reset_scene()
    M = all_materials()
    with L.into('About'):
        build_engineer(M, pos=(-0.46, 0.05, 0), yaw=24, name='Engineer', look=(0, 4))
        dev = L.pivot('CloudDevice', (0.62, 0.15, 0))
        L.rslab('CloudDevice_Base', 0.62, 0.52, 0.05, 0.08, M['steel'], pos=(0, 0, 0), edge=0.015, parent=dev)
        L.rbox('CloudDevice_Body', (0.54, 0.44, 0.34), M['shellLight'], pos=(0, 0, 0.05), r=0.07, seg=4, parent=dev, origin='bottom')
        L.rbox('CloudDevice_Band', (0.555, 0.455, 0.05), M['shell'], pos=(0, 0, 0.12), r=0.02, seg=2, parent=dev, origin='bottom')
        cloud_outline('CloudDevice_Icon', 0.3, M['navy'], M['shellLight'], pos=(0, -0.226, 0.15), parent=dev)
        P.beacon('StatusLED_About', (0.0, 0.05, 0.39), M, parent=dev, r=0.05, h=0.04)
        metaball_cloud('Cloud', M, (0.5, 0.26, 1.08), scale=0.6)
        L.tube('Cloud_Link', [(0.62, 0.2, 0.45), (0.63, 0.22, 0.62), (0.58, 0.25, 0.82), (0.52, 0.26, 1.0)], 0.028,
               L.material('PipeGlass', L.mix_hex(L.T['sky'], L.T['steel'], 0.25), rough=0.25, spec=0.6, alpha=0.85, emission=L.T['sky'], strength=0.5))
    return M


# ----------------------------------------------------------------------------- icons

def icon_srank(M):
    base_slab(M, 1.3, 0.8)
    cert = L.pivot('Cert', (0.12, 0.12, 0.06), rot=(-8, 0, 0))
    L.rbox('Cert_Card', (0.5, 0.03, 0.64), M['label'], pos=(0, 0, 0.32), r=0.03, seg=3, parent=cert)
    L.rbox('Cert_Back', (0.5, 0.03, 0.64), M['shell'], pos=(0.07, 0.06, 0.34), r=0.03, seg=3, parent=cert)
    L.text('Cert_TLS', 'TLS', 0.12, M['glyph'], pos=(-0.08, -0.02, 0.54), rot=(90, 0, 0), extrude=0.004, bold=0.003, parent=cert)
    for i, w in enumerate((0.34, 0.3, 0.34, 0.22)):
        L.rbox(f'Cert_line{i}', (w, 0.012, 0.022), M['silverText'] if 'silverText' in M else M['steel'], pos=(-0.04 - (0.34 - w) / 2, -0.02, 0.42 - i * 0.06), r=0.008, seg=1, parent=cert)
    lock = L.pivot('Lock', (-0.26, -0.12, 0.06))
    L.rbox('Lock_Body', (0.34, 0.2, 0.3), M['navy'], pos=(0, 0, 0), r=0.06, seg=4, parent=lock, origin='bottom')
    L.torus('Lock_Shackle', 0.1, 0.03, M['metal'], pos=(0, 0, 0.36), rot=(90, 0, 0), arc=math.pi, seg=24, parent=lock)
    for x in (-0.1, 0.1):
        L.cyl(f'Lock_leg{x}', 0.03, 0.08, M['metal'], pos=(x, 0, 0.32), parent=lock, seg=20, bev=0.0)
    L.cyl('Lock_Hole', 0.035, 0.02, M['shellLight'], pos=(0, -0.1, 0.17), rot=(90, 0, 0), parent=lock, seg=24, bev=0.004)
    L.rbox('Lock_Slot', (0.025, 0.02, 0.07), M['shellLight'], pos=(0, -0.1, 0.12), r=0.008, seg=1, parent=lock)
    tree = L.pivot('Tree', (0.42, -0.22, 0.06))
    L.rbox('Tree_Root', (0.11, 0.11, 0.08), M['navy'], pos=(0, 0, 0.2), r=0.02, parent=tree, origin='bottom')
    for x in (-0.15, 0.0, 0.15):
        L.rbox(f'Tree_leaf{x}', (0.1, 0.1, 0.08), M['navy'], pos=(x, 0, 0.0), r=0.02, parent=tree, origin='bottom')
        L.rbox(f'Tree_v{x}', (0.018, 0.018, 0.06), M['steel'], pos=(x, 0, 0.08), r=0.006, seg=1, parent=tree, origin='bottom')
    L.rbox('Tree_h', (0.32, 0.018, 0.018), M['steel'], pos=(0, 0, 0.145), r=0.006, seg=1, parent=tree)
    L.rbox('Tree_up', (0.018, 0.018, 0.06), M['steel'], pos=(0, 0, 0.145), r=0.006, seg=1, parent=tree, origin='bottom')


def icon_haproxy(M):
    base_slab(M, 1.3, 0.8)
    mon = L.pivot('Monitor', (-0.1, 0.1, 0.06), rot=(-6, 0, 0))
    L.rbox('Monitor_Frame', (0.82, 0.07, 0.56), M['navy'], pos=(0, 0, 0.34), r=0.05, seg=4, parent=mon)
    L.rbox('Monitor_Screen', (0.72, 0.02, 0.46), M['screen'], pos=(0, -0.03, 0.34), r=0.03, seg=3, parent=mon)
    L.rbox('Monitor_Foot', (0.3, 0.2, 0.03), M['navyDeep'], pos=(0, 0.03, 0.0), r=0.012, parent=mon, origin='bottom')
    L.rbox('Monitor_Neck', (0.08, 0.05, 0.08), M['navyDeep'], pos=(0, 0.04, 0.02), r=0.012, parent=mon, origin='bottom')
    glow = lit_led('IconGlow', '#CFE6F3', 3.0)
    L.text('Monitor_Label', 'req/s', 0.07, M['label'], pos=(-0.31, -0.045, 0.51), rot=(90, 0, 0), extrude=0.002, bold=0.0, parent=mon, align='LEFT')
    pts = [(-0.3, 0.3), (-0.18, 0.36), (-0.06, 0.33), (0.05, 0.42), (0.16, 0.38), (0.28, 0.47)]
    for i in range(len(pts) - 1):
        P.bar(f'Monitor_line{i}', pts[i], pts[i + 1], 0.018, 0.01, glow, parent=mon)
    for c in mon.children:
        if c.name.startswith('Monitor_line'):
            c.location.y -= 0.045
    for i, h in enumerate((0.08, 0.12, 0.1, 0.16, 0.13)):
        L.rbox(f'Monitor_bar{i}', (0.05, 0.01, h), glow, pos=(-0.28 + i * 0.075, -0.045, 0.14 + h / 2), r=0.008, seg=1, parent=mon)
    box = L.pivot('Balancer', (0.38, -0.22, 0.06))
    L.rbox('Balancer_Body', (0.3, 0.26, 0.24), M['navy'], pos=(0, 0, 0), r=0.05, seg=4, parent=box, origin='bottom')
    nodes = [(0, 0.17), (-0.07, 0.07), (0.07, 0.07)]
    for i, (x, z) in enumerate(nodes):
        L.sphere(f'Balancer_n{i}', 0.022, M['label'], pos=(x, -0.135, z), parent=box, subdiv=2)
    for i in (1, 2):
        P.bar(f'Balancer_e{i}', nodes[0], nodes[i], 0.012, 0.008, M['label'], parent=box)
    for c in box.children:
        if c.name.startswith('Balancer_e'):
            c.location.y -= 0.135


def icon_homelab(M):
    base_slab(M, 1.3, 0.8)
    house = L.pivot('House', (-0.08, 0.08, 0.06))
    L.rbox('House_Walls', (0.62, 0.48, 0.42), M['shellLight'], pos=(0, 0, 0), r=0.035, seg=3, parent=house, origin='bottom')
    eave_z, ridge_z, half = 0.42, 0.68, 0.24
    run = half + 0.08
    theta = math.degrees(math.atan2(ridge_z - eave_z, half))
    slope = math.hypot(run, (ridge_z - eave_z) * run / half)
    for side in (-1, 1):
        cy = side * run / 2
        cz = ridge_z - (ridge_z - eave_z) * (run / 2) / half + 0.03
        L.rbox(f'House_roof{side}', (0.74, slope, 0.06), M['navy'], pos=(0, cy, cz), rot=(-side * theta, 0, 0), r=0.02, seg=2, parent=house)
    L.rbox('House_ridge', (0.76, 0.07, 0.05), M['navyDeep'], pos=(0, 0, ridge_z + 0.045), r=0.02, parent=house)
    bm = bmesh.new()
    tri = [(-half, eave_z), (half, eave_z), (0, ridge_z)]
    for x in (-0.3, 0.3):
        pass
    verts = [bm.verts.new((x, y, z)) for x in (-0.3, 0.3) for (y, z) in tri]
    bm.faces.new([verts[0], verts[1], verts[2]])
    bm.faces.new([verts[5], verts[4], verts[3]])
    for i in range(3):
        j = (i + 1) % 3
        bm.faces.new([verts[i], verts[3 + i], verts[3 + j], verts[j]])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    L.mesh_object('House_Gables', bm, M['shellLight'], pos=(0, 0, 0), parent=house)
    L.rbox('House_Chimney', (0.08, 0.08, 0.16), M['shell'], pos=(0.2, 0.1, 0.66), r=0.015, parent=house)
    L.rbox('House_Door', (0.3, 0.03, 0.3), M['navyDeep'], pos=(0.0, -0.245, 0.03), r=0.02, seg=2, parent=house, origin='bottom')
    led = lit_led('HomelabLED', '#CFE6F3', 4.0)
    for i in range(3):
        z = 0.08 + i * 0.085
        L.rbox(f'House_drive{i}', (0.24, 0.02, 0.06), M['navySoft'], pos=(0, -0.262, z), r=0.012, seg=1, parent=house, origin='bottom')
        L.rbox(f'House_led{i}', (0.03, 0.01, 0.018), led, pos=(-0.08, -0.274, z + 0.03), r=0.004, seg=1, parent=house)
        L.rbox(f'House_led{i}b', (0.03, 0.01, 0.018), led, pos=(-0.035, -0.274, z + 0.03), r=0.004, seg=1, parent=house)
    router = L.pivot('Router', (0.42, 0.02, 0.06))
    L.rbox('Router_Body', (0.26, 0.18, 0.07), M['navy'], pos=(0, 0, 0), r=0.025, seg=3, parent=router, origin='bottom')
    for x in (-0.08, 0.08):
        L.cyl(f'Router_ant{x}', 0.012, 0.22, M['navyDeep'], pos=(x, 0.06, 0.07), parent=router, seg=16, bev=0.004, origin='bottom')
    for i in range(3):
        L.sphere(f'Router_led{i}', 0.01, led, pos=(-0.05 + i * 0.05, -0.092, 0.04), parent=router, subdiv=1)
    P.container('Box', M, pos=(-0.42, -0.22, 0.06), size=(0.3, 0.18, 0.18), rot=(0, 0, 12), tag=False)


def icon_journey(M):
    base_slab(M, 1.2, 0.8, mat=M['shellLight'])
    snow = M['label']
    peaks = [((-0.18, 0.08), 0.32, 0.62, M['navySoft']), ((0.2, 0.12), 0.28, 0.48, M['steel']), ((-0.44, 0.0), 0.2, 0.32, M['steel'])]
    for i, ((x, y), r, h, mat) in enumerate(peaks):
        L.cyl(f'Peak{i}', r, h, mat, pos=(x, y, 0.06), r2=0.0, seg=5, bev=0.01, origin='bottom', rot=(0, 0, 18 + i * 20))
        L.cyl(f'Snow{i}', r * 0.36, h * 0.36, snow, pos=(x, y, 0.06 + h * 0.645), r2=0.0, seg=5, bev=0.005, origin='bottom', rot=(0, 0, 18 + i * 20))
    flag = L.pivot('Flag', (-0.18, 0.08, 0.06 + 0.62))
    L.cyl('Flag_Pole', 0.008, 0.28, M['navyDeep'], pos=(0, 0, 0), parent=flag, seg=12, bev=0.002, origin='bottom')
    L.rbox('Flag_Cloth', (0.14, 0.012, 0.09), M['navy'], pos=(0.075, 0, 0.22), r=0.006, seg=1, parent=flag)


def icon_toolkit(M):
    base_slab(M, 1.1, 0.7, mat=M['shellLight'])
    box = L.pivot('Toolbox', (0, 0, 0.06))
    L.rbox('Toolbox_Body', (0.66, 0.36, 0.3), M['navySoft'], pos=(0, 0, 0), r=0.05, seg=4, parent=box, origin='bottom')
    L.rbox('Toolbox_Lid', (0.68, 0.38, 0.1), M['navySoft'], pos=(0, 0, 0.3), r=0.04, seg=4, parent=box, origin='bottom')
    L.rbox('Toolbox_Seam', (0.69, 0.385, 0.012), M['navyDeep'], pos=(0, 0, 0.3), r=0.004, seg=1, parent=box)
    L.torus('Toolbox_Handle', 0.13, 0.028, M['navyDeep'], pos=(0, 0, 0.42), rot=(90, 0, 0), arc=math.pi, seg=24, parent=box)
    for x in (-0.13, 0.13):
        L.rbox(f'Toolbox_bracket{x}', (0.07, 0.07, 0.05), M['navyDeep'], pos=(x, 0, 0.4), r=0.015, parent=box, origin='bottom')
    L.rbox('Toolbox_Clasp', (0.12, 0.03, 0.07), M['shellLight'], pos=(0, -0.195, 0.31), r=0.015, seg=2, parent=box)
    L.text('Toolbox_Code', '</>', 0.15, M['label'], pos=(0, -0.186, 0.15), rot=(90, 0, 0), extrude=0.005, bold=0.0015, parent=box, spacing=1.15)


def _gear(name, r, mat, pos, rot, parent):
    holder = L.pivot(name, pos, parent, rot)
    parts = [L.cyl(f'{name}_disc', r * 0.78, 0.02, mat, pos=(0, 0, 0), rot=(90, 0, 0), seg=32, bev=0.004, parent=holder)]
    for i in range(8):
        a = i * 45
        x, z = math.cos(math.radians(a)) * r * 0.85, math.sin(math.radians(a)) * r * 0.85
        parts.append(L.rbox(f'{name}_t{i}', (r * 0.32, 0.02, r * 0.3), mat, pos=(x, 0, z), rot=(0, -a, 0), r=0.004, seg=1, parent=holder))
    L.join(parts, f'{name}_Mesh')
    return holder


def icon_build(M):
    base_slab(M, 1.1, 0.75, mat=M['shellLight'])
    s = 0.27
    cubes = [((-0.15, 0.05, 0.06), 0), ((0.15, 0.05, 0.06), 0), ((0.0, 0.05, 0.06 + s), 8)]
    glyphs = ['gear', 'code', 'cloud']
    for i, ((x, y, z), yaw) in enumerate(cubes):
        c = L.pivot(f'Block{i}', (x, y, z), rot=(0, 0, yaw))
        L.rbox(f'Block{i}_Body', (s, s, s), M['shellLight'], pos=(0, 0, 0), r=0.035, seg=4, parent=c, origin='bottom')
        face = (0, -s / 2 - 0.006, s / 2)
        if glyphs[i] == 'gear':
            _gear(f'Block{i}_Gear', 0.085, M['navy'], face, (0, 0, 0), c)
            L.cyl(f'Block{i}_hub', 0.028, 0.026, M['shellLight'], pos=(0, -s / 2 - 0.012, s / 2), rot=(90, 0, 0), parent=c, seg=24, bev=0.003)
        elif glyphs[i] == 'code':
            L.text(f'Block{i}_Code', '</>', 0.11, M['navy'], pos=face, rot=(90, 0, 0), extrude=0.004, bold=0.0012, parent=c, spacing=1.15)
        else:
            cloud_outline(f'Block{i}_Cloud', 0.16, M['navy'], M['shellLight'], pos=(0, -s / 2 - 0.004, s / 2 - 0.05), parent=c)


def icon_learning(M):
    base_slab(M, 1.0, 0.7, mat=M['shellLight'])
    books = [(0.0, 0.06, M['navy'], 0.6), (0.02, 0.06 + 0.1, M['steel'], 0.56), (-0.01, 0.06 + 0.2, M['navySoft'], 0.52)]
    for i, (dx, z, mat, w) in enumerate(books):
        b = L.pivot(f'Book{i}', (dx, 0.0, z), rot=(0, 0, (i - 1) * 4))
        L.rbox(f'Book{i}_Cover', (w, 0.36, 0.1), mat, pos=(0, 0, 0), r=0.02, seg=3, parent=b, origin='bottom')
        L.rbox(f'Book{i}_Pages', (w - 0.03, 0.34, 0.078), M['label'], pos=(0.02, -0.012, 0.011), r=0.01, seg=2, parent=b, origin='bottom')
    L.rbox('Book_Ribbon', (0.04, 0.01, 0.12), M['navy'], pos=(0.12, -0.19, 0.24), r=0.004, seg=1)
    lamp = L.pivot('Lamp', (0.0, 0.0, 0.36))
    L.cyl('Lamp_Base', 0.06, 0.06, M['metal'], pos=(0, 0, 0), parent=lamp, seg=28, bev=0.008, origin='bottom')
    for i in range(3):
        L.torus(f'Lamp_ring{i}', 0.062, 0.006, M['metalDark'], pos=(0, 0, 0.012 + i * 0.016), parent=lamp, seg=28, tube_seg=8)
    bulb = lit_led('Bulb', '#F4F7F2', 6.0)
    L.sphere('Lamp_Bulb', 0.11, bulb, pos=(0, 0, 0.16), parent=lamp, subdiv=4)
    L.cyl('Lamp_Neck', 0.065, 0.05, bulb, pos=(0, 0, 0.065), r2=0.05, parent=lamp, seg=28, bev=0.0, origin='bottom')
    for i, a in enumerate((-60, -30, 0, 30, 60)):
        ar = math.radians(a + 90)
        x, z = math.cos(ar) * 0.19, math.sin(ar) * 0.19 + 0.16
        L.rbox(f'Lamp_ray{i}', (0.018, 0.018, 0.07), M['steel'], pos=(x, 0, z), rot=(0, -a, 0), r=0.008, seg=1, parent=lamp)


def _sparkle_points(R, pinch=0.15, steps=10):
    """Outline of a four-point sparkle, as in Memento's app icon: tips on the axes, sides curving in."""
    tips = [(0.0, R), (R, 0.0), (0.0, -R), (-R, 0.0)]
    pts = []
    for i in range(4):
        (x0, z0), (x1, z1) = tips[i], tips[(i + 1) % 4]
        cx, cz = (x0 + x1) * pinch, (z0 + z1) * pinch  # the control point, pulled toward the centre
        for s in range(steps):
            t = s / steps
            a, b, c = (1 - t) ** 2, 2 * (1 - t) * t, t * t
            pts.append((a * x0 + b * cx + c * x1, a * z0 + b * cz + c * z1))
    return pts


def sparkle(name, R, mat, pos=(0, 0, 0), rot=(0, 0, 0), parent=None, depth=0.04):
    """A four-point sparkle standing in XZ, extruded along -Y, edges softened."""
    bm = bmesh.new()
    verts = [bm.verts.new((x, 0.0, z)) for x, z in _sparkle_points(R)]
    face = bm.faces.new(verts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    moved = [v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=Vector((0, -depth, 0)), verts=moved)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = L.mesh_object(name, bm, mat)
    L.bevel(obj, depth * 0.3, 2, angle=60)
    L.finalize(obj)
    L.place(obj, pos, rot, parent)
    return obj


def bell(name, M, pos, parent=None):
    """A notification bell: a lathed body on a clapper ball, with a loop on top."""
    holder = L.pivot(name, pos, parent)
    lift = 0.035
    prof = [(0.0, 0.0), (0.15, 0.0), (0.158, 0.012), (0.152, 0.03), (0.13, 0.058), (0.114, 0.1),
            (0.106, 0.15), (0.099, 0.2), (0.086, 0.24), (0.062, 0.268), (0.032, 0.283), (0.0, 0.287)]
    bm = bmesh.new()
    vs = [bm.verts.new((r, 0.0, z)) for r, z in prof]
    es = [bm.edges.new((vs[i], vs[i + 1])) for i in range(len(vs) - 1)]
    bmesh.ops.spin(bm, geom=vs + es, cent=(0, 0, 0), axis=(0, 0, 1), angle=math.tau, steps=48, use_merge=True)
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-6)
    bmesh.ops.dissolve_degenerate(bm, dist=1e-6, edges=bm.edges)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    body = L.mesh_object(f'{name}_Body', bm, M['navy'], pos=(0, 0, lift), parent=holder)
    L.finalize(body, weighted=False)
    L.sphere(f'{name}_Clapper', lift, M['navyDeep'], pos=(0, 0, lift), parent=holder, subdiv=3)
    L.torus(f'{name}_Loop', 0.03, 0.011, M['navyDeep'], pos=(0, 0, lift + prof[-1][1] + 0.022), rot=(90, 0, 0),
            seg=28, tube_seg=8, parent=holder)
    return holder


def icon_memento(M):
    """Memento: a note card with three lines and the AI sparkle (after the app's own icon), and a bell."""
    base_slab(M, 1.3, 0.8)
    note = L.pivot('Note', (0.1, 0.12, 0.06), rot=(-8, 0, 0))
    L.rbox('Note_Card', (0.52, 0.03, 0.62), M['label'], pos=(0, 0, 0.31), r=0.04, seg=3, parent=note)
    L.rbox('Note_Back', (0.52, 0.03, 0.62), M['shell'], pos=(0.07, 0.06, 0.33), r=0.04, seg=3, parent=note)
    for i, (w, z) in enumerate(((0.31, 0.46), (0.24, 0.35), (0.17, 0.24))):
        L.rbox(f'Note_line{i}', (w, 0.02, 0.036), M['steel'], pos=(-0.153 + w / 2, -0.02, z), r=0.0095, seg=2, parent=note)
    sparkle('Note_Spark', 0.13, M['navySoft'], pos=(0.23, -0.07, 0.17), parent=note, depth=0.05)
    sparkle('Note_SparkSmall', 0.055, M['steel'], pos=(0.44, -0.03, 0.54), parent=note, depth=0.03)
    bell('Bell', M, (-0.36, -0.1, 0.06))


ICONS = {
    'srank': icon_srank, 'haproxy': icon_haproxy, 'homelab': icon_homelab, 'memento': icon_memento,
    'journey': icon_journey, 'toolkit': icon_toolkit, 'build': icon_build, 'learning': icon_learning,
}


# ----------------------------------------------------------------------------- render helpers

def studio(target, az, el, dist, lens, world_strength=0.9):
    L.gpu_cycles()
    L.world('#F2F3EE', world_strength)
    cam = L.camera('Cam', target, az, el, dist, lens=lens)
    bpy.context.scene.camera = cam
    L.area_light('Key', (-4.0, -5.0, 6.5), (0, 0, 0.4), 900, size=4.0)
    L.area_light('Fill', (5.0, -3.0, 3.0), (0, 0, 0.4), 260, size=5.0)
    L.area_light('Rim', (1.0, 5.0, 5.0), (0, 0, 0.5), 320, size=4.0)
    L.shadow_catcher(z=0.0)
    return cam


def fit(az, el, lens, aspect, margin=1.12):
    """Camera target and distance that frame every mesh."""
    bpy.context.view_layer.update()
    pts = []
    for o in bpy.data.objects:
        if o.type == 'MESH' and o.name != 'Ground':
            pts += [o.matrix_world @ Vector(c) for c in o.bound_box]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    center = (lo + hi) / 2
    radius = (hi - lo).length / 2
    fov = 2 * math.atan(18 / lens)  # horizontal, 36 mm sensor
    fov_v = 2 * math.atan(math.tan(fov / 2) / aspect)
    dist = radius * margin / math.tan(min(fov, fov_v) / 2)
    return tuple(center), dist


def export(path, keep=None):
    for o in list(bpy.data.objects):
        if o.type in {'CAMERA', 'LIGHT'} or o.name == 'Ground':
            bpy.data.objects.remove(o)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_yup=True, export_apply=True,
                              export_materials='EXPORT', export_vertex_color='NAME', export_vertex_color_name='AO',
                              export_cameras=False, export_lights=False, export_image_format='WEBP')
    print('exported', path, os.path.getsize(path) // 1024, 'KB')


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('what', choices=['terminal', 'about', 'icons'])
    p.add_argument('--export')
    p.add_argument('--render')
    p.add_argument('--out', default='public/media/icons')
    p.add_argument('--only')
    p.add_argument('--samples', type=int, default=96)
    p.add_argument('--res', default='720x540')
    a = p.parse_args(argv)
    w, h = (int(v) for v in a.res.split('x'))

    if a.what in ('terminal', 'about'):
        build_terminal() if a.what == 'terminal' else build_about()
        if a.render:
            az, el, lens = (16, 14, 85) if a.what == 'terminal' else (-8, 12, 85)
            target, dist = fit(az, el, lens, w / h, margin=1.05)
            studio(target, az, el, dist, lens)
            L.render(a.render, (w, h), a.samples, transparent=a.render.endswith('.webp'))
        if a.export:
            from ao import bake_scene
            moving = ['Terminal_Beacon'] if a.what == 'terminal' else ['Cloud', 'Engineer_Head', 'Engineer_ArmL', 'Engineer_ArmR']
            bake_scene(moving, samples=48, distance=0.12 if a.what == 'terminal' else 0.2)
            export(a.export)
        return

    names = a.only.split(',') if a.only else list(ICONS)
    os.makedirs(a.out, exist_ok=True)
    for name in names:
        L.reset_scene()
        M = all_materials()
        ICONS[name](M)
        az, el, lens = 24, 24, 85
        target, dist = fit(az, el, lens, w / h, margin=1.02)
        studio(target, az, el, dist, lens)
        out = os.path.join(a.out, f'{name}.webp')
        L.render(out, (w, h), a.samples, transparent=True)
        fade_edges(out)
        print('icon', out)


if __name__ == '__main__':
    main()
