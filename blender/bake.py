"""Bake the workshop's lighting into texture atlases and export a GLB for the website.

    blender -b --factory-startup -P blender/bake.py -- --out public/models [--size 4096] [--samples 256] [--quick]
    blender -b --factory-startup -P blender/bake.py -- --out public/models --encode-only [--webp-quality 92]

Writes to --out:
  workshop.glb            one node per station (static_<station>), movable parts, live parts (extras tell which)
  bake_<group>.webp       baked lighting atlas, and bake_<group>_2k.webp at half size for phones
  manifest.json           groups, atlas files and counts

Each atlas is denoised (OpenImageDenoise, guided by albedo and normal bakes of the same atlas), and the
denoised linear image is kept in --cache, so --encode-only can re-encode the WebP files without baking.

Kinds of object:
  static  baked, then joined into one mesh per station
  mover   baked, kept as its own node so the website can move it (drawers, doors, robot, packages...)
  live    not baked; the website draws it (screens, LEDs, pods, glass, glowing parts)
"""

import argparse
import json
import math
import os
import sys
import time

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

import bpy  # noqa: E402

import wslib as L  # noqa: E402
import wsroom as R  # noqa: E402
import wsstations as S  # noqa: E402

# One atlas per group. The groups are balanced so every station gets about the texel density its
# close-up needs (screen pixels per metre at that station's view, measured at device pixel ratio 2).
GROUPS = {
    'shell': ['shell'],
    'desk': ['desk', 'career'],
    'ops': ['cicd', 'monitoring', 'contact'],
    'k8s': ['kubernetes'],
    'homelab': ['homelab'],
    'bench': ['projects', 'cloud'],
    # The room's furniture and decor between the stations (blender/wsdecor.py).
    'decor': ['clutter'],
}
# Surfaces that are mostly hidden get fewer texels (a linear UV scale): the subfloor shows only in
# the grooves between the planks, the plinth only at its sides.
UV_WEIGHT = {'subfloor': 0.35, 'plinth': 0.35}
LIVE = ('glass', 'led', 'pod:', 'screen:', 'glow:', 'button:')
MOVERS = ('package:', 'robot:', 'gate', 'cloud:', 'bubble')


def parse():
    argv = sys.argv[sys.argv.index('--') + 1 :] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--out', default='public/models')
    p.add_argument('--size', type=int, default=4096)
    p.add_argument('--samples', type=int, default=256)
    p.add_argument('--theme', default='dark', choices=['warm', 'dark'])
    p.add_argument('--quick', action='store_true', help='1024 px, 16 samples: checks the pipeline fast')
    p.add_argument('--groups', default=','.join(GROUPS))
    p.add_argument('--no-denoise', dest='denoise', action='store_false')
    p.add_argument('--aux-samples', type=int, default=8, help='samples for the albedo and normal bakes that guide the denoiser')
    p.add_argument('--webp-quality', type=int, default=92)
    p.add_argument('--cache', default=os.path.join(os.path.dirname(os.path.abspath(__file__)), 'cache'))
    p.add_argument('--encode-only', action='store_true', help='re-encode the WebP atlases from --cache; no build, no bake')
    p.add_argument('--rebleed', action='store_true',
                   help='with --encode-only: clean the island edges of the cached atlases again (see bleed()), '
                        'with coverage from the UVs of the workshop.glb in --out, which must be the bake the cache holds')
    p.add_argument('--margin-type', default='EXTEND', choices=['EXTEND', 'ADJACENT_FACES'],
                   help="how the bake pads each UV island: ADJACENT_FACES drew dark lines along seams on smooth shapes")
    return p.parse_args(argv)


def kind(obj):
    tag = obj.get('dynamic', '')
    if tag.startswith(LIVE):
        return 'live'
    if obj.get('mover') or tag.startswith(MOVERS):
        return 'mover'
    return 'static'


def group_of(obj):
    st = obj.get('station', 'shell')
    for g, stations in GROUPS.items():
        if st in stations:
            return g
    return 'shell'


def linear_to_hex(c):
    def enc(v):
        v = max(0.0, min(1.0, v))
        return 12.92 * v if v <= 0.0031308 else 1.055 * v ** (1 / 2.4) - 0.055
    return '#' + ''.join(f'{round(enc(v) * 255):02x}' for v in c[:3])


