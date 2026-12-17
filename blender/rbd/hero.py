"""The hero: a miniature software delivery machine.

    blender -b --factory-startup -P blender/rbd/hero.py -- [--render out.png] [--view hero|top|left|right|close]
        [--samples 64] [--res 1600x1000] [--save out.blend] [--export public/models/pipeline.glb]

Layout, left to right along X: the engineer and the commit terminal, the CI/CD build module
(the belt runs through its tunnel), the test scanner gate, the packaging press, the robot arm,
and the release pad with its LIVE, PREVIOUS and HISTORY bays. A cloud floats above the build
module. Every part the website animates is a named node (see docs/ASSETS.md).
"""

import argparse
import math
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import lib as L  # noqa: E402
import parts as P  # noqa: E402
from engineer import build_engineer  # noqa: E402
from mats import all_materials, led  # noqa: E402

Z0 = 0.24            # platform top
BELT_Z = Z0 + 0.36   # belt top
BELT_Y = 0.05        # belt centre line
BELT_W = 0.48
BELT_X0, BELT_X1 = -2.4, 1.5

BUILD_X = -1.15
TEST_X = -0.12
PRESS_X = 0.62
ROBOT = (1.78, 0.78)
PAD_X = 2.32
LIVE_Y, PREV_Y, HIST_Y = -0.5, 0.1, 0.68


def platform(M):
    with L.into('Platform'):
        L.rslab('Platform_Plinth', 6.0, 2.84, 0.07, 0.42, M['plinth'], pos=(0, 0, 0), edge=0.02)
        L.rslab('Platform_Top', 5.86, 2.7, Z0 - 0.06, 0.36, M['ceramic'], pos=(0, 0, 0.06), edge=0.045, edge_seg=4)


def conveyor(M):
    with L.into('Conveyor'):
        root = L.pivot('Conveyor', (0, 0, 0))
        length = BELT_X1 - BELT_X0
        cx = (BELT_X0 + BELT_X1) / 2
        belt = L.rbox('Conveyor_BeltBody', (length, BELT_W, 0.05), M['belt'], pos=(cx, BELT_Y, BELT_Z - 0.025), r=0.02, parent=root)
        drums = []
        for x in (BELT_X0, BELT_X1):
            drums.append(L.cyl(f'Conveyor_drum{x}', 0.03, BELT_W, M['belt'], pos=(x, BELT_Y, BELT_Z - 0.025), rot=(90, 0, 0), parent=root, seg=24, bev=0.008))
        L.join([belt] + drums, 'Conveyor_Belt')
        # The belt top surface: a UV-mapped strip the website scrolls (it carries the slat texture).
        import bmesh
        bm = bmesh.new()
        uv = bm.loops.layers.uv.new('UVMap')
        w = BELT_W - 0.03
        vs = [bm.verts.new(p) for p in ((BELT_X0, BELT_Y - w / 2, BELT_Z + 0.001), (BELT_X1, BELT_Y - w / 2, BELT_Z + 0.001),
                                        (BELT_X1, BELT_Y + w / 2, BELT_Z + 0.001), (BELT_X0, BELT_Y + w / 2, BELT_Z + 0.001))]
        f = bm.faces.new(vs)
        reps = length / 0.12
        for loop, (u, v) in zip(f.loops, ((0, 0), (reps, 0), (reps, 1), (0, 1))):
            loop[uv].uv = (u, v)
        L.mesh_object('Conveyor_Surface', bm, L.material('BeltSurface', '#2A353C', rough=0.85), parent=root)
        # side rails, frame and legs
        rails = []
        for y in (BELT_Y - BELT_W / 2 - 0.035, BELT_Y + BELT_W / 2 + 0.035):
            rails.append(L.rbox(f'Conveyor_rail{y}', (length + 0.08, 0.07, 0.13), M['shell'], pos=(cx, y, BELT_Z - 0.03), r=0.025, seg=3, parent=root))
            rails.append(L.rbox(f'Conveyor_lip{y}', (length + 0.06, 0.05, 0.022), M['metal'], pos=(cx, y, BELT_Z + 0.042), r=0.008, seg=2, parent=root))
        L.join(rails, 'Conveyor_Rails')
        legs = []
        for x in (BELT_X0 + 0.25, -0.45, 1.12):
            for y in (BELT_Y - BELT_W / 2 - 0.035, BELT_Y + BELT_W / 2 + 0.035):
                legs.append(L.rbox(f'Conveyor_leg{x}{y}', (0.08, 0.07, BELT_Z - Z0 - 0.08), M['navy'], pos=(x, y, Z0), r=0.018, parent=root, origin='bottom'))
            legs.append(L.rbox(f'Conveyor_brace{x}', (0.06, BELT_W + 0.07, 0.05), M['navyDeep'], pos=(x, BELT_Y, Z0 + 0.1), r=0.012, parent=root))
            legs.append(L.rbox(f'Conveyor_foot{x}', (0.16, BELT_W + 0.2, 0.03), M['navyDeep'], pos=(x, BELT_Y, Z0), r=0.012, parent=root, origin='bottom'))
        L.join(legs, 'Conveyor_Legs')
        # rollers: discs on the front rail that spin while the belt moves
        n = 0
        x = BELT_X0 + 0.16
        while x < BELT_X1 - 0.1:
            if not (BUILD_X - 0.6 < x < BUILD_X + 0.6):
                n += 1
                roll = L.pivot(f'Roller_{n:02d}', (x, BELT_Y - BELT_W / 2 - 0.072, BELT_Z - 0.035), root)
                L.cyl(f'Roller_{n:02d}_Disc', 0.042, 0.016, M['metal'], pos=(0, 0, 0), rot=(90, 0, 0), parent=roll, seg=28, bev=0.004)
                L.rbox(f'Roller_{n:02d}_Spoke', (0.05, 0.006, 0.012), M['steel'], pos=(0, -0.01, 0), parent=roll, r=0.003, seg=1)
            x += 0.27
    return root


