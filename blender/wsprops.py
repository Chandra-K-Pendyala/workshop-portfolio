"""Reusable props for the workshop, modelled for a soft, chunky miniature look.

Objects that the website animates or re-skins carry an `obj['dynamic']` tag (for example
'screen:desk-left', 'led', 'pod'); everything else is static and gets its lighting baked.
"""

import math

import bmesh
from mathutils import Matrix, Vector

import wslib as L
import wsmat as M
from wslib import DEG, TAU, P

# ----------------------------------------------------------------------------- tagging


def dynamic(obj, tag):
    obj['dynamic'] = tag
    return obj


# ----------------------------------------------------------------------------- plants


def _leaf_into(bm, xf, length, width, cup, bend, seg_u=8, seg_v=4, heart=False):
    """Append one curved leaf (pointing +Y, cupped across, drooping at the tip) to a bmesh."""
    rows = []
    for i in range(seg_u + 1):
        u = i / seg_u
        if heart:
            half = width * 0.5 * (math.sin(math.pi * u ** 0.55) ** 0.9) * (1.15 - 0.4 * u)
        else:
            half = width * 0.5 * (math.sin(math.pi * u ** 0.85) ** 0.8)
        row = []
        for j in range(seg_v + 1):
            v = (j / seg_v) * 2 - 1
            p = Vector((v * half, u * length, -cup * v * v * half * 2 + bend * u * u * length))
            row.append(bm.verts.new(xf @ p))
        rows.append(row)
    for i in range(seg_u):
        for j in range(seg_v):
            bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1]))


def leaves(name, frame, pos, seed, count, length, width, tilt=(0.25, 1.15), radius=0.03, cup=0.16, bend=0.25,
           color='leaf', heart=False, lift=0.0):
    """A clump of leaves merged into one object."""
    r = L.rng(seed)
    bm = bmesh.new()
    for i in range(count):
        yaw = i * 2.39996 + r.uniform(-0.25, 0.25)
        lean = r.uniform(*tilt)
        s = r.uniform(0.72, 1.2)
        off = radius * r.uniform(0.3, 1.0)
        base = Vector((math.cos(yaw) * off, r.uniform(0, 0.02) + lift * r.random(), -math.sin(yaw) * off))
        xf = (Matrix.Translation(base) @ Matrix.Rotation(yaw + math.pi / 2, 4, 'Y') @ Matrix.Rotation(lean, 4, 'X')
              @ Matrix.Scale(s, 4))
        _leaf_into(bm, xf, length, width, cup, bend, heart=heart)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = L.mesh_object(name, bm, M.leaf(color), frame, pos)
    L.subsurf(obj, 1)
    return L.finalize(obj, sharp_deg=None)


def pot(name, frame, pos, r=0.1, h=0.14, color='terracotta', glaze=True):
    prof = [(0, 0.0), (r * 0.72, 0.0), (r * 0.76, h * 0.05), (r * 0.95, h * 0.78), (r * 1.06, h * 0.8),
            (r * 1.08, h * 0.97), (r * 1.03, h), (r * 0.93, h), (r * 0.9, h * 0.9), (0, h * 0.9)]
    mat = M.ceramic(color, 0.32) if glaze else M.paint(color, 0.8)
    L.lathe(name, prof, mat, frame, pos)
    L.cylinder(name + '_soil', r * 0.9, 0.012, M.paint('soil', 0.95, bump=0.2), frame, (pos[0], pos[1] + h * 0.84, pos[2]), bev=0.003)


