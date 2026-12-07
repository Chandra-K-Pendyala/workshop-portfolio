"""The furniture and decor that make the room feel lived in (2026-11-04: "improve more and fill the room more").

Chairs at the two desks and a stool at the bench, a reading nook (rug, beanbag, side table and a warm
lamp), a sticky-note board and a plant shelf on the left wall, a coffee cart, a big floor plant, a UPS
beside the racks and a warm light strip under the desk shelves. Tidy as ever: no cables on the floor.

Chairs belong to their stations (hovering a desk lights up its chair), everything else is room decor
('clutter': it bakes into its own atlas and clicking it does nothing).
"""

import math

import bmesh
from mathutils import Vector

import wslib as L
import wsmat as M
import wsprops as W
import wstech as T
from wsroom import CARPET_Y
from wslib import WORLD

MIN_X, MIN_Z = -3.0, -2.6
PI = math.pi
TAU = 2 * PI
LEFT = WORLD.at((MIN_X + 0.006, 0, 0), PI / 2)  # the left wall: local x runs toward -Z, local z into the room
DARK_BOOKS = ['bookA', 'bookB', 'bookC', 'bookD', 'bookE', 'bookF', 'bookG', 'bookH', 'paper']
RUG_TOP = 0.03  # W.rug is 3 cm thick


# ----------------------------------------------------------------------------- builders


def task_chair(name, frame, pos, yaw, fabric='#3d5c5e', back_h=0.46):
    """An ergonomic office chair: five-star base on casters, gas lift, padded seat and back, armrests.
    The seat faces local +Z."""
    f = frame.at(pos, yaw)
    dark = M.steel('#2b2c33', 0.4)
    alu = M.metal('aluminium', 0.3)
    fab = M.fabric(fabric, sheen=0.35)
    for i in range(5):
        a = i / 5 * TAU + 0.31
        sx, sz = math.sin(a), math.cos(a)
        L.box(f'{name}_spoke{i}', (0.045, 0.035, 0.3), dark, f, (sx * 0.15, 0.08, sz * 0.15), (0, a, 0), r=0.012)
        L.sphere(f'{name}_wheel{i}', 0.03, M.paint('#1f2024', 0.5), f, (sx * 0.29, 0.03, sz * 0.29), scale=(0.7, 1, 1),
                 segments=16, rings=10)
    L.cylinder(name + '_hub', 0.05, 0.06, dark, f, (0, 0.05, 0), bev=0.008)
    L.cylinder(name + '_sleeve', 0.032, 0.16, dark, f, (0, 0.1, 0), bev=0.004)
    L.cylinder(name + '_lift', 0.022, 0.18, alu, f, (0, 0.25, 0), bev=0.003)
    L.box(name + '_mech', (0.22, 0.05, 0.24), dark, f, (0, 0.44, 0), r=0.012)
    L.box(name + '_seat', (0.5, 0.09, 0.48), fab, f, (0, 0.51, 0.02), r=0.04, soft=1)
    L.box(name + '_spine', (0.06, 0.34, 0.035), dark, f, (0, 0.63, -0.25), (-0.08, 0, 0), r=0.012)
    L.box(name + '_back', (0.46, back_h, 0.07), fab, f, (0, 0.66 + back_h / 2, -0.285), (-0.12, 0, 0), r=0.035, soft=1)
    L.box(name + '_lumbar', (0.3, 0.07, 0.03), dark, f, (0, 0.76, -0.25), (-0.1, 0, 0), r=0.012)
    for s in (-1, 1):
        L.box(f'{name}_armbar{s}', (0.13, 0.02, 0.05), dark, f, (s * 0.2, 0.455, -0.02), r=0.008)
        L.box(f'{name}_armpost{s}', (0.035, 0.24, 0.05), dark, f, (s * 0.265, 0.58, -0.02), r=0.012)
        L.box(f'{name}_arm{s}', (0.07, 0.03, 0.25), M.rubber('#2b2c33'), f, (s * 0.265, 0.715, 0.0), r=0.012)


