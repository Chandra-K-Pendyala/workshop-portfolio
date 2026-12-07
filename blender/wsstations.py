"""The nine stations of the night server-room workshop, plus the floor clutter between them.

Positions are mirrored in src/experience (layout.ts, stations/registry.ts). Each station is built
in its own frame where +Z faces into the room. Objects the website animates or re-skins are tagged
with W.dynamic(). Nothing here contains personal content: names and text live in the private repo.
"""

import math

from mathutils import Vector

import wslib as L
import wsmat as M
import wsprops as W
import wsscreens as SC
import wsnet as N
import wstech as T
import wsdecor as D
from wsroom import CARPET_Y
from wslib import WORLD

MIN_X, MIN_Z = -3.0, -2.6
PI = math.pi


def _note(text_body, color='butter'):
    def make(name, frame, p):
        obj = L.box(name, (0.13, 0.004, 0.1), M.paint(color, 0.8), frame, (p[0] - 0.05, p[1] + 0.002, p[2] + 0.04), (0, 0.2, 0), r=0.001)
        txt = L.text(name + '_txt', frame, (p[0] - 0.05, p[1] + 0.0046, p[2] + 0.04), text_body, 0.012, M.paint('#6b5a80', 0.7),
                     rot=(-PI / 2, 0.2, 0))
        return [obj, txt]
    return make


def _usb(name, frame, p):
    return L.box(name, (0.05, 0.012, 0.018), M.paint('softBlue', 0.45), frame, (p[0] + 0.1, p[1] + 0.006, p[2] - 0.05), (0, -0.4, 0), r=0.004)


def _sd_cards(name, frame, p):
    return L.box(name, (0.03, 0.004, 0.036), M.paint('peach', 0.5), frame, (p[0] + 0.08, p[1] + 0.002, p[2] + 0.05), (0, 0.3, 0), r=0.002)


def _coil(name, frame, p):
    return L.torus(name, 0.07, 0.008, M.rubber('cable'), frame, (p[0] - 0.03, p[1] + 0.009, p[2]), (PI / 2, 0, 0))


def _screws(name, frame, p):
    return L.box(name, (0.12, 0.03, 0.08), M.paint('mint', 0.5), frame, (p[0], p[1] + 0.015, p[2]), (0, 0.15, 0), r=0.008)


def _paper(name, frame, p):
    return L.box(name, (0.2, 0.02, 0.28), M.paint('paper', 0.85), frame, (p[0], p[1] + 0.01, p[2]), r=0.002)


# Small surprises inside the drawer cabinet (bottom drawer first). The note's text is generic.
DRAWER_CONTENTS = {
    0: [_paper],
    1: [_screws, _sd_cards],
    2: [_coil, _usb],
    3: [_note("IT'S ALWAYS DNS"), _usb],
}
DARK_BOOKS = ['bookA', 'bookB', 'bookC', 'bookD', 'bookE', 'bookF', 'bookG', 'bookH', 'paper']


def desk():
    f = WORLD.at((MIN_X + 0.42, 0, -0.35), PI / 2)
    top = 0.78
    with L.building('desk'):
        T.trestle_desk('desk', f, (0, 0, 0), 2.0, 0.84, top)
        T.dark_monitor('desk_main', f, (0.18, top, -0.2), 0.0, 0.98, 0.56, SC.screen('terminal', 2.6), 'desk-main')
        T.dark_monitor('desk_side', f, (-0.64, top, -0.14), 0.32, 0.5, 0.32, SC.screen('code', 2.2),
                       'desk-side', 0.14)
        T.dark_keyboard('desk_kbd', f, (0.12, top, 0.16))
        L.box('desk_pad', (0.26, 0.005, 0.22), M.fabric('#26272d', sheen=0.2), f, (0.6, top + 0.0025, 0.17), r=0.003)
        L.sphere('desk_mouse', 0.03, M.steel('#2b2c33', 0.4), f, (0.6, top + 0.017, 0.17), scale=(0.8, 0.42, 1.2))
        T.dark_desk_lamp('desk_lamp', f, (0.9, top, -0.26), -2.3)
        W.mug('desk_mug', f, (-0.3, top, 0.24), '#2f6f6a')
        W.rubber_duck('desk_duck', f, (-0.95, top, -0.26), 0.5)
        L.box('pi_case', (0.1, 0.03, 0.07), M.steel('#2b2c33', 0.45), f, (0.62, top + 0.015, -0.3), r=0.008)
        T.leds('pi_led', f, (0.585, top + 0.02, -0.264), (0.018, 0, 0), 3, [T.LED_GREEN, T.LED_AMBER, T.LED_GREEN], 0.004)
        mf = f.at((-0.52, top, 0.24), 0.3)
        L.box('multimeter', (0.08, 0.025, 0.15), M.paint('#d9b23c', 0.5), mf, (0, 0.0125, 0), r=0.01)
        L.box('multimeter_face', (0.06, 0.004, 0.05), M.glow('#c9f2d8', 1.2), mf, (0, 0.027, -0.035), r=0.002)
        T.knob('multimeter_dial', mf, (0, 0.03, 0.02), 0.018, 'charcoal')
        tc = f.at((-0.95, top, 0.18))
        L.cylinder('tool_cup', 0.035, 0.1, M.steel('gunmetal', 0.4), tc, (0, 0, 0))
        for i, c in enumerate(['orange', 'teal', 'orange']):
            L.cylinder(f'driver{i}', 0.008, 0.16, M.paint(c, 0.45), tc, (0.012 * (i - 1), 0.04, 0.0), (0.16 * (i - 1), 0, 0.12 * (i - 1)),
                       segments=12, bev=0.002)
        W.notebook('desk_notebook', f, (-0.05, top, 0.3), -0.15, '#3b5a5a')
        # Under the desk: a bin, a tower and a little stack of audio gear.
        T.trash_can('desk_bin', f, (-0.78, 0, 0.05))
        T.tower_pc('desk_tower', f, (-0.3, 0, -0.1))
        T.amp_box('desk_amp', f, (0.45, 0, -0.08))
        T.amp_box('desk_amp2', f, (0.45, 0.13, -0.1), 0.34, 0.1, 0.26, meter=False)
        T.speaker('desk_speaker', f, (-0.95, 1.22, -0.36), 0.0, 0.2)
        L.box('speaker_shelf', (0.18, 0.02, 0.16), M.steel('charcoal'), f, (-0.95, 1.21, -0.34), r=0.005)
        # Drawer cabinet next to the desk, with a printer on top.
        d = WORLD.at((MIN_X + 0.31, 0, 1.0), PI / 2)
        T.drawer_cabinet('drawers', d, (0, 0, 0), contents=DRAWER_CONTENTS)
        L.box('printer', (0.42, 0.14, 0.32), M.paint('#cfcbc4', 0.5), d, (0, 0.93, 0), r=0.02)
        L.box('printer_slot', (0.3, 0.012, 0.02), M.steel('#2b2c33', 0.5), d, (0, 0.96, 0.15), r=0.003)
        L.box('paper_stack', (0.22, 0.03, 0.3), M.paint('paper', 0.85), d, (0.05, 1.015, -0.02), (0, 0.2, 0), r=0.002)