def plant(name, frame, pos, kind='leafy', seed=1, scale=1.0, pot_color='terracotta', pot_r=None, pot_h=None, glaze=True):
    """A potted plant. Kinds: leafy (pothos bush), monstera (tall), snake, succulent, fern."""
    s = scale
    pr = (pot_r or {'monstera': 0.17, 'succulent': 0.07, 'snake': 0.12}.get(kind, 0.1)) * s
    ph = (pot_h or {'monstera': 0.3, 'succulent': 0.08, 'snake': 0.2}.get(kind, 0.14)) * s
    pot(name + '_pot', frame, pos, pr, ph, pot_color, glaze)
    top = (pos[0], pos[1] + ph * 0.86, pos[2])
    if kind == 'leafy':
        leaves(name, frame, top, seed, 26, 0.17 * s, 0.11 * s, (0.2, 1.25), 0.04 * s, color='leaf', heart=True)
    elif kind == 'fern':
        leaves(name, frame, top, seed, 30, 0.22 * s, 0.07 * s, (0.5, 1.4), 0.03 * s, bend=0.45, color='leafLight')
    elif kind == 'succulent':
        leaves(name, frame, top, seed, 18, 0.07 * s, 0.045 * s, (0.3, 1.25), 0.012 * s, cup=0.32, bend=0.05, color='sage')
    elif kind == 'snake':
        leaves(name, frame, top, seed, 11, 0.5 * s, 0.075 * s, (0.02, 0.3), 0.05 * s, cup=0.1, bend=0.04, color='leafDark')
    elif kind == 'monstera':
        for i, (dx, dz, h) in enumerate([(0.0, 0.0, 0.5), (-0.07, 0.04, 0.36), (0.06, -0.03, 0.42), (0.02, 0.06, 0.28)]):
            L.tube(f'{name}_stem{i}', [(0, 0, 0), (dx * 0.5, h * 0.5, dz * 0.5), (dx, h, dz)], 0.009 * s, M.paint('leafDark', 0.6),
                   frame=frame.at(top))
        leaves(name + '_a', frame, (top[0], top[1] + 0.22 * s, top[2]), seed, 14, 0.32 * s, 0.22 * s, (0.4, 1.3), 0.07 * s,
               bend=0.3, color='leaf')
        leaves(name + '_b', frame, (top[0], top[1] + 0.46 * s, top[2]), seed + 9, 8, 0.27 * s, 0.18 * s, (0.15, 0.9), 0.03 * s,
               color='leafLight')


def vine(name, frame, points, seed=3, leaf=0.075, density=12, facing=0.0):
    """A trailing pothos: a thin stem along points with heart leaves on alternate sides."""
    L.tube(name + '_stem', points, 0.005, M.paint('leafDark', 0.6), frame=frame, resolution=16)
    pts = [Vector(p) for p in points]
    seg_len = [(b - a).length for a, b in zip(pts, pts[1:])]
    total = sum(seg_len)
    count = max(4, int(total * density))
    r = L.rng(seed)
    bm = bmesh.new()
    for i in range(count):
        t = (i + 0.5) / count * total
        k = 0
        while k < len(seg_len) - 1 and t > seg_len[k]:
            t -= seg_len[k]
            k += 1
        p = pts[k].lerp(pts[k + 1], min(1.0, t / max(seg_len[k], 1e-6)))
        side = 1 if i % 2 else -1
        xf = (Matrix.Translation(p) @ Matrix.Rotation(facing + side * r.uniform(0.5, 1.1), 4, 'Y')
              @ Matrix.Rotation(math.pi * r.uniform(0.6, 0.85), 4, 'X') @ Matrix.Rotation(side * r.uniform(0.2, 0.6), 4, 'Z')
              @ Matrix.Scale(leaf * r.uniform(0.7, 1.25) * (1 - 0.25 * i / count), 4))
        _leaf_into(bm, xf, 1.0, 0.9, 0.12, 0.1, seg_u=6, seg_v=4, heart=True)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    obj = L.mesh_object(name, bm, M.leaf('leaf'), frame)
    return L.finalize(obj, sharp_deg=None)


# ----------------------------------------------------------------------------- books and paper

BOOK_COLORS = ['peach', 'lilac', 'butter', 'cream', 'pink', 'lavender', 'sage', 'apricot', 'softBlue', 'blush']