def shop_stool(name, frame, pos, h=0.62):
    """A round wooden shop stool on four splayed steel legs with a foot ring."""
    f = frame.at(pos)
    dark = M.steel('#2b2c33', 0.4)
    L.cylinder(name + '_seat', 0.17, 0.045, M.wood('walnut', direction='X', scale=5), f, (0, h - 0.045, 0), segments=48, bev=0.012)
    L.cylinder(name + '_plate', 0.12, 0.03, dark, f, (0, h - 0.075, 0), segments=32, bev=0.005)
    for i in range(4):
        a = i / 4 * TAU + PI / 4
        top = (math.sin(a) * 0.105, h - 0.07, math.cos(a) * 0.105)
        bot = (math.sin(a) * 0.2, 0.012, math.cos(a) * 0.2)
        L.tube(f'{name}_leg{i}', [top, bot], 0.012, dark, frame=f, resolution=2)
        L.cylinder(f'{name}_foot{i}', 0.017, 0.012, M.rubber('cable'), f, (bot[0], 0, bot[2]), segments=12, bev=0.002)
    ring_r = 0.2 - (0.25 / (h - 0.07)) * 0.095
    L.torus(name + '_footring', ring_r, 0.008, dark, f, (0, 0.25, 0), (PI / 2, 0, 0), seg=48, tube_seg=8)


def beanbag(name, frame, pos, yaw=0.0, color='#3f6461', r=0.44, h_back=0.6, h_front=0.3, seed=5):
    """A slouchy beanbag: a wide sack, high at the back and low at the front, with a seat pressed into it.
    The seat faces local +Z."""
    rr = L.rng(seed)
    bm = bmesh.new()
    # An icosphere: no pole of thin wedges in the seat (those baked into a dark star).
    bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1.0)
    for v in bm.verts:
        ux, uz, uy = v.co.x, v.co.y, v.co.z  # build with the sphere's z as our up
        t = (uy + 1) / 2
        spread = r * (1.0 + 0.16 * (1 - t))  # wider at the bottom
        x, z = ux * spread, uz * spread
        hh = h_front + (h_back - h_front) * (1 - uz) / 2  # the top slopes down toward the front
        y = hh * t
        if uy < -0.4:  # squash the bottom flat onto the floor
            y = hh * 0.3 * ((uy + 1) / 0.6) ** 3
        if uy > 0:
            # the seat: a pocket pressed in just in front of the middle
            d2 = (x / (0.5 * r)) ** 2 + ((z - 0.12 * r) / (0.5 * r)) ** 2
            y -= 0.17 * math.exp(-d2) * uy
        y += (rr.random() - 0.5) * 0.01
        v.co = Vector((x, max(0.0, y), z))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = L.mesh_object(name, bm, M.fabric(color, rough=0.85, sheen=0.55, fuzz=0.15), frame, pos, (0, yaw, 0))
    L.subsurf(obj, 1)
    return L.finalize(obj, sharp_deg=None)


def side_table(name, frame, pos, r=0.21, h=0.5):
    """A round walnut side table on three splayed legs, with a lower shelf."""
    f = frame.at(pos)
    wood = M.wood('walnut', direction='X', scale=5)
    L.cylinder(name + '_top', r, 0.03, wood, f, (0, h - 0.03, 0), segments=48, bev=0.008)
    L.cylinder(name + '_shelf', r * 0.62, 0.015, wood, f, (0, 0.2, 0), segments=40, bev=0.004)
    for i in range(3):
        a = i / 3 * TAU + 0.5
        L.tube(f'{name}_leg{i}', [(math.sin(a) * r * 0.5, h - 0.03, math.cos(a) * r * 0.5),
                                  (math.sin(a) * r * 0.82, 0.0, math.cos(a) * r * 0.82)], 0.011, M.steel('#2b2c33', 0.4),
               frame=f, resolution=2)


