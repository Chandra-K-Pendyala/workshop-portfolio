"""Procedural materials for the workshop: paint, wood, fabric, plaster, ceramic, leaves, glow.

Every material is matte and soft, like the approved reference. Nothing is a flat colour: each
surface gets a faint bump so the baked light picks up a handmade texture.
"""

import bpy

from wslib import P, hexcol, resolve, warm

_cache = {}


def _new(name):
    m = bpy.data.materials.new(name)
    if m.node_tree is None:
        m.use_nodes = True
    nt = m.node_tree
    for n in list(nt.nodes):
        nt.nodes.remove(n)
    out = nt.nodes.new('ShaderNodeOutputMaterial')
    out.location = (700, 0)
    bsdf = nt.nodes.new('ShaderNodeBsdfPrincipled')
    bsdf.location = (350, 0)
    nt.links.new(bsdf.outputs['BSDF'], out.inputs['Surface'])
    return m, nt, bsdf, out


def _set(node, name, value):
    if name in node.inputs:
        node.inputs[name].default_value = value


def _bump(nt, bsdf, scale=160.0, strength=0.03, detail=2.0, kind='noise'):
    if kind == 'voronoi':
        tex = nt.nodes.new('ShaderNodeTexVoronoi')
        _set(tex, 'Scale', scale)
        height = tex.outputs['Distance']
    else:
        tex = nt.nodes.new('ShaderNodeTexNoise')
        _set(tex, 'Scale', scale)
        _set(tex, 'Detail', detail)
        height = tex.outputs['Fac']
    tex.location = (-400, -300)
    bump = nt.nodes.new('ShaderNodeBump')
    bump.location = (0, -300)
    _set(bump, 'Strength', strength)
    nt.links.new(height, bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    return bump


def _variation(nt, color_socket_from, amount):
    """Shift brightness per piece (Geometry > Random Per Island), so repeated parts don't look cloned.

    Per island rather than per object, so the variation survives joining a station into one mesh."""
    info = nt.nodes.new('ShaderNodeNewGeometry')
    info.location = (-600, 200)
    rng = nt.nodes.new('ShaderNodeMapRange')
    rng.location = (-400, 200)
    _set(rng, 'To Min', 1.0 - amount)
    _set(rng, 'To Max', 1.0 + amount)
    nt.links.new(info.outputs['Random Per Island'], rng.inputs['Value'])
    hsv = nt.nodes.new('ShaderNodeHueSaturation')
    hsv.location = (-150, 150)
    nt.links.new(color_socket_from, hsv.inputs['Color'])
    nt.links.new(rng.outputs['Result'], hsv.inputs['Value'])
    return hsv.outputs['Color']


def paint(color, rough=0.62, sheen=0.0, coat=0.0, spec=0.3, bump=0.025, name=None, variation=0.0):
    """The everyday matte finish for furniture and gadgets. `color` is a palette key or hex."""
    hexv = resolve(color)
    key = ('paint', hexv, rough, sheen, coat, spec, bump, variation)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or f'paint_{color}')
    if variation:
        rgb = nt.nodes.new('ShaderNodeRGB')
        rgb.outputs[0].default_value = hexcol(hexv)
        nt.links.new(_variation(nt, rgb.outputs[0], variation), bsdf.inputs['Base Color'])
    else:
        _set(bsdf, 'Base Color', hexcol(hexv))
    _set(bsdf, 'Roughness', rough)
    _set(bsdf, 'Specular IOR Level', spec)
    _set(bsdf, 'Sheen Weight', sheen)
    _set(bsdf, 'Coat Weight', coat)
    if bump:
        _bump(nt, bsdf, 160, bump)
    _cache[key] = m
    return m