def books(name, frame, pos, width, height=0.22, depth=0.15, seed=1, colors=BOOK_COLORS, lean=True):
    """A row of standing books from x = -width/2 to width/2, merged into one multi-material object."""
    r = L.rng(seed)
    mats = [M.paint(c, 0.7, bump=0.02) for c in colors]
    bm = bmesh.new()
    x = -width / 2
    items = []
    while x < width / 2 - 0.035:
        w = r.uniform(0.026, 0.05)
        h = height * r.uniform(0.74, 1.0)
        d = depth * r.uniform(0.86, 1.0)
        items.append([x + w / 2, w, h, d, r.randrange(len(colors)), 0.0])
        x += w + 0.003
    if lean and len(items) > 3:
        items[-1][5] = -0.3
        items[-1][0] += math.sin(0.3) * items[-1][2] * 0.5
    for (cx, w, h, d, ci, tilt) in items:
        geom = bmesh.ops.create_cube(bm, size=1.0)
        verts = geom['verts']
        bmesh.ops.scale(bm, vec=(w, h, d), verts=verts)
        bmesh.ops.rotate(bm, verts=verts, cent=(0, 0, 0), matrix=Matrix.Rotation(tilt, 3, 'Z'))
        bmesh.ops.translate(bm, verts=verts, vec=(cx, h / 2 - (abs(math.sin(tilt)) * w * 0.5 if tilt else 0), 0))
        faces = {f for v in verts for f in v.link_faces}
        for f in faces:
            f.material_index = ci
    obj = L.mesh_object(name, bm, None, frame, pos)
    for m in mats:
        obj.data.materials.append(m)
    L.bevel(obj, 0.005, 2)
    return L.finalize(obj)


def book_stack(name, frame, pos, count=3, seed=2, colors=BOOK_COLORS):
    r = L.rng(seed)
    y = 0.0
    for i in range(count):
        h = r.uniform(0.028, 0.045)
        L.box(f'{name}{i}', (r.uniform(0.17, 0.22), h, r.uniform(0.12, 0.15)), M.paint(r.choice(colors), 0.7),
              frame, (pos[0], pos[1] + y + h / 2, pos[2]), (0, r.uniform(-0.2, 0.2), 0), r=0.006)
        y += h + 0.001


# ----------------------------------------------------------------------------- furniture


def table(name, frame, pos, w, d, h, top='woodLight', legs='white', thick=0.075, inset=0.07, round_legs=False):
    """A table: thick soft-edged wooden top and four legs. Origin = floor centre."""
    f = frame.at(pos)
    L.box(name + '_top', (w, thick, d), M.wood(top, direction='Z', scale=3.2, variation=0.05), f, (0, h - thick / 2, 0), r=0.028)
    lx, lz = w / 2 - inset, d / 2 - inset
    for i, (x, z) in enumerate([(-lx, -lz), (lx, -lz), (-lx, lz), (lx, lz)]):
        if round_legs:
            L.cylinder(f'{name}_leg{i}', 0.022, h - thick, M.paint(legs), f, (x, 0, z), segments=24, r_top=0.03)
        else:
            L.box(f'{name}_leg{i}', (0.06, h - thick, 0.06), M.paint(legs), f, (x, (h - thick) / 2, z), r=0.02)
    return f


def drawers(name, frame, pos, w=0.48, h=0.7, d=0.78, count=3, body='white', front='offWhite', knob='lilacDeep'):
    f = frame.at(pos)
    L.box(name, (w, h, d), M.paint(body), f, (0, h / 2, 0), r=0.03)
    gap = 0.024
    dh = (h - 0.07 - gap * (count - 1)) / count
    for i in range(count):
        y = 0.045 + dh / 2 + i * (dh + gap)
        L.box(f'{name}_front{i}', (w - 0.05, dh, 0.03), M.paint(front), f, (0, y, d / 2 + 0.008), r=0.014)
        L.capsule(f'{name}_knob{i}', 0.012, 0.075, M.paint(knob, 0.45), f, (0, y + dh * 0.15, d / 2 + 0.03), (0, 0, math.pi / 2))


def cabinet(name, frame, pos, w=1.0, h=0.7, d=0.5, doors=2, body='white', front='lilacPale', knob='lilacDeep'):
    f = frame.at(pos)
    L.box(name, (w, h, d), M.paint(body), f, (0, h / 2, 0), r=0.032)
    dw = (w - 0.06 - 0.02 * (doors - 1)) / doors
    for i in range(doors):
        x = -w / 2 + 0.03 + dw / 2 + i * (dw + 0.02)
        L.box(f'{name}_door{i}', (dw, h - 0.085, 0.03), M.paint(front), f, (x, h / 2 + 0.01, d / 2 + 0.008), r=0.016)
        kx = x + (-dw / 2 + 0.055 if i % 2 else dw / 2 - 0.055)
        L.capsule(f'{name}_knob{i}', 0.011, 0.085, M.paint(knob, 0.45), f, (kx, h / 2 + 0.06, d / 2 + 0.03))


