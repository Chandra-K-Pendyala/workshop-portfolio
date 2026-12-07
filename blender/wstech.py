"""Tech props for the night server-room look: racks, rack units, devices, floor cables, wall details.

Dynamic tags (read by the website): 'led', 'pod:<node>:<slot>', 'screen:<id>', 'glass', 'glow:<id>'.
"""

import math

import bmesh
from mathutils import Matrix, Vector

import wslib as L
import wsmat as M
import wsprops as W
from wslib import TAU

LED_GREEN, LED_AMBER, LED_BLUE, LED_TEAL = '#5ff28f', '#ffb347', '#5fb8ff', '#5fe8cf'


# ----------------------------------------------------------------------------- small parts


def leds(name, frame, start, step, count, colors, size=0.007):
    for i in range(count):
        p = (start[0] + step[0] * i, start[1] + step[1] * i, start[2] + step[2] * i)
        W.led(f'{name}{i}', frame, p, colors[i % len(colors)], size)


def vents(name, frame, pos, w, h, rows=4, mat=None):
    """A row of dark vent slots on a front panel (facing +Z)."""
    mat = mat or M.steel('charcoal', 0.5)
    for i in range(rows):
        y = pos[1] - h / 2 + (i + 0.5) * h / rows
        L.box(f'{name}{i}', (w, h / rows * 0.42, 0.004), mat, frame, (pos[0], y, pos[2]), r=0.0015)


def knob(name, frame, pos, r=0.014, color='aluminium'):
    L.cylinder(name, r, 0.012, M.steel(color, 0.3), frame, pos, (math.pi / 2, 0, 0), segments=20, bev=0.002)


# ----------------------------------------------------------------------------- rack units


def rack_unit(name, frame, y, w, d, kind, seed=1):
    """One rack-mounted device whose front face sits at z = d/2 (inside a cabinet frame)."""
    r = L.rng(seed)
    front = d / 2
    if kind == 'server1u':
        h = 0.05
        L.box(name, (w, h, d), M.steel('iron', 0.45), frame, (0, y + h / 2, 0), r=0.006)
        vents(name + '_v', frame, (-w * 0.18, y + h / 2, front + 0.002), w * 0.45, h * 0.6, 2)
        leds(name + '_l', frame, (w * 0.22, y + h / 2, front + 0.004), (0.016, 0, 0), 5, [LED_GREEN, LED_GREEN, LED_BLUE])
    elif kind == 'server2u':
        h = 0.1
        L.box(name, (w, h, d), M.steel('iron', 0.45), frame, (0, y + h / 2, 0), r=0.008)
        for i in range(6):
            L.box(f'{name}_bay{i}', (w * 0.11, h * 0.62, 0.008), M.steel('gunmetal', 0.4), frame,
                  (-w * 0.38 + i * w * 0.125, y + h / 2, front + 0.003), r=0.002)
            W.led(f'{name}_bl{i}', frame, (-w * 0.38 + i * w * 0.125, y + h * 0.82, front + 0.008),
                  LED_GREEN if r.random() > 0.15 else LED_AMBER, 0.005)
        knob(name + '_pwr', frame, (w * 0.42, y + h / 2, front + 0.006), 0.009, 'teal')
    elif kind == 'switch':
        h = 0.05
        L.box(name, (w, h, d), M.steel('charcoal', 0.45), frame, (0, y + h / 2, 0), r=0.006)
        for row in range(2):
            for i in range(12):
                L.box(f'{name}_p{row}_{i}', (0.018, 0.012, 0.004), M.steel('#1d1e22', 0.6), frame,
                      (-w * 0.4 + i * w * 0.065, y + 0.016 + row * 0.018, front + 0.002), r=0.001)
                if r.random() > 0.35:
                    W.led(f'{name}_pl{row}_{i}', frame, (-w * 0.4 + i * w * 0.065 + 0.008, y + 0.02 + row * 0.018, front + 0.005),
                          LED_GREEN if r.random() > 0.25 else LED_AMBER, 0.0035)
    elif kind == 'patch':
        h = 0.05
        L.box(name, (w, h, d * 0.3), M.steel('charcoal', 0.5), frame, (0, y + h / 2, d * 0.35), r=0.005)
        cols = ['cableBlue', 'cableYellow', 'cableGreen', 'cableRed', 'cableBlue', 'cableBlue']
        for i in range(10):
            x = -w * 0.4 + i * w * 0.088
            W.cable(f'{name}_c{i}', frame, [(x, y + h / 2, front + 0.005), (x + 0.01, y + h / 2 - 0.03, front + 0.06),
                                            (x * 0.6, y - 0.12 - r.random() * 0.1, front + 0.05)], cols[i % len(cols)], 0.004)
    elif kind == 'nas':
        h = 0.14
        L.box(name, (w * 0.6, h, d), M.steel('iron', 0.45), frame, (-w * 0.18, y + h / 2, 0), r=0.01)
        for i in range(4):
            L.box(f'{name}_bay{i}', (w * 0.11, h * 0.78, 0.008), M.steel('gunmetal', 0.35), frame,
                  (-w * 0.4 + i * w * 0.14, y + h / 2, front + 0.003), r=0.002)
            W.led(f'{name}_l{i}', frame, (-w * 0.4 + i * w * 0.14, y + h * 0.9, front + 0.009), LED_BLUE, 0.005)
    elif kind == 'ups':
        h = 0.14
        L.box(name, (w, h, d), M.steel('charcoal', 0.45), frame, (0, y + h / 2, 0), r=0.01)
        scr = L.box(name + '_lcd', (w * 0.2, h * 0.3, 0.004), M.glow('#7fd0ff', 2.0), frame, (w * 0.25, y + h * 0.62, front + 0.003), r=0.002)
        W.dynamic(scr, 'glow:ups')
        vents(name + '_v', frame, (-w * 0.2, y + h / 2, front + 0.002), w * 0.4, h * 0.6, 5)
    elif kind == 'pcb':
        h = 0.12
        L.box(name + '_tray', (w, 0.012, d * 0.8), M.steel('iron', 0.5), frame, (0, y + 0.006, 0), r=0.003)
        L.box(name, (w * 0.86, 0.006, d * 0.7), M.pcb(), frame, (0, y + 0.015, 0), r=0.002)
        for i in range(5):
            x = -w * 0.3 + r.random() * w * 0.6
            z = -d * 0.25 + r.random() * d * 0.5
            L.box(f'{name}_chip{i}', (0.04 + r.random() * 0.04, 0.012, 0.04 + r.random() * 0.03), M.steel('#1d1e22', 0.4), frame,
                  (x, y + 0.024, z), r=0.002)
        for i in range(3):
            L.box(f'{name}_sink{i}', (0.06, 0.05, 0.06), M.steel('aluminium', 0.35), frame, (-w * 0.25 + i * w * 0.25, y + 0.045, -d * 0.1),
                  r=0.004)
        leds(name + '_l', frame, (-w * 0.35, y + 0.022, d * 0.3), (0.05, 0, 0), 6, [LED_GREEN, LED_TEAL])
    elif kind == 'shelf':
        h = 0.012
        L.box(name, (w, h, d * 0.85), M.steel('iron', 0.5), frame, (0, y + h / 2, 0), r=0.003)
    return frame


