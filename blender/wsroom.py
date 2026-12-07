"""The server-room shell: walls, floor, rug or carpet, wall details; lights, world and cameras.

Dimensions mirror src/experience/layout.ts. Two themes: warm (pastel daylight, the default)
and dark (charcoal room, glowing screens and racks, warm lamps).
"""

import math

import bpy
from mathutils import Vector

import wslib as L
import wsmat as M
import wsprops as W
import wstech as T
from wslib import DEG, WORLD

ROOM = dict(minX=-3.0, maxX=3.0, minZ=-2.6, maxZ=2.6, wallT=0.2, wallH=2.6, baseY=-0.4)
CARPET_Y = 0.008  # top of the carpet; floor cables lie on it


def floor():
    R = ROOM
    r = L.rng(42)
    rows = 12
    pitch = (R['maxZ'] - R['minZ']) / rows
    width = pitch - 0.016
    tones = ['walnut', 'walnutDark', '#94603c', '#835233', '#9a6642']
    mats = [M.wood(t, direction='Z', scale=3.2, variation=0.06, rough=0.55) for t in tones]
    with L.building('shell'):
        for row in range(rows):
            z = R['minZ'] + pitch * (row + 0.5)
            end = R['maxX'] + 0.04 + r.random() * 0.16
            x = R['minX']
            first = True
            k = 0
            while x < end - 0.05:
                length = (0.35 + r.random() * 1.3) if first else (1.15 + r.random() * 0.8)
                first = False
                if x + length > end - 0.25:
                    length = end - x
                zz = z + (0.03 + r.random() * 0.05 if row == rows - 1 else 0.0)
                L.box(f'plank_{row}_{k}', (length - 0.012, 0.1, width), r.choice(mats), WORLD,
                      (x + length / 2, -0.05 + (r.random() - 0.5) * 0.006, zz), r=0.016, segments=2)
                x += length
                k += 1
        L.box('subfloor', (R['maxX'] - R['minX'], 0.08, R['maxZ'] - R['minZ']), M.paint('#3a2618', 0.9), WORLD,
              ((R['minX'] + R['maxX']) / 2, -0.07, (R['minZ'] + R['maxZ']) / 2), r=0.01)
        L.box('plinth', (R['maxX'] - R['minX'] + R['wallT'] - 0.05, -0.1 - R['baseY'], R['maxZ'] - R['minZ'] + R['wallT'] - 0.05),
              M.steel('plinthDark', 0.6), WORLD,
              ((R['minX'] - R['wallT'] + R['maxX'] - 0.05) / 2, (R['baseY'] - 0.1) / 2, (R['minZ'] - R['wallT'] + R['maxZ'] - 0.05) / 2),
              r=0.03)
        if L.warm():
            # A soft lilac rug with rounded corners; the warm wood shows all around it.
            L.rounded_slab('carpet', 4.0, 3.3, CARPET_Y, 0.55, M.fabric('floorDark', rough=0.95, sheen=0.7, fuzz=0.3), WORLD,
                           (0.3, 0, 0.3))
            L.rounded_slab('carpet_border', 3.7, 3.0, CARPET_Y + 0.001, 0.45, M.fabric('#d9cbe6', rough=0.95, sheen=0.7, fuzz=0.3),
                           WORLD, (0.3, 0, 0.3))
        else:
            # Charcoal carpet tiles over the middle of the room, the way the reference floor reads.
            L.box('carpet', (4.6, CARPET_Y, 3.9), M.fabric('floorDark', rough=0.95, sheen=0.25, fuzz=0.25), WORLD,
                  (0.25, CARPET_Y / 2, 0.15), r=0.003, segments=1)


# The window over the main desk (warm theme): it spans z in [z0, z1] and y in [y0, y1] on the left wall.
WIN_L = dict(z0=-1.1, z1=0.4, y0=1.55, y1=2.32)