def build_module(M):
    with L.into('BuildModule'):
        root = L.pivot('BuildModule', (BUILD_X, BELT_Y + 0.04, Z0))
        W, D, H = 1.02, 1.26, 1.32
        th = BELT_Z - Z0 + 0.4            # tunnel height
        ty = BELT_Y - (BELT_Y + 0.04)     # tunnel centre (local y)
        tw = 0.64
        t0, t1 = ty - tw / 2, ty + tw / 2
        y_front = -D / 2
        blocks = [
            L.rbox('BM_front', (W, t0 - y_front, H), M['shell'], pos=(0, (y_front + t0) / 2, 0), r=0.085, seg=4, parent=root, origin='bottom'),
            L.rbox('BM_back', (W, D / 2 - t1, H), M['shell'], pos=(0, (t1 + D / 2) / 2, 0), r=0.085, seg=4, parent=root, origin='bottom'),
            L.rbox('BM_roof', (W, t1 - t0 + 0.2, H - th), M['shell'], pos=(0, (t0 + t1) / 2, th), r=0.085, seg=4, parent=root, origin='bottom'),
        ]
        L.join(blocks, 'BuildModule_Shell')
        L.rslab('BuildModule_Cap', W - 0.14, D - 0.14, 0.05, 0.08, M['shellLight'], pos=(0, 0, H - 0.004), edge=0.02, parent=root)
        L.rbox('BuildModule_Plinth', (W + 0.06, D + 0.06, 0.07), M['steel'], pos=(0, 0, 0), r=0.025, parent=root, origin='bottom')
        # navy front panel (-Y) carrying the emblem
        fy = y_front - 0.012
        panel_z0, panel_z1 = H * 0.4, H * 0.9
        L.rbox('BuildModule_Panel', (W - 0.16, 0.05, panel_z1 - panel_z0), M['navy'], pos=(0, fy, (panel_z0 + panel_z1) / 2), r=0.045, seg=4, parent=root)
        L.lemniscate('BuildModule_Infinity', 0.42, 0.024, M['label'], pos=(0, fy - 0.03, panel_z0 + 0.42), parent=root)
        L.text('BuildModule_Label', 'CI/CD', 0.115, M['label'], pos=(0, fy - 0.027, panel_z0 + 0.19), rot=(90, 0, 0), extrude=0.006, bold=0.0015, parent=root, spacing=1.08)
        # running light under the panel, vents and a small screen with bars
        g = L.rbox('BuildModule_Strip', (W - 0.34, 0.03, 0.04), M['glow'], pos=(0, y_front - 0.01, H * 0.33), r=0.015, seg=2, parent=root)
        g.data.materials[0] = led('BuildStrip', base='#BFD9E8')
        P.vent('BuildModule_Vent', M, 3, (-0.22, y_front - 0.006, H * 0.17), (0.3, 0.02), 0.026, 0.055, parent=root, axis='z')
        L.rbox('BuildModule_Window', (0.3, 0.03, 0.16), M['glass'], pos=(0.24, y_front - 0.008, H * 0.17), r=0.025, seg=3, parent=root)
        bars = []
        for i, h in enumerate((0.05, 0.085, 0.065, 0.11)):
            bars.append(L.rbox(f'BM_bar{i}', (0.035, 0.01, h), M['glow'], pos=(0.165 + i * 0.05, y_front - 0.025, H * 0.17 - 0.06 + h / 2), r=0.006, seg=1, parent=root))
        b = L.join(bars, 'BuildModule_Bars')
        b.data.materials[0] = led('BuildBars', base='#9DBBCC')
        # tunnel mouths: a navy frame on both ends, the exit (+X) lit along its top
        for sx, name in ((1, 'Exit'), (-1, 'Entry')):
            x = sx * (W / 2 + 0.02)
            fr = [
                L.rbox(f'BM_{name}_top', (0.06, tw + 0.16, 0.08), M['navy'], pos=(x, ty, th + 0.0), r=0.025, seg=3, parent=root),
                L.rbox(f'BM_{name}_l', (0.06, 0.08, th - 0.04), M['navy'], pos=(x, t0 - 0.04, 0.04), r=0.025, seg=3, parent=root, origin='bottom'),
                L.rbox(f'BM_{name}_r', (0.06, 0.08, th - 0.04), M['navy'], pos=(x, t1 + 0.04, 0.04), r=0.025, seg=3, parent=root, origin='bottom'),
            ]
            L.join(fr, f'BuildModule_{name}Frame')
        glow = L.rbox('BuildModule_Glow', (0.025, tw - 0.06, 0.026), M['glow'], pos=(W / 2 + 0.055, ty, th - 0.055), r=0.01, seg=2, parent=root)
        glow.data.materials[0] = led('BuildTunnel', base='#BFD9E8')
        # roof: beacon and the pipe collar for the cloud
        P.beacon('StatusLED_Build', (-0.3, -0.38, H + 0.045), M, parent=root, r=0.06, h=0.05)
        L.cyl('BuildModule_Collar', 0.11, 0.08, M['metal'], pos=(0.0, 0.11, H + 0.08), parent=root, seg=32, bev=0.01)
        P.vent('BuildModule_RoofVent', M, 4, (0.28, -0.2, H + 0.05), (0.18, 0.025), 0.02, 0.05, parent=root, axis='y', mat=M['steel'])
    return root