def office_chair(name, frame, pos, yaw, color='pink'):
    """A plump office chair: pillowy seat and back, white frame, five casters."""
    f = frame.at(pos, yaw)
    fab = M.fabric(color, sheen=0.5)
    frame_m = M.paint('white', 0.45)
    for i in range(5):
        a = i / 5 * TAU
        sx, sz = math.sin(a), math.cos(a)
        L.box(f'{name}_spoke{i}', (0.05, 0.045, 0.3), frame_m, f, (sx * 0.15, 0.09, sz * 0.15), (0, a, 0), r=0.018)
        L.sphere(f'{name}_wheel{i}', 0.036, M.paint('rubber', 0.5), f, (sx * 0.29, 0.036, sz * 0.29))
    L.cylinder(name + '_hub', 0.05, 0.07, frame_m, f, (0, 0.07, 0))
    L.cylinder(name + '_lift', 0.028, 0.3, M.metal('steel'), f, (0, 0.13, 0), bev=0.004)
    L.box(name + '_seatbase', (0.5, 0.06, 0.48), frame_m, f, (0, 0.44, 0), r=0.025)
    L.box(name + '_seat', (0.52, 0.12, 0.5), fab, f, (0, 0.52, 0.01), r=0.05, soft=2)
    L.box(name + '_spine', (0.07, 0.36, 0.05), frame_m, f, (0, 0.63, -0.25), r=0.02)
    L.box(name + '_back', (0.5, 0.52, 0.1), fab, f, (0, 0.93, -0.28), (-0.1, 0, 0), r=0.05, soft=2)
    for sgn in (-1, 1):
        L.box(f'{name}_armpost{sgn}', (0.04, 0.18, 0.04), frame_m, f, (sgn * 0.28, 0.62, 0), r=0.015)
        L.box(f'{name}_arm{sgn}', (0.075, 0.04, 0.27), M.fabric(color, sheen=0.4), f, (sgn * 0.28, 0.72, 0.02), r=0.018, soft=1)


def pouf(name, frame, pos, color='knit', segments=144):
    """A plump knitted pouf: a round drum with chunky cable ridges and a soft, fuzzy fabric."""
    prof = [(0, 0.0)]
    steps = 14
    for i in range(steps + 1):
        t = i / steps
        a = -math.pi / 2 + t * math.pi
        prof.append((0.25 + 0.06 * math.cos(a), 0.2 + 0.19 * math.sin(a)))
    prof.append((0, 0.395))
    ridges = lambda ang: 1.0 + 0.045 * abs(math.sin(ang * 9))  # noqa: E731
    obj = L.lathe(name, prof, M.knit(color), frame, pos, segments=segments, ridges=ridges)
    L.subsurf(obj, 1)
    return L.finalize(obj, sharp_deg=None)


def rug(name, frame, pos, radius, color='lavender', inner='lilac'):
    t = 0.026
    e = 0.02
    L.lathe(name, [(0, 0), (radius - e, 0), (radius - e * 0.2, t * 0.2), (radius, t * 0.5), (radius - e * 0.2, t * 0.85),
                   (radius - e, t), (0, t)], M.fabric(color, rough=0.95, sheen=0.8, fuzz=0.3), frame, pos, segments=96)
    L.lathe(name + '_inner', [(0, 0), (radius * 0.84, 0), (radius * 0.85, 0.004), (radius * 0.84, 0.008), (0, 0.008)],
            M.fabric(inner, rough=0.95, sheen=0.8, fuzz=0.3), frame, (pos[0], pos[1] + t - 0.004, pos[2]), segments=96)