def rack_cabinet(name, frame, pos, w=0.72, h=1.95, d=0.8, glow='#5ff2a0'):
    """A server cabinet: steel frame and panels, a glass front door, casters and an inner light."""
    f = frame.at(pos)
    st = M.steel('charcoal', 0.42)
    post = 0.045
    for i, (x, z) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
        L.box(f'{name}_post{i}', (post, h - 0.06, post), st, f, (x * (w / 2 - post / 2), 0.06 + (h - 0.06) / 2, z * (d / 2 - post / 2)), r=0.008)
    L.box(name + '_top', (w, 0.05, d), st, f, (0, h - 0.025, 0), r=0.012)
    L.box(name + '_bottom', (w, 0.05, d), st, f, (0, 0.085, 0), r=0.012)
    for s in (-1, 1):
        L.box(f'{name}_side{s}', (0.014, h - 0.14, d - 0.06), M.dots('charcoal', '#1f2026', 70.0, 0.22, rough=0.5), f,
              (s * (w / 2 - 0.007), 0.06 + (h - 0.06) / 2, 0), r=0.003)
    L.box(name + '_back', (w - 0.06, h - 0.14, 0.014), st, f, (0, 0.06 + (h - 0.06) / 2, -d / 2 + 0.007), r=0.003)
    # Casters
    for i, (x, z) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
        L.cylinder(f'{name}_wheel{i}', 0.028, 0.03, M.paint('orange', 0.5), f, (x * (w / 2 - 0.05), 0.0, z * (d / 2 - 0.06)),
                   (0, 0, math.pi / 2), segments=20, bev=0.004)
    # Door: frame, glass, handle
    dz = d / 2 + 0.012
    # The door swings on a hinge at its left edge; its parts move together (tag 'door:<rack>').
    door = 'door:' + name.split('_')[0]
    for part in (L.box(name + '_door_l', (0.03, h - 0.16, 0.02), st, f, (-w / 2 + 0.03, 0.06 + (h - 0.06) / 2, dz), r=0.006),
                 L.box(name + '_door_r', (0.03, h - 0.16, 0.02), st, f, (w / 2 - 0.03, 0.06 + (h - 0.06) / 2, dz), r=0.006),
                 L.box(name + '_door_t', (w - 0.06, 0.03, 0.02), st, f, (0, h - 0.08, dz), r=0.006),
                 L.box(name + '_door_b', (w - 0.06, 0.03, 0.02), st, f, (0, 0.14, dz), r=0.006),
                 L.box(name + '_handle', (0.016, 0.22, 0.02), M.steel('aluminium', 0.3), f, (w / 2 - 0.07, h * 0.52, dz + 0.02), r=0.006)):
        part['mover'] = door
        part['pivot'] = list(f.m @ Vector((-w / 2 + 0.015, 0, dz)))
        part['axis'] = [0.0, 1.0, 0.0]
        part['angle'] = -1.75  # radians; swings outward toward the room
    glass = L.box(name + '_glass', (w - 0.1, h - 0.25, 0.006), M.tinted_glass(), f, (0, 0.06 + (h - 0.06) / 2, dz), r=0.002, segments=1)
    W.dynamic(glass, 'glass')
    glass['door'] = door
    inner = tuple(c for c in L.hexcol(L.resolve(glow))[:3])
    # The servers glow softly green-teal through the glass (stronger at night, so the racks never read black).
    W.point_light(name + '_inner', f, (0, h * 0.82, 0.12), 16.0 if L.warm() else 32.0, color=inner, radius=0.15)
    W.point_light(name + '_inner2', f, (0, h * 0.35, 0.12), 12.0 if L.warm() else 24.0, color=inner, radius=0.15)
    return f