def test_module(M):
    with L.into('TestModule'):
        root = L.pivot('TestModule', (TEST_X, BELT_Y, Z0))
        y0, y1 = -BELT_W / 2 - 0.16, BELT_W / 2 + 0.16
        top = BELT_Z - Z0 + 0.5
        frame = [
            L.rbox('TM_postF', (0.2, 0.14, top), M['navy'], pos=(0, y0, 0), r=0.04, seg=3, parent=root, origin='bottom'),
            L.rbox('TM_postB', (0.2, 0.14, top), M['navy'], pos=(0, y1, 0), r=0.04, seg=3, parent=root, origin='bottom'),
            L.rbox('TM_beam', (0.3, y1 - y0 + 0.2, 0.16), M['shell'], pos=(0, 0, top - 0.02), r=0.05, seg=4, parent=root, origin='bottom'),
        ]
        L.join(frame, 'TestModule_Frame')
        L.rbox('TestModule_Plinth', (0.28, y1 - y0 + 0.2, 0.05), M['steel'], pos=(0, 0, 0), r=0.02, parent=root, origin='bottom')
        # scanner head under the beam, and the beam of light it sweeps (animated)
        L.rbox('TestModule_Head', (0.22, BELT_W + 0.04, 0.05), M['navyDeep'], pos=(0, 0, top - 0.045), r=0.015, parent=root)
        beam = L.pivot('TestModule_Beam', (0, 0, top - 0.08), root)
        b = L.rbox('TestModule_BeamLight', (0.03, BELT_W - 0.02, 0.012), led('TestBeam', base='#BFD9E8'), pos=(0, 0, 0), r=0.005, seg=1, parent=beam)
        b.name = 'TestModule_BeamLight'
        # display on top of the beam, facing the front
        L.rbox('TestModule_Stem', (0.05, 0.05, 0.08), M['steel'], pos=(0, -0.12, top + 0.13), r=0.012, parent=root, origin='bottom')
        disp = L.rbox('TestModule_Display', (0.28, 0.06, 0.19), M['navy'], pos=(0, -0.13, top + 0.3), rot=(-10, 0, 0), r=0.025, seg=3, parent=root)
        disp.name = 'TestModule_Display'
        P.uv_plane('TestModule_Screen', 0.24, 0.15, L.material('TestScreen', '#13232E', rough=0.3, emission='#13232E'),
                   pos=(0, -0.166, top + 0.304), rot=(-10, 0, 0), parent=root)
        P.beacon('StatusLED_Test', (0.0, 0.14, top + 0.14), M, parent=root, r=0.04, h=0.035)
    return root