def table_lamp(name, frame, pos, h=0.42, shade_r=0.13, energy=55.0):
    """A ceramic table lamp with a drum shade, lit from inside (the light pools above and below it)."""
    f = frame.at(pos)
    L.lathe(name + '_base', [(0, 0), (0.07, 0), (0.075, 0.01), (0.066, 0.07), (0.035, 0.15), (0.018, 0.17), (0, 0.17)],
            M.ceramic('#2f5a57', 0.3), f)
    L.cylinder(name + '_stem', 0.008, h - 0.2, M.metal('#c9a25a', 0.3), f, (0, 0.17, 0), bev=0.002)
    shade = [(shade_r, 0.0), (shade_r * 0.8, 0.17), (shade_r * 0.78, 0.17), (shade_r * 0.98, 0.0)]
    L.lathe(name + '_shade', shade, M.glow('#f1c489', 1.1), f, (0, h - 0.12, 0), segments=48)
    W.point_light(name + '_light', f, (0, h - 0.04, 0), energy, color=tuple(L.hexcol('#f1c489')[:3]), radius=0.05)


def kanban(name, frame, pos, w=0.86, h=0.66, seed=7):
    """A whiteboard with three columns of sticky notes (to do, doing, done), facing +Z."""
    f = frame.at(pos)
    ink = M.paint('#3b4a5a', 0.6, bump=0.0)
    alu = M.metal('aluminium', 0.3)
    L.box(name, (w, h, 0.02), M.paint('#e6e3dc', 0.35, bump=0.0), f, (0, 0, 0.01), r=0.006)
    for s in (-1, 1):
        L.box(f'{name}_rail_h{s}', (w + 0.03, 0.018, 0.026), alu, f, (0, s * (h / 2 + 0.006), 0.013), r=0.005)
        L.box(f'{name}_rail_v{s}', (0.018, h + 0.03, 0.026), alu, f, (s * (w / 2 + 0.006), 0, 0.013), r=0.005)
    for k in (1, 2):
        L.box(f'{name}_col{k}', (0.005, h - 0.1, 0.002), ink, f, (-w / 2 + k * w / 3, -0.03, 0.021), r=0.0)
    L.box(name + '_rule', (w - 0.06, 0.004, 0.002), ink, f, (0, h / 2 - 0.085, 0.021), r=0.0)
    for k, label in enumerate(['TO DO', 'DOING', 'DONE']):
        L.text(f'{name}_head{k}', f, (-w / 2 + (k + 0.5) * w / 3, h / 2 - 0.05, 0.0205), label, 0.04, ink, extrude=0.0006)
    colors = ['#e8c872', '#72c9c3', '#e09a5c', '#d9776b', '#e8c872', '#9fc98a']
    rr = L.rng(seed)
    for k, n in enumerate([4, 2, 3]):
        cx = -w / 2 + (k + 0.5) * w / 3
        for i in range(n):
            dx = (0.045 if i % 2 else -0.045) + rr.uniform(-0.01, 0.01)
            y = h / 2 - 0.15 - i * 0.105 + rr.uniform(-0.01, 0.01)
            c = colors[(k * 3 + i) % len(colors)]
            L.box(f'{name}_note{k}{i}', (0.078, 0.078, 0.002), M.paint(c, 0.8, bump=0.0), f, (cx + dx, y, 0.022),
                  (0, 0, rr.uniform(-0.12, 0.12)), r=0.001)
            # a scribbled line or two on each note
            for j in range(2):
                L.box(f'{name}_note{k}{i}_ln{j}', (0.05 - j * 0.015, 0.004, 0.001), ink, f,
                      (cx + dx - j * 0.007, y + 0.012 - j * 0.02, 0.0235), (0, 0, rr.uniform(-0.1, 0.1)), r=0.0)
    L.box(name + '_tray', (w * 0.5, 0.014, 0.045), alu, f, (w * 0.15, -h / 2 - 0.022, 0.024), r=0.004)
    for i, c in enumerate(['#2f6f6a', '#c27a4a', '#3b4a5a']):
        L.cylinder(f'{name}_marker{i}', 0.0075, 0.11, M.paint(c, 0.5), f, (w * 0.03 + i * 0.07, -h / 2 - 0.006, 0.026),
                   (0, 0, PI / 2), segments=12, bev=0.002)