def wood(color='wood', dark=None, direction='Z', scale=2.6, rough=0.55, variation=0.08, name=None):
    """Wood grain from a distorted wave texture, in object space so grain follows each board."""
    base = resolve(color)
    darker = resolve(dark) if dark else None
    key = ('wood', base, darker, direction, scale, rough, variation)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or f'wood_{color}_{direction}')
    # Grain = noise stretched along the board: it changes fast across `direction` and slowly
    # along the other axes, which gives long, irregular streaks instead of ripples.
    tc = nt.nodes.new('ShaderNodeTexCoord')
    tc.location = (-1300, 0)
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.location = (-1100, 0)
    across = {'X': 0, 'Y': 1, 'Z': 2}[direction]
    sc = [0.7, 0.7, 0.7]
    sc[across] = 9.0 * scale
    mapping.inputs['Scale'].default_value = sc
    nt.links.new(tc.outputs['Object'], mapping.inputs['Vector'])
    grain = nt.nodes.new('ShaderNodeTexNoise')
    grain.location = (-850, 0)
    _set(grain, 'Scale', 1.2)
    _set(grain, 'Detail', 9.0)
    _set(grain, 'Roughness', 0.62)
    _set(grain, 'Distortion', 0.25)
    nt.links.new(mapping.outputs['Vector'], grain.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.location = (-600, 0)
    c0 = hexcol(darker) if darker else tuple(v * 0.8 for v in hexcol(base)[:3]) + (1.0,)
    ramp.color_ramp.elements[0].color = c0
    ramp.color_ramp.elements[0].position = 0.38
    ramp.color_ramp.elements[1].color = hexcol(base)
    ramp.color_ramp.elements[1].position = 0.62
    nt.links.new(grain.outputs['Fac'], ramp.inputs['Fac'])
    col = _variation(nt, ramp.outputs['Color'], variation) if variation else ramp.outputs['Color']
    nt.links.new(col, bsdf.inputs['Base Color'])
    _set(bsdf, 'Roughness', rough)
    _set(bsdf, 'Specular IOR Level', 0.35)
    bump = nt.nodes.new('ShaderNodeBump')
    bump.location = (0, -300)
    _set(bump, 'Strength', 0.035)
    nt.links.new(grain.outputs['Fac'], bump.inputs['Height'])
    nt.links.new(bump.outputs['Normal'], bsdf.inputs['Normal'])
    _cache[key] = m
    return m


def fabric(color, rough=0.88, sheen=0.7, fuzz=0.18, name=None, variation=0.0):
    """Soft cloth: a sheen layer for the fuzzy rim light and a fine bump for the weave."""
    hexv = resolve(color)
    key = ('fabric', hexv, rough, sheen, fuzz, variation)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or f'fabric_{color}')
    if variation:
        rgb = nt.nodes.new('ShaderNodeRGB')
        rgb.outputs[0].default_value = hexcol(hexv)
        nt.links.new(_variation(nt, rgb.outputs[0], variation), bsdf.inputs['Base Color'])
    else:
        _set(bsdf, 'Base Color', hexcol(hexv))
    _set(bsdf, 'Roughness', rough)
    _set(bsdf, 'Sheen Weight', sheen)
    _set(bsdf, 'Sheen Roughness', 0.5)
    _set(bsdf, 'Specular IOR Level', 0.2)
    _bump(nt, bsdf, 420, fuzz)
    _cache[key] = m
    return m


def knit(color='knit', name=None):
    """A chunky, fluffy knit for the pouf."""
    key = ('knit', color)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or 'knit')
    _set(bsdf, 'Base Color', hexcol(resolve(color)))
    _set(bsdf, 'Roughness', 0.95)
    _set(bsdf, 'Sheen Weight', 1.0)
    _set(bsdf, 'Sheen Roughness', 0.6)
    _set(bsdf, 'Specular IOR Level', 0.15)
    _bump(nt, bsdf, 60, 0.35, kind='voronoi')
    _cache[key] = m
    return m


def plaster(color='wall', name=None):
    key = ('plaster', color)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or 'plaster')
    _set(bsdf, 'Base Color', hexcol(resolve(color)))
    _set(bsdf, 'Roughness', 0.92)
    _set(bsdf, 'Specular IOR Level', 0.2)
    _bump(nt, bsdf, 55, 0.012, detail=4)
    _cache[key] = m
    return m