def package_module(M):
    with L.into('PackageModule'):
        root = L.pivot('PackageModule', (PRESS_X, BELT_Y, Z0))
        back = BELT_W / 2 + 0.2
        top = BELT_Z - Z0 + 0.62
        frame = [
            L.rbox('PM_post', (0.24, 0.2, top + 0.08), M['navy'], pos=(0, back, 0), r=0.05, seg=4, parent=root, origin='bottom'),
            L.rbox('PM_arm', (0.26, back + 0.2, 0.2), M['navy'], pos=(0, back / 2 - 0.06, top - 0.06), r=0.06, seg=4, parent=root, origin='bottom'),
            L.rbox('PM_box', (0.34, 0.26, 0.34), M['shell'], pos=(0, back + 0.02, 0.22), r=0.06, seg=4, parent=root, origin='bottom'),
        ]
        L.join(frame, 'PackageModule_Frame')
        L.rbox('PackageModule_Slot', (0.2, 0.02, 0.025), M['navyDeep'], pos=(0, back - 0.115, 0.44), r=0.008, parent=root)
        L.rbox('PackageModule_Plinth', (0.4, 0.36, 0.05), M['steel'], pos=(0, back + 0.02, 0), r=0.02, parent=root, origin='bottom')
        # the press: a piston and head that drop onto the package (animated)
        press = L.pivot('PackageModule_Press', (0, -0.02, top - 0.06), root)
        L.cyl('PackageModule_Piston', 0.035, 0.22, M['metal'], pos=(0, 0, -0.11), parent=press, seg=24, bev=0.006)
        L.rbox('PackageModule_Head', (0.3, 0.3, 0.07), M['shell'], pos=(0, 0, -0.24), r=0.025, seg=3, parent=press)
        L.rbox('PackageModule_Pad', (0.26, 0.26, 0.015), M['navyDeep'], pos=(0, 0, -0.282), r=0.006, seg=1, parent=press)
        P.beacon('StatusLED_Package', (0, back + 0.02, top + 0.08), M, parent=root, r=0.04, h=0.035)
    return root