def career():
    w, d, h = 1.1, 0.42, 2.2
    shelves = [0.08, 0.5, 0.92, 1.34, 1.76]
    f = WORLD.at((MIN_X + 0.21, 0, -2.03), PI / 2)
    st = M.steel('charcoal', 0.45)
    shelf_m = M.wood('walnutDark', direction='Z', scale=4)
    with L.building('career'):
        for i, (x, z) in enumerate([(-1, -1), (1, -1), (-1, 1), (1, 1)]):
            L.box(f'cs_post{i}', (0.035, h, 0.035), st, f, (x * (w / 2 - 0.0175), h / 2, z * (d / 2 - 0.0175)), r=0.006)
        for i, y in enumerate(shelves + [h - 0.02]):
            L.box(f'cs_shelf{i}', (w, 0.03, d), shelf_m, f, (0, y, 0), r=0.008)
        L.box('cs_back', (w - 0.04, h - 0.1, 0.012), M.steel('#2a2c33', 0.6), f, (0, h / 2, -d / 2 + 0.008), r=0.004)
        W.books('cs_books1', f, (-0.12, shelves[0] + 0.015, 0), 0.8, 0.34, 0.27, seed=1, colors=DARK_BOOKS)
        T.storage_box('cs_box1', f, (0.42, shelves[0] + 0.015, 0), (0.2, 0.26, 0.3), '#c9c4bc')
        for i, (accent, x) in enumerate([('orange', -0.32), ('teal', -0.06)]):
            W.frame_art(f'cert{i}', f, (x, shelves[1] + 0.13, -0.05), 0.24, 0.19, tilt=-0.12, frame_color='#2b2c33', mountain=accent,
                        kind='certificate', depth=0.02)
        W.book_stack('cs_stack', f, (0.32, shelves[1] + 0.015, 0), 4, seed=5, colors=DARK_BOOKS)
        W.books('cs_books3', f, (-0.15, shelves[2] + 0.015, 0), 0.7, 0.3, 0.24, seed=7, colors=DARK_BOOKS)
        T.storage_box('cs_box2', f, (0.38, shelves[2] + 0.015, 0), (0.24, 0.2, 0.28), '#b9b3aa')
        for i, (accent, x) in enumerate([('#7fb8ff', -0.32), ('#d4874a', -0.06)]):
            W.frame_art(f'cert{i + 2}', f, (x, shelves[3] + 0.13, -0.05), 0.24, 0.19, tilt=-0.12, frame_color='#2b2c33', mountain=accent,
                        kind='certificate', depth=0.02)
        gl = f.at((0.33, shelves[3] + 0.015, 0))
        L.cylinder('cs_globe_base', 0.045, 0.02, st, gl, (0, 0, 0))
        L.sphere('cs_globe', 0.075, M.paint('#2f4b6e', 0.45), gl, (0, 0.115, 0))
        L.torus('cs_globe_ring', 0.085, 0.005, M.steel('aluminium', 0.3), gl, (0, 0.115, 0), (0, 0, 0.4))
        W.books('cs_books5', f, (-0.1, shelves[4] + 0.015, 0), 0.75, 0.3, 0.22, seed=9, colors=DARK_BOOKS)
        T.amp_box('cs_old_router', f, (0.38, shelves[4] + 0.015, 0), 0.22, 0.06, 0.18, meter=False)
        W.plant('cs_top_plant', f, (-0.3, h - 0.005, 0), 'leafy', seed=61, scale=1.1, pot_color='#d9d6cf')
        W.plant('cs_top_plant2', f, (0.3, h - 0.005, 0), 'fern', seed=62, scale=0.9, pot_color='#3b3d45')
        W.vine('cs_vine', f, [(-0.4, h + 0.1, 0.14), (-0.5, h - 0.2, 0.2), (-0.55, h - 0.75, 0.22), (-0.52, h - 1.2, 0.2)], seed=19)
        W.vine('cs_vine2', f, [(0.4, h + 0.08, 0.14), (0.52, h - 0.25, 0.2), (0.5, h - 0.6, 0.22)], seed=23)


def contact():
    f = WORLD.at((MIN_X + 0.24, 0, 1.97), PI / 2)
    with L.building('contact'):
        walnut = M.wood('walnut', direction='Z', scale=4)
        L.box('ct_cabinet', (0.9, 0.62, 0.45), walnut, f, (0, 0.31, 0), r=0.02)
        for i in range(2):
            L.box(f'ct_door{i}', (0.42, 0.52, 0.02), M.wood('walnutDark', direction='X', scale=5), f, (-0.22 + i * 0.44, 0.31, 0.226), r=0.01)
            L.sphere(f'ct_knob{i}', 0.014, M.metal('#c9a25a', 0.3), f, (-0.04 + i * 0.08, 0.36, 0.25))
        top = 0.62
        rf = f.at((-0.12, top, -0.02), 0.25)
        L.box('radio', (0.38, 0.22, 0.17), M.wood('#6b4128', direction='Y', scale=6), rf, (0, 0.11, 0), r=0.04)
        L.box('radio_grille', (0.17, 0.15, 0.006), M.dots('#3a2a20', '#1d1410', 90.0, 0.3), rf, (-0.08, 0.11, 0.086), r=0.004)
        dial = L.box('radio_dial', (0.12, 0.06, 0.008), M.glow('#ffcf8a', 2.2), rf, (0.1, 0.14, 0.086), r=0.008)
        W.dynamic(dial, 'glow:radio')
        for x in (0.07, 0.13):
            T.knob(f'radio_knob{x}', rf, (x, 0.055, 0.09), 0.016, 'aluminium')
        L.tube('radio_antenna', [(0.15, 0.21, -0.05), (0.2, 0.36, -0.06), (0.25, 0.52, -0.07)], 0.004, M.steel('aluminium', 0.3), frame=rf)
        pf = f.at((0.25, top, 0.02), -0.3)
        L.box('phone_base', (0.2, 0.06, 0.16), M.paint('#d6cfc0', 0.45), pf, (0, 0.03, 0), r=0.025)
        L.cylinder('phone_dial', 0.05, 0.012, M.paint('#3b3d45', 0.4), pf, (0, 0.066, 0.02), (0.35, 0, 0), segments=32, bev=0.003)
        L.capsule('phone_handset', 0.022, 0.15, M.paint('#d6cfc0', 0.45), pf, (0, 0.1, -0.03), (0, 0, PI / 2))
        lt = f.at((0.0, top, 0.14), 0.1)
        L.box('letter_tray', (0.22, 0.02, 0.15), M.steel('iron', 0.5), lt, (0, 0.01, 0), r=0.004)
        for i in range(3):
            L.box(f'envelope{i}', (0.18, 0.004, 0.11), M.paint('paper' if i % 2 else '#e9dfc9', 0.85), lt, (0.005 * i, 0.024 + i * 0.005, 0),
                  (0, 0.08 * (i - 1), 0), r=0.001)
        W.frame_art('ct_picture', f, (0.05, 1.32, -0.21), 0.36, 0.28, frame_color='#2b2c33', colors=('#3d5872', '#d9b48a'), mountain='#2c3b4f')