# ----------------------------------------------------------------------------- furniture


def trestle_desk(name, frame, pos, w, d, h, top='teak'):
    """A wooden desk top on dark steel trestle legs with a back stretcher."""
    f = frame.at(pos)
    L.box(name + '_top', (w, 0.06, d), M.wood(top, direction='Z', scale=3.0, variation=0.05), f, (0, h - 0.03, 0), r=0.018)
    st = M.steel('charcoal', 0.45)
    for s in (-1, 1):
        x = s * (w / 2 - 0.08)
        for z in (-1, 1):
            L.box(f'{name}_leg{s}{z}', (0.04, h - 0.06, 0.04), st, f, (x, (h - 0.06) / 2, z * (d / 2 - 0.06)), r=0.008)
        L.box(f'{name}_rail{s}', (0.035, 0.035, d - 0.1), st, f, (x, 0.12, 0), r=0.006)
        L.box(f'{name}_apron{s}', (0.035, 0.05, d - 0.1), st, f, (x, h - 0.085, 0), r=0.006)
    L.box(name + '_stretcher', (w - 0.16, 0.035, 0.035), st, f, (0, 0.12, -d / 2 + 0.06), r=0.006)
    return f


def screen_glow(name, f, centre, w, h):
    """A soft cyan spill from a monitor onto its desk (night theme only); the light itself is never seen."""
    if L.warm():
        return
    import bpy
    light = bpy.data.lights.new(name, 'AREA')
    light.shape = 'RECTANGLE'
    light.size = w
    light.size_y = h
    light.energy = 38.0 * w * h
    light.color = tuple(L.hexcol('#4ecdc4')[:3])
    obj = bpy.data.objects.new(name, light)
    obj.visible_camera = False
    obj.visible_glossy = False
    obj.visible_transmission = False
    L._link(obj)
    pos = f.m @ Vector((centre[0], centre[1], centre[2] + 0.03))
    target = f.m @ Vector((centre[0], centre[1] - 0.12, centre[2] + 1.0))
    obj.location = pos
    obj.rotation_euler = L.look_rotation(target - pos)


def dark_monitor(name, frame, pos, yaw, w, h, screen_mat, tag, stand_h=0.16):
    f = frame.at(pos, yaw)
    bez = M.steel('#24252b', 0.4)
    L.box(name + '_foot', (0.26, 0.016, 0.17), bez, f, (0, 0.008, 0), r=0.008)
    L.box(name + '_neck', (0.05, stand_h + 0.05, 0.03), bez, f, (0, stand_h / 2 + 0.02, -0.04), r=0.01)
    L.box(name + '_body', (w, h, 0.034), bez, f, (0, stand_h + h / 2, 0), r=0.012)
    scr = L.plane_mesh(name + '_screen', w - 0.03, h - 0.036, screen_mat, f, (0, stand_h + h / 2, 0.0175))
    W.dynamic(scr, f'screen:{tag}')
    screen_glow(name + '_glow', f, (0, stand_h + h / 2, 0.0175), w - 0.03, h - 0.036)
    return f


