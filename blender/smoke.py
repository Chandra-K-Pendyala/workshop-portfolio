"""Quick check of the helpers on this Blender version: builds a few shapes and renders a tiny image.

    blender -b -P blender/smoke.py -- <out.png>
"""

import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402
from mathutils import Vector  # noqa: E402

import wslib as L  # noqa: E402
import wsmat as M  # noqa: E402

out = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else '/tmp/smoke.png'

scene = L.reset_scene()
with L.building('smoke'):
    L.box('floor', (3, 0.1, 3), M.wood('plank', direction='Z', variation=0.1), pos=(0, -0.05, 0), r=0.02)
    L.box('drawer', (0.5, 0.7, 0.5), M.paint('white'), pos=(-0.6, 0.35, 0), r=0.03)
    L.box('cushion', (0.5, 0.12, 0.5), M.fabric('pink'), pos=(0.3, 0.06, 0.6), r=0.04, soft=2)
    L.lathe('pot', [(0, 0), (0.07, 0), (0.1, 0.14), (0.11, 0.16), (0.095, 0.16), (0, 0.14)], M.ceramic('terracotta'), pos=(0.4, 0, -0.4))
    L.cylinder('can', 0.08, 0.2, M.paint('lilac'), pos=(0.7, 0, 0))
    L.sphere('ball', 0.1, M.paint('peach'), pos=(0, 0.1, 0.4))
    L.torus('ring', 0.12, 0.02, M.metal(), pos=(0.0, 0.3, -0.6))
    L.capsule('pod', 0.05, 0.1, M.paint('sage'), pos=(-0.2, 0.1, 0.6))
    L.tube('cable', [(-1, 0.02, 1), (-0.5, 0.2, 0.8), (0, 0.02, 1)], 0.01, M.paint('softBlue'))
    L.sphere('bulb', 0.05, M.glow('#ffd9a0', 8), pos=(0.6, 0.6, 0.4))

world = bpy.data.worlds.new('World')
scene.world = world
if world.node_tree is None:
    world.use_nodes = True
bg = world.node_tree.nodes.get('Background')
bg.inputs['Color'].default_value = L.hexcol('#b6a4c6')
bg.inputs['Strength'].default_value = 0.8

light = bpy.data.lights.new('Key', 'AREA')
light.size = 3
light.energy = 400
key = bpy.data.objects.new('Key', light)
scene.collection.objects.link(key)
key.location = (3, 4, 3)
key.rotation_euler = L.look_rotation(Vector((0, 0, 0)) - key.location)

cam_data = bpy.data.cameras.new('Cam')
cam_data.sensor_fit = 'VERTICAL'
cam_data.angle_y = 30 * L.DEG
cam = bpy.data.objects.new('Cam', cam_data)
scene.collection.objects.link(cam)
cam.location = (3, 2.6, 3)
cam.rotation_euler = L.look_rotation(Vector((0, 0.1, 0)) - cam.location)
scene.camera = cam

scene.render.engine = 'CYCLES'
prefs = bpy.context.preferences.addons['cycles'].preferences
prefs.compute_device_type = 'METAL'
prefs.get_devices()
for d in prefs.devices:
    d.use = True
scene.cycles.device = 'GPU'
scene.cycles.samples = 16
scene.render.resolution_x = 320
scene.render.resolution_y = 200
scene.render.filepath = out
print('devices:', [(d.name, d.type, d.use) for d in prefs.devices])
print('view transforms ok:', scene.view_settings.view_transform)
bpy.ops.render.render(write_still=True)
print('SMOKE OK', len(bpy.data.objects), 'objects ->', out)