def material_color(mat):
    """The colour a live part should show on the website (emission colour or base colour)."""
    if mat is None or mat.node_tree is None:
        return '#ffffff', False
    for n in mat.node_tree.nodes:
        if n.bl_idname == 'ShaderNodeEmission':
            return linear_to_hex(n.inputs['Color'].default_value), True
    for n in mat.node_tree.nodes:
        if n.bl_idname == 'ShaderNodeBsdfPrincipled':
            return linear_to_hex(n.inputs['Base Color'].default_value), False
    return '#ffffff', False


def select_only(objs, active=None):
    bpy.ops.object.select_all(action='DESELECT')
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = active or objs[0]


def tag_uv_weights(objs):
    """Store UV_WEIGHT as a face attribute, so it survives joining the station meshes."""
    for o in objs:
        w = UV_WEIGHT.get(o.name)
        if w is None:
            continue
        attr = o.data.attributes.get('uv_weight') or o.data.attributes.new('uv_weight', 'FLOAT', 'FACE')
        attr.data.foreach_set('value', [w] * len(o.data.polygons))


def face_weights(me):
    import numpy as np
    w = np.ones(len(me.polygons), dtype=np.float32)
    attr = me.attributes.get('uv_weight')
    if attr is not None:
        attr.data.foreach_get('value', w)
        w[w <= 0] = 1.0  # faces joined in from objects without a weight
    return w


def apply_uv_weights(objs):
    """Scale the UVs of weighted faces; packing then gives them proportionally fewer texels."""
    import numpy as np
    for o in objs:
        me = o.data
        w = face_weights(me)
        if np.all(w == 1.0):
            continue
        start = np.empty(len(me.polygons), dtype=np.int64)
        total = np.empty(len(me.polygons), dtype=np.int64)
        me.polygons.foreach_get('loop_start', start)
        me.polygons.foreach_get('loop_total', total)
        order = np.argsort(start)
        per_loop = np.repeat(w[order], total[order])
        layer = me.uv_layers['BakeUV']
        uv = np.empty(len(me.loops) * 2, dtype=np.float32)
        layer.data.foreach_get('uv', uv)
        layer.data.foreach_set('uv', (uv.reshape(-1, 2) * per_loop[:, None]).ravel())


def unwrap(objs, margin):
    for o in objs:
        me = o.data
        uv = me.uv_layers.get('BakeUV') or me.uv_layers.new(name='BakeUV')
        me.uv_layers.active = uv
        uv.active_render = True
    select_only(objs)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=margin, area_weight=0.0, correct_aspect=True,
                             scale_to_bounds=False)
    bpy.ops.uv.average_islands_scale()  # same texel density for every object in the atlas
    bpy.ops.object.mode_set(mode='OBJECT')
    apply_uv_weights(objs)
    bpy.ops.object.mode_set(mode='EDIT')
    # A margin that is a fixed fraction of the atlas: the default (scaled by the UVs' size) left most
    # of the atlas empty between thousands of small islands.
    bpy.ops.uv.pack_islands(margin_method='FRACTION', margin=margin, rotate=True, shape_method='CONCAVE')
    bpy.ops.object.mode_set(mode='OBJECT')


def attach_target(objs, image, group):
    copies = {}
    for o in objs:
        for slot in o.material_slots:
            m = slot.material
            if m is None:
                continue
            if m.name not in copies:
                c = m.copy()
                c.name = f'{m.name}__{group}'
                nt = c.node_tree
                uvn = nt.nodes.new('ShaderNodeUVMap')
                uvn.uv_map = 'BakeUV'
                tex = nt.nodes.new('ShaderNodeTexImage')
                tex.image = image
                tex.name = 'BAKE_TARGET'
                nt.links.new(uvn.outputs['UV'], tex.inputs['Vector'])
                for n in nt.nodes:
                    n.select = False
                tex.select = True
                nt.nodes.active = tex
                copies[m.name] = c
            slot.material = copies[m.name]


MARGIN = {'type': 'EXTEND'}  # --margin-type