def dark_keyboard(name, frame, pos, yaw=0.0):
    f = frame.at(pos, yaw)
    L.box(name, (0.46, 0.024, 0.16), M.steel('#2b2c33', 0.5), f, (0, 0.012, 0), r=0.01)
    r = L.rng(7)
    bm = bmesh.new()
    for row in range(4):
        for c in range(12):
            g = bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(0.028, 0.012, 0.025), verts=g['verts'])
            bmesh.ops.translate(bm, verts=g['verts'], vec=(-0.193 + c * 0.0351, 0.03, -0.05 + row * 0.032))
            mi = 1 if r.random() < 0.18 else 0
            for fc in {fc for v in g['verts'] for fc in v.link_faces}:
                fc.material_index = mi
    g = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(0.2, 0.012, 0.025), verts=g['verts'])
    bmesh.ops.translate(bm, verts=g['verts'], vec=(0, 0.03, 0.078))
    obj = L.mesh_object(name + '_keys', bm, None, f)
    obj.data.materials.append(M.steel('#3a3c44', 0.55))
    obj.data.materials.append(M.paint('orange', 0.5))
    L.bevel(obj, 0.004, 2)
    L.finalize(obj)


def tall_lamp(name, frame, pos, h=0.62):
    """A slim lamp with a glass globe and a glowing warm bulb (like the reference's desk lamp)."""
    f = frame.at(pos)
    L.cylinder(name + '_base', 0.07, 0.025, M.steel('charcoal', 0.4), f, (0, 0, 0), segments=32)
    L.cylinder(name + '_stem', 0.008, h, M.steel('#2b2c33', 0.35), f, (0, 0.02, 0), bev=0.002)
    L.cylinder(name + '_cap', 0.028, 0.04, M.steel('#2b2c33', 0.35), f, (0, h + 0.01, 0), segments=24)
    prof = [(0.02, 0.0)] + [(0.085 * math.sin(math.pi * t) + 0.02 * (1 - t), 0.2 * t) for t in [i / 16 for i in range(1, 16)]] + [(0, 0.2)]
    # A warm globe, not a white ball: the web draws it with bloom.
    globe = L.lathe(name + '_globe', prof, M.glow('#f6cf92', 3.2), f, (0, h + 0.045, 0), segments=64)
    W.dynamic(globe, 'glow:lamp-tall')
    W.point_light(name + '_light', f, (0, h + 0.14, 0.02), 160.0, color=tuple(L.hexcol('#f1c489')[:3]), radius=0.12)


def dark_desk_lamp(name, frame, pos, yaw):
    f = frame.at(pos, yaw)
    st = M.steel('#2b2c33', 0.35)
    L.cylinder(name + '_base', 0.075, 0.025, st, f, (0, 0, 0), segments=32)
    elbow, head = (-0.06, 0.34, 0.0), (0.12, 0.46, 0.0)
    L.tube(name + '_arm1', [(0, 0.025, 0), (-0.03, 0.18, 0), elbow], 0.009, st, frame=f)
    L.sphere(name + '_joint', 0.018, M.paint('orange', 0.45), f, elbow)
    L.tube(name + '_arm2', [elbow, (0.03, 0.42, 0), head], 0.008, st, frame=f)
    hf = f.at(head)
    L.lathe(name + '_shade', [(0.02, 0), (0.03, -0.012), (0.06, -0.06), (0.068, -0.082), (0.064, -0.085)], st, hf, rot=(0, 0, 0.5))
    bulb = L.sphere(name + '_bulb', 0.022, M.glow('#ffd29a', 14), hf, (0.02, -0.045, 0))
    W.dynamic(bulb, 'glow:lamp')
    W.point_light(name + '_light', hf, (0.035, -0.09, 0), 40.0, color=tuple(L.hexcol('#f1c489')[:3]), radius=0.06)


DRAWER_OPEN = 0.28  # how far a drawer slides out; the bake lights the drawers in this open position


