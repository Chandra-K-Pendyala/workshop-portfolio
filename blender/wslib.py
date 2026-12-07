"""Core helpers for building the workshop in Blender.

Coordinates follow the website (three.js): X right, Y up, Z toward the viewer. The scene is
built in those coordinates directly and exported with `export_yup=False`, so the GLB lines up
with the web layout (src/experience/layout.ts) without any conversion.
"""

import math
import random

import bmesh
import bpy
from mathutils import Euler, Matrix, Quaternion, Vector

TAU = math.pi * 2
DEG = math.pi / 180


# ----------------------------------------------------------------------------- colour


def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexcol(h, alpha=1.0):
    h = h.lstrip('#')
    r, g, b = (int(h[i : i + 2], 16) / 255 for i in (0, 2, 4))
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), alpha)


# The same palette as src/experience/kit/palette.ts, so web-only props match the baked ones.
P = {
    'wall': '#eee3e8',
    'wallEdge': '#fbf7f7',
    'woodLight': '#d9a878',
    'wood': '#c38b5c',
    'woodDark': '#a06c47',
    'plank': '#b37a52',
    'base': '#f4eff2',
    'white': '#f4f0f2',
    'offWhite': '#e9e2e8',
    'cream': '#f4e6cd',
    'knit': '#efdfc0',
    'lilac': '#c7b1db',
    'lilacDeep': '#a68bc4',
    'lilacPale': '#e2d6ee',
    'lavender': '#b8a5d7',
    'pink': '#eeaecb',
    'pinkDeep': '#dc8db1',
    'blush': '#f5d0dd',
    'peach': '#f3b68c',
    'peachPale': '#f7d4b8',
    'apricot': '#eda27a',
    'butter': '#f2d796',
    'sage': '#a9c7a0',
    'sageDeep': '#84ad85',
    'mint': '#c1e1d1',
    'softBlue': '#a9c4e7',
    'blueDeep': '#89a7d8',
    'sky': '#d1e2f6',
    'leaf': '#5c9a69',
    'leafLight': '#7db686',
    'leafDark': '#467f56',
    'leafYoung': '#98c98a',
    'terracotta': '#c9714f',
    'soil': '#6b4838',
    'ink': '#3d3450',
    'screen': '#2b2940',
    'bezel': '#4a4459',
    'metal': '#e6e0eb',
    'steel': '#bdb5c7',
    'rubber': '#5a5166',
    'belt': '#6b6177',
    # Night server-room palette (the dark theme).
    'slate': '#4b5361',
    'slateDark': '#3d404b',
    'wallCap': '#a7aeb6',
    'charcoal': '#2f3139',
    'iron': '#3a3d46',
    'gunmetal': '#4a4e58',
    'aluminium': '#9aa1aa',
    'floorDark': '#44424a',
    'plinthDark': '#28262d',
    'walnut': '#8e5a37',
    'walnutDark': '#7a4c2f',
    'teak': '#a5653b',
    'orange': '#d4874a',
    'amber': '#ffb347',
    'teal': '#5fe8cf',
    'tealDeep': '#1b4b4a',
    'pcb': '#1d4a37',
    'cardboard': '#a2784e',
    'cable': '#26262c',
    'cableBlue': '#3d6aa8',
    'cableYellow': '#b8943a',
    'cableRed': '#8f3a3a',
    'cableGreen': '#3b7f55',
    'plant': '#3f7a4c',
    'bookA': '#5b4636',
    'bookB': '#3e5560',
    'bookC': '#6b3f3f',
    'bookD': '#4a5a3a',
    'bookE': '#57506a',
    'bookF': '#7a6a4f',
    'bookG': '#2f3d4f',
    'bookH': '#8a5a3a',
    'paper': '#d9d4c7',
}


# ----------------------------------------------------------------------------- themes
#
# 'dark' is the night server room. 'warm' (chosen 2026-11-03) keeps the same layout and detail but
# repaints it in pastel daylight: cream and lavender walls, natural wood, white and pastel devices.

THEME = {'name': 'dark'}