def bake(objs, clear, type='COMBINED', pass_filter=frozenset({'EMIT', 'DIRECT', 'INDIRECT', 'DIFFUSE'}), margin=16, **extra):
    select_only(objs)
    bpy.ops.object.bake(type=type, pass_filter=set(pass_filter), margin=margin, margin_type=MARGIN['type'], use_clear=clear,
                        target='IMAGE_TEXTURES', **extra)


def _neighbour(a, dy, dx, fill=0):
    """b[y, x] = a[y + dy, x + dx], with `fill` beyond the edges."""
    import numpy as np
    h, w = a.shape[:2]
    b = np.full_like(a, fill)
    b[max(0, -dy):h - max(0, dy), max(0, -dx):w - max(0, dx)] = a[max(0, dy):h - max(0, -dy), max(0, dx):w - max(0, -dx)]
    return b


N4 = ((1, 0), (-1, 0), (0, 1), (0, -1))
N8 = N4 + ((1, 1), (1, -1), (-1, 1), (-1, -1))


def coverage(image):
    """Which texels the UV islands cover, from a normal bake without padding (outside stays black)."""
    import numpy as np
    w, h = image.size
    px = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(px)
    return px.reshape(h, w, 4)[..., :3].sum(axis=2) > 0.05


def _grow(col, valid, steps, limit=None):
    """Spread colour from the valid texels to their neighbours, one ring per step (each new texel takes the
    average of its valid neighbours), only into `limit` when given. Changes col and valid in place; col must
    be zero outside valid."""
    import numpy as np
    for _ in range(steps):
        acc = np.zeros_like(col)
        cnt = np.zeros(valid.shape, dtype=np.float32)
        for dy, dx in N8:
            acc += _neighbour(col, dy, dx, 0.0)
            cnt += _neighbour(valid, dy, dx, False)
        new = ~valid & (cnt > 0)
        if limit is not None:
            new &= limit
        if not new.any():
            break
        col[new] = acc[new] / cnt[new][:, None]
        valid |= new


def bleed(image, cover, grow=16, rings=2):
    """Clean the edges of the UV islands, then fill the padding around them.

    The texels along an island's edge bake darker (and the denoiser darkens them further), which showed as
    thin dark lines along the seams of smooth shapes. So each island's outer `rings` of texels take colour
    grown from its interior, spreading through the island's own texels only. (Spreading across the padding
    let a neighbouring island win at sharp corners, where the interior lies further back: its colour filled
    the corner and showed as a dark speck.) Islands too thin to have an interior keep their own colour.
    Then the padding takes colour grown out from the islands' edges, `grow` texels deep."""
    import numpy as np
    w, h = image.size
    px = np.empty(w * h * 4, dtype=np.float32)
    image.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)
    core = cover.copy()
    for _ in range(rings):
        eroded = core.copy()
        for dy, dx in N4:
            eroded &= _neighbour(core, dy, dx, False)
        core = eroded
    valid = core.copy()
    col = px[..., :3] * valid[..., None]
    _grow(col, valid, steps=64, limit=cover)
    thin = cover & ~valid
    col[thin] = px[..., :3][thin]
    valid |= thin
    _grow(col, valid, steps=grow)
    px[..., :3] = np.where(core[..., None], px[..., :3], col)
    image.pixels.foreach_set(px.ravel())


def uv_coverage(objs, size):
    """Which texels the UV islands of these meshes cover (texel centres inside a UV triangle): the coverage
    bake's answer from the UVs alone, so --encode-only --rebleed can clean the cached atlases of a model."""
    import numpy as np
    cover = np.zeros((size, size), dtype=bool)
    for o in objs:
        me = o.data
        me.calc_loop_triangles()
        loops = np.empty(len(me.loop_triangles) * 3, dtype=np.int32)
        me.loop_triangles.foreach_get('loops', loops)
        uv = np.empty(len(me.loops) * 2, dtype=np.float32)
        me.uv_layers.active.data.foreach_get('uv', uv)
        tris = uv.reshape(-1, 2)[loops.reshape(-1, 3)].astype(np.float64) * size - 0.5  # texel centres at integers
        lo = np.clip(np.ceil(tris.min(axis=1)), 0, size - 1).astype(int)
        hi = np.clip(np.floor(tris.max(axis=1)), 0, size - 1).astype(int)
        for (x0, y0), (x1, y1), (x2, y2), (xa, ya), (xb, yb) in zip(tris[:, 0], tris[:, 1], tris[:, 2], lo, hi):
            d = (x1 - x0) * (y2 - y0) - (x2 - x0) * (y1 - y0)
            if abs(d) < 1e-9 or xa > xb or ya > yb:
                continue
            gx, gy = np.meshgrid(np.arange(xa, xb + 1), np.arange(ya, yb + 1))
            w1 = ((gx - x0) * (y2 - y0) - (x2 - x0) * (gy - y0)) / d
            w2 = ((x1 - x0) * (gy - y0) - (gx - x0) * (y1 - y0)) / d
            cover[ya:yb + 1, xa:xb + 1] |= (w1 >= -1e-6) & (w2 >= -1e-6) & (w1 + w2 <= 1 + 1e-6)
    return cover