def drawer_cabinet(name, frame, pos, w=0.5, h=0.86, d=0.6, count=4, contents=None):
    """A cabinet whose drawers really open: each drawer is a front, a pull and an open box with a few
    things inside, all tagged 'drawer:<name>:<i>' so the website can slide them out."""
    f = frame.at(pos)
    L.box(name, (w, h, d), M.steel('iron', 0.5), f, (0, h / 2, 0), r=0.02)
    gap = 0.02
    dh = (h - 0.06 - gap * (count - 1)) / count
    inner = M.paint('#efe8f0' if L.warm() else '#3a3d46', 0.8)
    contents = contents or {}
    for i in range(count):
        y = 0.04 + dh / 2 + i * (dh + gap)
        tag = f'drawer:{name}:{i}'
        z_front = d / 2 + 0.006
        box_d = d * 0.7
        parts = [
            L.box(f'{name}_front{i}', (w - 0.05, dh, 0.025), M.steel('gunmetal', 0.5), f, (0, y, z_front), r=0.01),
            L.box(f'{name}_pull{i}', (0.12, 0.022, 0.025), M.paint('orange', 0.45), f, (0, y + dh * 0.2, d / 2 + 0.028), r=0.008),
            L.box(f'{name}_bottom{i}', (w - 0.09, 0.008, box_d), inner, f, (0, y - dh / 2 + 0.02, z_front - box_d / 2), r=0.002),
            L.box(f'{name}_back{i}', (w - 0.09, dh - 0.03, 0.01), inner, f, (0, y - 0.01, z_front - box_d), r=0.003),
        ]
        for s in (-1, 1):
            parts.append(L.box(f'{name}_side{i}{s}', (0.01, dh - 0.03, box_d), inner, f, (s * (w / 2 - 0.05), y - 0.01, z_front - box_d / 2),
                               r=0.003))
        for k, make in enumerate(contents.get(i, [])):
            made = make(f'{name}_item{i}_{k}', f, (0, y - dh / 2 + 0.024, z_front - box_d / 2))
            parts.extend(made if isinstance(made, (list, tuple)) else [made])
        slide = list(f.m.to_3x3() @ Vector((0, 0, DRAWER_OPEN)))
        for p in parts:
            p['mover'] = tag
            p['slide'] = slide
    return f


def wall_plate(name, frame, pos, kind='outlet'):
    f = frame.at(pos)
    L.box(name, (0.09, 0.12, 0.012), M.paint('#c9c6c0', 0.5), f, (0, 0, 0), r=0.006)
    if kind == 'outlet':
        for y in (-0.025, 0.025):
            L.box(f'{name}_s{y}', (0.03, 0.03, 0.006), M.paint('#9d9993', 0.6), f, (0, y, 0.008), r=0.004)
    else:
        L.box(name + '_rocker', (0.025, 0.05, 0.01), M.paint('#e2dfd8', 0.4), f, (0, 0, 0.009), r=0.005)


def ac_unit(name, frame, pos):
    f = frame.at(pos)
    L.box(name, (0.85, 0.26, 0.2), M.paint('#c9c9c6', 0.45), f, (0, 0, 0), r=0.04)
    L.box(name + '_vent', (0.75, 0.04, 0.012), M.steel('#6a6d73', 0.5), f, (0, -0.1, 0.098), r=0.006)
    led = L.sphere(name + '_led', 0.006, M.glow(LED_BLUE, 6), f, (0.34, 0.05, 0.1), segments=10, rings=6)
    W.dynamic(led, 'led')


def tower_pc(name, frame, pos, yaw=0.0):
    f = frame.at(pos, yaw)
    L.box(name, (0.2, 0.42, 0.42), M.steel('#2a2b31', 0.45), f, (0, 0.21, 0), r=0.015)
    strip = L.box(name + '_strip', (0.008, 0.3, 0.008), M.glow(LED_TEAL, 4), f, (-0.07, 0.24, 0.212), r=0.002)
    W.dynamic(strip, 'glow:tower')
    knob(name + '_pwr', f, (0.05, 0.38, 0.215), 0.012, 'aluminium')


def amp_box(name, frame, pos, w=0.4, h=0.13, d=0.3, yaw=0.0, meter=True):
    """A hi-fi style box with knobs and a glowing VU meter."""
    f = frame.at(pos, yaw)
    L.box(name, (w, h, d), M.steel('#3b3c42', 0.4), f, (0, h / 2, 0), r=0.012)
    L.box(name + '_face', (w - 0.02, h - 0.02, 0.006), M.steel('aluminium', 0.35), f, (0, h / 2, d / 2 + 0.002), r=0.004)
    for i in range(4):
        knob(f'{name}_k{i}', f, (-w * 0.35 + i * w * 0.13, h * 0.4, d / 2 + 0.008), 0.013, 'charcoal')
    if meter:
        vu = L.box(name + '_vu', (w * 0.28, h * 0.4, 0.004), M.glow('#ffc46b', 2.4), f, (w * 0.25, h * 0.55, d / 2 + 0.006), r=0.002)
        W.dynamic(vu, 'glow:amp')
    return f


