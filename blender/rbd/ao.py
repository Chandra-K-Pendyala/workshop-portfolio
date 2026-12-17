"""Ambient occlusion baked into the export, so the real-time scene keeps soft contact shading.

* Static parts get per-vertex AO (a colour attribute named AO, exported as COLOR_0) with the
  moving parts hidden, so nothing that moves leaves a "ghost" shadow behind.
* Moving parts get per-vertex AO in their resting places.
* The platform top gets a small texture: its colour multiplied by AO, from a top-down projection,
  because a flat slab has no vertices in the middle to store AO on.
"""

import bmesh
import bpy

import lib as L


def _select(objs):
    for o in bpy.context.view_layer.objects:
        o.select_set(False)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]


def _remap(objs, strength, floor):
    """Soften the bake: 1 - strength * (1 - ao), never darker than `floor`."""
    for o in objs:
        attr = o.data.color_attributes.get('AO')
        if attr is None:
            continue
        for d in attr.data:
            v = d.color[0]
            v = 1.0 - strength * (1.0 - v)
            v = max(floor, min(1.0, v))
            d.color = (v, v, v, 1.0)


def bake_vertex_ao(objs, samples, strength=0.7, floor=0.42):
    objs = [o for o in objs if o.type == 'MESH' and len(o.data.vertices) > 0]
    if not objs:
        return
    for o in objs:
        me = o.data
        attr = me.color_attributes.get('AO') or me.color_attributes.new('AO', 'FLOAT_COLOR', 'POINT')
        me.color_attributes.active_color = attr
        me.color_attributes.render_color_index = me.color_attributes.find('AO')
    _select(objs)
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.bake.target = 'VERTEX_COLORS'
    bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
    _remap(objs, strength, floor)


def bake_platform_texture(obj, color_hex, size=(1024, 512), samples=96, strength=0.75):
    """Top-down AO for the platform, multiplied into its colour and saved into the GLB."""
    me = obj.data
    xs = [v.co.x for v in me.vertices]
    ys = [v.co.y for v in me.vertices]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    bm = bmesh.new()
    bm.from_mesh(me)
    uv = bm.loops.layers.uv.get('UVMap') or bm.loops.layers.uv.new('UVMap')
    for f in bm.faces:
        for loop in f.loops:
            co = loop.vert.co
            loop[uv].uv = ((co.x - x0) / (x1 - x0), (co.y - y0) / (y1 - y0))
    bm.to_mesh(me)
    bm.free()
    img = bpy.data.images.new('PlatformAO', size[0], size[1], alpha=False, float_buffer=True)
    mat = me.materials[0].copy()
    mat.name = 'CeramicBaked'
    me.materials[0] = mat
    nt = mat.node_tree
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    nt.nodes.active = tex
    _select([obj])
    scene = bpy.context.scene
    scene.cycles.samples = samples
    scene.render.bake.target = 'IMAGE_TEXTURES'
    scene.render.bake.margin = 8
    bpy.ops.object.bake(type='AO', target='IMAGE_TEXTURES')
    # colour x softened AO, written back into a byte image for export
    r, g, b, _ = L.hexcol(color_hex)
    px = list(img.pixels)
    out = bpy.data.images.new('PlatformColor', size[0], size[1], alpha=False)
    # Colour space first: changing it on a generated image regenerates (blanks) its pixels.
    out.colorspace_settings.name = 'sRGB'
    out.file_format = 'WEBP'
    data = [0.0] * len(px)
    lo = min(px[0::4])
    for i in range(0, len(px), 4):
        ao = 1.0 - strength * (1.0 - px[i])
        data[i], data[i + 1], data[i + 2], data[i + 3] = r * ao, g * ao, b * ao, 1.0
    out.pixels = data
    out.update()
    out.pack()
    print(f'platform AO: darkest {lo:.3f}, mean colour {sum(data[0::4]) / (len(data) // 4):.3f}')
    tex.image = out
    bsdf = nt.nodes.get('Principled BSDF')
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bpy.data.images.remove(img)
    return out


def bake_scene(moving_roots, samples=48, distance=0.32):
    """moving_roots: names of root nodes whose subtrees move on the website."""
    scene = bpy.context.scene
    L.gpu_cycles(samples=samples, denoise=False)
    if scene.world is None:
        L.world('#F2F3EE', 1.0)
    scene.world.light_settings.distance = distance

    def subtree(name):
        root = bpy.data.objects.get(name)
        if root is None:
            return []
        out = [root]
        out += [c for c in root.children_recursive]
        return out

    moving = {o for n in moving_roots for o in subtree(n)}
    meshes = [o for o in bpy.data.objects if o.type == 'MESH' and o.name != 'Ground']
    static = [o for o in meshes if o not in moving]
    moving_meshes = [o for o in meshes if o in moving]
    platform = bpy.data.objects.get('Platform_Top')

    # 1. platform texture and static parts, with the moving parts hidden
    for o in moving:
        o.hide_render = True
    if platform is not None:
        bake_platform_texture(platform, '#ECEEEA', samples=samples * 2)
    bake_vertex_ao([o for o in static if o is not platform and not o.name.endswith(('_Screen', '_Tag'))], samples)
    # 2. moving parts, in their resting places, with everything visible
    for o in moving:
        o.hide_render = False
    bake_vertex_ao([o for o in moving_meshes if not o.name.endswith(('_Screen', '_Tag'))], samples)
