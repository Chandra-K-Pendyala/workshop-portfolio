"""Writes where the small clickable props sit (the duck, the radio, the bench projects...).

Static props are joined per station for baking, so the web page cannot tell them apart by mesh;
it finds them by where the click lands instead. Coordinates are the web's (the scene is built Y-up).

  Blender -b --factory-startup -P blender/hotspots.py -- --out src/experience/model/hotspots.json
"""
import json
import os
import sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from mathutils import Vector  # noqa: E402

import bpy  # noqa: E402
import wslib as L  # noqa: E402
import wsroom as R  # noqa: E402
import wsnet as N  # noqa: E402
import wsstations as S  # noqa: E402

# Hotspot id -> object-name prefix (a prop is several objects named <prefix>_part).
HOTSPOTS = {
    'duck': 'desk_duck',
    'mug': 'desk_mug',
    'lamp': 'desk_lamp',
    'radio': 'radio',
    'phone': 'phone_',
    'drum': 'proj_drum',
    'terminal': 'proj_term',
    'tv': 'proj_tv',
    'minirack': 'proj_minirack',
}


def main():
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    out = argv[argv.index('--out') + 1] if '--out' in argv else 'hotspots.json'
    L.set_theme(argv[argv.index('--theme') + 1] if '--theme' in argv else 'dark')
    R.build()
    S.build()
    bpy.context.view_layer.update()
    result = {}
    for hid, prefix in HOTSPOTS.items():
        objs = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(prefix)]
        if not objs:
            print(f'HOTSPOT MISSING {hid} ({prefix})', flush=True)
            continue
        pts = [o.matrix_world @ Vector(c) for o in objs for c in o.bound_box]
        lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
        hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
        centre = (lo + hi) / 2
        radius = max((hi - lo).length / 2, 0.05)
        result[hid] = {'at': [round(v, 3) for v in centre], 'r': round(radius, 3), 'parts': len(objs)}
        print(f'HOTSPOT {hid}: {result[hid]}', flush=True)
    with open(out, 'w') as fh:
        json.dump(result, fh, indent=2)
    # The cable routes the web page's data pulses follow (wsnet.ROUTES), next to the hotspots.
    net = os.path.join(os.path.dirname(os.path.abspath(out)), 'network.json')
    with open(net, 'w') as fh:
        json.dump({k: [[round(v, 3) for v in p] for p in pts] for k, pts in N.ROUTES.items()}, fh, indent=1)
    print(f'HOTSPOTS OK {out}; routes in {net}', flush=True)


main()
