"""Build the workshop scene in Blender and optionally render a preview.

    blender -b --factory-startup -P blender/build.py -- [--render out.png] [--view home|desk|...]
        [--samples 128] [--res 1440x900] [--save out.blend] [--transform "AgX"] [--look ""]

Views match the website's camera views (blender/wsroom.py VIEWS).
"""

import argparse
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

import wslib as L  # noqa: E402
import wsroom as R  # noqa: E402
import wsstations as S  # noqa: E402


def parse():
    argv = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--render')
    p.add_argument('--view', default='home')
    p.add_argument('--samples', type=int, default=128)
    p.add_argument('--res', default='1440x900')
    p.add_argument('--save')
    p.add_argument('--theme', default='dark', choices=['warm', 'dark'])
    p.add_argument('--transform')
    p.add_argument('--look')
    p.add_argument('--exposure', type=float)
    p.add_argument('--key', type=float)
    p.add_argument('--fill', type=float)
    p.add_argument('--world', type=float)
    p.add_argument('--ambient-strength', type=float, dest='ambient_strength')
    p.add_argument('--glossy', action='store_true', help='keep light reflections (the web bake has none)')
    args = p.parse_args(argv)
    # Per-theme defaults (wsroom.LOOKS, shared with bake.py); flags override them for experiments.
    for k, v in R.LOOKS[args.theme].items():
        if getattr(args, k, None) is None:
            setattr(args, k, v)
    return args


def setup_render(scene, args):
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = args.samples
    scene.cycles.use_denoising = True
    scene.cycles.max_bounces = 8
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 6
    w, h = (int(v) for v in args.res.split('x'))
    scene.render.resolution_x = w
    scene.render.resolution_y = h
    scene.render.resolution_percentage = 100
    scene.view_settings.view_transform = args.transform
    if args.look:
        scene.view_settings.look = args.look
    scene.view_settings.exposure = args.exposure
    scene.render.image_settings.file_format = 'PNG'


def stats():
    tris = 0
    meshes = 0
    for obj in bpy.data.objects:
        if obj.type == 'MESH':
            meshes += 1
            tris += sum(len(p.vertices) - 2 for p in obj.data.polygons)
    return meshes, tris


def main():
    args = parse()
    t0 = time.time()
    scene = L.reset_scene()
    L.set_theme(args.theme)
    R.build()
    S.build()
    R.lights(args.key, args.fill)
    R.world(strength=args.world, ambient=args.ambient, ambient_strength=args.ambient_strength)
    if not args.glossy:
        # bake.py bakes without glossy light, so previews hide the lights' reflections to match the web.
        for o in bpy.data.objects:
            if o.type == 'LIGHT':
                o.visible_glossy = False
    R.camera(args.view.split(',')[0])
    setup_render(scene, args)
    meshes, tris = stats()
    print(f'BUILD OK: {meshes} meshes, {tris:,} triangles, {time.time() - t0:.1f}s')
    if args.save:
        bpy.ops.wm.save_as_mainfile(filepath=os.path.abspath(args.save))
        print('saved', args.save)
    if args.render:
        # --view can list several views ("home,desk,cicd"); {view} in the path is replaced by each name.
        for view in args.view.split(','):
            R.camera(view)
            path = args.render.replace('{view}', view)
            scene.render.filepath = os.path.abspath(path)
            t1 = time.time()
            bpy.ops.render.render(write_still=True)
            print(f'RENDER OK: {path} in {time.time() - t1:.1f}s')


main()