def cicd():
    f = WORLD.at((-1.65, 0, MIN_Z + 0.36))
    belt_y, belt_z, belt_l = 1.0, 0.12, 1.36
    stage_x = [-0.56, -0.28, 0, 0.28, 0.56]
    with L.building('cicd'):
        T.trestle_desk('cicd_bench', f, (0, 0, 0), 1.6, 0.72, 0.86)
        L.box('cicd_shelf', (1.44, 0.03, 0.6), M.steel('charcoal'), f, (0, 0.2, 0), r=0.008)
        T.cardboard_box('cicd_box1', f, (-0.45, 0.215, 0), (0.42, 0.26, 0.4))
        T.storage_box('cicd_bin', f, (0.05, 0.215, 0), (0.4, 0.22, 0.42), '#4a5a52')
        T.cardboard_box('cicd_box2', f, (0.52, 0.215, 0.02), (0.36, 0.2, 0.36), 0.1)
        L.box('pegboard', (1.5, 0.9, 0.03), M.dots('#3d404a', '#1e1f25', 18.0, 0.22, rough=0.6), f, (0, 1.72, -0.345), r=0.012)
        wf = f.at((-0.58, 1.74, -0.32))
        L.box('wrench_handle', (0.03, 0.24, 0.012), M.steel('aluminium', 0.3), wf, (0, 0, 0), r=0.006)
        L.torus('wrench_head', 0.034, 0.012, M.steel('aluminium', 0.3), wf, (0, 0.14, 0))
        for i, (x, c) in enumerate([(-0.42, 'orange'), (-0.34, 'teal'), (-0.26, 'orange')]):
            sf = f.at((x, 1.7, -0.32))
            L.cylinder(f'peg_driver{i}', 0.005, 0.14, M.steel('aluminium', 0.3), sf, (0, 0.02, 0), bev=0.002)
            L.capsule(f'peg_grip{i}', 0.016, 0.06, M.paint(c, 0.45), sf, (0, -0.02, 0))
        L.torus('peg_tape', 0.062, 0.026, M.paint('#c9a13b', 0.5), f, (-0.06, 1.86, -0.3))
        L.torus('peg_cable_coil', 0.08, 0.008, M.rubber('cable'), f, (0.16, 1.85, -0.3))
        L.box('peg_shelf', (0.44, 0.03, 0.12), M.steel('charcoal'), f, (0.46, 1.58, -0.27), r=0.008)
        for i, c in enumerate(['#3b5a5a', '#5a4a3a', '#3b3d45']):
            L.cylinder(f'peg_jar{i}', 0.038, 0.1, M.ceramic(c, 0.3), f, (0.32 + i * 0.13, 1.595, -0.27))
        W.string_lights('cicd_lights', f, (-0.74, 2.17, -0.31), (0.74, 2.17, -0.31), 9, 0.07, power=1.6)
        for x in (-belt_l / 2, belt_l / 2):
            L.box(f'belt_leg{x}', (0.05, 0.1, 0.05), M.steel('charcoal'), f, (x, 0.91, belt_z), r=0.012)
            L.cylinder(f'roller{x}', 0.032, 0.2, M.steel('gunmetal', 0.35), f, (x, belt_y, belt_z - 0.1), (PI / 2, 0, 0))
        L.box('belt', (belt_l, 0.05, 0.17), M.rubber('#1f2024'), f, (0, belt_y, belt_z), r=0.02)
        for s in (-1, 1):
            L.box(f'rail{s}', (belt_l + 0.06, 0.035, 0.018), M.steel('gunmetal', 0.35), f, (0, belt_y + 0.012, belt_z + s * 0.095), r=0.008)
        L.box('stage_strip', (1.4, 0.055, 0.006), M.steel('#24252b', 0.6), f, (0, belt_y - 0.035, belt_z + 0.103), r=0.002)
        for i, label in enumerate(['CODE', 'BUILD', 'TEST', 'APPROVE', 'DEPLOY']):
            L.text(f'stage_text{i}', f, (stage_x[i], belt_y - 0.036, belt_z + 0.107), label, 0.028, M.glow('#cfe9e6', 1.4))
        for i in range(3):
            pk = L.box(f'package{i}', (0.08, 0.07, 0.08), M.paint('cardboard', 0.8), f, (-0.45 + i * 0.4, belt_y + 0.062, belt_z), r=0.012)
            W.dynamic(pk, f'package:{i}')
            pk['belt_from'] = list(f.m @ Vector((-belt_l / 2 + 0.04, belt_y + 0.062, belt_z)))
            pk['belt_to'] = list(f.m @ Vector((belt_l / 2 - 0.04, belt_y + 0.062, belt_z)))
        hf = f.at((stage_x[0], belt_y + 0.19, belt_z))
        L.lathe('hopper', [(0.024, 0), (0.028, 0.02), (0.078, 0.1), (0.082, 0.12), (0.075, 0.12), (0.071, 0.1), (0.02, 0.022)],
                M.paint('orange', 0.45), hf)
        L.tube('hopper_arm', [(0, 0.06, -0.06), (0, -0.05, -0.14), (0, -0.17, -0.2)], 0.011, M.steel('charcoal'), frame=hf)
        af = f.at((stage_x[1], 0.86, -0.13))
        robot = {}
        L.cylinder('robot_base', 0.06, 0.05, M.steel('charcoal'), af, r_top=0.07)
        for nm, fn in [('robot_shoulder', lambda: L.sphere('robot_shoulder', 0.038, M.paint('orange', 0.4), af, (0, 0.07, 0))),
                       ('robot_upper', lambda: L.box('robot_upper', (0.048, 0.2, 0.048), M.steel('gunmetal', 0.35), af, (-0.037, 0.16, 0),
                                                     (0, 0, 0.35), r=0.02)),
                       ('robot_elbow', lambda: L.sphere('robot_elbow', 0.03, M.paint('orange', 0.4), af, (-0.072, 0.26, 0))),
                       ('robot_fore', lambda: L.box('robot_fore', (0.038, 0.16, 0.038), M.steel('gunmetal', 0.35), af, (0.0, 0.3, 0),
                                                    (0, 0, -0.2), r=0.015)),
                       ('robot_grip', lambda: L.box('robot_grip', (0.065, 0.024, 0.04), M.paint('orange', 0.4), af, (0.07, 0.36, 0),
                                                    (0, 0, -0.2), r=0.01))]:
            part = fn()
            W.dynamic(part, 'robot:' + nm.split('_')[1])
            robot[nm.split('_')[1]] = part
        # Shoulder carries the whole arm; the elbow carries the forearm and gripper.
        for child in ('upper', 'elbow'):
            L.parent(robot[child], robot['shoulder'])
        for child in ('fore', 'grip'):
            L.parent(robot[child], robot['elbow'])
        tf = f.at((stage_x[2], belt_y, belt_z))
        for s in (-1, 1):
            L.box(f'scanner_post{s}', (0.034, 0.23, 0.034), M.steel('gunmetal', 0.35), tf, (0, 0.115, s * 0.115), r=0.012)
        L.box('scanner_top', (0.058, 0.048, 0.27), M.steel('charcoal', 0.35), tf, (0, 0.24, 0), r=0.02)
        bar = L.box('scanner_light', (0.036, 0.006, 0.21), M.glow('teal', 5), tf, (0, 0.213, 0), r=0.002)
        W.dynamic(bar, 'glow:scanner')
        gf = f.at((stage_x[3], belt_y, belt_z))
        L.box('gate_post', (0.038, 0.15, 0.038), M.steel('charcoal'), gf, (0, 0.075, 0.125), r=0.014)
        for i in range(4):
            arm = L.box(f'gate_arm{i}', (0.046, 0.02, 0.02), M.paint('orange' if i % 2 == 0 else '#e8e4dc', 0.45), gf,
                        (0, 0.14, 0.125 - 0.03 - i * 0.048), r=0.008)
            W.dynamic(arm, 'gate')
            arm['pivot'] = list(gf.m @ Vector((0, 0.14, 0.125)))
            arm['axis'] = [1.0, 0.0, 0.0]
        L.box('gate_box', (0.1, 0.06, 0.1), M.steel('charcoal'), gf, (0.02, -0.07, -0.25), r=0.02)
        btn = L.cylinder('gate_button', 0.03, 0.025, M.glow('#ffb347', 2.5), gf, (0.02, -0.04, -0.25))
        W.dynamic(btn, 'button:approve')
        dock = L.box('deploy_dock', (0.15, 0.03, 0.18), M.glow('#5fe8cf', 1.2), f, (stage_x[4] + 0.03, belt_y + 0.03, belt_z - 0.22), r=0.012)
        W.dynamic(dock, 'glow:dock')
        cl = W.cloud('cicd_cloud', f, (stage_x[4] + 0.03, 1.4, -0.08), 0.19)
        W.dynamic(cl, 'cloud:cicd')


