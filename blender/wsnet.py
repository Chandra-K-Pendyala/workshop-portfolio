"""The workshop's network, and the routes the web page's data pulses travel.

An overhead ladder runs from the racks to the back wall, trays run along the top of both walls,
conduits drop down to each station, and low floor ducts carry cables to the front tables.
ROUTES lists, for each station, the path a request takes from the core rack along those cables;
hotspots.py exports it to src/experience/model/network.json, so the pulses follow the real cables.
"""

import math

import wslib as L
import wsmat as M
import wsprops as W
from wslib import WORLD

TRAY_Y = 2.46  # height of the wall trays and the overhead ladder
WALL_X = -3.0 + 0.07  # inside the left wall
WALL_Z = -2.6 + 0.07  # inside the back wall
FLOOR_Y = 0.012  # top of the floor ducts
CORE = (0.63, 1.97, -1.12)  # the homelab rack: the server that answers
LADDER_Z = -1.12  # the cross ladder over the racks' back half
LADDER_X = 0.25  # the ladder from the racks to the back wall
JUNCTION = (LADDER_X, TRAY_Y, WALL_Z)

_UP = [CORE, (0.63, TRAY_Y, LADDER_Z), (LADDER_X, TRAY_Y, LADDER_Z), JUNCTION]
_CORNER = (WALL_X, TRAY_Y, WALL_Z)

ROUTES = {
    'kubernetes': [CORE, (0.63, TRAY_Y, LADDER_Z), (-0.12, TRAY_Y, LADDER_Z), (-0.12, 1.97, LADDER_Z)],
    'homelab': [JUNCTION, (LADDER_X, TRAY_Y, LADDER_Z), (0.63, TRAY_Y, LADDER_Z), CORE],
    'desk': _UP + [_CORNER, (WALL_X, TRAY_Y, -1.12), (WALL_X, 0.96, -1.12), (-2.74, 0.88, -0.86)],
    'career': _UP + [_CORNER, (WALL_X, TRAY_Y, -2.03), (WALL_X + 0.12, 2.24, -2.03)],
    'contact': _UP + [_CORNER, (WALL_X, TRAY_Y, 2.22), (WALL_X, 0.98, 2.22), (-2.72, 0.92, 2.02)],
    'cicd': _UP + [(-0.82, TRAY_Y, WALL_Z), (-0.82, 0.93, WALL_Z), (-1.15, 0.93, -2.32)],
    'monitoring': _UP + [(1.05, TRAY_Y, WALL_Z), (1.05, 0.82, WALL_Z), (1.32, 0.82, -2.3)],
    'projects': [(0.35, 0.06, -0.52), (0.35, FLOOR_Y, -0.48), (0.35, FLOOR_Y, 0.6), (0.35, 0.8, 0.62)],
    'cloud': [(0.99, 0.06, -0.9), (1.02, FLOOR_Y, -0.9), (2.0, FLOOR_Y, -0.9), (2.0, FLOOR_Y, 0.72), (2.0, 0.62, 0.74)],
}

CABLE_COLOURS = ['cable', 'cableBlue', '#4a7f7a', 'cable', 'cableYellow', '#3d4a6a']