def robot(M):
    """An articulated arm. Canonical pose: the upper arm points up (+Z), the forearm forward (+X),
    the wrist down. Base yaws about Z; shoulder, elbow and wrist pitch about their local Y."""
    with L.into('Robot'):
        base = L.pivot('RobotBase', (ROBOT[0], ROBOT[1], Z0))
        L.cyl('RobotBase_Foot', 0.3, 0.06, M['navyDeep'], pos=(0, 0, 0.03), parent=base, seg=48, bev=0.015)
        L.cyl('RobotBase_Ring', 0.24, 0.08, M['navy'], pos=(0, 0, 0.1), parent=base, seg=48, bev=0.015)
        turret = L.pivot('RobotTurret', (0, 0, 0.14), base)
        L.cyl('RobotTurret_Body', 0.2, 0.16, M['shell'], pos=(0, 0, 0.08), parent=turret, seg=48, bev=0.03)
        L.rbox('RobotTurret_Housing', (0.24, 0.3, 0.2), M['shell'], pos=(0, 0, 0.24), r=0.06, seg=4, parent=turret)
        P.beacon('StatusLED_Deploy', (-0.12, -0.12, 0.16), M, parent=turret, r=0.03, h=0.025)
        shoulder = L.pivot('RobotShoulder', (0, 0, 0.27), turret)
        for y in (-0.17, 0.17):
            L.cyl(f'RobotShoulder_Cap{y}', 0.1, 0.06, M['navy'], pos=(0, y, 0), rot=(90, 0, 0), parent=shoulder, seg=40, bev=0.012)
        L.rbox('RobotShoulder_Arm', (0.15, 0.16, 0.84), M['shellLight'], pos=(0, 0, 0.4), r=0.065, seg=4, parent=shoulder)
        elbow = L.pivot('RobotElbow', (0, 0, 0.8), shoulder)
        L.cyl('RobotElbow_Joint', 0.105, 0.24, M['navy'], pos=(0, 0, 0), rot=(90, 0, 0), parent=elbow, seg=40, bev=0.015)
        L.rbox('RobotElbow_Arm', (0.72, 0.13, 0.13), M['shellLight'], pos=(0.36, 0, 0), r=0.055, seg=4, parent=elbow)
        wrist = L.pivot('RobotWrist', (0.72, 0, 0), elbow)
        L.cyl('RobotWrist_Joint', 0.075, 0.18, M['navy'], pos=(0, 0, 0), rot=(90, 0, 0), parent=wrist, seg=36, bev=0.012)
        L.cyl('RobotWrist_Neck', 0.045, 0.12, M['metal'], pos=(0, 0, -0.08), parent=wrist, seg=24, bev=0.008)
        grip = L.pivot('Gripper', (0, 0, -0.15), wrist)
        L.rbox('Gripper_Body', (0.12, 0.42, 0.05), M['navy'], pos=(0, 0, -0.01), r=0.02, seg=3, parent=grip)
        for side, y in (('L', 0.18), ('R', -0.18)):
            f = L.pivot(f'Gripper_Finger{side}', (0, y, -0.03), grip)
            L.rbox(f'Gripper_Finger{side}_Mesh', (0.09, 0.03, 0.16), M['metal'], pos=(0, 0, -0.07), r=0.01, seg=2, parent=f)
            L.rbox(f'Gripper_Finger{side}_Pad', (0.08, 0.012, 0.05), M['navyDeep'], pos=(0, -0.02 if y > 0 else 0.02, -0.12), r=0.004, seg=1, parent=f)
        # The website's home pose (src/three/pose.ts, solveArm for A.home): arm raised over the
        # end of the belt, gripper pointing down. The website drives every joint from here on.
        turret.rotation_euler.z = math.radians(-123.33)
        shoulder.rotation_euler.y = math.radians(5.20)
        elbow.rotation_euler.y = math.radians(-15.86)
        wrist.rotation_euler.y = math.radians(10.67)
        grip.rotation_euler.z = math.radians(123.33)
    return base


def release_pad(M):
    with L.into('ReleasePad'):
        root = L.pivot('ReleasePad', (PAD_X, 0.1, Z0))
        L.rslab('ReleasePad_Base', 0.98, 2.06, 0.06, 0.12, M['navySoft'], pos=(0, 0, 0), edge=0.02, parent=root)
        bays = []
        for name, y in (('Live', LIVE_Y), ('Previous', PREV_Y), ('History', HIST_Y)):
            bays.append(L.rslab(f'Bay_{name}', 0.66, 0.42, 0.012, 0.05, M['shellLight'] if name != 'History' else M['shell'],
                                pos=(0, y - 0.1, 0.06), edge=0.004, edge_seg=1, parent=root))
        L.join(bays, 'ReleasePad_Bays')
        rails = []
        for x in (-0.22, 0.22):
            rails.append(L.rbox(f'ReleasePad_rail{x}', (0.035, 1.36, 0.02), M['metal'], pos=(x, -0.1 + (LIVE_Y + HIST_Y) / 2 - 0.0, 0.08), r=0.008, seg=2, parent=root))
        L.join(rails, 'ReleasePad_Rails')
        # status lights at the front edge of each bay
        for name, y in (('Live', LIVE_Y), ('Previous', PREV_Y)):
            P.beacon(f'StatusLED_{name}', (0.42, y - 0.1 - 0.15, 0.06), M, parent=root, r=0.032, h=0.025)
        # labels
        L.text('ReleasePad_LiveLabel', 'LIVE', 0.055, M['label'], pos=(-0.36, LIVE_Y - 0.1, 0.065), rot=(0, 0, 90), extrude=0.002, bold=0.002, parent=root)
        L.text('ReleasePad_PrevLabel', 'PREV', 0.055, M['label'], pos=(-0.36, PREV_Y - 0.1, 0.065), rot=(0, 0, 90), extrude=0.002, bold=0.002, parent=root)
    return root