def monitoring():
    f = WORLD.at((1.9, 0, MIN_Z + 0.36))
    top = 0.76
    with L.building('monitoring'):
        T.trestle_desk('mon_desk', f, (0, 0, 0), 1.8, 0.72, top)
        T.dark_monitor('mon_cpu', f, (-0.55, top, -0.08), 0.3, 0.44, 0.29, SC.screen('cpu', 2.4),
                       'mon-cpu', 0.14)
        T.dark_monitor('mon_latency', f, (0, top, -0.14), 0.0, 0.5, 0.31,
                       SC.screen('logs', 2.4), 'mon-latency', 0.14)
        T.dark_monitor('mon_memory', f, (0.48, top, -0.08), -0.3, 0.42, 0.28, SC.screen('memory', 2.4),
                       'mon-memory', 0.14)
        L.box('board_body', (1.16, 0.44, 0.04), M.steel('#24252b', 0.4), f, (0, 1.62, -0.33), r=0.02)
        board = L.plane_mesh('board_screen', 1.1, 0.38, SC.screen('dashboard', 2.2), f, (0, 1.62, -0.309))
        W.dynamic(board, 'screen:mon-board')
        T.tall_lamp('mon_lamp', f, (0.78, top, -0.18))
        hp = f.at((-0.78, top, 0.18))
        L.box('hp_base', (0.1, 0.012, 0.08), M.steel('charcoal'), hp, (0, 0.006, 0), r=0.005)
        L.box('hp_post', (0.016, 0.2, 0.016), M.steel('charcoal'), hp, (0, 0.1, 0), r=0.006)
        L.torus('hp_band', 0.07, 0.012, M.steel('#2b2c33', 0.4), hp, (0, 0.19, 0), arc=PI)
        for s in (-1, 1):
            L.capsule(f'hp_cup{s}', 0.03, 0.02, M.fabric('#3b3d45', sheen=0.3), hp, (s * 0.07, 0.19, 0), (0, 0, PI / 2))
        W.mug('mon_mug', f, (0.3, top, 0.2), '#d9d6cf')
        L.box('mon_router', (0.2, 0.04, 0.13), M.steel('#2b2c33', 0.45), f, (-0.25, top + 0.02, 0.2), r=0.01)
        T.leds('mon_router_led', f, (-0.31, top + 0.025, 0.267), (0.03, 0, 0), 4, [T.LED_GREEN, T.LED_BLUE])
        L.box('mon_notepad', (0.22, 0.01, 0.15), M.paint('paper', 0.85), f, (0.08, top + 0.005, 0.22), (0, -0.2, 0), r=0.003)
        W.book_stack('mon_books', f, (-0.45, 0.0, 0.02), 5, seed=13, colors=DARK_BOOKS)
        T.cardboard_box('mon_box', f, (0.25, 0, -0.05), (0.38, 0.28, 0.36), 0.15)
        T.speaker('mon_speaker', f, (0.62, 0, 0.05), -0.3, 0.3)