def left_window():
    R = ROOM
    z0, z1, y0, y1 = WIN_L['z0'], WIN_L['z1'], WIN_L['y0'], WIN_L['y1']
    x = R['minX'] - R['wallT'] / 2
    zc, yc, w, h = (z0 + z1) / 2, (y0 + y1) / 2, z1 - z0, y1 - y0
    fm = M.wood('woodLight', direction='Y', scale=6)
    fv = M.wood('woodLight', direction='Z', scale=6)
    wf = WORLD.at((x, yc, zc), math.pi / 2)  # local +Z faces into the room, local X runs along -Z
    view = L.plane_mesh('window_view', w, h, M.sky_window(), WORLD.at((x - 0.03, yc, zc), math.pi / 2))
    view.visible_shadow = False
    W.dynamic(view, 'window')
    bar = 0.07
    L.box('win_bottom', (w + 0.08, bar, R['wallT'] + 0.06), fm, wf, (0, -h / 2 + bar / 2, 0), r=0.02)
    L.box('win_top', (w + 0.08, bar, R['wallT'] + 0.06), fm, wf, (0, h / 2 - bar / 2, 0), r=0.02)
    L.box('win_left', (bar, h, R['wallT'] + 0.06), fv, wf, (-w / 2 + bar / 2, 0, 0), r=0.02)
    L.box('win_right', (bar, h, R['wallT'] + 0.06), fv, wf, (w / 2 - bar / 2, 0, 0), r=0.02)
    L.box('win_mullion', (0.045, h, 0.08), fv, wf, (0, 0, 0), r=0.015)
    L.box('win_transom', (w, 0.045, 0.08), fm, wf, (0, h * 0.12, 0), r=0.015)
    L.box('win_sill', (w + 0.3, 0.045, 0.16), fm, wf, (0, -h / 2 - 0.02, R['wallT'] / 2 + 0.05), r=0.02)
    rod = w + 1.0
    L.cylinder('curtain_rod', 0.02, rod, M.paint('metal', 0.4), WORLD, (R['minX'] + 0.12, y1 + 0.13, zc - rod / 2), (math.pi / 2, 0, 0), bev=0.004)
    for s in (-1, 1):
        L.sphere(f'rod_knob{s}', 0.04, M.paint('metal', 0.4), WORLD, (R['minX'] + 0.12, y1 + 0.13, zc + s * rod / 2))
        pz = (z1 + 0.2) if s > 0 else (z0 - 0.2)
        for dz in (-0.14, -0.04, 0.06, 0.16):
            L.torus(f'ring{s}{dz}', 0.032, 0.007, M.paint('metal', 0.4), WORLD, (R['minX'] + 0.12, y1 + 0.13, pz + dz))
        W.curtain(f'curtain{s}', WORLD.at((R['minX'] + 0.12, 0, pz), math.pi / 2), (0, y1 + 0.1, 0), 0.44, 1.2, folds=4)