def curtain(name, frame, pos, w, h, folds=4):
    """A curtain panel with deep soft folds, gathered slightly at the hem. Faces +Z."""
    bm = bmesh.new()
    nx, ny = 64, 14
    grid = []
    for j in range(ny + 1):
        row = []
        for i in range(nx + 1):
            u = i / nx
            down = j / ny  # 0 at the top
            x = (u - 0.5) * w * (1 - down * 0.08)
            y = -down * h
            z = math.sin(u * folds * TAU) * (0.035 + down * 0.025)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for j in range(ny):
        for i in range(nx):
            bm.faces.new((grid[j][i], grid[j + 1][i], grid[j + 1][i + 1], grid[j][i + 1]))
    obj = L.mesh_object(name, bm, M.fabric('white', rough=0.9, sheen=0.4, fuzz=0.1), frame, pos)
    L.solidify(obj, 0.008)
    L.subsurf(obj, 1)
    return L.finalize(obj, sharp_deg=None)


# ----------------------------------------------------------------------------- desk things


def monitor(name, frame, pos, yaw, w=0.66, h=0.4, bezel='white', stand_h=0.2, screen_tag=None, screen_color='#3a3556'):
    f = frame.at(pos, yaw)
    bm_ = M.paint(bezel, 0.4)
    L.box(name + '_base', (0.23, 0.018, 0.16), bm_, f, (0, 0.009, 0), r=0.008)
    L.box(name + '_neck', (0.055, stand_h + 0.04, 0.03), bm_, f, (0, stand_h / 2 + 0.02, -0.035), r=0.012)
    L.box(name + '_body', (w, h, 0.038), bm_, f, (0, stand_h + h / 2, 0), r=0.018)
    scr = L.plane_mesh(name + '_screen', w - 0.036, h - 0.05, M.code_screen(), f, (0, stand_h + h / 2 + 0.006, 0.0195))
    if screen_tag:
        dynamic(scr, f'screen:{screen_tag}')
    return f


def keyboard(name, frame, pos, yaw=0.0, color='lilac', keys='white'):
    f = frame.at(pos, yaw)
    L.box(name, (0.46, 0.024, 0.16), M.paint(color, 0.5), f, (0, 0.012, 0), r=0.01)
    bm = bmesh.new()
    for r_ in range(4):
        for c in range(12):
            g = bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(0.028, 0.012, 0.025), verts=g['verts'])
            bmesh.ops.translate(bm, verts=g['verts'], vec=(-0.193 + c * 0.0351, 0.03, -0.05 + r_ * 0.032))
    g = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(0.2, 0.012, 0.025), verts=g['verts'])
    bmesh.ops.translate(bm, verts=g['verts'], vec=(0, 0.03, 0.078))
    obj = L.mesh_object(name + '_keys', bm, M.paint(keys, 0.5), f)
    L.bevel(obj, 0.004, 2)
    L.finalize(obj)


def mug(name, frame, pos, color='peach'):
    f = frame.at(pos)
    L.lathe(name, [(0, 0), (0.04, 0), (0.045, 0.006), (0.047, 0.094), (0.044, 0.1), (0.04, 0.097), (0.039, 0.012), (0, 0.012)],
            M.ceramic(color, 0.28), f)
    L.torus(name + '_handle', 0.026, 0.0075, M.ceramic(color, 0.28), f, (0.046, 0.05, 0), (0, 0, -math.pi / 2), arc=math.pi)
    L.cylinder(name + '_coffee', 0.038, 0.004, M.ceramic('#7a4c36', 0.15), f, (0, 0.08, 0), bev=0.001)


def desk_lamp(name, frame, pos, yaw, color='pink'):
    """A pink desk lamp with a warm bulb and a real light inside the shade."""
    f = frame.at(pos, yaw)
    paintm = M.paint(color, 0.45)
    L.lathe(name + '_base', [(0, 0), (0.085, 0), (0.09, 0.012), (0.077, 0.026), (0.02, 0.033), (0, 0.033)], paintm, f)
    elbow = (-0.07, 0.36, 0.0)
    head = (0.12, 0.5, 0.0)
    L.tube(name + '_arm1', [(0, 0.03, 0), (-0.035, 0.2, 0), elbow], 0.011, M.paint('white', 0.4), frame=f)
    L.sphere(name + '_joint', 0.02, paintm, f, elbow)
    L.tube(name + '_arm2', [elbow, (0.03, 0.45, 0), head], 0.01, M.paint('white', 0.4), frame=f)
    hf = f.at(head)
    tilt = math.atan2(0.55, 1.0)
    rot = (0, 0, tilt)
    L.sphere(name + '_cap', 0.022, paintm, hf, (0, 0.012, 0))
    shade = L.lathe(name + '_shade', [(0.02, 0), (0.034, -0.012), (0.062, -0.062), (0.072, -0.086), (0.068, -0.089)], paintm, hf, rot=rot)
    bulb = L.sphere(name + '_bulb', 0.026, M.glow('#ffd29a', 12), hf, (0.02, -0.045, 0))
    dynamic(bulb, 'glow:lamp')
    return hf, shade