def kubernetes():
    w, h, d = 0.72, 1.95, 0.8
    with L.building('kubernetes'):
        f = T.rack_cabinet('k8s_rack', WORLD, (-0.12, 0, -0.95), w, h, d, glow='#6ff2c0')
        iw, idp = w - 0.1, d - 0.16
        T.rack_unit('k8s_ups', f, 0.12, iw, idp, 'ups', 1)
        T.rack_unit('k8s_pcb', f, 0.3, iw, idp, 'pcb', 2)
        node_y = [0.5, 0.72, 0.94]
        pod_colors = ['#6ff2a8', '#6ff2a8', '#6ff2a8', '#ffb347', '#6ff2a8', '#3a3d46', '#6ff2a8', '#6ff2a8', '#3a3d46']
        for n, y in enumerate(node_y):
            L.box(f'k8s_node{n}', (iw, 0.16, idp), M.steel('iron', 0.45), f, (0, y + 0.08, 0), r=0.01)
            L.box(f'k8s_node{n}_face', (iw - 0.02, 0.14, 0.008), M.steel('gunmetal', 0.4), f, (0, y + 0.08, idp / 2 + 0.002), r=0.004)
            for s in range(3):
                x = -iw * 0.28 + s * iw * 0.22
                L.box(f'k8s_bay{n}_{s}', (0.12, 0.08, 0.01), M.steel('#17181c', 0.6), f, (x, y + 0.08, idp / 2 + 0.006), r=0.006)
                pod = L.capsule(f'k8s_pod{n}_{s}', 0.028, 0.07, M.glow(pod_colors[n * 3 + s], 2.2), f, (x, y + 0.08, idp / 2 + 0.018),
                                (0, 0, PI / 2))
                W.dynamic(pod, f'pod:{n}:{s}')
            T.leds(f'k8s_node{n}_led', f, (iw * 0.38, y + 0.11, idp / 2 + 0.008), (0, -0.03, 0), 2, [T.LED_GREEN, T.LED_BLUE], 0.006)
        T.rack_unit('k8s_switch', f, 1.16, iw, idp, 'switch', 3)
        T.rack_unit('k8s_patch', f, 1.24, iw, idp, 'patch', 4)
        T.rack_unit('k8s_srv1', f, 1.34, iw, idp, 'server1u', 5)
        T.rack_unit('k8s_srv2', f, 1.43, iw, idp, 'server1u', 6)
        T.rack_unit('k8s_srv3', f, 1.55, iw, idp, 'server2u', 7)
        # On top: a small helm-wheel badge and a trailing plant, like the reference's crowded rack tops.
        hf = f.at((-0.15, h + 0.12, 0.2))
        L.torus('helm_ring', 0.07, 0.01, M.steel('aluminium', 0.3), hf)
        for i in range(7):
            a = i / 7 * math.tau
            L.tube(f'helm_spoke{i}', [(0, 0, 0), (math.cos(a) * 0.045, math.sin(a) * 0.045, 0), (math.cos(a) * 0.09, math.sin(a) * 0.09, 0)],
                   0.006, M.steel('aluminium', 0.3), frame=hf)
        L.sphere('helm_hub', 0.02, M.paint('teal', 0.4), hf)
        L.box('helm_post', (0.02, 0.08, 0.02), M.steel('charcoal'), hf, (0, -0.09, 0), r=0.006)
        W.plant('k8s_top_plant', f, (0.18, h, -0.1), 'leafy', seed=81, scale=0.9, pot_color='#3b3d45')
        W.vine('k8s_vine', f, [(0.26, h + 0.08, 0.05), (0.33, h - 0.05, 0.3), (0.34, h - 0.4, 0.42), (0.3, h - 0.8, 0.43)], seed=37)


def homelab():
    w, h, d = 0.72, 1.95, 0.8
    with L.building('homelab'):
        f = T.rack_cabinet('hl_rack', WORLD, (0.63, 0, -0.95), w, h, d, glow='#7fb8ff')
        # Foliage spilling over the rack, like the reference: a pothos at the back corner trailing down the side.
        W.plant('hl_top_plant', f, (0.2, h, -0.24), 'leafy', seed=91, scale=0.85, pot_color='#3b3d45')
        W.vine('hl_vine', f, [(0.27, h + 0.07, -0.18), (0.375, h - 0.08, -0.1), (0.38, h - 0.45, -0.02), (0.376, h - 0.85, 0.04)], seed=41)
        iw, idp = w - 0.1, d - 0.16
        T.rack_unit('hl_ups', f, 0.12, iw, idp, 'ups', 11)
        T.rack_unit('hl_nas', f, 0.3, iw, idp, 'nas', 12)
        T.rack_unit('hl_docker', f, 0.48, iw, idp, 'server2u', 13)
        L.box('hl_ai', (iw * 0.7, 0.12, idp), M.steel('iron', 0.45), f, (-iw * 0.12, 0.66 + 0.06, 0), r=0.01)
        ring = L.torus('hl_ai_ring', 0.03, 0.006, M.glow('#6ff2a8', 4), f, (-iw * 0.12, 0.72, idp / 2 + 0.006))
        W.dynamic(ring, 'glow:ai')
        T.rack_unit('hl_shelf', f, 0.84, iw, idp, 'shelf', 14)
        for i in range(3):
            L.box(f'hl_k3s{i}', (0.15, 0.05, 0.15), M.steel('gunmetal' if i % 2 else 'iron', 0.45), f, (-0.2 + i * 0.2, 0.88, 0.1), r=0.01)
            W.led(f'hl_k3s_led{i}', f, (-0.25 + i * 0.2, 0.885, 0.178), T.LED_GREEN, 0.005)
        T.rack_unit('hl_switch', f, 1.0, iw, idp, 'switch', 15)
        T.rack_unit('hl_patch', f, 1.08, iw, idp, 'patch', 16)
        T.rack_unit('hl_shelf2', f, 1.26, iw, idp, 'shelf', 17)
        L.box('hl_pihole', (0.12, 0.04, 0.09), M.paint('#b83a54', 0.45), f, (-0.15, 1.29, 0.12), r=0.012)
        W.led('hl_pihole_led', f, (-0.19, 1.295, 0.167), '#ff6b6b', 0.005)
        T.rack_unit('hl_srv1', f, 1.38, iw, idp, 'server1u', 18)
        T.rack_unit('hl_srv2', f, 1.5, iw, idp, 'server2u', 19)
        # Router on top of the rack, antennas up.
        rf = f.at((-0.1, h, 0.05))
        L.box('hl_router', (0.32, 0.055, 0.2), M.steel('#2b2c33', 0.45), rf, (0, 0.0275, 0), r=0.015)
        for i, x in enumerate((-0.11, 0, 0.11)):
            L.tube(f'hl_antenna{i}', [(x, 0.05, -0.08), (x + (i - 1) * 0.03, 0.18, -0.09), (x + (i - 1) * 0.06, 0.3, -0.11)], 0.008,
                   M.steel('#2b2c33', 0.45), frame=rf)
        T.leds('hl_router_led', rf, (-0.1, 0.03, 0.102), (0.04, 0, 0), 5, [T.LED_GREEN, T.LED_BLUE])
        T.storage_box('hl_top_box', f, (0.2, h, 0.05), (0.2, 0.12, 0.22), '#3b3d45')