def walls():
    R = ROOM
    H = R['wallH'] - R['baseY']
    wy = R['baseY'] + H / 2
    lx = R['minX'] - R['wallT'] / 2
    bz = R['minZ'] - R['wallT'] / 2
    cap = M.paint('wallCap', 0.55)
    with L.building('shell'):
        z_lo, z_hi = R['minZ'] - R['wallT'], R['maxZ']
        if L.warm():
            # The left wall is built around the window over the main desk.
            w = WIN_L
            for nm, za, zb, ya, yb in (('wall_left_a', z_lo, w['z0'], R['baseY'], R['wallH']),
                                       ('wall_left_b', w['z1'], z_hi, R['baseY'], R['wallH']),
                                       ('wall_left_low', w['z0'] - 0.01, w['z1'] + 0.01, R['baseY'], w['y0']),
                                       ('wall_left_high', w['z0'] - 0.01, w['z1'] + 0.01, w['y1'], R['wallH'])):
                L.box(nm, (R['wallT'], yb - ya, zb - za), M.plaster('slate'), WORLD, (lx, (ya + yb) / 2, (za + zb) / 2), r=0.01)
            left_window()
        else:
            L.box('wall_left', (R['wallT'], H, z_hi - z_lo), M.plaster('slate'), WORLD, (lx, wy, (z_lo + z_hi) / 2), r=0.015)
        L.box('wall_back', (R['maxX'] - (R['minX'] - R['wallT']), H, R['wallT']), M.plaster('slateDark'), WORLD,
              ((R['minX'] - R['wallT'] + R['maxX']) / 2, wy, bz), r=0.015)
        if L.warm():
            # Chunky wood beams on top of both walls, like the approved reference.
            L.box('cap_left', (R['wallT'] + 0.14, 0.16, R['maxZ'] - R['minZ'] + R['wallT'] + 0.1),
                  M.wood('wood', direction='X', scale=4, variation=0.03), WORLD,
                  (lx + 0.02, R['wallH'] + 0.08, (R['minZ'] - R['wallT'] + R['maxZ']) / 2 + 0.03), r=0.03)
            L.box('cap_back', (R['maxX'] - (R['minX'] - R['wallT']) + 0.1, 0.16, R['wallT'] + 0.14),
                  M.wood('wood', direction='Z', scale=4, variation=0.03), WORLD,
                  ((R['minX'] - R['wallT'] + R['maxX']) / 2 + 0.03, R['wallH'] + 0.08, bz + 0.02), r=0.03)
        else:
            # Thin light caps on the cut edges, as in the reference.
            L.box('cap_left', (R['wallT'] + 0.02, 0.04, R['maxZ'] - R['minZ'] + R['wallT'] + 0.02), cap, WORLD,
                  (lx, R['wallH'] + 0.02, (R['minZ'] - R['wallT'] + R['maxZ']) / 2), r=0.012)
            L.box('cap_back', (R['maxX'] - (R['minX'] - R['wallT']) + 0.02, 0.04, R['wallT'] + 0.02), cap, WORLD,
                  ((R['minX'] - R['wallT'] + R['maxX']) / 2, R['wallH'] + 0.02, bz), r=0.012)
        L.box('cap_left_front', (R['wallT'] + 0.02, H, 0.02), cap, WORLD, (lx, wy, R['maxZ'] + 0.0), r=0.006)
        L.box('cap_back_end', (0.02, H, R['wallT'] + 0.02), cap, WORLD, (R['maxX'] + 0.0, wy, bz), r=0.006)
        L.box('skirt_left', (0.025, 0.08, R['maxZ'] - R['minZ']), M.steel('charcoal', 0.6), WORLD,
              (R['minX'] + 0.0125, 0.04, (R['minZ'] + R['maxZ']) / 2), r=0.008)
        L.box('skirt_back', (R['maxX'] - R['minX'], 0.08, 0.025), M.steel('charcoal', 0.6), WORLD,
              ((R['minX'] + R['maxX']) / 2, 0.04, R['minZ'] + 0.0125), r=0.008)