def _bundle(name, points, count=4, spread=0.016, r=0.0065, seed=1):
    """A neat bundle of cables following points, each a little offset, held by velcro straps."""
    rr = L.rng(seed)
    for i in range(count):
        ox = (i % 2 - 0.5) * spread + (rr.random() - 0.5) * 0.004
        oy = (i // 2 - 0.5) * spread * 0.9
        pts = [(p[0] + ox, p[1] + oy, p[2] + ox * 0.6) for p in points]
        L.tube(f'{name}_c{i}', pts, r, M.rubber(CABLE_COLOURS[(i + seed) % len(CABLE_COLOURS)]), resolution=6)


def ladder(name, a, b, width=0.36):
    """An overhead cable ladder from a to b (horizontal): two rails and rungs every 0.25 m."""
    ax, ay, az = a
    bx, by, bz = b
    length = math.dist(a, b)
    yaw = math.atan2(bx - ax, bz - az)
    f = WORLD.at(((ax + bx) / 2, ay, (az + bz) / 2), yaw)
    rail = M.steel('gunmetal', 0.45)
    for sx in (-1, 1):
        L.box(f'{name}_rail{sx}', (0.022, 0.045, length), rail, f, (sx * width / 2, 0, 0), r=0.004)
    n = max(2, int(length / 0.25))
    for i in range(n + 1):
        z = -length / 2 + i * length / n
        L.box(f'{name}_rung{i}', (width, 0.012, 0.022), rail, f, (0, -0.012, z), r=0.003)
    return f


def wall_tray(name, a, b, along):
    """A U-shaped tray on a wall, from a to b, with wall brackets every metre. `along` is 'x' or 'z'."""
    mat = M.steel('gunmetal', 0.5)
    length = math.dist(a, b)
    mid = tuple((p + q) / 2 for p, q in zip(a, b))
    if along == 'z':
        L.box(f'{name}_bottom', (0.1, 0.012, length), mat, WORLD, mid, r=0.004)
        L.box(f'{name}_lip', (0.012, 0.05, length), mat, WORLD, (mid[0] + 0.05, mid[1] + 0.02, mid[2]), r=0.004)
    else:
        L.box(f'{name}_bottom', (length, 0.012, 0.1), mat, WORLD, mid, r=0.004)
        L.box(f'{name}_lip', (length, 0.05, 0.012), mat, WORLD, (mid[0], mid[1] + 0.02, mid[2] + 0.05), r=0.004)
    for i in range(int(length) + 1):
        t = i / max(1, int(length))
        p = tuple(u + (v - u) * t for u, v in zip(a, b))
        if along == 'z':
            L.box(f'{name}_bracket{i}', (0.06, 0.07, 0.02), mat, WORLD, (p[0] - 0.02, p[1] - 0.04, p[2]), r=0.004)
        else:
            L.box(f'{name}_bracket{i}', (0.02, 0.07, 0.06), mat, WORLD, (p[0], p[1] - 0.04, p[2] - 0.02), r=0.004)


def conduit(name, top, bottom):
    """A slim vertical raceway on a wall carrying cables down to a station."""
    x, y0, z = top
    y1 = bottom[1]
    L.box(name, (0.05, y0 - y1, 0.03), M.steel('#3b3d45', 0.5), WORLD, (x, (y0 + y1) / 2, z), r=0.006)


def floor_duct(name, points):
    """A low rubber cable protector along the floor, segment by segment."""
    mat = M.rubber('#2b2c33')
    top = M.steel('#3a3c44', 0.6)
    for i in range(len(points) - 1):
        a, b = points[i], points[i + 1]
        if abs(a[1] - b[1]) > 0.05:
            continue
        length = math.dist((a[0], a[2]), (b[0], b[2])) + 0.1
        yaw = math.atan2(b[0] - a[0], b[2] - a[2])
        f = WORLD.at(((a[0] + b[0]) / 2, 0.0, (a[2] + b[2]) / 2), yaw)
        L.box(f'{name}_{i}', (0.11, 0.022, length), mat, f, (0, 0.011, 0), r=0.01)
        L.box(f'{name}_{i}_top', (0.05, 0.004, length - 0.02), top, f, (0, 0.022, 0), r=0.002)


def build():
    """Everything above, built under the stations they serve (so they bake with them)."""
    with L.building('homelab'):
        # The overhead ladder: across both racks, then back to the wall, with risers from each rack.
        ladder('net_ladder_x', (-0.45, TRAY_Y, LADDER_Z), (0.95, TRAY_Y, LADDER_Z))
        ladder('net_ladder_z', (LADDER_X, TRAY_Y, LADDER_Z - 0.15), (LADDER_X, TRAY_Y, WALL_Z + 0.02))
        for i, x in enumerate((-0.12, 0.63)):
            _bundle(f'net_riser{i}', [(x, 1.96, LADDER_Z), (x, 2.2, LADDER_Z), (x, TRAY_Y + 0.02, LADDER_Z)], count=4, seed=i + 1)
            for k in range(2):
                L.torus(f'net_riser{i}_strap{k}', 0.022, 0.004, M.paint('#1f2024', 0.6), WORLD, (x, 2.08 + k * 0.18, LADDER_Z), (math.pi / 2, 0, 0))
        _bundle('net_ladder_run', [(-0.4, TRAY_Y + 0.03, LADDER_Z), (LADDER_X, TRAY_Y + 0.03, LADDER_Z), (0.9, TRAY_Y + 0.03, LADDER_Z)], count=6, seed=3)
        _bundle('net_ladder_back', [(LADDER_X, TRAY_Y + 0.03, LADDER_Z), (LADDER_X, TRAY_Y + 0.03, -1.8), (LADDER_X, TRAY_Y + 0.03, WALL_Z + 0.04)], count=6, seed=4)
        # Wall brackets holding the ladder at the back wall, and posts standing on the racks.
        L.box('net_ladder_bracket', (0.42, 0.04, 0.06), M.steel('gunmetal', 0.45), WORLD, (LADDER_X, TRAY_Y - 0.05, WALL_Z - 0.03), r=0.006)
        for x in (-0.4, 0.9):
            L.box(f'net_ladder_post{x}', (0.025, TRAY_Y - 1.95, 0.025), M.steel('gunmetal', 0.45), WORLD, (x, (TRAY_Y + 1.95) / 2, LADDER_Z), r=0.004)
        # Floor ducts from the racks to the bench and the cloud table, with the cables rising at the far end.
        floor_duct('net_duct_bench', ROUTES['projects'])
        floor_duct('net_duct_cloud', ROUTES['cloud'])
        _bundle('net_bench_rise', [(0.35, FLOOR_Y, 0.6), (0.35, 0.4, 0.61), (0.35, 0.79, 0.62)], count=3, seed=5)
        _bundle('net_cloud_rise', [(2.0, FLOOR_Y, 0.72), (2.0, 0.3, 0.73), (2.0, 0.6, 0.74)], count=3, seed=6)
    with L.building('shell'):
        # Trays along the top of the back and left walls, with cables in them.
        wall_tray('net_tray_back', (WALL_X, TRAY_Y, WALL_Z), (1.3, TRAY_Y, WALL_Z), 'x')
        wall_tray('net_tray_left', (WALL_X, TRAY_Y, WALL_Z), (WALL_X, TRAY_Y, 2.4), 'z')
        _bundle('net_tray_back_run', [(WALL_X + 0.05, TRAY_Y + 0.025, WALL_Z), (-0.5, TRAY_Y + 0.025, WALL_Z), (1.25, TRAY_Y + 0.025, WALL_Z)], count=5, seed=7)
        _bundle('net_tray_left_run', [(WALL_X, TRAY_Y + 0.025, WALL_Z + 0.04), (WALL_X, TRAY_Y + 0.025, 0.0), (WALL_X, TRAY_Y + 0.025, 2.35)], count=5, seed=8)
        # Conduits down to the stations.
        conduit('net_drop_desk', (WALL_X - 0.02, TRAY_Y - 0.02, -1.12), (0, 0.96, 0))
        conduit('net_drop_contact', (WALL_X - 0.02, TRAY_Y - 0.02, 2.22), (0, 0.98, 0))
        L.box('net_drop_cicd', (0.05, TRAY_Y - 0.93, 0.03), M.steel('#3b3d45', 0.5), WORLD, (-0.82, (TRAY_Y + 0.93) / 2, WALL_Z - 0.02), r=0.006)
        L.box('net_drop_mon', (0.05, TRAY_Y - 0.82, 0.03), M.steel('#3b3d45', 0.5), WORLD, (1.05, (TRAY_Y + 0.82) / 2, WALL_Z - 0.02), r=0.006)
        # The cable into the career shelf's router, and short leads out of each conduit.
        _bundle('net_career_lead', [(WALL_X, TRAY_Y, -2.03), (WALL_X + 0.05, 2.33, -2.03), (WALL_X + 0.12, 2.25, -2.03)], count=2, seed=9)
        _bundle('net_desk_lead', [(WALL_X + 0.02, 0.98, -1.12), (-2.85, 0.9, -1.0), (-2.74, 0.85, -0.86)], count=3, seed=10)
        _bundle('net_contact_lead', [(WALL_X + 0.02, 1.0, 2.22), (-2.84, 0.94, 2.12), (-2.72, 0.9, 2.02)], count=2, seed=11)
        _bundle('net_cicd_lead', [(-0.82, 0.95, WALL_Z + 0.02), (-0.95, 0.94, -2.4), (-1.15, 0.92, -2.32)], count=3, seed=12)
        _bundle('net_mon_lead', [(1.05, 0.84, WALL_Z + 0.02), (1.15, 0.83, -2.4), (1.32, 0.81, -2.3)], count=3, seed=13)
        # A Wi-Fi access point on the back wall under the ladder, its status ring glowing.
        ap = WORLD.at((-0.55, 2.2, WALL_Z - 0.05))
        L.cylinder('net_ap', 0.1, 0.03, M.paint('#d9d6cf', 0.5), ap, (0, 0, 0), (math.pi / 2, 0, 0), segments=48, bev=0.008)
        ring = L.torus('net_ap_ring', 0.05, 0.004, M.glow('#5fe8cf', 3.0), ap, (0, 0, 0.032))
        W.dynamic(ring, 'glow:ap')