WARM_KEYS = {
    'slate': '#efe6e4', 'slateDark': '#e6d9e7', 'wallCap': '#d9a878',
    'charcoal': '#efe9f1', 'iron': '#e6deec', 'gunmetal': '#d9cfe5', 'aluminium': '#f6f3f6',
    'floorDark': '#cdbbdd', 'plinthDark': '#f4eff2',
    'walnut': '#c48a5c', 'walnutDark': '#b57d52', 'teak': '#dcab7c',
    'orange': '#f2b48c', 'amber': '#f6cd96', 'teal': '#93d8c4', 'tealDeep': '#76bfac', 'pcb': '#a6d7b9',
    'cardboard': '#d6ab7a',
    'cable': '#c3b6d3', 'cableBlue': '#a9c4e7', 'cableYellow': '#f2d796', 'cableRed': '#eeb0c8', 'cableGreen': '#b6d9b0',
    'bookA': '#f3b68c', 'bookB': '#c7b1db', 'bookC': '#f2d796', 'bookD': '#a9c7a0', 'bookE': '#eeaecb',
    'bookF': '#a9c4e7', 'bookG': '#b8a5d7', 'bookH': '#f5d0dd', 'paper': '#f7f2e8',
}

WARM_HEX = {
    # dark device casings -> soft whites and lilacs
    '#24252b': '#f2eef4', '#2b2c33': '#ece6f0', '#1d1e22': '#dcd4e4', '#17181c': '#cbc1d6', '#3b3d45': '#d7cde2',
    '#2a2b31': '#e9e3ee', '#2c2d33': '#e5deec', '#3a3c44': '#ddd5e7', '#3b3c42': '#e4dcea', '#26272d': '#ded6e8',
    '#33353d': '#e8e2ef', '#2a2c33': '#ede8f2', '#1f2026': '#cfc4dc', '#1f2024': '#cdc2d9', '#2f3139': '#efe9f1',
    # coloured accents -> pastels
    '#4a5a52': '#b6d3c4', '#3b4a44': '#a9c7a0', '#2f6f6a': '#93d8c4', '#3b5a5a': '#a9c7a0', '#2f4b6e': '#a9c4e7',
    '#21395c': '#a9c4e7', '#2c4a72': '#c3d5ee', '#2c3b4f': '#b8a5d7', '#3d5872': '#c7b1db', '#b83a54': '#eeaecb',
    '#a4553a': '#f2b48c', '#b65f40': '#f6c3a0', '#c9a13b': '#f2d796', '#3d404a': '#f7dfc7', '#1e1f25': '#d9b49a',
    '#5a4a3a': '#f3b68c', '#6a6d73': '#cfc9cf', '#3a2618': '#7a5034', '#3a2a20': '#efdcc4', '#1d1410': '#a87a63',
    '#6b4128': '#c48a5c', '#d9b23c': '#f2d796', '#24262c': '#f6f2ec', '#cfd6d6': '#9284ad',
    # glows -> soft, warm, never neon
    '#5fe8cf': '#a8e6d6', '#6ff2c0': '#dff5ea', '#7fb8ff': '#e3ebff', '#6ff2a8': '#bfeccd', '#5ff28f': '#a9e8bd',
    '#ffb347': '#ffd59e', '#5fb8ff': '#b5d6ff', '#ff6b6b': '#ffb3c1', '#c9f2d8': '#e8f7ee', '#ff8a5c': '#ffc5a6',
    '#cfe9e6': '#7a6c8f', '#e9fffb': '#ffffff',
    # screen images: dark teal/navy UIs -> soft dark-lavender UIs with pastel content
    '#0b1413': '#2b2940', '#16201f': '#353150', '#121628': '#2b2940', '#1a1f36': '#353150', '#0b1716': '#2b2940',
    '#14201f': '#353150', '#16120b': '#2e2a3f', '#0d1424': '#2b2940', '#151d33': '#353150', '#0e1220': '#2b2940',
    '#161b2e': '#353150', '#171d33': '#3a3555', '#2a3b39': '#3d3858', '#2a3550': '#3d3858', '#2b4d49': '#4a4570',
    '#1f3d6a': '#45507a', '#4d5677': '#5a5577', '#3d4466': '#5a5577', '#8fb5af': '#bfb6d6', '#6d7699': '#a59cc0',
    '#cdd6f0': '#e6def5', '#d9f2ee': '#e6def5', '#9fb4ff': '#c9b3ff', '#ff7b7b': '#f3a4b8',
}