def power_strip(name, frame, pos, yaw=0.0):
    f = frame.at(pos, yaw)
    L.box(name, (0.38, 0.035, 0.07), M.paint('#d8d6d0', 0.5), f, (0, 0.0175, 0), r=0.01)
    for i in range(5):
        L.box(f'{name}_s{i}', (0.035, 0.008, 0.03), M.paint('#8f8b86', 0.6), f, (-0.14 + i * 0.065, 0.036, 0), r=0.004)
    W.led(name + '_led', f, (0.17, 0.036, 0.0), '#ff6b6b', 0.005)


def toolbox(name, frame, pos, yaw=0.0):
    f = frame.at(pos, yaw)
    L.box(name, (0.42, 0.18, 0.2), M.paint('#a4553a', 0.45), f, (0, 0.09, 0), r=0.02)
    L.box(name + '_lid', (0.43, 0.04, 0.21), M.paint('#b65f40', 0.45), f, (0, 0.19, 0), r=0.015)
    L.torus(name + '_handle', 0.06, 0.008, M.steel('aluminium', 0.3), f, (0, 0.22, 0), arc=math.pi)
    L.box(name + '_latch', (0.05, 0.03, 0.012), M.steel('aluminium', 0.3), f, (0, 0.17, 0.105), r=0.004)


def cardboard_box(name, frame, pos, size=(0.36, 0.26, 0.3), yaw=0.0, tape=True):
    f = frame.at(pos, yaw)
    L.box(name, size, M.paint('cardboard', 0.85, bump=0.05), f, (0, size[1] / 2, 0), r=0.008)
    if tape:
        L.box(name + '_tape', (size[0] * 0.18, 0.004, size[2] + 0.004), M.paint('#c9a56d', 0.4), f, (0, size[1] + 0.001, 0), r=0.001)


def storage_box(name, frame, pos, size=(0.3, 0.2, 0.25), color='#cfcac3', yaw=0.0):
    f = frame.at(pos, yaw)
    L.box(name, size, M.paint(color, 0.55), f, (0, size[1] / 2, 0), r=0.015)
    L.box(name + '_label', (size[0] * 0.4, size[1] * 0.25, 0.003), M.paint('#f1ede4', 0.8), f, (0, size[1] * 0.55, size[2] / 2 + 0.001), r=0.002)


def trash_can(name, frame, pos):
    f = frame.at(pos)
    L.lathe(name, [(0, 0), (0.13, 0), (0.145, 0.36), (0.15, 0.37), (0.14, 0.37), (0.125, 0.02), (0, 0.02)], M.steel('#2c2d33', 0.4), f, segments=40)


def speaker(name, frame, pos, yaw=0.0, h=0.22):
    f = frame.at(pos, yaw)
    L.box(name, (0.13, h, 0.14), M.steel('#2a2b31', 0.5), f, (0, h / 2, 0), r=0.015)
    L.cylinder(name + '_woofer', 0.045, 0.01, M.steel('#17181c', 0.6), f, (0, h * 0.36, 0.07), (math.pi / 2, 0, 0), segments=32, bev=0.003)
    L.cylinder(name + '_tweet', 0.018, 0.008, M.steel('#17181c', 0.5), f, (0, h * 0.78, 0.07), (math.pi / 2, 0, 0), segments=24, bev=0.002)


def floor_cable(name, frame, a, b, seed=1, color='cable', r=0.009, wiggle=0.18, lift_a=0.0, lift_b=0.0):
    """A cable lying on the floor from a to b, with lazy S-curves; ends may rise to a device."""
    rnd = L.rng(seed)
    A, B = Vector(a), Vector(b)
    n = max(4, int((B - A).length / 0.35))
    side = Vector((-(B - A).z, 0, (B - A).x)).normalized()
    pts = []
    if lift_a:
        pts.append((A.x, A.y + lift_a, A.z))
    for i in range(n + 1):
        t = i / n
        p = A.lerp(B, t)
        if 0 < i < n:
            p += side * math.sin(t * math.pi * rnd.uniform(1.0, 2.2) + rnd.uniform(0, TAU)) * wiggle * rnd.uniform(0.4, 1.0)
        pts.append((p.x, r * 0.9, p.z))
    if lift_b:
        pts.append((B.x, B.y + lift_b, B.z))
    return L.tube(name, pts, r, M.rubber(color), frame=frame, resolution=8)