def projects():
    f = WORLD.at((0.1, 0, 1.0))
    top = 0.74
    with L.building('projects'):
        T.trestle_desk('proj_bench', f, (0, 0, 0), 1.8, 0.8, top)
        L.box('proj_shelf', (1.6, 0.03, 0.62), M.steel('charcoal'), f, (0, 0.2, 0), r=0.008)
        T.cardboard_box('proj_box', f, (-0.5, 0.215, 0), (0.4, 0.24, 0.4))
        T.storage_box('proj_parts', f, (0.4, 0.215, 0), (0.5, 0.16, 0.36), '#4a5a52')
        for i, x in enumerate((-0.66, -0.22, 0.22, 0.66)):
            L.box(f'proj_mat{i}', (0.32, 0.008, 0.3), M.fabric('#2b2c33', sheen=0.2), f, (x, top + 0.004, 0.04), r=0.003)
        y = top + 0.008
        sf = f.at((-0.66, y, 0.04))
        L.lathe('proj_drum', [(0, 0), (0.06, 0), (0.065, 0.01), (0.065, 0.12), (0.06, 0.13), (0, 0.13)], M.steel('#2f6f6a', 0.4), sf, (-0.05, 0, 0.03))
        L.torus('proj_drum_band', 0.066, 0.006, M.glow('#5fe8cf', 2.0), sf, (-0.05, 0.08, 0.03), (PI / 2, 0, 0))
        tf = sf.at((0.06, 0.07, -0.04), -0.3, -0.25)
        L.box('proj_tablet', (0.17, 0.12, 0.012), M.steel('#24252b', 0.4), tf, (0, 0, 0), r=0.008)
        for i, hh in enumerate([0.35, 0.42, 0.4, 0.5, 0.56, 0.62, 0.6, 0.7]):
            L.box(f'proj_bar{i}', (0.012, 0.08 * hh, 0.002), M.glow('#5fe8cf' if i < 7 else '#ffb347', 2.0), tf,
                  (-0.06 + i * 0.017, -0.04 + 0.04 * hh, 0.007), r=0.0008)
        af = f.at((-0.22, y, 0.04))
        L.box('proj_term', (0.19, 0.13, 0.12), M.steel('gunmetal', 0.4), af, (0, 0.065, 0), r=0.025)
        scr = L.plane_mesh('proj_term_screen', 0.15, 0.095, SC.screen('chat', 2.2), af, (0, 0.07, 0.0605))
        W.dynamic(scr, 'screen:aiops')
        bub = af.at((0.06, 0.23, 0))
        for nm, mk in [('proj_bubble', lambda: L.box('proj_bubble', (0.11, 0.06, 0.025), M.glow('#e9fffb', 1.4), bub, (0, 0, 0), r=0.012)),
                       ('proj_bubble_tail', lambda: L.box('proj_bubble_tail', (0.02, 0.02, 0.02), M.glow('#e9fffb', 1.4), bub, (-0.03, -0.034, 0),
                                                          (0, 0, 0.6), r=0.005))]:
            W.dynamic(mk(), 'bubble')
        vf = f.at((0.22, y, 0.04))
        L.box('proj_tv_foot', (0.14, 0.012, 0.07), M.steel('#24252b', 0.4), vf, (0, 0.006, 0), r=0.005)
        L.box('proj_tv_neck', (0.02, 0.05, 0.015), M.steel('#24252b', 0.4), vf, (0, 0.03, -0.01), r=0.005)
        L.box('proj_tv', (0.34, 0.2, 0.018), M.steel('#24252b', 0.4), vf, (0, 0.15, 0), r=0.01)
        tv = L.plane_mesh('proj_tv_screen', 0.32, 0.18, SC.screen('lake', 1.8), vf, (0, 0.15, 0.0095))
        W.dynamic(tv, 'screen:tv')
        kf = f.at((0.66, y, 0.04))
        L.box('proj_minirack', (0.16, 0.26, 0.16), M.steel('charcoal', 0.45), kf, (0, 0.13, 0), r=0.02)
        for i in range(4):
            L.box(f'proj_unit{i}', (0.13, 0.04, 0.01), M.steel('gunmetal', 0.4), kf, (0, 0.05 + i * 0.055, 0.076), r=0.005)
            W.led(f'proj_rack_led{i}', kf, (0.05, 0.05 + i * 0.055, 0.082), T.LED_AMBER if i == 3 else T.LED_GREEN, 0.006)
        sol = f.at((-0.82, top, -0.3), 0.4)
        L.box('solder_station', (0.14, 0.08, 0.12), M.steel('#2b2c33', 0.45), sol, (0, 0.04, 0), r=0.012)
        L.box('solder_lcd', (0.06, 0.03, 0.004), M.glow('#ff8a5c', 2.0), sol, (0, 0.05, 0.062), r=0.002)
        L.tube('solder_cable', [(0.05, 0.05, -0.05), (0.15, 0.03, -0.08), (0.22, 0.12, -0.02)], 0.005, M.rubber('cable'), frame=sol)
        L.cylinder('solder_iron', 0.008, 0.16, M.steel('aluminium', 0.3), sol, (0.22, 0.12, -0.02), (0, 0, -0.7), bev=0.002)
        W.plant('proj_plant', f, (0.84, top, -0.3), 'succulent', seed=44, pot_color='#d9d6cf')