def ceramic(color, rough=0.25, name=None):
    hexv = resolve(color)
    key = ('ceramic', hexv, rough)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or f'ceramic_{color}')
    _set(bsdf, 'Base Color', hexcol(hexv))
    _set(bsdf, 'Roughness', rough)
    _set(bsdf, 'Coat Weight', 0.35)
    _set(bsdf, 'Coat Roughness', 0.15)
    _bump(nt, bsdf, 90, 0.01)
    _cache[key] = m
    return m


def metal(color='steel', rough=0.32, name=None):
    hexv = resolve(color)
    key = ('metal', hexv, rough)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or f'metal_{color}')
    _set(bsdf, 'Base Color', hexcol(hexv))
    _set(bsdf, 'Metallic', 0.75)
    _set(bsdf, 'Roughness', rough)
    _cache[key] = m
    return m


def leaf(color='leaf', name=None):
    """Glossy, slightly translucent leaves; each plant varies a little in hue and value."""
    hexv = resolve(color)
    key = ('leaf', hexv)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, out = _new(name or f'leaf_{color}')
    rgb = nt.nodes.new('ShaderNodeRGB')
    rgb.outputs[0].default_value = hexcol(hexv)
    nt.links.new(_variation(nt, rgb.outputs[0], 0.12), bsdf.inputs['Base Color'])
    _set(bsdf, 'Roughness', 0.42)
    _set(bsdf, 'Specular IOR Level', 0.45)
    _set(bsdf, 'Subsurface Weight', 0.08)
    trans = nt.nodes.new('ShaderNodeBsdfTranslucent')
    trans.location = (350, -250)
    _set(trans, 'Color', hexcol(hexv))
    mix = nt.nodes.new('ShaderNodeMixShader')
    mix.location = (550, 0)
    _set(mix, 'Fac', 0.18)
    nt.links.new(bsdf.outputs['BSDF'], mix.inputs[1])
    nt.links.new(trans.outputs['BSDF'], mix.inputs[2])
    nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    _cache[key] = m
    return m


def glow(color, strength=4.0, name=None):
    """Emission for bulbs, LEDs and screens; it also lights its surroundings in the bake."""
    hexv = resolve(color)
    if warm():
        strength *= 0.6  # soft glows in daylight, never neon
    key = ('glow', hexv, strength)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, out = _new(name or f'glow_{color}')
    em = nt.nodes.new('ShaderNodeEmission')
    _set(em, 'Color', hexcol(hexv))
    _set(em, 'Strength', strength)
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    nt.nodes.remove(bsdf)
    m['glow'] = True
    _cache[key] = m
    return m


def dots(base, dot, scale=36.0, size=0.28, name=None, rough=0.8):
    """A regular grid of dots (pegboard holes, speaker grilles), in object XY coordinates."""
    b, d = resolve(base), resolve(dot)
    key = ('dots', b, d, scale, size)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or f'dots_{base}')
    tc = nt.nodes.new('ShaderNodeTexCoord')
    vor = nt.nodes.new('ShaderNodeTexVoronoi')
    vor.voronoi_dimensions = '2D'
    _set(vor, 'Scale', scale)
    _set(vor, 'Randomness', 0.0)
    nt.links.new(tc.outputs['Object'], vor.inputs['Vector'])
    lt = nt.nodes.new('ShaderNodeMath')
    lt.operation = 'LESS_THAN'
    lt.inputs[1].default_value = size
    nt.links.new(vor.outputs['Distance'], lt.inputs[0])
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    nt.links.new(lt.outputs['Value'], mix.inputs['Factor'])
    mix.inputs['A'].default_value = hexcol(b)
    mix.inputs['B'].default_value = hexcol(d)
    nt.links.new(mix.outputs['Result'], bsdf.inputs['Base Color'])
    _set(bsdf, 'Roughness', rough)
    _set(bsdf, 'Specular IOR Level', 0.2)
    _cache[key] = m
    return m