def wall_details():
    R = ROOM
    left = WORLD.at((R['minX'] + 0.006, 0, 0), math.pi / 2)  # local x runs toward -Z along the left wall
    back = WORLD.at((0, 0, R['minZ'] + 0.006))
    with L.building('shell'):
        # Outlets and switches on both walls.
        for i, (z, y, k) in enumerate([(0.9, 0.32, 'outlet'), (-0.2, 1.08, 'outlet'), (0.5, 1.08, 'switch'), (1.6, 0.32, 'outlet'),
                                       (-1.3, 1.25, 'switch')]):
            T.wall_plate(f'plate_l{i}', left, (-z, y, 0.0), k)
        for i, (x, y, k) in enumerate([(-1.0, 0.32, 'outlet'), (0.35, 0.32, 'outlet'), (1.5, 1.12, 'outlet'), (2.5, 1.12, 'switch')]):
            T.wall_plate(f'plate_b{i}', back, (x, y, 0.0), k)
        # Air conditioner high on the back wall, a network diagram board behind the racks.
        T.ac_unit('aircon', back, (2.05, 2.25, 0.1))
        T.network_poster('net_board', back, (0.2, 1.72, 0.01), 1.1, 0.62)
        # A low cabinet behind the racks with a plant and boxes on it.
        lc = back.at((0.2, 0, 0.26))
        L.box('low_cab', (1.3, 0.55, 0.5), M.steel('iron', 0.5), lc, (0, 0.275, 0), r=0.02)
        for i in range(2):
            L.box(f'low_cab_door{i}', (0.62, 0.48, 0.02), M.steel('gunmetal', 0.5), lc, (-0.32 + i * 0.64, 0.28, 0.255), r=0.01)
            L.box(f'low_cab_pull{i}', (0.1, 0.02, 0.02), M.paint('orange', 0.45), lc, (-0.08 + i * 0.16, 0.42, 0.272), r=0.006)
        W.plant('low_cab_plant', lc, (0.45, 0.55, 0.05), 'leafy', seed=33, scale=1.1, pot_color='#d9d6cf')
        T.storage_box('low_cab_box', lc, (-0.35, 0.55, 0.02), (0.34, 0.16, 0.26))
        W.vine('low_cab_vine', lc, [(0.52, 0.72, 0.18), (0.58, 0.55, 0.26), (0.55, 0.3, 0.28), (0.6, 0.1, 0.3)], seed=29)
        # Vines from the top of the walls.
        W.vine('vine_left', WORLD, [(R['minX'] + 0.12, 2.52, 2.35), (R['minX'] + 0.16, 2.2, 2.42), (R['minX'] + 0.13, 1.85, 2.34),
                                    (R['minX'] + 0.18, 1.55, 2.4)], seed=21, facing=math.pi / 2)
        W.vine('vine_back', WORLD, [(2.75, 2.52, R['minZ'] + 0.12), (2.8, 2.15, R['minZ'] + 0.18), (2.73, 1.8, R['minZ'] + 0.14)], seed=8)
        # Floor plant by the monitoring desk.
        W.plant('snake', WORLD, (2.72, 0, -1.55), 'snake', seed=12, pot_color='#dcdad4', scale=1.15)


def build():
    floor()
    walls()
    wall_details()


# ----------------------------------------------------------------------------- lights, world, camera


def area_light(name, pos, target, size, energy, color, size_y=None):
    light = bpy.data.lights.new(name, 'AREA')
    light.shape = 'RECTANGLE'
    light.size = size
    light.size_y = size_y or size
    light.energy = energy
    light.color = color
    obj = bpy.data.objects.new(name, light)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = pos
    obj.rotation_euler = L.look_rotation(Vector(target) - Vector(pos))
    return obj


def lights(key=420.0, fill=110.0, window_energy=650.0):
    if L.warm():
        # Warm diffused daylight: a big soft key from the front-right, a lavender fill, a top bounce,
        # and sunlight through the window over the main desk.
        area_light('key', (6.5, 8.5, 7.5), (0, 0.6, 0), 5.0, key, (1.0, 0.95, 0.9))
        area_light('fill', (-6.5, 5.0, 6.0), (0, 0.8, 0), 5.0, fill, (0.9, 0.88, 1.0))
        area_light('top', (0.5, 7.0, 1.0), (0.2, 0, 0.2), 6.0, key * 0.18, (1.0, 0.97, 0.95))
        zc = (WIN_L['z0'] + WIN_L['z1']) / 2
        area_light('window_light', (ROOM['minX'] - 1.3, 2.5, zc - 0.2), (-1.4, 0.5, zc + 0.2), 1.2, window_energy,
                   (1.0, 0.86, 0.66), size_y=0.6)
        return
    # Night, but readable: a broad, soft cool key from the front-left (big area = soft shadows),
    area_light('key', (-6.0, 9.0, 7.0), (0.3, 0.3, 0.0), 8.0, key, (0.84, 0.89, 1.0))
    # a warm fill from the front-right, as if from the lamps,
    area_light('fill', (8.0, 4.0, 6.0), (0, 0.8, -0.5), 6.0, fill, (1.0, 0.86, 0.7))
    # a soft top light so floors, desks and shelf tops separate,
    area_light('top', (0.3, 7.0, 0.5), (0.2, 0, 0.0), 7.0, key * 0.22, (0.9, 0.92, 1.0))
    # and a gentle cool rim from behind and above the back walls that outlines tops and edges.
    area_light('rim', (-0.5, 6.5, -5.5), (0.2, 0.6, 0.8), 6.0, key * 0.45, (0.72, 0.88, 1.0), size_y=2.0)