def health_monitor(M):
    with L.into('HealthMonitor'):
        root = L.pivot('HealthMonitor', (1.36, -0.92, Z0), rot=(0, 0, 18))
        L.rbox('HealthMonitor_Post', (0.08, 0.08, 0.34), M['steel'], pos=(0, 0.02, 0), r=0.02, parent=root, origin='bottom')
        L.rslab('HealthMonitor_Foot', 0.26, 0.2, 0.035, 0.05, M['navyDeep'], pos=(0, 0.02, 0), edge=0.01, parent=root)
        L.rbox('HealthMonitor_Case', (0.44, 0.1, 0.3), M['navy'], pos=(0, 0, 0.5), rot=(-8, 0, 0), r=0.04, seg=3, parent=root)
        P.uv_plane('HealthMonitor_Screen', 0.36, 0.22, L.material('HealthScreen', '#13232E', rough=0.3, emission='#13232E'),
                   pos=(0, -0.058, 0.505), rot=(-8, 0, 0), parent=root)
        P.beacon('StatusLED_Health', (0.17, 0.0, 0.655), M, parent=root, r=0.03, h=0.025)
    return root


def cloud(M):
    with L.into('Cloud'):
        root = L.pivot('Cloud', (BUILD_X, BELT_Y + 0.15, Z0 + 2.26))
        mb = bpy.data.metaballs.new('CloudBalls')
        mb.resolution = 0.05
        mb.render_resolution = 0.05
        mb.threshold = 0.6
        balls = [((0, 0, 0.04), 0.36), ((-0.32, 0.02, -0.06), 0.27), ((0.33, -0.02, -0.05), 0.29), ((0.12, 0.08, 0.16), 0.3),
                 ((-0.14, -0.06, 0.13), 0.26), ((-0.52, 0.0, -0.12), 0.18), ((0.56, 0.02, -0.12), 0.19), ((0.0, 0.1, -0.1), 0.3)]
        for (x, y, z), r in balls:
            e = mb.elements.new()
            e.co = (x, y, z)
            e.radius = r
        obj = bpy.data.objects.new('Cloud_Balls', mb)
        L._link(obj)
        obj.matrix_world = root.matrix_world.copy()
        cloud_mesh = L.to_mesh(obj, M['cloud'])
        cloud_mesh.name = 'Cloud_Body'
        # flatten the underside a little, like the reference
        for v in cloud_mesh.data.vertices:
            if v.co.z < -0.16:
                v.co.z = -0.16 + (v.co.z + 0.16) * 0.25
        L.set_parent(cloud_mesh, root)
        dec = cloud_mesh.modifiers.new('Decimate', 'DECIMATE')
        dec.ratio = 0.35
        L.finalize(cloud_mesh, weighted=False)
        for p in cloud_mesh.data.polygons:
            p.use_smooth = True
        # the pipe from the build module's collar up into the cloud
        base_z = Z0 + 1.46 + 0.08
        top_z = Z0 + 2.26 - 0.16
        L.tube('Cloud_Pipe', [(BUILD_X, BELT_Y + 0.15, base_z), (BUILD_X, BELT_Y + 0.15, (base_z + top_z) / 2), (BUILD_X, BELT_Y + 0.15, top_z + 0.04)],
               0.045, L.material('PipeGlass', L.mix_hex(L.T['sky'], L.T['steel'], 0.25), rough=0.25, spec=0.6, alpha=0.85, emission=L.T['sky'], strength=0.4))
        L.cyl('Cloud_Ring', 0.07, 0.04, M['metal'], pos=(BUILD_X, BELT_Y + 0.15, top_z), seg=28, bev=0.008)
    return root


