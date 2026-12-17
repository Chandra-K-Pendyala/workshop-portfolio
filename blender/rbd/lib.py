"""Helpers for the Reliable by Design 3D assets.

Blender's own axes are used (Z up, -Y toward the viewer). The glTF exporter converts to the
web's Y-up axes, so Blender (x, y, z) arrives in three.js as (x, z, -y).

Everything is built from scripted primitives with real bevels, then shaded smooth with
weighted normals, so silhouettes stay soft and clean at any size.
"""

import math
import os

import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

DEG = math.pi / 180
TAU = math.pi * 2
HERE = os.path.dirname(os.path.abspath(__file__))
BLENDER_FONTS = os.path.join(os.path.dirname(bpy.app.binary_path), '..', 'Resources',
                             f'{bpy.app.version[0]}.{bpy.app.version[1]}', 'datafiles', 'fonts')


# ----------------------------------------------------------------------------- colour

def srgb_to_linear(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexrgb(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


def hexcol(h, alpha=1.0):
    r, g, b = hexrgb(h)
    return (srgb_to_linear(r), srgb_to_linear(g), srgb_to_linear(b), alpha)


def mix_hex(a, b, t):
    """Mix two sRGB hex colours (t=0 gives a)."""
    ra, ga, ba = hexrgb(a)
    rb, gb, bb = hexrgb(b)
    c = [ra + (rb - ra) * t, ga + (gb - ga) * t, ba + (bb - ba) * t]
    return '#' + ''.join(f'{round(v * 255):02x}' for v in c)


# The site's design tokens (src/styles/tokens.css). Material colours are these tokens or
# mixes of them, plus the few natural colours the character needs (skin, hair).
TOKENS = {
    'navy': '#294658',
    'paper': '#F2F3EE',
    'graphite': '#24282B',
    'steel': '#59717D',
    'silver': '#B3BDBF',
    'sky': '#DCE7ED',
    'sage': '#E0E8DF',
    'sand': '#EEE6D9',
    'lavender': '#E6E5EF',
}
T = TOKENS


# ----------------------------------------------------------------------------- scene

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _materials.clear()
    _fonts.clear()
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    return scene


def collection(name, parent=None):
    coll = bpy.data.collections.get(name)
    if coll is None:
        coll = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(coll)
    return coll


_active = {'coll': None}


class into:
    """Context manager: new objects go into this collection."""

    def __init__(self, name):
        self.coll = collection(name)

    def __enter__(self):
        self.prev = _active['coll']
        _active['coll'] = self.coll
        return self.coll

    def __exit__(self, *exc):
        _active['coll'] = self.prev


def _link(obj):
    (_active['coll'] or bpy.context.scene.collection).objects.link(obj)
    return obj


# ----------------------------------------------------------------------------- materials

_materials = {}


def material(name, color, rough=0.55, metal=0.0, spec=0.5, emission=None, strength=0.0,
             alpha=1.0, coat=0.0, coat_rough=0.2, sheen=0.0):
    """A Principled BSDF material that exports cleanly to glTF (colour, roughness, metalness,
    emission, alpha). Cached by name, so the same name always means the same material."""
    if name in _materials:
        return _materials[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = hexcol(color) if isinstance(color, str) else color
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if 'Specular IOR Level' in bsdf.inputs:
        bsdf.inputs['Specular IOR Level'].default_value = spec
    if coat > 0 and 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = coat
        bsdf.inputs['Coat Roughness'].default_value = coat_rough
    if sheen > 0 and 'Sheen Weight' in bsdf.inputs:
        bsdf.inputs['Sheen Weight'].default_value = sheen
    if emission:
        bsdf.inputs['Emission Color'].default_value = hexcol(emission)
        bsdf.inputs['Emission Strength'].default_value = strength
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except AttributeError:
            m.blend_method = 'BLEND'
    m.diffuse_color = hexcol(color) if isinstance(color, str) else color
    _materials[name] = m
    return m


# ----------------------------------------------------------------------------- transforms

def _matrix(pos=(0, 0, 0), rot=(0, 0, 0), scale=1.0):
    r = Euler(tuple(a * DEG for a in rot), 'XYZ').to_matrix().to_4x4()
    if isinstance(scale, (int, float)):
        s = Matrix.Scale(scale, 4)
    else:
        s = Matrix.Diagonal((scale[0], scale[1], scale[2], 1.0))
    return Matrix.Translation(Vector(pos)) @ r @ s


def place(obj, pos=(0, 0, 0), rot=(0, 0, 0), parent=None):
    """Set an object's transform, in its parent's space when a parent is given."""
    obj.matrix_world = (parent.matrix_world if parent else Matrix()) @ _matrix(pos, rot)
    if parent is not None:
        set_parent(obj, parent)
    return obj


def set_parent(child, parent_obj):
    """Parent keeping the child's world transform, with a clean parent inverse (identity), so
    the exported local transform is the real offset from the pivot."""
    bpy.context.view_layer.update()
    world = child.matrix_world.copy()
    child.parent = parent_obj
    child.matrix_parent_inverse = Matrix()
    child.matrix_world = world
    return child


def reparent(child, new_parent):
    """Change (or clear, with None) a parent while keeping the world transform."""
    bpy.context.view_layer.update()
    world = child.matrix_world.copy()
    child.parent = new_parent
    child.matrix_parent_inverse = Matrix()
    child.matrix_world = world
    return child


def pivot(name, pos=(0, 0, 0), parent=None, rot=(0, 0, 0)):
    """An empty used as a named transform node: a pivot that the web animates."""
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = 'PLAIN_AXES'
    e.empty_display_size = 0.08
    _link(e)
    place(e, pos, rot, parent)
    return e


# ----------------------------------------------------------------------------- mesh building

def mesh_object(name, bm, mat=None, pos=(0, 0, 0), rot=(0, 0, 0), parent=None):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    _link(obj)
    if mat is not None:
        me.materials.append(mat)
    place(obj, pos, rot, parent)
    return obj


def bevel(obj, width, segments=3, angle=35.0, harden=True):
    mod = obj.modifiers.new('Bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = angle * DEG
    mod.profile = 0.5
    mod.harden_normals = harden
    try:
        mod.miter_outer = 'MITER_ARC'
    except (TypeError, AttributeError):
        pass
    return mod


def finalize(obj, smooth=True, weighted=True, sharp_deg=40.0):
    """Apply modifiers to real geometry, shade smooth, and fix the normals with a weighted-normal
    pass so large flat faces stay flat next to soft bevels."""
    if weighted and smooth:
        wn = obj.modifiers.new('WeightedNormal', 'WEIGHTED_NORMAL')
        wn.keep_sharp = True
        wn.weight = 50
        wn.mode = 'FACE_AREA'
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
        # Bevelled meshes keep custom (weighted) normals; shading follows them.
        for p in me.polygons:
            p.use_smooth = True
        if not me.has_custom_normals and sharp_deg is not None:
            me.set_sharp_from_angle(angle=sharp_deg * DEG)
    return obj


def rbox(name, size, mat, pos=(0, 0, 0), rot=(0, 0, 0), r=0.02, seg=3, parent=None, origin='center'):
    """A bevelled box. `origin='bottom'` puts the origin at the middle of the bottom face."""
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if origin == 'bottom':
        bmesh.ops.translate(bm, vec=Vector((0, 0, size[2] / 2)), verts=bm.verts)
    obj = mesh_object(name, bm, mat, pos, rot, parent)
    rr = min(r, min(size) / 2 - 0.0005)
    if rr > 0.0005:
        bevel(obj, rr, seg)
    return finalize(obj)


def _round_rect(w, d, radius, seg):
    """Outline of a rounded rectangle centred at the origin (counter-clockwise)."""
    radius = min(radius, w / 2 - 1e-4, d / 2 - 1e-4)
    pts = []
    corners = [(w / 2 - radius, d / 2 - radius, 0), (-w / 2 + radius, d / 2 - radius, 90),
               (-w / 2 + radius, -d / 2 + radius, 180), (w / 2 - radius, -d / 2 + radius, 270)]
    for cx, cy, a0 in corners:
        for i in range(seg + 1):
            a = (a0 + 90 * i / seg) * DEG
            pts.append((cx + radius * math.cos(a), cy + radius * math.sin(a)))
    return pts


def rslab(name, w, d, h, radius, mat, pos=(0, 0, 0), rot=(0, 0, 0), edge=0.02, seg=10,
          edge_seg=3, parent=None, grid=0.0):
    """A slab with rounded corners in plan and softened top/bottom edges. The origin is at the
    centre of the bottom face. `grid` > 0 adds interior vertices on the top face (for baking)."""
    bm = bmesh.new()
    outline = _round_rect(w, d, radius, seg)
    verts = [bm.verts.new((x, y, 0)) for x, y in outline]
    face = bm.faces.new(verts)
    ext = bmesh.ops.extrude_face_region(bm, geom=[face])
    top_verts = [v for v in ext['geom'] if isinstance(v, bmesh.types.BMVert)]
    bmesh.ops.translate(bm, vec=Vector((0, 0, h)), verts=top_verts)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    if grid > 0:
        top = [f for f in bm.faces if f.normal.z > 0.9]
        bmesh.ops.triangulate(bm, faces=top)
    obj = mesh_object(name, bm, mat, pos, rot, parent)
    if edge > 0:
        bevel(obj, min(edge, h / 2 - 1e-4), edge_seg, angle=50)
    return finalize(obj)


def cyl(name, r, depth, mat, pos=(0, 0, 0), rot=(0, 0, 0), seg=40, bev=0.006, bev_seg=2, parent=None,
        r2=None, origin='center', cap=True):
    """A cylinder along the local Z axis (r2 makes a cone), with softened rims."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r,
                          radius2=r if r2 is None else r2, depth=depth)
    if origin == 'bottom':
        bmesh.ops.translate(bm, vec=Vector((0, 0, depth / 2)), verts=bm.verts)
    obj = mesh_object(name, bm, mat, pos, rot, parent)
    if bev > 0:
        bevel(obj, min(bev, depth / 2 - 1e-4, r - 1e-4), bev_seg, angle=50)
    return finalize(obj)


def sphere(name, r, mat, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), subdiv=3, parent=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=r)
    bmesh.ops.scale(bm, vec=Vector(scale), verts=bm.verts)
    obj = mesh_object(name, bm, mat, pos, rot, parent)
    return finalize(obj, weighted=False)


def torus(name, major, minor, mat, pos=(0, 0, 0), rot=(0, 0, 0), seg=48, tube_seg=14, parent=None, arc=TAU):
    bm = bmesh.new()
    rings = []
    n = seg if arc >= TAU - 1e-6 else seg + 1
    for i in range(n):
        a = arc * i / seg
        ring = []
        for j in range(tube_seg):
            b = TAU * j / tube_seg
            x = (major + minor * math.cos(b)) * math.cos(a)
            y = (major + minor * math.cos(b)) * math.sin(a)
            z = minor * math.sin(b)
            ring.append(bm.verts.new((x, y, z)))
        rings.append(ring)
    closed = arc >= TAU - 1e-6
    for i in range(len(rings) if closed else len(rings) - 1):
        r0, r1 = rings[i], rings[(i + 1) % len(rings)]
        for j in range(tube_seg):
            bm.faces.new((r0[j], r1[j], r1[(j + 1) % tube_seg], r0[(j + 1) % tube_seg]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = mesh_object(name, bm, mat, pos, rot, parent)
    return finalize(obj, weighted=False)


def tube(name, points, radius, mat, resolution=12, bevel_res=4, parent=None, pos=(0, 0, 0)):
    """A pipe along a poly-bezier path through `points` (local coordinates)."""
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.resolution_u = resolution
    cu.bevel_depth = radius
    cu.bevel_resolution = bevel_res
    cu.use_fill_caps = True
    sp = cu.splines.new('BEZIER')
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = Vector(p)
        bp.handle_left_type = bp.handle_right_type = 'AUTO'
    obj = bpy.data.objects.new(name, cu)
    _link(obj)
    place(obj, pos, (0, 0, 0), parent)
    me = to_mesh(obj, mat)
    return me


def lemniscate(name, size, radius, mat, pos=(0, 0, 0), rot=(0, 0, 0), parent=None, samples=96):
    """An infinity loop (Bernoulli lemniscate) as a smooth tube, lying in the local XZ plane."""
    a = size / 2
    pts = []
    for i in range(samples):
        t = TAU * i / samples
        d = 1 + math.sin(t) ** 2
        pts.append((a * math.cos(t) / d, 0.0, a * math.sin(t) * math.cos(t) / d))
    cu = bpy.data.curves.new(name, 'CURVE')
    cu.dimensions = '3D'
    cu.bevel_depth = radius
    cu.bevel_resolution = 4
    sp = cu.splines.new('POLY')
    sp.points.add(len(pts) - 1)
    for p, (x, y, z) in zip(sp.points, pts):
        p.co = (x, y, z, 1.0)
    sp.use_cyclic_u = True
    obj = bpy.data.objects.new(name, cu)
    _link(obj)
    place(obj, pos, rot, parent)
    return to_mesh(obj, mat)


def to_mesh(obj, mat=None, smooth=True):
    """Convert a curve/text object into a mesh object with the same name and transform."""
    bpy.context.view_layer.update()
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(obj.evaluated_get(dg), depsgraph=dg)
    name = obj.name
    world = obj.matrix_world.copy()
    parent_obj = obj.parent
    data = obj.data
    bpy.data.objects.remove(obj)
    if isinstance(data, (bpy.types.Curve, bpy.types.TextCurve)) and data.users == 0:
        bpy.data.curves.remove(data)
    new = bpy.data.objects.new(name, me)
    _link(new)
    new.matrix_world = world
    if parent_obj is not None:
        set_parent(new, parent_obj)
    if mat is not None:
        me.materials.clear()
        me.materials.append(mat)
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
        me.set_sharp_from_angle(angle=40 * DEG)
    return new


_fonts = {}


def font(name='Inter.woff2'):
    if name not in _fonts:
        path = os.path.normpath(os.path.join(BLENDER_FONTS, name))
        _fonts[name] = bpy.data.fonts.load(path)
    return _fonts[name]


def text(name, body, size, mat, pos=(0, 0, 0), rot=(0, 0, 0), extrude=0.004, bold=0.0,
         parent=None, align='CENTER', valign='CENTER', fontname='Inter.woff2', bevel_depth=0.0015,
         spacing=1.0):
    """Extruded text, converted to a mesh. Text lies in the local XY plane facing +Z; rotate it
    to stand on a face. `bold` thickens the glyph outlines."""
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    cu.font = font(fontname)
    cu.size = size
    cu.extrude = extrude
    cu.offset = bold
    cu.bevel_depth = bevel_depth
    cu.bevel_resolution = 2
    cu.align_x = align
    cu.align_y = valign
    cu.space_character = spacing
    obj = bpy.data.objects.new(name, cu)
    _link(obj)
    place(obj, pos, rot, parent)
    return to_mesh(obj, mat)


def join(objs, name):
    """Join meshes into one object (fewer draw calls). The first object's origin is kept."""
    objs = [o for o in objs if o is not None]
    if len(objs) == 1:
        objs[0].name = name
        return objs[0]
    ctx = bpy.context.copy()
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    with bpy.context.temp_override(active_object=objs[0], selected_editable_objects=objs, selected_objects=objs):
        bpy.ops.object.join()
    objs[0].name = name
    objs[0].data.name = name
    del ctx
    return objs[0]


def apply_transform(obj):
    """Bake an object's rotation and scale into its mesh (keeps location)."""
    me = obj.data
    m = obj.matrix_basis.copy()
    loc, rot, sca = m.decompose()
    rs = Matrix.LocRotScale(None, rot, sca)
    me.transform(rs)
    obj.matrix_basis = Matrix.Translation(loc)


def apply_all(obj):
    """Bake the full world transform into the mesh and clear parent and transform."""
    bpy.context.view_layer.update()
    m = obj.matrix_world.copy()
    obj.parent = None
    obj.data.transform(m)
    obj.matrix_world = Matrix()
    return obj


def set_origin(obj, world_point):
    """Move an object's origin to a world-space point, keeping the mesh where it is."""
    bpy.context.view_layer.update()
    inv = obj.matrix_world.inverted()
    local = inv @ Vector(world_point)
    obj.data.transform(Matrix.Translation(-local))
    obj.matrix_world = obj.matrix_world @ Matrix.Translation(local)


# ----------------------------------------------------------------------------- render setup

def gpu_cycles(samples=64, denoise=True):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    prefs = bpy.context.preferences.addons['cycles'].preferences
    try:
        prefs.compute_device_type = 'METAL'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = 'GPU'
    except Exception:  # noqa: BLE001 - fall back to the CPU
        scene.cycles.device = 'CPU'
    scene.cycles.samples = samples
    scene.cycles.use_denoising = denoise
    scene.cycles.use_adaptive_sampling = True
    try:
        scene.cycles.denoiser = 'OPENIMAGEDENOISE'
    except TypeError:
        pass
    scene.cycles.max_bounces = 6
    scene.cycles.glossy_bounces = 3
    scene.cycles.transparent_max_bounces = 8
    scene.render.film_transparent = False
    try:
        scene.view_settings.view_transform = 'Khronos PBR Neutral'
    except TypeError:
        scene.view_settings.view_transform = 'Standard'
    scene.view_settings.look = 'None'
    return scene


def world(color='#F2F3EE', strength=1.0):
    w = bpy.data.worlds.new('World')
    w.use_nodes = True
    bg = w.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = hexcol(color)
    bg.inputs['Strength'].default_value = strength
    bpy.context.scene.world = w
    return w


def area_light(name, pos, target, power, size=2.0, color='#FFFFFF', size_y=None):
    li = bpy.data.lights.new(name, 'AREA')
    li.energy = power
    li.color = hexcol(color)[:3]
    li.shape = 'RECTANGLE' if size_y else 'SQUARE'
    li.size = size
    if size_y:
        li.size_y = size_y
    obj = bpy.data.objects.new(name, li)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(pos)
    direction = Vector(target) - Vector(pos)
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()
    return obj


def camera(name, target, azimuth, elevation, distance, lens=85.0, sensor=36.0, shift=(0, 0)):
    """A camera looking at `target` from `azimuth` degrees (0 = straight from the front, -Y;
    positive = from the right, +X) and `elevation` degrees above the horizon."""
    cam = bpy.data.cameras.new(name)
    cam.lens = lens
    cam.sensor_width = sensor
    cam.sensor_fit = 'HORIZONTAL'
    cam.shift_x, cam.shift_y = shift
    cam.clip_start = 0.1
    cam.clip_end = 200
    obj = bpy.data.objects.new(name, cam)
    bpy.context.scene.collection.objects.link(obj)
    a, e = azimuth * DEG, elevation * DEG
    t = Vector(target)
    obj.location = t + Vector((math.sin(a) * math.cos(e), -math.cos(a) * math.cos(e), math.sin(e))) * distance
    obj.rotation_euler = (t - obj.location).to_track_quat('-Z', 'Y').to_euler()
    return obj


def shadow_catcher(size=40.0, z=0.0, color='#F2F3EE'):
    """A ground plane that only shows shadows (transparent film) or the page colour."""
    bm = bmesh.new()
    bmesh.ops.create_grid(bm, x_segments=1, y_segments=1, size=size / 2)
    me = bpy.data.meshes.new('Ground')
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new('Ground', me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = (0, 0, z)
    obj.is_shadow_catcher = True
    me.materials.append(material('GroundMat', color, rough=0.9))
    return obj


def render(path, res=(1600, 1000), samples=64, transparent=False, percentage=100):
    scene = bpy.context.scene
    scene.render.resolution_x, scene.render.resolution_y = res
    scene.render.resolution_percentage = percentage
    scene.cycles.samples = samples
    scene.render.film_transparent = transparent
    ext = os.path.splitext(path)[1].lower()
    scene.render.image_settings.file_format = 'WEBP' if ext == '.webp' else 'PNG'
    scene.render.image_settings.color_mode = 'RGBA' if transparent else 'RGB'
    if ext == '.webp':
        scene.render.image_settings.quality = 92
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return path