# The night room, lifted so nothing reads as solid black (2026-11-04 brief: dark, cozy, every object
# recognisable). Targets as rendered: walls #36414A, floor #41424A, desks #986A49, cabinets #353D43,
# metal #74818A, plants #536D5B.
DARK_KEYS = {
    'slate': '#4b5863', 'slateDark': '#424f59', 'wallCap': '#8e99a2',
    'charcoal': '#46515a', 'iron': '#4d5861', 'gunmetal': '#5d6971', 'aluminium': '#8f9ca5',
    'floorDark': '#44464f', 'plinthDark': '#3a3a44',
    'walnut': '#a8744f', 'walnutDark': '#93613f', 'teak': '#b47b52',
    'plant': '#5c7a65', 'leaf': '#5f7f66', 'leafLight': '#728f75', 'leafDark': '#4d6a55', 'leafYoung': '#7b9a77',
    'tealDeep': '#25595a', 'pcb': '#2a5e45', 'cardboard': '#a98058',
}

DARK_HEX = {
    # near-black device casings -> slate greys with visible form
    '#24252b': '#434d55', '#2b2c33': '#48525a', '#1d1e22': '#3b444b', '#17181c': '#343c43', '#3b3d45': '#56616a',
    '#2a2b31': '#47515a', '#2c2d33': '#49535b', '#3a3c44': '#55606a', '#3b3c42': '#56606a', '#26272d': '#444e56',
    '#33353d': '#4f5962', '#2a2c33': '#48525b', '#1f2026': '#3d464e', '#1f2024': '#3d464d', '#2f3139': '#4b555e',
    '#28262d': '#3a3a44', '#2c2d34': '#49535b', '#2b2c32': '#48525a', '#1e1f25': '#3c454c',
}

def set_theme(name):
    THEME['name'] = name
    if name == 'warm':
        P.update(WARM_KEYS)
    else:
        P.update(DARK_KEYS)


def warm():
    return THEME['name'] == 'warm'


def resolve(c):
    """A palette key or hex colour, remapped for the current theme."""
    h = P.get(c, c)
    if warm():
        h = WARM_HEX.get(h.lower(), h)
    else:
        h = DARK_HEX.get(h.lower(), h)
    return h


# ----------------------------------------------------------------------------- scene setup


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    return scene


_collections = {}


def collection(name):
    """Get or create a collection under the scene root (one per station / bake group)."""
    if name in _collections:
        return _collections[name]
    coll = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    _collections[name] = coll
    return coll


_current = {'coll': None, 'tag': None}


class building:
    """Context manager: objects created inside go into this collection and get a station tag."""

    def __init__(self, coll_name, tag=None):
        self.coll = collection(coll_name)
        self.tag = tag or coll_name

    def __enter__(self):
        self.prev = dict(_current)
        _current['coll'] = self.coll
        _current['tag'] = self.tag
        return self

    def __exit__(self, *exc):
        _current.update(self.prev)


# ----------------------------------------------------------------------------- transforms


class Frame:
    """A local frame (position, yaw around Y, then tilt around X) for building in local coordinates."""

    def __init__(self, pos=(0, 0, 0), yaw=0.0, parent=None, tilt=0.0):
        self.m = Matrix.Translation(Vector(pos)) @ Matrix.Rotation(yaw, 4, 'Y') @ Matrix.Rotation(tilt, 4, 'X')
        if parent is not None:
            self.m = parent.m @ self.m

    def at(self, pos=(0, 0, 0), yaw=0.0, tilt=0.0):
        return Frame(pos, yaw, parent=self, tilt=tilt)


WORLD = Frame()