def engineer_and_terminal(M):
    with L.into('Engineer'):
        build_engineer(M, pos=(-2.42, -0.6, Z0), yaw=58)
    with L.into('Terminal'):
        ped = L.pivot('TerminalPedestal', (-1.72, -0.98, Z0), rot=(0, 0, 26))
        L.rbox('TerminalPedestal_Box', (0.42, 0.34, 0.24), M['shellLight'], pos=(0, 0, 0), r=0.05, seg=4, parent=ped, origin='bottom')
        P.terminal_device('Terminal', M, pos=(-1.72, -0.98, Z0 + 0.24), rot=(0, 0, 26), scale=0.44, base=False)


def dynamic_items(M):
    """Things that move: changes (wire cubes), the built package, and release containers."""
    with L.into('Dynamic'):
        for i in range(3):
            P.source_cube(f'Source_{i + 1:02d}', M, pos=(BELT_X0 + 0.2 + i * 0.32, BELT_Y, BELT_Z))
        P.package('Package_01', M, pos=(TEST_X, BELT_Y, BELT_Z))
        # three release containers the website moves between the belt, the arm and the bays
        P.container('Container_01', M, pos=(PAD_X, LIVE_Y, Z0 + 0.072))
        P.container('Container_02', M, pos=(PAD_X, PREV_Y, Z0 + 0.072))
        P.container('Container_03', M, pos=(PRESS_X + 0.5, BELT_Y, BELT_Z))
    with L.into('History'):
        P.container('History_01', M, pos=(PAD_X, HIST_Y, Z0 + 0.072), tag=False)
        P.container('History_02', M, pos=(PAD_X, HIST_Y, Z0 + 0.072 + 0.31), tag=False)


def anchors():
    """Named points the website reads instead of hard-coding positions."""
    with L.into('Anchors'):
        pts = {
            'Path_Spawn': (BELT_X0 + 0.2, BELT_Y, BELT_Z),
            'Path_Queue2': (BELT_X0 + 0.52, BELT_Y, BELT_Z),
            'Path_Queue3': (BELT_X0 + 0.84, BELT_Y, BELT_Z),
            'Path_BuildIn': (BUILD_X - 0.75, BELT_Y, BELT_Z),
            'Path_Build': (BUILD_X, BELT_Y, BELT_Z),
            'Path_BuildOut': (BUILD_X + 0.82, BELT_Y, BELT_Z),
            'Path_Test': (TEST_X, BELT_Y, BELT_Z),
            'Path_Package': (PRESS_X, BELT_Y, BELT_Z),
            'Path_End': (BELT_X1 - 0.2, BELT_Y, BELT_Z),
            'Slot_Live': (PAD_X, LIVE_Y, Z0 + 0.072),
            'Slot_Previous': (PAD_X, PREV_Y, Z0 + 0.072),
            'Slot_History': (PAD_X, HIST_Y, Z0 + 0.072 + 0.62),
            'Focus_Center': (0.1, 0.0, Z0 + 0.7),
        }
        for name, p in pts.items():
            L.pivot(name, p)


def build_scene():
    L.reset_scene()
    M = all_materials()
    platform(M)
    conveyor(M)
    build_module(M)
    test_module(M)
    package_module(M)
    robot(M)
    release_pad(M)
    health_monitor(M)
    cloud(M)
    engineer_and_terminal(M)
    dynamic_items(M)
    anchors()
    return M


# Root nodes whose subtrees move on the website (baked separately, see ao.py).
MOVING = ['Source_01', 'Source_02', 'Source_03', 'Package_01', 'Container_01', 'Container_02', 'Container_03',
          'RobotTurret', 'PackageModule_Press', 'TestModule_Beam', 'Cloud']