def code_screen(name='screen_code', strength=1.5, colors=('#c9b3ff', '#9fdcb0'), rows=14.0):
    """A glowing screen with rows of pastel 'code' on a dark background (brick texture as lines)."""
    key = ('code_screen', strength, colors, rows)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, out = _new(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    brick = nt.nodes.new('ShaderNodeTexBrick')
    _set(brick, 'Scale', 1.0)
    brick.offset = 0.5
    brick.offset_frequency = 3
    brick.squash = 0.6
    brick.squash_frequency = 2
    mapping = nt.nodes.new('ShaderNodeMapping')
    # Object space: about `rows` lines per 0.4 m of screen height, short 'words' across.
    mapping.inputs['Scale'].default_value = (4.5, rows * 1.25, 1.0)
    nt.links.new(tc.outputs['Object'], mapping.inputs['Vector'])
    nt.links.new(mapping.outputs['Vector'], brick.inputs['Vector'])
    _set(brick, 'Color1', hexcol(colors[0]))
    _set(brick, 'Color2', hexcol(colors[1]))
    _set(brick, 'Mortar', hexcol('#2b2940'))
    _set(brick, 'Mortar Size', 0.14)
    _set(brick, 'Brick Width', 0.55)
    _set(brick, 'Row Height', 0.5)
    em = nt.nodes.new('ShaderNodeEmission')
    _set(em, 'Strength', strength)
    nt.links.new(brick.outputs['Color'], em.inputs['Color'])
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    nt.nodes.remove(bsdf)
    m['glow'] = True
    _cache[key] = m
    return m


def steel(color='charcoal', rough=0.42, name=None):
    """Powder-coated steel for racks, shelving and desk frames: dark, satin, faintly speckled."""
    hexv = resolve(color)
    key = ('steel', hexv, rough)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or f'steel_{color}')
    _set(bsdf, 'Base Color', hexcol(hexv))
    _set(bsdf, 'Metallic', 0.04 if warm() else 0.35)  # warm theme: painted, matte, never metallic
    _set(bsdf, 'Roughness', max(rough, 0.55) if warm() else rough)
    _set(bsdf, 'Specular IOR Level', 0.3 if warm() else 0.45)
    _bump(nt, bsdf, 260, 0.02)
    _cache[key] = m
    return m


def rubber(color='cable', name=None):
    hexv = resolve(color)
    key = ('rubber', hexv)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name or f'rubber_{color}')
    _set(bsdf, 'Base Color', hexcol(hexv))
    _set(bsdf, 'Roughness', 0.55)
    _set(bsdf, 'Specular IOR Level', 0.4)
    _cache[key] = m
    return m