def cloud_table():
    f = WORLD.at((2.05, 0, 1.15))
    h = 0.55
    y = h + 0.03
    tray_w, tray_d = 1.1, 0.7
    with L.building('cloud'):
        T.trestle_desk('aws_table', f, (0, 0, 0), 1.4, 0.9, h)
        L.box('vpc_tray', (tray_w, 0.03, tray_d), M.steel('#2b2c33', 0.5), f, (0, h + 0.015, 0), r=0.012)
        for s in (-1, 1):
            L.box(f'vpc_rim_z{s}', (tray_w, 0.045, 0.022), M.steel('gunmetal', 0.4), f, (0, h + 0.04, s * (tray_d / 2 - 0.011)), r=0.008)
            L.box(f'vpc_rim_x{s}', (0.022, 0.045, tray_d), M.steel('gunmetal', 0.4), f, (s * (tray_w / 2 - 0.011), h + 0.04, 0), r=0.008)
        tiles = [(0.215, 0.15, '#ffb347'), (0.0, 0.2, '#5fe8cf'), (-0.215, 0.15, '#7fb8ff')]
        for x in (-0.26, 0.26):
            for (z, dz, col) in tiles:
                L.box(f'subnet{x}_{z}', (0.46, 0.012, dz), M.steel('#33353d', 0.6), f, (x, y + 0.006, z), r=0.004)
                edge = L.box(f'subnet_edge{x}_{z}', (0.46, 0.004, 0.008), M.glow(col, 1.6), f, (x, y + 0.013, z + dz / 2 - 0.006), r=0.001)
                W.dynamic(edge, 'glow:subnet')
        L.box('alb', (0.4, 0.045, 0.07), M.steel('gunmetal', 0.4), f, (0, y + 0.035, 0.215), r=0.016)
        L.box('alb_strip', (0.34, 0.006, 0.004), M.glow('#ffb347', 2.0), f, (0, y + 0.04, 0.252), r=0.001)
        for x in (-0.42, 0.42):
            L.box(f'nat{x}', (0.07, 0.05, 0.07), M.steel('iron', 0.45), f, (x, y + 0.037, 0.215), r=0.012)
        for x in (-0.26, 0.26):
            L.box(f'ec2{x}', (0.12, 0.09, 0.1), M.steel('iron', 0.45), f, (x, y + 0.057, 0.0), r=0.016)
            L.box(f'ec2{x}_face', (0.09, 0.012, 0.004), M.glow('#5fe8cf', 2.0), f, (x, y + 0.075, 0.051), r=0.002)
        for x in (-0.26, 0.26):
            for i in range(3):
                L.cylinder(f'rds{x}_{i}', 0.048, 0.028, M.steel('gunmetal' if i % 2 == 0 else 'iron', 0.4), f, (x, y + 0.012 + i * 0.032, -0.215))
            band = L.torus(f'rds_band{x}', 0.049, 0.004, M.glow('#7fb8ff', 2.0), f, (x, y + 0.05, -0.215), (PI / 2, 0, 0))
            W.dynamic(band, 'glow:rds')
        L.torus('igw', 0.065, 0.014, M.steel('aluminium', 0.35), f, (0, h + 0.05, tray_d / 2), arc=PI)
        gf = f.at((0, h, 0.42))
        L.cylinder('globe_stand', 0.028, 0.03, M.steel('charcoal'), gf, (0, 0, 0))
        L.sphere('globe', 0.048, M.paint('#2f4b6e', 0.45), gf, (0, 0.078, 0))
        ring = L.torus('globe_ring', 0.05, 0.003, M.glow('#7fb8ff', 2.0), gf, (0, 0.078, 0), (PI / 2, 0, 0))
        W.dynamic(ring, 'glow:globe')
        bf = f.at((0.61, h, -0.2))
        L.lathe('s3_bucket', [(0, 0), (0.05, 0), (0.052, 0.004), (0.064, 0.11), (0.068, 0.118), (0.062, 0.118), (0.058, 0.11), (0.046, 0.01),
                              (0, 0.01)], M.steel('#2f6f6a', 0.4), bf)
        L.torus('s3_band', 0.059, 0.005, M.glow('#5fe8cf', 2.0), bf, (0, 0.06, 0), (PI / 2, 0, 0))
        bp = f.at((-0.6, h + 0.004, -0.06), 0.12)
        L.box('blueprint', (0.15, 0.003, 0.22), M.dots('#21395c', '#2c4a72', 30.0, 0.06, rough=0.9), bp, (0, 0, 0), r=0.001)
        for i in range(6):
            L.box(f'bp_line{i}', (0.09 - (i % 3) * 0.02, 0.0015, 0.007), M.paint('#cfe0ff', 0.9, bump=0.0), bp,
                  (-0.02 + (i % 3) * 0.01, 0.0025, -0.08 + i * 0.032), r=0.0005)
        cl = W.cloud('aws_cloud', f, (0, h + 0.68, -0.05), 0.28)
        W.dynamic(cl, 'cloud:aws')


def floor_clutter():
    """A few devices and boxes on the floor. No loose cables: the room is tidy (cables run in the wall tray)."""
    with L.building('clutter'):
        y = CARPET_Y
        sv = WORLD.at((-1.45, y, 0.3), 0.4)
        L.box('floor_server', (0.42, 0.2, 0.34), M.steel('#2c2d33', 0.45), sv, (0, 0.1, 0), r=0.02)
        T.leds('floor_server_led', sv, (-0.15, 0.13, 0.172), (0.035, 0, 0), 5, [T.LED_GREEN, T.LED_GREEN, T.LED_AMBER])
        for i in range(3):
            T.knob(f'floor_server_btn{i}', sv, (0.06 + i * 0.045, 0.08, 0.172), 0.012, 'teal' if i == 1 else 'aluminium')
        # Boxes in the front corner, beside the reading nook (wsdecor.py), on the bare planks.
        T.cardboard_box('floor_box1', WORLD, (-2.27, 0.0, 2.36), (0.42, 0.3, 0.36), 0.2)
        T.cardboard_box('floor_box2', WORLD, (-2.22, 0.3, 2.34), (0.3, 0.18, 0.26), -0.15, tape=False)