def coffee_cart(name, frame, pos, yaw=0.0):
    """A two-tier rolling cart: an espresso machine, a grinder, mugs and a bag of beans; a basket below."""
    f = frame.at(pos, yaw)
    w, d, h = 0.62, 0.42, 0.84
    post = M.steel('#2b2c33', 0.4)
    shelf = M.wood('walnutDark', direction='X', scale=4)
    for sx in (-1, 1):
        for sz in (-1, 1):
            x, z = sx * (w / 2 - 0.025), sz * (d / 2 - 0.025)
            L.cylinder(f'{name}_post{sx}{sz}', 0.012, h - 0.04, post, f, (x, 0.04, z), segments=16, bev=0.003)
            L.sphere(f'{name}_wheel{sx}{sz}', 0.022, M.paint('#1f2024', 0.5), f, (x, 0.022, z), segments=16, rings=8)
    for k, y in enumerate((0.24, h - 0.0125)):
        L.box(f'{name}_shelf{k}', (w, 0.025, d), shelf, f, (0, y, 0), r=0.006)
        for sz in (-1, 1):
            L.box(f'{name}_rail{k}{sz}', (w - 0.03, 0.012, 0.012), post, f, (0, y + 0.06, sz * (d / 2 - 0.025)), r=0.004)
    top = h
    em = f.at((-0.11, top, -0.04))
    L.box(name + '_em_body', (0.24, 0.3, 0.26), M.metal('aluminium', 0.28), em, (0, 0.15, 0), r=0.025)
    L.box(name + '_em_lid', (0.2, 0.012, 0.2), M.steel('#2b2c33', 0.4), em, (0, 0.305, -0.01), r=0.004)
    L.box(name + '_em_panel', (0.19, 0.11, 0.008), M.steel('#2b2c33', 0.4), em, (0, 0.225, 0.13), r=0.004)
    L.cylinder(name + '_em_gauge', 0.022, 0.008, M.paint('#f1ede4', 0.5), em, (0.05, 0.235, 0.134), (PI / 2, 0, 0), segments=24, bev=0.002)
    T.knob(name + '_em_knob', em, (-0.05, 0.235, 0.134), 0.013, 'aluminium')
    T.leds(name + '_em_led', em, (-0.005, 0.2, 0.135), (0.012, 0, 0), 2, [T.LED_AMBER, T.LED_GREEN], 0.004)
    L.cylinder(name + '_em_group', 0.032, 0.035, M.metal('aluminium', 0.25), em, (0, 0.105, 0.115), segments=24)
    L.box(name + '_em_handle', (0.022, 0.02, 0.12), M.steel('#1f2024', 0.4), em, (0.02, 0.105, 0.2), (0, 0.35, 0), r=0.008)
    L.box(name + '_em_tray', (0.2, 0.014, 0.08), M.steel('#2b2c33', 0.35), em, (0, 0.007, 0.13), r=0.004)
    L.lathe(name + '_em_cup', [(0, 0), (0.024, 0), (0.028, 0.045), (0.026, 0.047), (0.022, 0.006), (0, 0.006)],
            M.ceramic('#f1ede4', 0.25), em, (0, 0.014, 0.13))
    gr = f.at((0.13, top, -0.07))
    L.cylinder(name + '_gr_base', 0.055, 0.15, M.steel('#2b2c33', 0.4), gr, (0, 0, 0), segments=32, bev=0.008)
    L.cylinder(name + '_gr_hopper', 0.04, 0.09, M.glass(), gr, (0, 0.15, 0), segments=32, bev=0.004, r_top=0.055)
    L.cylinder(name + '_gr_beans', 0.042, 0.04, M.paint('#4a2e22', 0.7, bump=0.2), gr, (0, 0.152, 0), segments=24, bev=0.003, r_top=0.047)
    W.mug(name + '_mug1', f, (0.2, top, 0.1), '#2f6f6a')
    W.mug(name + '_mug2', f, (0.07, top, 0.13), '#c27a4a')
    bag = f.at((0.25, top, -0.1), -0.3)
    L.box(name + '_bag', (0.09, 0.15, 0.055), M.paint('#6b4a3a', 0.8), bag, (0, 0.075, 0), r=0.012)
    L.box(name + '_bag_fold', (0.09, 0.02, 0.03), M.paint('#6b4a3a', 0.8), bag, (0, 0.158, 0), r=0.006)
    L.box(name + '_bag_label', (0.06, 0.05, 0.002), M.paint('#e8c872', 0.8), bag, (0, 0.08, 0.029), r=0.001)
    T.storage_box(name + '_basket', f, (-0.13, 0.2525, 0.0), (0.28, 0.12, 0.3), '#3b4a44')
    for i in range(3):
        L.lathe(f'{name}_jar{i}', [(0, 0), (0.035, 0), (0.037, 0.1), (0.03, 0.11), (0.03, 0.125), (0, 0.125)],
                M.glass() if i != 1 else M.ceramic('#d9d6cf', 0.3), f, (0.1 + i * 0.075, 0.2525, 0.02 * (i - 1)))
    W.plant(name + '_plant', f, (-0.22, top, 0.12), 'succulent', seed=91, scale=0.8, pot_color='#d9d6cf')