def _matrix(frame, pos, rot, scale):
    r = Euler(rot, 'XYZ').to_matrix().to_4x4()
    s = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0)) if not isinstance(scale, (int, float)) else Matrix.Scale(scale, 4)
    return (frame or WORLD).m @ Matrix.Translation(Vector(pos)) @ r @ s


# ----------------------------------------------------------------------------- objects


def _link(obj):
    coll = _current['coll'] or bpy.context.scene.collection
    coll.objects.link(obj)
    if _current['tag']:
        obj['station'] = _current['tag']
    return obj


def mesh_object(name, bm, mat=None, frame=None, pos=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    _link(obj)
    obj.matrix_world = _matrix(frame, pos, rot, scale)
    if mat is not None:
        me.materials.append(mat)
    return obj


def finalize(obj, sharp_deg=32.0, smooth=True):
    """Apply all modifiers to real geometry and set smooth shading with sharp edges by angle."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    ev = obj.evaluated_get(dg)
    me = bpy.data.meshes.new_from_object(ev, preserve_all_data_layers=True, depsgraph=dg)
    old = obj.data
    mats = list(old.materials)
    obj.modifiers.clear()
    obj.data = me
    if not me.materials:
        for m in mats:
            me.materials.append(m)
    if old.users == 0:
        bpy.data.meshes.remove(old)
    if smooth:
        me.shade_smooth()
        if sharp_deg is not None:
            me.set_sharp_from_angle(angle=sharp_deg * DEG)
    return obj


def parent(child, parent_obj):
    """Parent keeping the child's world transform (for hinged/rotating parts)."""
    world = child.matrix_world.copy()
    child.parent = parent_obj
    child.matrix_parent_inverse = parent_obj.matrix_world.inverted()
    child.matrix_world = world


def bevel(obj, width, segments=3, angle=30.0):
    mod = obj.modifiers.new('Bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = angle * DEG
    mod.profile = 0.5
    try:
        mod.miter_outer = 'MITER_ARC'
    except (TypeError, AttributeError):
        pass
    return mod


def subsurf(obj, levels=2):
    mod = obj.modifiers.new('Subd', 'SUBSURF')
    mod.levels = levels
    mod.render_levels = levels
    return mod


def solidify(obj, thickness, offset=0.0):
    mod = obj.modifiers.new('Solidify', 'SOLIDIFY')
    mod.thickness = thickness
    mod.offset = offset
    return mod


# ----------------------------------------------------------------------------- primitives


def box(name, size, mat, frame=None, pos=(0, 0, 0), rot=(0, 0, 0), r=0.02, segments=3, soft=0):
    """A bevelled box. `soft` adds subdivision on top for pillowy cushions."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    obj = mesh_object(name, bm, mat, frame, pos, rot)
    rr = min(r, min(size) / 2 - 0.0005)
    if rr > 0.0005:
        bevel(obj, rr, segments)
    if soft:
        subsurf(obj, soft)
    return finalize(obj)


def _ring(bm, radius, y, segments, scale_x=1.0, scale_z=1.0, ridges=None):
    verts = []
    for i in range(segments):
        a = i / segments * TAU
        r = radius * (ridges(a) if ridges else 1.0)
        verts.append(bm.verts.new((math.cos(a) * r * scale_x, y, math.sin(a) * r * scale_z)))
    return verts


def lathe(name, profile, mat, frame=None, pos=(0, 0, 0), rot=(0, 0, 0), segments=48, smooth=True, scale_xz=(1.0, 1.0),
          ridges=None):
    """Revolve (radius, height) points around +Y. A radius of 0 closes the shape.

    `ridges(angle)` can scale the radius around the circumference (knitted cables, fluted pots).
    """
    bm = bmesh.new()
    rings = []
    for (rad, y) in profile:
        if rad <= 1e-6:
            rings.append([bm.verts.new((0, y, 0))])
        else:
            rings.append(_ring(bm, rad, y, segments, scale_xz[0], scale_xz[1], ridges))
    for a, b in zip(rings, rings[1:]):
        if len(a) == 1 and len(b) == 1:
            continue
        if len(a) == 1:
            for i in range(segments):
                bm.faces.new((a[0], b[(i + 1) % segments], b[i]))
        elif len(b) == 1:
            for i in range(segments):
                bm.faces.new((a[i], a[(i + 1) % segments], b[0]))
        else:
            for i in range(segments):
                j = (i + 1) % segments
                bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = mesh_object(name, bm, mat, frame, pos, rot)
    return finalize(obj, sharp_deg=50.0 if smooth else None, smooth=smooth)


def cylinder(name, r, h, mat, frame=None, pos=(0, 0, 0), rot=(0, 0, 0), segments=40, bev=0.006, r_top=None):
    """A cylinder standing on its base along +Y, with softened rims."""
    rt = r if r_top is None else r_top
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segments, radius1=r, radius2=rt, depth=h)
    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Matrix.Rotation(-math.pi / 2, 3, 'X'))
    bmesh.ops.translate(bm, verts=bm.verts, vec=(0, h / 2, 0))
    obj = mesh_object(name, bm, mat, frame, pos, rot)
    if bev > 0:
        bevel(obj, min(bev, h / 2 - 0.0005, min(r, rt) - 0.0005), 3, 40)
    return finalize(obj, sharp_deg=45.0)


def sphere(name, radius, mat, frame=None, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), segments=32, rings=16):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segments, v_segments=rings, radius=radius)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    obj = mesh_object(name, bm, mat, frame, pos, rot)
    return finalize(obj, sharp_deg=None)


def capsule(name, radius, length, mat, frame=None, pos=(0, 0, 0), rot=(0, 0, 0), segments=32):
    """A pill along +Y, centred at its origin."""
    prof = []
    steps = 8
    for i in range(steps + 1):
        a = -math.pi / 2 + (i / steps) * (math.pi / 2)
        prof.append((radius * math.cos(a), -length / 2 + radius * math.sin(a)))
    for i in range(steps + 1):
        a = (i / steps) * (math.pi / 2)
        prof.append((radius * math.cos(a), length / 2 + radius * math.sin(a)))
    prof[0] = (0, prof[0][1])
    prof[-1] = (0, prof[-1][1])
    return lathe(name, prof, mat, frame, pos, rot, segments=segments)


def torus(name, major, minor, mat, frame=None, pos=(0, 0, 0), rot=(0, 0, 0), arc=TAU, seg=48, tube_seg=16):
    """A torus in the XY plane (ring standing upright, facing +Z)."""
    bm = bmesh.new()
    closed = abs(arc - TAU) < 1e-6
    n = seg if closed else seg + 1
    rings = []
    for i in range(n):
        a = (i / seg) * arc
        c = Vector((math.cos(a) * major, math.sin(a) * major, 0))
        radial = Vector((math.cos(a), math.sin(a), 0))
        ring = []
        for j in range(tube_seg):
            b = (j / tube_seg) * TAU
            ring.append(bm.verts.new(c + radial * math.cos(b) * minor + Vector((0, 0, math.sin(b) * minor))))
        rings.append(ring)
    pairs = list(zip(rings, rings[1:]))
    if closed:
        pairs.append((rings[-1], rings[0]))
    for a, b in pairs:
        for j in range(tube_seg):
            k = (j + 1) % tube_seg
            bm.faces.new((a[j], b[j], b[k], a[k]))
    if not closed:
        for ring in (rings[0], rings[-1]):
            center = sum((v.co for v in ring), Vector()) / len(ring)
            cv = bm.verts.new(center)
            for j in range(tube_seg):
                bm.faces.new((ring[j], ring[(j + 1) % tube_seg], cv))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = mesh_object(name, bm, mat, frame, pos, rot)
    return finalize(obj, sharp_deg=None)


def tube(name, points, radius, mat, frame=None, resolution=12, bevel_res=4):
    """A smooth tube along points (cables, vines, lamp arms). Points are in frame coordinates."""
    m = (frame or WORLD).m
    curve = bpy.data.curves.new(name, 'CURVE')
    curve.dimensions = '3D'
    curve.resolution_u = resolution
    curve.bevel_depth = radius
    curve.bevel_resolution = bevel_res
    curve.use_fill_caps = True
    spline = curve.splines.new('BEZIER')
    spline.bezier_points.add(len(points) - 1)
    for bp, p in zip(spline.bezier_points, points):
        bp.co = m @ Vector(p)
        bp.handle_left_type = 'AUTO'
        bp.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, curve)
    _link(obj)
    if mat is not None:
        curve.materials.append(mat)
    # Convert to a mesh so it bakes and exports like everything else.
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), depsgraph=dg)
    mesh_obj = bpy.data.objects.new(name, me)
    _link(mesh_obj)
    bpy.data.objects.remove(obj)
    bpy.data.curves.remove(curve)
    me.shade_smooth()
    if mat is not None and not me.materials:
        me.materials.append(mat)
    return mesh_obj


def rounded_slab(name, w, d, thick, radius, mat, frame=None, pos=(0, 0, 0), rot=(0, 0, 0), seg=10):
    """A flat slab with rounded corners in the XZ plane (rugs, mats), resting on y = 0."""
    bm = bmesh.new()
    pts = []
    for cx, cz, a0 in ((w / 2 - radius, d / 2 - radius, 0), (-w / 2 + radius, d / 2 - radius, math.pi / 2),
                       (-w / 2 + radius, -d / 2 + radius, math.pi), (w / 2 - radius, -d / 2 + radius, 1.5 * math.pi)):
        for i in range(seg + 1):
            a = a0 + (i / seg) * (math.pi / 2)
            pts.append((cx + math.cos(a) * radius, cz + math.sin(a) * radius))
    bottom = [bm.verts.new((x, 0, z)) for x, z in pts]
    top = [bm.verts.new((x, thick, z)) for x, z in pts]
    bm.faces.new(list(reversed(bottom)))
    bm.faces.new(top)
    n = len(pts)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((bottom[i], bottom[j], top[j], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = mesh_object(name, bm, mat, frame, pos, rot)
    bevel(obj, min(thick * 0.45, 0.004), 2, 30)
    return finalize(obj)


def text(name, frame, pos, body, size, mat, extrude=0.0012, rot=(0, 0, 0)):
    """Raised lettering facing +Z (centred), converted to a mesh so it bakes like everything else."""
    curve = bpy.data.curves.new(name, 'FONT')
    curve.body = body
    curve.size = size
    curve.extrude = extrude
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    obj = bpy.data.objects.new(name, curve)
    _link(obj)
    obj.matrix_world = _matrix(frame, pos, rot, 1.0)
    if mat is not None:
        curve.materials.append(mat)
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), depsgraph=dg)
    mesh_obj = bpy.data.objects.new(name, me)
    _link(mesh_obj)
    mesh_obj.matrix_world = obj.matrix_world.copy()
    bpy.data.objects.remove(obj)
    bpy.data.curves.remove(curve)
    if mat is not None and not me.materials:
        me.materials.append(mat)
    return mesh_obj


def plane_mesh(name, w, h, mat, frame=None, pos=(0, 0, 0), rot=(0, 0, 0), cuts=0):
    """A flat rectangle in the XY plane, facing +Z, with UVs (0..1) for screen images."""
    bm = bmesh.new()
    bm.loops.layers.uv.new('UVMap')
    bmesh.ops.create_grid(bm, x_segments=cuts + 1, y_segments=cuts + 1, size=0.5, calc_uvs=True)
    bmesh.ops.scale(bm, vec=(w, h, 1), verts=bm.verts)
    return mesh_object(name, bm, mat, frame, pos, rot)


def look_rotation(direction, up=(0, 1, 0)):
    """Rotation (Euler) that points an object's -Z along `direction`, keeping its +Y toward world +Y.

    mathutils' to_track_quat() assumes Blender's Z-up world, so it is not used here.
    """
    f = Vector(direction).normalized()
    upv = Vector(up)
    if abs(f.dot(upv)) > 0.999:
        upv = Vector((0, 0, 1))
    right = f.cross(upv).normalized()
    true_up = right.cross(f).normalized()
    return Matrix((right, true_up, -f)).transposed().to_euler()


def rng(seed):
    return random.Random(seed)