def extra_clutter():
    """A lived-in but tidy room: papers, a phone, boxes and gear on the racks. No cables on the floor."""
    with L.building('clutter'):
        y = CARPET_Y
        # Main desk: papers, a phone and a USB hub.
        f = WORLD.at((MIN_X + 0.42, 0, -0.35), PI / 2)
        top = 0.78
        for i in range(3):
            L.box(f'desk_paper{i}', (0.21, 0.003, 0.29), M.paint('paper', 0.85), f, (-0.42 + i * 0.02, top + 0.002 + i * 0.003, 0.05),
                  (0, 0.15 * (i - 1), 0), r=0.001)
        L.box('desk_phone', (0.075, 0.009, 0.15), M.steel('#1d1e22', 0.3), f, (0.4, top + 0.005, 0.28), (0, 0.4, 0), r=0.008)
        L.box('desk_hub', (0.12, 0.022, 0.05), M.steel('#2b2c33', 0.45), f, (0.78, top + 0.011, 0.05), r=0.006)
        for i in range(3):
            W.cable(f'desk_hub_cable{i}', f, [(0.78 + (i - 1) * 0.03, top + 0.02, 0.02), (0.75 + (i - 1) * 0.05, top + 0.01, -0.12),
                                               (0.55 + i * 0.05, top + 0.005, -0.3)], 'cable', 0.004)
        # Monitoring desk: papers.
        g = WORLD.at((1.9, 0, MIN_Z + 0.36))
        L.box('mon_paper', (0.21, 0.003, 0.29), M.paint('paper', 0.85), g, (-0.3, 0.765, 0.18), (0, 0.5, 0), r=0.001)
        # Stacked boxes beside the CI/CD bench and in the front-left corner.
        T.cardboard_box('corner_box1', WORLD, (-0.62, y, -2.2), (0.4, 0.32, 0.36), 0.08)
        T.cardboard_box('corner_box2', WORLD, (-0.6, y + 0.32, -2.22), (0.3, 0.22, 0.28), -0.2)
        T.storage_box('corner_bin', WORLD, (2.6, y, 2.3), (0.4, 0.26, 0.34), '#3b4a44', 0.3)
        # Gear on top of the racks.
        T.amp_box('rack_top_amp', WORLD, (-0.25, 1.95, -0.85), 0.26, 0.08, 0.24, 0.2, meter=False)
        L.box('rack_top_switch', (0.3, 0.045, 0.16), M.steel('#2b2c33', 0.45), WORLD, (0.75, 1.975, -0.7), (0, -0.25, 0), r=0.01)
        T.leds('rack_top_switch_led', WORLD, (0.64, 1.98, -0.615), (0.035, 0, -0.009), 6, [T.LED_GREEN, T.LED_AMBER], 0.004)
    # A technician's cart beside the racks (part of the homelab station).
    with L.building('homelab'):
        T.tech_cart('hl_cart', WORLD, (1.25, CARPET_Y, 0.02), -0.5)


def build():
    desk()
    career()
    contact()
    cicd()
    monitoring()
    kubernetes()
    homelab()
    projects()
    cloud_table()
    floor_clutter()
    extra_clutter()
    lived_in()
    D.build()
    N.build()


def lived_in():
    """The engineer's clutter that makes the room lived in: shelves of books and gear above the main
    desk, a single-board cluster, notes on the monitor, a wall clock, spare servers and a cable spool."""
    left = WORLD.at((MIN_X + 0.12, 0, -0.28), PI / 2)  # local x runs toward -Z along the left wall
    wood = M.wood('walnutDark', direction='X', scale=4)
    with L.building('desk'):
        for i, y in enumerate((1.62, 1.98)):
            L.box(f'desk_shelf{i}', (1.25, 0.03, 0.24), wood, left, (0, y, 0.0), r=0.008)
        # Upper shelf: books, a box of manuals, a trailing pothos.
        W.books('desk_shelf_books', left, (-0.22, 1.995, -0.02), 0.62, 0.24, 0.17, seed=31, colors=DARK_BOOKS)
        W.book_stack('desk_shelf_stack', left, (0.26, 1.995, 0.0), count=4, seed=32, colors=DARK_BOOKS)
        W.plant('desk_shelf_plant', left, (0.5, 1.995, 0.02), 'leafy', seed=71, scale=0.75, pot_color='#3b3d45')
        W.vine('desk_shelf_vine', left, [(0.55, 2.06, 0.1), (0.6, 1.9, 0.15), (0.62, 1.7, 0.16), (0.6, 1.45, 0.14)], seed=43, leaf=0.06)
        # Lower shelf: the single-board cluster, a router, drives and a little succulent.
        T.pi_cluster('desk_pi', left, (-0.42, 1.635, 0.0), 0.2)
        L.box('desk_router', (0.2, 0.035, 0.13), M.steel('#2b2c33', 0.45), left, (-0.08, 1.653, 0.0), r=0.01)
        T.leds('desk_router_led', left, (-0.16, 1.66, 0.066), (0.022, 0, 0), 6, [T.LED_GREEN, T.LED_GREEN, T.LED_TEAL])
        for k in range(2):
            L.tube(f'desk_router_ant{k}', [(-0.15 + k * 0.14, 1.67, -0.04), (-0.155 + k * 0.15, 1.78, -0.05), (-0.16 + k * 0.16, 1.86, -0.06)], 0.004,
                   M.steel('#2b2c33', 0.4), frame=left)
        for k in range(2):
            L.box(f'desk_drive{k}', (0.07, 0.022, 0.11), M.steel('#3b3d45' if k else '#2f4b6e', 0.45), left, (0.17 + k * 0.09, 1.646 + k * 0.022, 0.0), (0, 0.2 * k, 0), r=0.006)
        W.plant('desk_shelf_succulent', left, (0.45, 1.635, 0.03), 'succulent', seed=72, scale=0.8, pot_color='#d9d6cf')
        # Sticky notes on the main monitor's bezel and a clock above the shelves.
        f = WORLD.at((MIN_X + 0.42, 0, -0.35), PI / 2)
        for k, (x, y, c) in enumerate([(0.625, 1.445, '#f2d796'), (0.655, 1.39, '#93d8c4'), (-0.25, 0.963, '#f2d796')]):
            L.box(f'desk_note{k}', (0.045, 0.045, 0.002), M.paint(c, 0.8), f, (x, y, -0.181), (0, 0, 0.08 * (k - 1)), r=0.001)
        clock = WORLD.at((MIN_X + 0.012, 2.06, 0.62), PI / 2)
        L.cylinder('desk_clock', 0.11, 0.025, M.paint('#d9d6cf', 0.5), clock, (0, 0, 0), (math.pi / 2, 0, 0), segments=48, bev=0.006)
        L.cylinder('desk_clock_face', 0.095, 0.004, M.paint('#f1ede4', 0.8), clock, (0, 0, 0.022), (math.pi / 2, 0, 0), segments=48, bev=0.001)
        for k, (ang, ln) in enumerate([(0.6, 0.06), (2.4, 0.08)]):
            L.box(f'desk_clock_hand{k}', (0.006, ln, 0.002), M.paint('#2b2c33', 0.5), clock, (math.sin(ang) * ln / 2, math.cos(ang) * ln / 2, 0.028), (0, 0, -ang), r=0.001)
    with L.building('kubernetes'):
        # Spare servers waiting to be racked, and a spool of patch cable beside the racks.
        for k in range(2):
            L.box(f'k8s_spare{k}', (0.48, 0.09, 0.42), M.steel('#3b3d45', 0.45), WORLD, (-0.85, CARPET_Y + 0.045 + k * 0.092, -1.05), (0, 0.1 * k, 0), r=0.01)
            T.leds(f'k8s_spare_led{k}', WORLD, (-0.7 + k * 0.02, CARPET_Y + 0.06 + k * 0.092, -0.84), (0.025, 0, 0), 3, [T.LED_GREEN, T.LED_AMBER])
        T.cable_spool('k8s_spool', WORLD, (-0.86, CARPET_Y, -0.45))