def network_poster(name, frame, pos, w=0.9, h=0.6, yaw=0.0):
    """A dark board with a simple network diagram: boxes and links in light chalk lines (generic)."""
    f = frame.at(pos, yaw)
    L.box(name, (w, h, 0.02), M.paint('#24262c', 0.8), f, (0, 0, 0), r=0.01)
    chalk = M.paint('#cfd6d6', 0.8, bump=0.0)
    nodes = [(-0.32, 0.16), (0.0, 0.2), (0.3, 0.14), (-0.2, -0.12), (0.12, -0.14), (0.34, -0.18)]
    for i, (x, y) in enumerate(nodes):
        L.box(f'{name}_n{i}', (0.09, 0.055, 0.004), chalk, f, (x * w, y * h * 1.6, 0.012), r=0.003)
    links = [(0, 1), (1, 2), (0, 3), (1, 4), (2, 5), (3, 4), (4, 5)]
    for i, (a, b) in enumerate(links):
        (x1, y1), (x2, y2) = nodes[a], nodes[b]
        p1, p2 = Vector((x1 * w, y1 * h * 1.6, 0.012)), Vector((x2 * w, y2 * h * 1.6, 0.012))
        mid = (p1 + p2) / 2
        length = (p2 - p1).length
        ang = math.atan2(p2.y - p1.y, p2.x - p1.x)
        L.box(f'{name}_e{i}', (length, 0.006, 0.003), chalk, f, tuple(mid), (0, 0, ang), r=0.001)