def ups(name, frame, pos, yaw=0.0):
    """A tower UPS with a small status display, LEDs and vents, facing +Z."""
    f = frame.at(pos, yaw)
    L.box(name, (0.2, 0.44, 0.46), M.steel('#2b2c33', 0.4), f, (0, 0.22, 0), r=0.015)
    L.box(name + '_face', (0.17, 0.4, 0.01), M.steel('#1f2024', 0.4), f, (0, 0.22, 0.231), r=0.006)
    lcd = L.box(name + '_lcd', (0.09, 0.045, 0.004), M.glow('#72c9c3', 1.4), f, (0, 0.35, 0.237), r=0.002)
    W.dynamic(lcd, 'glow:ups')
    T.leds(name + '_led', f, (-0.03, 0.3, 0.237), (0.03, 0, 0), 3, [T.LED_GREEN, T.LED_GREEN, T.LED_AMBER], 0.005)
    T.knob(name + '_btn', f, (0, 0.255, 0.236), 0.013, 'aluminium')
    T.vents(name + '_vent', f, (0, 0.12, 0.237), 0.13, 0.12, rows=5)


def wall_shelf(name, frame, pos, w=0.46, d=0.18):
    """A floating walnut shelf on two black brackets (frame: +Z out of the wall)."""
    f = frame.at(pos)
    L.box(name, (w, 0.025, d), M.wood('walnutDark', direction='X', scale=4), f, (0, 0, d / 2), r=0.006)
    for s in (-1, 1):
        L.box(f'{name}_bracket{s}', (0.02, 0.09, 0.02), M.steel('#2b2c33', 0.4), f, (s * (w / 2 - 0.06), -0.055, 0.012), r=0.004)
        L.box(f'{name}_arm{s}', (0.02, 0.012, d - 0.03), M.steel('#2b2c33', 0.4), f, (s * (w / 2 - 0.06), -0.018, d / 2), r=0.003)


# ----------------------------------------------------------------------------- the room


def chairs():
    # The main desk: pulled out a little and turned, as if its owner just stood up.
    with L.building('desk'):
        task_chair('desk_chair', WORLD, (-1.74, CARPET_Y, -0.32), -PI / 2 + 0.45, fabric='#3d5c5e')
    with L.building('monitoring'):
        task_chair('mon_chair', WORLD, (1.82, CARPET_Y, -1.42), PI - 0.35, fabric='#4a4f57')
    with L.building('projects'):
        shop_stool('proj_stool', WORLD, (0.42, CARPET_Y, 1.72))


def lounge():
    """A reading nook between the contact corner and the bench: a rug, a beanbag, a side table and a
    warm lamp, with a knitted pouf nearby."""
    with L.building('clutter'):
        W.rug('nook_rug', WORLD, (-1.35, CARPET_Y, 1.8), 0.7, color='#6e4030', inner='#8a5440')
        beanbag('nook_beanbag', WORLD, (-1.45, CARPET_Y + RUG_TOP - 0.004, 1.88), 0.85)
        side_table('nook_table', WORLD, (-2.24, 0.0, 1.5))
        table_lamp('nook_lamp', WORLD, (-2.27, 0.5, 1.45))
        W.book_stack('nook_books', WORLD, (-2.14, 0.5, 1.58), count=2, seed=51, colors=DARK_BOOKS)
        W.mug('nook_mug', WORLD, (-2.24, 0.215, 1.5), '#d9d6cf')
        W.pouf('nook_pouf', WORLD, (-0.35, CARPET_Y, 2.0), color='#3a4148', segments=72)