VIEWS = {
    # azimuth (deg, + = from the right), elevation (deg), distance, lens, target
    'hero': (24, 25, 14.2, 72, (0.15, 0.0, 0.95)),
    'left': (-38, 24, 14.0, 72, (0.0, 0.0, 0.9)),
    'right': (62, 22, 14.0, 72, (0.3, 0.0, 0.9)),
    'top': (10, 58, 15.0, 72, (0.1, 0.0, 0.5)),
    'close': (30, 18, 7.2, 72, (-1.6, -0.3, 0.8)),
    'robot': (40, 20, 6.8, 72, (1.9, 0.0, 0.9)),
}


def studio(view):
    L.gpu_cycles()
    L.world('#F2F3EE', 0.9)
    az, el, dist, lens, target = VIEWS[view]
    cam = L.camera('HeroCamera', target, az, el, dist, lens=lens)
    bpy.context.scene.camera = cam
    L.area_light('Key', (-5.5, -6.0, 8.0), (0, 0, 0.6), 1600, size=5.0)
    L.area_light('Fill', (7.0, -4.0, 4.0), (0, 0, 0.6), 500, size=6.0)
    L.area_light('Rim', (1.0, 7.0, 6.0), (0, 0, 0.8), 600, size=5.0)
    L.shadow_catcher(z=0.0)
    return cam


def light_up():
    """Preview only: the website drives these lights; here they show a healthy, idle machine."""
    colors = {'Live': '#6FBF8E', 'Health': '#6FBF8E', 'Previous': '#9FB7C6'}
    for m in bpy.data.materials:
        if not m.name.startswith('LED_'):
            continue
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        key = m.name[4:]
        col = next((c for k, c in colors.items() if key.startswith('StatusLED_' + k) or key == k), '#BFE1F2')
        bsdf.inputs['Emission Color'].default_value = L.hexcol(col)
        bsdf.inputs['Emission Strength'].default_value = 5.0
    for name in ('TerminalScreen', 'TestScreen', 'HealthScreen'):
        m = bpy.data.materials.get(name)
        if m:
            m.node_tree.nodes.get('Principled BSDF').inputs['Emission Strength'].default_value = 1.0


def export(path):
    """Export the model (no camera, lights or ground) as GLB with Y up."""
    for o in list(bpy.data.objects):
        if o.type in {'CAMERA', 'LIGHT'} or o.name == 'Ground':
            bpy.data.objects.remove(o)
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_apply=True,
        export_materials='EXPORT', export_vertex_color='NAME', export_vertex_color_name='AO',
        export_extras=False, export_cameras=False, export_lights=False, export_tangents=False,
        export_image_format='WEBP')
    print('exported', path, os.path.getsize(path) // 1024, 'KB')


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--render', help='output path; with several views, {view} is replaced')
    p.add_argument('--view', default='hero', help='comma-separated view names')
    p.add_argument('--lit', action='store_true', help='light the status LEDs and screens (preview only)')
    p.add_argument('--samples', type=int, default=64)
    p.add_argument('--res', default='1600x1000')
    p.add_argument('--save')
    p.add_argument('--export')
    p.add_argument('--no-ao', action='store_true', help='skip the ambient occlusion bake')
    a = p.parse_args(argv)
    build_scene()
    tris = sum(len(o.data.loop_triangles) if o.type == 'MESH' and not o.data.loop_triangles.__len__() == 0 else 0 for o in bpy.data.objects)
    for o in bpy.data.objects:
        if o.type == 'MESH':
            o.data.calc_loop_triangles()
    tris = sum(len(o.data.loop_triangles) for o in bpy.data.objects if o.type == 'MESH')
    meshes = sum(1 for o in bpy.data.objects if o.type == 'MESH')
    print(f'scene: {meshes} meshes, {tris} triangles')
    if a.render:
        if a.lit:
            light_up()
        w, h = (int(v) for v in a.res.split('x'))
        for view in a.view.split(','):
            for o in [o for o in bpy.data.objects if o.type in {'CAMERA', 'LIGHT'} or o.name == 'Ground']:
                bpy.data.objects.remove(o)
            studio(view)
            L.render(a.render.replace('{view}', view), (w, h), a.samples)
    if a.save:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(a.save))
    if a.export:
        if not a.no_ao:
            from ao import bake_scene
            bake_scene(MOVING)
        export(a.export)


if __name__ == '__main__':
    main()