def set_target(group, image):
    """Point the group's bake-target texture nodes at another image (for the denoiser's guide bakes)."""
    for m in bpy.data.materials:
        if m.name.endswith(f'__{group}') and m.node_tree:
            n = m.node_tree.nodes.get('BAKE_TARGET')
            if n:
                n.image = image


def texel_stats(objs, size):
    """Surface area, atlas coverage and texel density (atlas pixels per metre) of a group."""
    import bmesh
    area = uv_area = 0.0
    for o in objs:
        bm = bmesh.new()
        bm.from_mesh(o.data)
        bm.transform(o.matrix_world)
        layer = bm.loops.layers.uv.get('BakeUV')
        weight = bm.faces.layers.float.get('uv_weight')
        if layer is not None:
            for f in bm.faces:
                if weight is not None and 0.0 < f[weight] < 1.0:
                    continue  # report the density of full-detail surfaces
                area += f.calc_area()
                uv = [lp[layer].uv for lp in f.loops]
                uv_area += abs(sum(uv[i].x * uv[i - 1].y - uv[i - 1].x * uv[i].y for i in range(len(uv)))) * 0.5
        bm.free()
    return area, uv_area, size * math.sqrt(uv_area / area) if area else 0.0


def exr_path(cache, name):
    return os.path.join(cache, f'{name}.exr')


def write_exr(image, path):
    """Save a float image as half-float EXR. EXR keeps the linear values (no view transform), and the
    image itself stays an in-memory image, not tied to the file."""
    sc = bpy.data.scenes.new('exr_writer')
    st = sc.render.image_settings
    st.file_format = 'OPEN_EXR'
    st.color_depth = '16'
    st.color_mode = 'RGB'
    st.exr_codec = 'ZIP'
    image.save_render(path, scene=sc)
    bpy.data.scenes.remove(sc)


def denoise(image, albedo, normal, cache):
    """OpenImageDenoise on a baked atlas in linear HDR, guided by its albedo and normal bakes. Runs the
    compositor in a scratch scene and returns the denoised image (also kept in the cache as EXR)."""
    name = image.name
    inputs = {'Image': (image, exr_path(cache, f'{name}_noisy')), 'Albedo': (albedo, exr_path(cache, f'{name}_albedo')),
              'Normal': (normal, exr_path(cache, f'{name}_normal'))}
    for img, path in inputs.values():
        write_exr(img, path)
    sc = bpy.data.scenes.new(f'denoise_{name}')
    sc.render.engine = 'BLENDER_WORKBENCH'
    sc.render.resolution_x, sc.render.resolution_y = image.size
    sc.render.resolution_percentage = 100
    sc.render.use_compositing = True
    st = sc.render.image_settings
    st.file_format = 'OPEN_EXR'
    st.color_depth = '16'
    st.color_mode = 'RGB'
    st.exr_codec = 'ZIP'
    cam = bpy.data.objects.new(f'dncam_{name}', bpy.data.cameras.new(f'dncam_{name}'))
    sc.collection.objects.link(cam)
    sc.camera = cam
    ng = bpy.data.node_groups.new(f'denoise_{name}', 'CompositorNodeTree')
    ng.interface.new_socket('Image', in_out='OUTPUT', socket_type='NodeSocketColor')
    sc.compositing_node_group = ng
    dn = ng.nodes.new('CompositorNodeDenoise')
    dn.inputs['HDR'].default_value = True
    dn.inputs['Prefilter'].default_value = 'Accurate'
    dn.inputs['Quality'].default_value = 'High'
    loaded = []
    for socket, (_img, path) in inputs.items():
        node = ng.nodes.new('CompositorNodeImage')
        node.image = bpy.data.images.load(path, check_existing=False)
        if socket == 'Normal':
            node.image.colorspace_settings.name = 'Non-Color'
        loaded.append(node.image)
        ng.links.new(node.outputs['Image'], dn.inputs[socket])
    out = ng.nodes.new('NodeGroupOutput')
    ng.links.new(dn.outputs['Image'], out.inputs[0])
    result = exr_path(cache, name)
    sc.render.filepath = result
    sc.render.use_file_extension = False
    bpy.ops.render.render(write_still=True, scene=sc.name)
    for img in loaded:
        bpy.data.images.remove(img)
    bpy.data.node_groups.remove(ng)
    bpy.data.objects.remove(cam)
    bpy.data.scenes.remove(sc)
    for _img, path in inputs.values():
        os.remove(path)
    return bpy.data.images.load(result, check_existing=False)