def walls():
    with L.building('clutter'):
        # The sprint board above the printer, between the main desk and the contact corner.
        kanban('kanban', LEFT, (-1.22, 1.68, 0.0))
        # A plant shelf above the contact corner's picture, the pothos trailing down beside it.
        wall_shelf('ct_shelf', LEFT, (-1.92, 1.74, 0.0))
        W.plant('ct_shelf_plant', LEFT, (-2.04, 1.7525, 0.1), 'leafy', seed=61, scale=0.72, pot_color='#3b3d45')
        W.vine('ct_shelf_vine', LEFT, [(-2.1, 1.8, 0.15), (-2.15, 1.66, 0.16), (-2.16, 1.46, 0.14), (-2.13, 1.26, 0.12)],
               seed=62, leaf=0.065, facing=0.0)
        W.book_stack('ct_shelf_books', LEFT, (-1.8, 1.7525, 0.09), count=3, seed=63, colors=DARK_BOOKS)
    with L.building('desk'):
        # A warm light strip under the lower desk shelf, washing the wall behind the monitors.
        shelf = WORLD.at((MIN_X + 0.12, 0, -0.28), PI / 2)
        L.box('desk_shelf_led', (1.15, 0.008, 0.014), M.glow('#f1c489', 2.4), shelf, (0, 1.6, 0.09), r=0.003)


def corner_bits():
    with L.building('clutter'):
        coffee_cart('coffee', WORLD, (2.24, CARPET_Y, -0.75), 0.0)
        W.plant('big_monstera', WORLD, (2.68, 0.0, 0.32), 'monstera', seed=17, scale=1.3, pot_color='terracotta')
    with L.building('homelab'):
        ups('hl_ups', WORLD, (1.2, CARPET_Y, -1.2), 0.0)


def front_edge():
    """Low things along the open front edges, so the room does not end in bare planks."""
    with L.building('clutter'):
        # A wooden crate of books and a folded blanket at the front of the bench.
        cf = WORLD.at((0.75, 0.0, 2.34), 0.08)
        crate = M.wood('#a0704a', direction='X', scale=5)
        L.box('crate_base', (0.5, 0.02, 0.32), crate, cf, (0, 0.01, 0), r=0.004)
        for s in (-1, 1):
            for k in range(2):
                L.box(f'crate_slat{s}{k}', (0.5, 0.08, 0.018), crate, cf, (0, 0.06 + k * 0.11, s * 0.151), r=0.004)
                L.box(f'crate_side{s}{k}', (0.018, 0.08, 0.3), crate, cf, (s * 0.241, 0.06 + k * 0.11, 0), r=0.004)
        W.books('crate_books', cf, (-0.06, 0.02, 0.0), 0.34, 0.2, 0.15, seed=81, colors=DARK_BOOKS, lean=False)
        L.box('crate_blanket', (0.22, 0.06, 0.26), M.fabric('#8a5440', sheen=0.5), cf, (0.13, 0.25, 0.0), (0, 0.1, 0), r=0.025, soft=1)
        # A fern by the front-right corner bin.
        W.plant('corner_fern', WORLD, (2.78, 0.0, 1.92), 'fern', seed=88, scale=1.25, pot_color='#3b3d45')


def rack_spill(energy=16.0):
    """A faint glow from each rack's glass door onto the floor in front of it: the racks' own lights are
    behind glass, which Cycles does not let through to light the room."""
    import wsroom as R
    for name, x, color in (('k8s_spill', -0.12, '#6ff2c0'), ('hl_spill', 0.63, '#7fb8ff')):
        light = R.area_light(name, (x, 1.0, -0.5), (x, 0.0, 0.6), 0.55, energy, tuple(L.hexcol(color)[:3]), size_y=1.4)
        light.visible_camera = False
        light.visible_glossy = False
        light.visible_transmission = False


def build():
    rack_spill()
    chairs()
    lounge()
    walls()
    corner_bits()
    front_edge()