def tech_cart(name, frame, pos, yaw=0.0):
    """A technician's cart beside the racks: an opened server with its board showing, a laptop,
    a toolbox and a neatly coiled patch cable. Purposeful clutter, not cables lying around."""
    f = frame.at(pos, yaw)
    st = M.steel('gunmetal', 0.4)
    cw, cd = 0.62, 0.42
    for y in (0.2, 0.72):
        L.box(f'{name}_shelf{int(y * 100)}', (cw, 0.025, cd), st, f, (0, y, 0), r=0.01)
        L.box(f'{name}_lip{int(y * 100)}', (cw, 0.03, 0.012), st, f, (0, y + 0.025, cd / 2 - 0.006), r=0.004)
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.cylinder(f'{name}_post{sx}{sz}', 0.012, 0.7, st, f, (sx * (cw / 2 - 0.02), 0.06, sz * (cd / 2 - 0.02)), bev=0.002)
            L.sphere(f'{name}_wheel{sx}{sz}', 0.028, M.rubber('#26262c'), f, (sx * (cw / 2 - 0.03), 0.028, sz * (cd / 2 - 0.03)))
    L.box(name + '_handle', (0.02, 0.02, cd - 0.08), M.steel('aluminium', 0.3), f, (cw / 2 + 0.035, 0.84, 0), r=0.008)
    for sz in (-1, 1):
        L.box(f'{name}_handle_arm{sz}', (0.05, 0.016, 0.016), M.steel('aluminium', 0.3), f, (cw / 2 + 0.012, 0.84, sz * (cd / 2 - 0.06)), r=0.006)
    top = 0.7325
    # The opened 1U server: tray, green board, CPUs under heatsinks, RAM, fans and a status LED.
    sv = f.at((-0.1, top, 0.02), 0.12)
    L.box(name + '_tray', (0.44, 0.012, 0.36), M.steel('#3b3d45', 0.45), sv, (0, 0.006, 0), r=0.004)
    for sx in (-1, 1):
        L.box(f'{name}_side{sx}', (0.008, 0.04, 0.36), M.steel('#3b3d45', 0.45), sv, (sx * 0.216, 0.02, 0), r=0.002)
    L.box(name + '_front', (0.44, 0.044, 0.012), M.steel('#2b2c33', 0.45), sv, (0, 0.022, 0.174), r=0.003)
    L.box(name + '_board', (0.4, 0.005, 0.3), M.pcb(), sv, (0, 0.015, -0.01), r=0.002)
    for i, x in enumerate((-0.1, 0.06)):
        L.box(f'{name}_cpu{i}', (0.07, 0.006, 0.07), M.steel('#2b2c33', 0.35), sv, (x, 0.02, -0.02), r=0.003)
        for k in range(7):
            L.box(f'{name}_sink{i}_{k}', (0.064, 0.03, 0.004), M.steel('aluminium', 0.35), sv, (x, 0.038, -0.05 + k * 0.01), r=0.001)
    for k in range(6):
        L.box(f'{name}_ram{k}', (0.006, 0.026, 0.11), M.paint('#1f3d2c', 0.5), sv, (0.15 + (k % 3) * 0.012, 0.031, -0.06 + (k // 3) * 0.13), r=0.001)
    for i in range(3):
        L.cylinder(f'{name}_fan{i}', 0.018, 0.03, M.steel('#2b2c33', 0.45), sv, (-0.12 + i * 0.12, 0.034, -0.15), (math.pi / 2, 0, 0), segments=20, bev=0.002)
    leds(name + '_led', sv, (0.15, 0.03, 0.181), (0.014, 0, 0), 3, [LED_GREEN, LED_GREEN, LED_AMBER])
    # A laptop, open, its screen glowing teal.
    lp = f.at((0.17, top, -0.06), 1.1)
    L.box(name + '_laptop', (0.3, 0.016, 0.21), M.steel('#2b2c33', 0.4), lp, (0, 0.008, 0), r=0.008)
    L.box(name + '_laptop_keys', (0.26, 0.002, 0.1), M.steel('#1d1e22', 0.6), lp, (0, 0.017, 0.02), r=0.002)
    L.box(name + '_laptop_lid', (0.3, 0.2, 0.012), M.steel('#2b2c33', 0.4), lp, (0, 0.105, -0.115), (-0.3, 0, 0), r=0.008)
    L.box(name + '_laptop_lcd', (0.27, 0.17, 0.002), M.glow('#3fbfb4', 0.75), lp, (0, 0.106, -0.107), (-0.3, 0, 0), r=0.001)
    # Bottom shelf: the toolbox and a tidy coil of patch cable.
    toolbox(name + '_tools', f, (-0.1, 0.2125, 0.0), 0.15)
    coil = L.torus(name + '_coil', 0.085, 0.008, M.rubber('cableBlue'), f, (0.19, 0.2205, 0.04), (math.pi / 2, 0, 0))
    coil.scale = (1.0, 1.0, 0.35)
    return f


def pi_cluster(name, frame, pos, yaw=0.0, boards=4):
    """A stack of single-board computers on brass standoffs, each with chips, a fan and status lights."""
    f = frame.at(pos, yaw)
    brass = M.steel('#b08d57', 0.35)
    for i in range(boards):
        y = 0.012 + i * 0.034
        L.box(f'{name}_board{i}', (0.085, 0.003, 0.056), M.pcb(), f, (0, y, 0), r=0.001)
        L.box(f'{name}_soc{i}', (0.016, 0.003, 0.016), M.steel('#1d1e22', 0.4), f, (-0.01, y + 0.003, 0.0), r=0.001)
        L.box(f'{name}_usb{i}', (0.018, 0.014, 0.014), M.steel('aluminium', 0.3), f, (0.036, y + 0.009, -0.016), r=0.001)
        L.box(f'{name}_eth{i}', (0.016, 0.013, 0.02), M.steel('aluminium', 0.3), f, (0.036, y + 0.008, 0.016), r=0.001)
        L.cylinder(f'{name}_fan{i}', 0.012, 0.006, M.steel('#2b2c33', 0.4), f, (-0.01, y + 0.005, 0.0), segments=16, bev=0.001)
        leds(f'{name}_led{i}', f, (-0.04, y + 0.004, 0.026), (0.006, 0, 0), 2, [LED_GREEN, LED_AMBER], 0.003)
    for sx in (-1, 1):
        for sz in (-1, 1):
            L.cylinder(f'{name}_post{sx}{sz}', 0.0025, 0.034 * boards, brass, f, (sx * 0.038, 0.0, sz * 0.024), segments=8, bev=0.0)
    L.box(f'{name}_base', (0.1, 0.01, 0.07), M.steel('#2b2c33', 0.45), f, (0, 0.005, 0), r=0.003)
    return f


def cable_spool(name, frame, pos, color='cableBlue'):
    """A spool of network cable standing on its side."""
    f = frame.at(pos)
    for sz in (-1, 1):
        L.cylinder(f'{name}_flange{sz}', 0.16, 0.012, M.paint('#5a4636', 0.7), f, (0, 0.16, sz * 0.07), (math.pi / 2, 0, 0), segments=40, bev=0.003)
    L.cylinder(name + '_wind', 0.115, 0.13, M.rubber(color), f, (0, 0.16, -0.065), (math.pi / 2, 0, 0), segments=40, bev=0.01)
    return f