def save(image, path, size=None, quality=92):
    scene = bpy.context.scene
    st = scene.render.image_settings
    st.file_format = 'WEBP'
    st.quality = quality
    st.color_mode = 'RGB'
    if size and size != image.size[0]:
        # image.copy() of a freshly baked image regenerates it blank, so downsample the pixels directly.
        import numpy as np
        w, h = image.size
        px = np.empty(w * h * 4, dtype=np.float32)
        image.pixels.foreach_get(px)
        f = w // size
        small_px = px.reshape(h // f, f, w // f, f, 4).mean(axis=(1, 3))
        small = bpy.data.images.new(image.name + '_small', size, size, float_buffer=True)
        small.pixels.foreach_set(small_px.ravel())
        small.save_render(path, scene=scene)
        bpy.data.images.remove(small)
    else:
        image.save_render(path, scene=scene)


def join(objs, name):
    if len(objs) == 1:
        objs[0].name = name
        return objs[0]
    select_only(objs, objs[0])
    bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    return obj


def prune_hidden(objs):
    """Delete faces no camera can see (floor-level undersides, the outer backs of the walls), so the
    atlas spends its pixels on visible surfaces."""
    import bmesh
    from mathutils import Vector
    removed = 0
    for o in objs:
        mw = o.matrix_world
        nm = mw.to_3x3().inverted().transposed()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        doomed = []
        for f in bm.faces:
            n = (nm @ f.normal).normalized()
            c = mw @ f.calc_center_median()
            if n.y < -0.95 and c.y < 0.06:
                doomed.append(f)
            elif n.x < -0.95 and c.x < R.ROOM['minX'] - 0.12:
                doomed.append(f)
            elif n.z < -0.95 and c.z < R.ROOM['minZ'] - 0.12:
                doomed.append(f)
        if doomed:
            bmesh.ops.delete(bm, geom=doomed, context='FACES')
            removed += len(doomed)
            bm.to_mesh(o.data)
        bm.free()
    return removed


def prune_covered(objs, reach=0.006):
    """Delete faces that another static surface covers from in front: something lies within `reach` along
    the face's normal at its centre and near every corner, or those points are buried inside another
    solid. That is the plinth top under the floor, plank sides below the grooves, backs against walls,
    bottoms of things standing on desks and shelves. Movers and live parts never count as cover, since
    they move or are drawn by the website."""
    import bmesh
    from mathutils import Vector
    from mathutils.bvhtree import BVHTree
    verts, polys = [], []
    for o in objs:
        mw = o.matrix_world
        base = len(verts)
        verts.extend(mw @ v.co for v in o.data.vertices)
        polys.extend([base + i for i in p.vertices] for p in o.data.polygons)
    tree = BVHTree.FromPolygons(verts, polys)
    up = Vector((0.0, 1.0, 0.0))

    def covered(p, n):
        if tree.ray_cast(p, n, reach)[0] is not None:
            return True
        # Buried inside another solid (the plinth top under the subfloor, plank sides below the groove):
        # the first surface straight above is seen from its inside.
        hit = tree.ray_cast(p, up, 0.15)
        return hit[0] is not None and hit[1].dot(up) > 0.0

    removed, area = 0, 0.0
    for o in objs:
        mw = o.matrix_world
        nm = mw.to_3x3().inverted().transposed()
        bm = bmesh.new()
        bm.from_mesh(o.data)
        doomed = []
        for f in bm.faces:
            n = (nm @ f.normal).normalized()
            c = mw @ f.calc_center_median()
            points = [c] + [c.lerp(mw @ v.co, 0.85) for v in f.verts]
            if all(covered(p + n * 1e-4, n) for p in points):
                doomed.append(f)
        if doomed:
            area += sum(f.calc_area() for f in doomed)
            bmesh.ops.delete(bm, geom=doomed, context='FACES')
            removed += len(doomed)
            bm.to_mesh(o.data)
        bm.free()
    return removed, area


def join_stations(static):
    """One mesh per station before baking: Cycles then bakes a handful of objects, not hundreds."""
    by_station = {}
    for o in static:
        by_station.setdefault(o.get('station', 'shell'), []).append(o)
    joined = []
    for st, objs in by_station.items():
        j = join(objs, f'static_{st}')
        j['station'] = st
        joined.append(j)
    return joined


def join_movers(movers):
    """One object per mover (a whole drawer, a whole door) before baking; robot parts stay separate."""
    by_tag = {}
    for o in movers:
        tag = o.get('mover') or o.get('dynamic')
        if tag.startswith('robot:'):
            continue
        by_tag.setdefault(tag, []).append(o)
    for tag, objs in by_tag.items():
        if len(objs) > 1:
            j = join(objs, tag.replace(':', '_'))
            j['mover'] = tag


def export_prep(baked_groups):
    """Leave one UV map, one atlas material per group, one node per station or mover."""
    atlas = {}
    for g in baked_groups:
        m = bpy.data.materials.new(f'atlas_{g}')
        if m.node_tree is None:
            m.use_nodes = True
        atlas[g] = m
    stations, movers = {}, {}
    for o in [o for o in bpy.data.objects if o.type == 'MESH']:
        k = kind(o)
        if k == 'live':
            color, emissive = material_color(o.active_material)
            o['color'] = color
            o['emissive'] = emissive
            continue
        g = group_of(o)
        if g not in atlas:
            continue
        me = o.data
        for uv in [u for u in me.uv_layers if u.name != 'BakeUV']:
            me.uv_layers.remove(uv)
        if me.uv_layers.get('BakeUV'):
            me.uv_layers['BakeUV'].name = 'UVMap'
        me.materials.clear()
        me.materials.append(atlas[g])
        o['atlas'] = g
        if k == 'mover':
            tag = o.get('mover') or o.get('dynamic')
            if tag.startswith('robot:'):
                continue  # robot parts stay separate; they are parented into an arm
            movers.setdefault(tag, []).append(o)
    for tag, objs in movers.items():
        joined = join(objs, tag.replace(':', '_'))
        joined['mover'] = tag


def decode_normals(image):
    """Cycles stores baked normals as 0..1 colours; the denoiser wants the -1..1 vectors."""
    import numpy as np
    px = np.empty(image.size[0] * image.size[1] * 4, dtype=np.float32)
    image.pixels.foreach_get(px)
    px = px.reshape(-1, 4)
    px[:, :3] = px[:, :3] * 2.0 - 1.0
    image.pixels.foreach_set(px.ravel())


def save_atlas(image, out, g, size, quality):
    save(image, os.path.join(out, f'bake_{g}.webp'), quality=quality)
    save(image, os.path.join(out, f'bake_{g}_2k.webp'), size // 2, quality=quality)


def encode_only(args, out, cache):
    """Re-encode the WebP atlases from the denoised images a previous bake left in the cache."""
    scene = L.reset_scene()
    look = R.LOOKS[args.theme]
    scene.view_settings.view_transform = look['transform']
    if look['look']:
        scene.view_settings.look = look['look']
    scene.view_settings.exposure = look['exposure']
    groups = [g for g in args.groups.split(',') if g]
    if args.rebleed:
        bpy.ops.import_scene.gltf(filepath=os.path.join(out, 'workshop.glb'))
    for g in groups:
        image = bpy.data.images.load(exr_path(cache, f'bake_{g}'), check_existing=False)
        if args.rebleed:
            t0 = time.time()
            cover = uv_coverage([o for o in bpy.data.objects if o.type == 'MESH' and o.get('atlas') == g], image.size[0])
            bleed(image, cover)
            write_exr(image, exr_path(cache, f'bake_{g}'))  # the cache keeps matching the atlases
            print(f'[{g}] island edges cleaned again in {time.time() - t0:.1f}s: {cover.mean() * 100:.0f}% of the atlas covered', flush=True)
        save_atlas(image, out, g, image.size[0], args.webp_quality)
        print(f'[{g}] encoded {image.size[0]} px at WebP quality {args.webp_quality}', flush=True)
    # The website's asset version hashes the manifest, so record the new encoding there.
    manifest_path = os.path.join(out, 'manifest.json')
    if os.path.exists(manifest_path):
        with open(manifest_path) as fh:
            manifest = json.load(fh)
        manifest['webp_quality'] = args.webp_quality
        with open(manifest_path, 'w') as fh:
            json.dump(manifest, fh, indent=2)


def main():
    args = parse()
    MARGIN['type'] = args.margin_type
    if args.quick:
        args.size, args.samples = 1024, 16
    out = os.path.abspath(args.out)
    os.makedirs(out, exist_ok=True)
    cache = os.path.join(os.path.abspath(args.cache), f'{args.theme}-{args.size}')
    os.makedirs(cache, exist_ok=True)
    if args.encode_only:
        encode_only(args, out, cache)
        return
    t0 = time.time()
    scene = L.reset_scene()
    L.set_theme(args.theme)
    R.build()
    S.build()
    look = R.LOOKS[args.theme]
    R.lights(look['key'], look['fill'])
    R.world(strength=look['world'], ambient=look['ambient'], ambient_strength=look['ambient_strength'])
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    prefs.compute_device_type = 'METAL'
    prefs.get_devices()
    for d in prefs.devices:
        d.use = d.type == 'METAL'
    scene.cycles.device = 'GPU'
    scene.cycles.samples = args.samples
    scene.cycles.max_bounces = 6
    scene.view_settings.view_transform = look['transform']
    if look['look']:
        scene.view_settings.look = look['look']
    scene.view_settings.exposure = look['exposure']
    print(f'BUILD OK in {time.time() - t0:.1f}s', flush=True)

    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    tag_uv_weights(meshes)
    removed = prune_hidden([o for o in meshes if kind(o) != 'live'])
    joined = join_stations([o for o in meshes if kind(o) == 'static'])
    join_movers([o for o in bpy.data.objects if o.type == 'MESH' and kind(o) == 'mover'])
    covered, covered_area = prune_covered(joined)
    print(f'pruned {removed} hidden faces and {covered} covered faces ({covered_area:.1f} m2); '
          f'joined statics into {len(joined)} station meshes', flush=True)
    meshes = [o for o in bpy.data.objects if o.type == 'MESH']
    live = [o for o in meshes if kind(o) == 'live']
    movers = [o for o in meshes if kind(o) == 'mover']
    for o in live:
        # Glass and LEDs would only block or speckle the bake; screens, pods and glows keep lighting it.
        if o.get('dynamic', '').startswith(('glass', 'led')):
            o.hide_render = True
    groups = [g for g in args.groups.split(',') if g]
    manifest = {'size': args.size, 'samples': args.samples, 'theme': args.theme, 'denoised': args.denoise,
                'webp_quality': args.webp_quality, 'groups': {}}
    for g in groups:
        tg = time.time()
        objs = [o for o in meshes if kind(o) != 'live' and group_of(o) == g]
        static = [o for o in objs if kind(o) == 'static']
        moving = [o for o in objs if kind(o) == 'mover']
        unwrap(objs, 0.002 if args.size >= 2048 else 0.004)
        image = bpy.data.images.new(f'bake_{g}', args.size, args.size, float_buffer=True)
        attach_target(objs, image, g)
        area, cover, density = texel_stats(objs, args.size)
        print(f'[{g}] unwrapped {len(objs)} objects in {time.time() - tg:.1f}s: {area:.1f} m2, '
              f'{cover * 100:.0f}% of the atlas, {density:.0f} px/m', flush=True)
        if args.denoise:
            # The denoiser's guides: what colour each texel is, and which way it faces.
            scene.cycles.samples = args.aux_samples
            albedo = bpy.data.images.new(f'bake_{g}_albedo', args.size, args.size, float_buffer=True)
            set_target(g, albedo)
            bake(objs, clear=True, type='DIFFUSE', pass_filter={'COLOR'})
            normal = bpy.data.images.new(f'bake_{g}_normal', args.size, args.size, float_buffer=True)
            normal.colorspace_settings.name = 'Non-Color'
            set_target(g, normal)
            bake(objs, clear=True, type='NORMAL', pass_filter=set(), normal_space='OBJECT')
            decode_normals(normal)
            set_target(g, image)
            scene.cycles.samples = args.samples
            print(f'[{g}] guide bakes in {time.time() - tg:.1f}s', flush=True)
        # Which texels the islands cover: a one-sample normal bake without padding (see bleed()).
        scene.cycles.samples = 1
        cover_img = bpy.data.images.new(f'bake_{g}_cover', args.size, args.size, float_buffer=True)
        cover_img.colorspace_settings.name = 'Non-Color'
        set_target(g, cover_img)
        bake(objs, clear=True, type='NORMAL', pass_filter=set(), normal_space='OBJECT', margin=0)
        cover = coverage(cover_img)
        bpy.data.images.remove(cover_img)
        set_target(g, image)
        scene.cycles.samples = args.samples
        # Pass A: everything that never moves, with the movers out of the way.
        for o in movers:
            o.hide_render = True
        bake(static, clear=True)
        # Pass B: the movers in place (drawers pulled open so their insides get light).
        for o in movers:
            o.hide_render = False
        if moving:
            opened = []
            for o in moving:
                if o.get('slide'):
                    o.location = o.location + __import__('mathutils').Vector(o['slide'])
                    opened.append(o)
            bake(moving, clear=False)
            for o in opened:
                o.location = o.location - __import__('mathutils').Vector(o['slide'])
        print(f'[{g}] baked {len(static)} static + {len(moving)} movers in {time.time() - tg:.1f}s', flush=True)
        # Clean island edges before the denoiser sees them (its guides too), and again after it.
        bleed(image, cover)
        if args.denoise:
            bleed(albedo, cover)
            bleed(normal, cover)
            final = denoise(image, albedo, normal, cache)
            for img in (albedo, normal):
                bpy.data.images.remove(img)
            bleed(final, cover)
            print(f'[{g}] denoised in {time.time() - tg:.1f}s', flush=True)
        else:
            final = image
        write_exr(final, exr_path(cache, f'bake_{g}'))
        print(f'[{g}] island edges cleaned: {cover.mean() * 100:.0f}% of the atlas covered', flush=True)
        save_atlas(final, out, g, args.size, args.webp_quality)
        manifest['groups'][g] = {'objects': len(objs), 'movers': len(moving), 'file': f'bake_{g}.webp', 'small': f'bake_{g}_2k.webp',
                                 'px_per_m': round(density)}
        if final is not image:
            bpy.data.images.remove(final)

    for o in live:
        o.hide_render = False
    export_prep(groups)
    for o in [o for o in bpy.data.objects if o.type in ('LIGHT', 'CAMERA')]:
        bpy.data.objects.remove(o)
    glb = os.path.join(out, 'workshop.glb')
    bpy.ops.export_scene.gltf(filepath=glb, export_format='GLB', export_yup=False, export_apply=True, export_extras=True,
                              export_materials='EXPORT', export_image_format='NONE', export_texcoords=True, export_normals=True,
                              export_cameras=False, export_lights=False)
    manifest['glb'] = 'workshop.glb'
    manifest['nodes'] = len([o for o in bpy.data.objects if o.type == 'MESH'])
    with open(os.path.join(out, 'manifest.json'), 'w') as fh:
        json.dump(manifest, fh, indent=2)
    print(f'EXPORT OK {glb} ({os.path.getsize(glb) / 1e6:.1f} MB), {manifest["nodes"]} nodes, total {time.time() - t0:.0f}s', flush=True)


if __name__ == '__main__':
    main()