def notebook(name, frame, pos, yaw=0.0, color='sage'):
    f = frame.at(pos, yaw)
    L.box(name, (0.2, 0.016, 0.26), M.paint(color, 0.7), f, (0, 0.008, 0), r=0.006)
    L.box(name + '_pages', (0.188, 0.011, 0.25), M.paint('cream', 0.85), f, (0.004, 0.0185, 0), r=0.004)
    L.box(name + '_band', (0.013, 0.026, 0.262), M.paint('pinkDeep'), f, (0.07, 0.013, 0), r=0.004)
    L.capsule(name + '_pen', 0.006, 0.15, M.paint('lilacDeep', 0.4), f, (0.13, 0.008, 0), (math.pi / 2, 0, 0.2))


def rubber_duck(name, frame, pos, yaw=0.0):
    f = frame.at(pos, yaw)
    body = M.ceramic('butter', 0.35)
    L.sphere(name, 0.04, body, f, (0, 0.034, 0), scale=(1.25, 0.85, 1.0))
    L.sphere(name + '_head', 0.027, body, f, (0.03, 0.078, 0))
    L.sphere(name + '_beak', 0.013, M.ceramic('apricot', 0.35), f, (0.058, 0.074, 0), scale=(1.4, 0.55, 1.0))
    for z in (0.013, -0.013):
        L.sphere(f'{name}_eye{z}', 0.004, M.ceramic('ink', 0.2), f, (0.046, 0.088, z), segments=12, rings=8)
    L.sphere(name + '_tail', 0.018, body, f, (-0.045, 0.058, 0), scale=(1.2, 0.6, 0.8))


def frame_art(name, frame, pos, w, h, yaw=0.0, tilt=0.0, colors=('#e9d7ee', '#f9e7dc'), mountain='lavender', depth=0.03,
              frame_color='woodLight', kind='landscape'):
    """A framed picture facing +Z: a soft landscape, or a certificate (paper, lines and a seal)."""
    f = frame.at(pos, yaw, tilt)
    fm = M.wood(frame_color, direction='X', scale=6) if frame_color.startswith('wood') else M.paint(frame_color, 0.45)
    L.box(name, (w, h, depth), fm, f, (0, 0, 0), r=0.008)
    iw, ih = w - 0.05, h - 0.05
    z = depth / 2
    if kind == 'certificate':
        L.box(name + '_paper', (iw, ih, 0.004), M.paint('#fbf4e4', 0.9, bump=0.0), f, (0, 0, z), r=0.001)
        L.box(name + '_border', (iw * 0.9, ih * 0.86, 0.002), M.paint(mountain, 0.8, bump=0.0), f, (0, 0, z + 0.0025), r=0.001)
        L.box(name + '_inner', (iw * 0.84, ih * 0.78, 0.002), M.paint('#fbf4e4', 0.9, bump=0.0), f, (0, 0, z + 0.004), r=0.001)
        for k, (lw, y) in enumerate([(0.55, 0.22), (0.4, 0.08), (0.46, -0.04)]):
            L.box(f'{name}_line{k}', (iw * lw, ih * 0.045, 0.002), M.paint('#8e7ba5', 0.8, bump=0.0), f, (0, ih * y, z + 0.0055),
                  r=0.0005)
        L.cylinder(name + '_seal', min(iw, ih) * 0.12, 0.004, M.ceramic(mountain, 0.4), f, (0, -ih * 0.26, z + 0.004),
                   (math.pi / 2, 0, 0), segments=24, bev=0.001)
        return f
    L.box(name + '_paper', (iw, ih, 0.004), M.paint(colors[1], 0.9, bump=0.0), f, (0, 0, z), r=0.001)
    L.box(name + '_sky', (iw, ih * 0.55, 0.004), M.paint(colors[0], 0.9, bump=0.0), f, (0, ih * 0.22, z + 0.002), r=0.001)
    L.sphere(name + '_sun', min(w, h) * 0.09, M.paint('peach', 0.9, bump=0.0), f, (w * 0.18, h * 0.2, z + 0.004), scale=(1, 1, 0.15))
    bm = bmesh.new()
    pts = [(-0.5, -0.5), (-0.5, -0.15), (-0.2, 0.18), (0.05, -0.05), (0.22, 0.1), (0.5, -0.12), (0.5, -0.5)]
    vs = [bm.verts.new((x * iw, y * ih, 0)) for x, y in pts]
    bm.faces.new(vs)
    L.mesh_object(name + '_mountain', bm, M.paint(mountain, 0.9, bump=0.0), f, (0, 0, z + 0.006))
    return f