def world(color=None, strength=1.0, ambient=None, ambient_strength=1.0):
    color = color or ('#ae9bc6' if L.warm() else '#191724')
    w = bpy.data.worlds.new('World')
    bpy.context.scene.world = w
    if w.node_tree is None:
        w.use_nodes = True
    nt = w.node_tree
    bg = nt.nodes.get('Background')
    bg.inputs['Color'].default_value = L.hexcol(color)
    bg.inputs['Strength'].default_value = strength
    if ambient:
        # The camera sees the dark backdrop; every other ray gets a soft ambient fill, so shadows
        # keep their detail without the background turning grey.
        amb = nt.nodes.new('ShaderNodeBackground')
        amb.inputs['Color'].default_value = L.hexcol(ambient)
        amb.inputs['Strength'].default_value = ambient_strength
        path = nt.nodes.new('ShaderNodeLightPath')
        mix = nt.nodes.new('ShaderNodeMixShader')
        nt.links.new(path.outputs['Is Camera Ray'], mix.inputs['Fac'])
        nt.links.new(amb.outputs['Background'], mix.inputs[1])
        nt.links.new(bg.outputs['Background'], mix.inputs[2])
        nt.links.new(mix.outputs['Shader'], nt.nodes.get('World Output').inputs['Surface'])


# How each theme is lit and shown; build.py (previews) and bake.py (the web textures) both use these.
LOOKS = {
    'warm': dict(transform='Khronos PBR Neutral', look='', exposure=0.15, key=1300.0, fill=260.0, world=0.9, ambient=None, ambient_strength=0.0),
    'dark': dict(transform='AgX', look='', exposure=0.45, key=650.0, fill=260.0, world=1.0, ambient='#3d3b52', ambient_strength=0.5),
}


VIEWS = {
    # name: (target, azimuth deg, polar deg, distance) — mirrored in src/experience/stations/registry.ts
    'home': ((0, 0.8, 0), 45, 57, 20.5),
    'desk': ((-2.55, 1.0, -0.35), 74, 64, 6.4),
    'kubernetes': ((-0.12, 1.0, -0.95), 30, 66, 5.2),
    'homelab': ((0.63, 1.0, -0.95), 30, 66, 5.2),
    'cicd': ((-1.65, 1.15, -2.2), 20, 64, 5.4),
    'monitoring': ((1.9, 1.15, -2.2), 18, 64, 5.6),
    'career': ((-2.75, 1.15, -2.03), 70, 70, 5.8),
    'projects': ((0.1, 0.8, 1.0), 40, 52, 5.2),
    'cloud': ((2.05, 0.6, 1.15), 42, 50, 4.6),
    'contact': ((-2.7, 0.75, 1.95), 66, 60, 4.6),
}


def camera(view='home', fov=24.0):
    target, az, pol, dist = VIEWS[view]
    az, pol = az * DEG, pol * DEG
    pos = Vector((target[0] + dist * math.sin(pol) * math.sin(az), target[1] + dist * math.cos(pol),
                  target[2] + dist * math.sin(pol) * math.cos(az)))
    data = bpy.data.cameras.new('Cam')
    data.sensor_fit = 'VERTICAL'
    data.angle_y = fov * DEG
    data.clip_start = 0.5
    data.clip_end = 200
    cam = bpy.data.objects.new('Cam', data)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = pos
    cam.rotation_euler = L.look_rotation(Vector(target) - pos)
    bpy.context.scene.camera = cam
    return cam