def schematic_screen(name='screen_schematic', strength=3.2, line='#5fe8cf', base='#0c2423'):
    """A glowing teal 'schematic' screen: cell edges like circuit traces over a dark teal field."""
    key = ('schematic', strength, line, base)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, out = _new(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (5.5, 5.5, 1.0)
    nt.links.new(tc.outputs['Object'], mapping.inputs['Vector'])
    vor = nt.nodes.new('ShaderNodeTexVoronoi')
    vor.voronoi_dimensions = '2D'
    vor.feature = 'DISTANCE_TO_EDGE'
    _set(vor, 'Randomness', 0.85)
    nt.links.new(mapping.outputs['Vector'], vor.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = hexcol(line)
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[1].color = hexcol(base)
    ramp.color_ramp.elements[1].position = 0.13
    nt.links.new(vor.outputs['Distance'], ramp.inputs['Fac'])
    em = nt.nodes.new('ShaderNodeEmission')
    _set(em, 'Strength', strength)
    nt.links.new(ramp.outputs['Color'], em.inputs['Color'])
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    nt.nodes.remove(bsdf)
    m['glow'] = True
    _cache[key] = m
    return m


def pcb(name='pcb'):
    """A green circuit board with faintly glowing traces and vias, for the open boards inside the racks.

    The traces are the edges between Chebychev Voronoi cells (F2 - F1), so they run straight and at 45
    degrees like routed copper, at a width the atlas resolves (finer ones baked into speckle)."""
    key = ('pcb',)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, out = _new(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    mapping = nt.nodes.new('ShaderNodeMapping')
    mapping.inputs['Scale'].default_value = (11.0, 11.0, 11.0)
    nt.links.new(tc.outputs['Object'], mapping.inputs['Vector'])
    cells = []
    for feature in ('F1', 'F2'):
        vor = nt.nodes.new('ShaderNodeTexVoronoi')
        vor.feature = feature
        vor.distance = 'CHEBYCHEV'
        _set(vor, 'Randomness', 0.85)
        nt.links.new(mapping.outputs['Vector'], vor.inputs['Vector'])
        cells.append(vor)
    gap = nt.nodes.new('ShaderNodeMath')
    gap.operation = 'SUBTRACT'
    nt.links.new(cells[1].outputs['Distance'], gap.inputs[0])
    nt.links.new(cells[0].outputs['Distance'], gap.inputs[1])
    trace = nt.nodes.new('ShaderNodeMath')
    trace.operation = 'LESS_THAN'
    trace.inputs[1].default_value = 0.045
    nt.links.new(gap.outputs['Value'], trace.inputs[0])
    via = nt.nodes.new('ShaderNodeMath')
    via.operation = 'LESS_THAN'
    via.inputs[1].default_value = 0.07
    nt.links.new(cells[0].outputs['Distance'], via.inputs[0])
    mask = nt.nodes.new('ShaderNodeMath')
    mask.operation = 'MAXIMUM'
    nt.links.new(trace.outputs['Value'], mask.inputs[0])
    nt.links.new(via.outputs['Value'], mask.inputs[1])
    _set(bsdf, 'Base Color', hexcol(P['pcb']))
    _set(bsdf, 'Roughness', 0.38)
    _set(bsdf, 'Specular IOR Level', 0.5)
    em = nt.nodes.new('ShaderNodeEmission')
    _set(em, 'Color', hexcol('#6ff2a8'))
    _set(em, 'Strength', 1.4)
    mix = nt.nodes.new('ShaderNodeMixShader')
    nt.links.new(mask.outputs['Value'], mix.inputs['Fac'])
    nt.links.new(bsdf.outputs['BSDF'], mix.inputs[1])
    nt.links.new(em.outputs['Emission'], mix.inputs[2])
    nt.links.new(mix.outputs['Shader'], out.inputs['Surface'])
    _cache[key] = m
    return m


def tinted_glass(name='glass_tinted'):
    """Rack door glass: clear with a faint teal-grey tint and soft reflections."""
    key = ('tinted_glass',)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name)
    _set(bsdf, 'Base Color', hexcol('#f2f6f6' if warm() else '#c9dedc'))
    _set(bsdf, 'Roughness', 0.06)
    _set(bsdf, 'Transmission Weight', 1.0)
    _set(bsdf, 'IOR', 1.4)
    m['glass'] = True
    _cache[key] = m
    return m


def glass(name='glass'):
    key = ('glass',)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, _ = _new(name)
    _set(bsdf, 'Base Color', (0.95, 0.96, 1.0, 1.0))
    _set(bsdf, 'Roughness', 0.03)
    _set(bsdf, 'Transmission Weight', 1.0)
    _set(bsdf, 'IOR', 1.45)
    m['glass'] = True
    _cache[key] = m
    return m


def sky_window(name='window_view'):
    """The bright view through the window: a warm gradient, emissive so it reads as daylight."""
    key = ('sky',)
    if key in _cache:
        return _cache[key]
    m, nt, bsdf, out = _new(name)
    tc = nt.nodes.new('ShaderNodeTexCoord')
    grad = nt.nodes.new('ShaderNodeTexGradient')
    sep = nt.nodes.new('ShaderNodeSeparateXYZ')
    nt.links.new(tc.outputs['Generated'], sep.inputs['Vector'])
    ramp = nt.nodes.new('ShaderNodeValToRGB')
    ramp.color_ramp.elements[0].color = hexcol('#e9d7e6')
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[1].color = hexcol('#fff3e2')
    ramp.color_ramp.elements[1].position = 0.6
    nt.links.new(sep.outputs['Y'], ramp.inputs['Fac'])
    em = nt.nodes.new('ShaderNodeEmission')
    _set(em, 'Strength', 2.2)
    nt.links.new(ramp.outputs['Color'], em.inputs['Color'])
    nt.links.new(em.outputs['Emission'], out.inputs['Surface'])
    nt.nodes.remove(bsdf)
    nt.nodes.remove(grad)
    m['glow'] = True
    _cache[key] = m
    return m