def string_lights(name, frame, a, b, count=9, sag=0.1, power=0.6):
    import bpy
    pts = []
    A, B = Vector(a), Vector(b)
    for i in range(17):
        t = i / 16
        p = A.lerp(B, t)
        p.y -= math.sin(math.pi * t) * sag
        pts.append(tuple(p))
    L.tube(name + '_wire', pts, 0.004, M.paint('ink', 0.5), frame=frame)
    glow_m = M.glow('#ffd9a0', 9)
    for i in range(count):
        t = (i + 0.5) / count
        p = A.lerp(B, t)
        p.y -= math.sin(math.pi * t) * sag + 0.025
        bulb = L.sphere(f'{name}_bulb{i}', 0.022, glow_m, frame, tuple(p), segments=16, rings=10)
        dynamic(bulb, 'glow:string')
        if i % 3 == 1:
            light = bpy.data.lights.new(f'{name}_light{i}', 'POINT')
            light.energy = power
            light.color = (1.0, 0.85, 0.65)
            light.shadow_soft_size = 0.03
            lo = bpy.data.objects.new(f'{name}_light{i}', light)
            L._link(lo)
            lo.matrix_world = frame.m @ Matrix.Translation(p + Vector((0, -0.03, 0.06)))


def led(name, frame, pos, color, size=0.009, tag='led'):
    obj = L.sphere(name, size, M.glow(color, 6), frame, pos, segments=10, rings=6)
    return dynamic(obj, tag)


def cable(name, frame, points, color='softBlue', r=0.007):
    return L.tube(name, points, r, M.paint(color, 0.55), frame=frame)


def point_light(name, frame, pos, energy, color=(1.0, 0.82, 0.6), radius=0.05):
    import bpy
    light = bpy.data.lights.new(name, 'POINT')
    light.energy = energy
    light.color = color
    light.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, light)
    # Light the scene, but never show the bulb sphere itself (directly, through glass or in reflections).
    obj.visible_camera = False
    obj.visible_transmission = False
    obj.visible_glossy = False
    L._link(obj)
    obj.matrix_world = frame.m @ Matrix.Translation(Vector(pos))
    return obj


def cloud(name, frame, pos, scale=0.3, seed=1):
    """A puffy cloud: a merged cluster of soft spheres."""
    blobs = [(0, 0, 0, 0.32), (-0.3, -0.06, 0.02, 0.24), (0.32, -0.05, 0, 0.26), (-0.12, 0.16, -0.02, 0.24),
             (0.16, 0.14, 0.04, 0.22), (0.55, -0.12, 0.02, 0.16), (-0.52, -0.13, 0, 0.15)]
    bm = bmesh.new()
    for (x, y, z, r) in blobs:
        g = bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=16, radius=r * scale)
        bmesh.ops.translate(bm, verts=g['verts'], vec=(x * scale, y * scale, z * scale))
    obj = L.mesh_object(name, bm, M.paint('white', 0.85, sheen=0.3), frame, pos)
    return L.finalize(obj, sharp_deg=None)
