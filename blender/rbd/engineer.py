"""The engineer: a softened voxel character in a navy hoodie, sitting on a block with a laptop.

A generic stylised figure (not a likeness). Built facing -Y with the origin on the floor under
the stool. Pivots the website animates:
  Engineer_Head  (neck)      look around, nod while typing
  Engineer_ArmL / ArmR       (shoulders) typing
  Engineer_Eyes              blink (scale Z)
"""

import lib as L
import parts as P


def _hair(name, M, head, top_z):
    """Messy blocky hair: a cap, a back panel, sideburns and a scatter of tufts on top."""
    blocks = [
        L.rbox(f'{name}_cap', (0.42, 0.40, 0.09), M['hair'], pos=(0, 0.01, top_z - 0.015), r=0.03, parent=head),
        L.rbox(f'{name}_back', (0.42, 0.08, 0.27), M['hair'], pos=(0, 0.175, top_z - 0.15), r=0.028, parent=head),
        L.rbox(f'{name}_sideL', (0.05, 0.22, 0.13), M['hair'], pos=(0.193, 0.05, top_z - 0.1), r=0.018, parent=head),
        L.rbox(f'{name}_sideR', (0.05, 0.22, 0.13), M['hair'], pos=(-0.193, 0.05, top_z - 0.1), r=0.018, parent=head),
        # fringe blocks over the forehead
        L.rbox(f'{name}_fr1', (0.16, 0.07, 0.07), M['hair'], pos=(-0.11, -0.17, top_z - 0.045), r=0.02, parent=head),
        L.rbox(f'{name}_fr2', (0.15, 0.07, 0.055), M['hair'], pos=(0.05, -0.172, top_z - 0.035), r=0.02, parent=head),
        L.rbox(f'{name}_fr3', (0.1, 0.07, 0.075), M['hair'], pos=(0.16, -0.16, top_z - 0.05), r=0.02, parent=head),
    ]
    tufts = [(-0.14, -0.1, 0.05), (-0.04, -0.12, 0.065), (0.08, -0.1, 0.055), (0.15, 0.0, 0.045), (-0.15, 0.06, 0.06),
             (-0.03, 0.02, 0.075), (0.07, 0.09, 0.06), (-0.09, 0.13, 0.05), (0.13, 0.13, 0.045), (0.02, -0.03, 0.05)]
    for i, (x, y, h) in enumerate(tufts):
        blocks.append(L.rbox(f'{name}_t{i}', (0.105, 0.105, h), M['hair'], pos=(x, y, top_z + 0.02 + h / 2 - 0.02), r=0.022, parent=head))
    return L.join(blocks, name)


def build_engineer(M, pos=(0, 0, 0), yaw=0.0, parent=None, name='Engineer', laptop=True, look=(0.0, 0.0)):
    root = L.pivot(name, pos, parent, rot=(0, 0, yaw))

    # --- the block he sits on
    L.rbox(f'{name}_Stool', (0.44, 0.38, 0.34), M['shellLight'], pos=(0, 0.04, 0), r=0.045, seg=4, parent=root, origin='bottom')
    seat = 0.34

    # --- legs: thighs forward, shins down, sneakers
    legs = []
    for side, x in (('L', 0.092), ('R', -0.092)):
        legs.append(L.rbox(f'{name}_thigh{side}', (0.16, 0.38, 0.15), M['pants'], pos=(x, -0.13, seat + 0.07), r=0.04, parent=root))
        legs.append(L.rbox(f'{name}_shin{side}', (0.145, 0.15, 0.31), M['pants'], pos=(x, -0.3, seat - 0.12), r=0.035, parent=root))
    pants = L.join(legs, f'{name}_Legs')
    shoes = []
    for side, x in (('L', 0.095), ('R', -0.095)):
        shoes.append(L.rbox(f'{name}_shoe{side}', (0.16, 0.26, 0.085), M['shoe'], pos=(x, -0.355, 0.05), r=0.035, parent=root))
        shoes.append(L.rbox(f'{name}_sole{side}', (0.165, 0.265, 0.03), M['sole'], pos=(x, -0.355, 0.015), r=0.012, parent=root))
        shoes.append(L.rbox(f'{name}_lace{side}', (0.09, 0.02, 0.012), M['sole'], pos=(x, -0.43, 0.095), r=0.005, seg=1, parent=root))
    L.join(shoes, f'{name}_Shoes')

    # --- torso: hoodie with hood, pocket and drawstrings
    torso_parts = [
        L.rbox(f'{name}_torso', (0.42, 0.27, 0.42), M['hoodie'], pos=(0, 0.03, seat + 0.2), r=0.06, seg=4, parent=root),
        L.rbox(f'{name}_hood', (0.34, 0.13, 0.16), M['hoodie'], pos=(0, 0.16, seat + 0.4), r=0.05, seg=3, parent=root),
    ]
    L.join(torso_parts, f'{name}_Torso')
    L.rbox(f'{name}_Hem', (0.43, 0.28, 0.05), M['hoodieDeep'], pos=(0, 0.03, seat + 0.015), r=0.02, parent=root)
    pocket = L.rbox(f'{name}_Pocket', (0.26, 0.015, 0.11), M['hoodieDeep'], pos=(0, -0.105, seat + 0.1), r=0.012, parent=root)
    strings = []
    for x in (0.045, -0.045):
        strings.append(L.cyl(f'{name}_str{x}', 0.0085, 0.13, M['shoe'], pos=(x, -0.11, seat + 0.33), parent=root, seg=10, bev=0.003))
        strings.append(L.sphere(f'{name}_aglet{x}', 0.012, M['sole'], pos=(x, -0.112, seat + 0.26), parent=root, subdiv=2))
    L.join(strings, f'{name}_Strings')
    # tiny chest monogram
    L.text(f'{name}_Chest', 'CP', 0.045, M['shoe'], pos=(0.1, -0.106, seat + 0.33), rot=(90, 0, 0), extrude=0.002, bold=0.002,
           parent=root, bevel_depth=0.0004)
    L.join([pocket], f'{name}_Pocket')

    # --- head on a neck pivot
    neck_z = seat + 0.42
    L.rbox(f'{name}_Neck', (0.14, 0.12, 0.06), M['skin'], pos=(0, 0.02, neck_z + 0.01), r=0.02, parent=root)
    head = L.pivot(f'{name}_Head', (0, 0.0, neck_z + 0.02), root, rot=(look[0], 0, look[1]))
    hz = 0.21  # head centre above the neck pivot
    face = [
        L.rbox(f'{name}_skull', (0.39, 0.37, 0.39), M['skin'], pos=(0, 0.0, hz), r=0.035, seg=3, parent=head),
        L.rbox(f'{name}_nose', (0.06, 0.05, 0.07), M['skin'], pos=(0, -0.19, hz - 0.02), r=0.016, parent=head),
        L.rbox(f'{name}_earL', (0.035, 0.08, 0.1), M['skin'], pos=(0.2, 0.02, hz + 0.0), r=0.012, parent=head),
        L.rbox(f'{name}_earR', (0.035, 0.08, 0.1), M['skin'], pos=(-0.2, 0.02, hz + 0.0), r=0.012, parent=head),
    ]
    L.join(face, f'{name}_Face')
    beard = [
        L.rbox(f'{name}_jaw', (0.4, 0.06, 0.15), M['hair'], pos=(0, -0.172, hz - 0.13), r=0.022, parent=head),
        L.rbox(f'{name}_jawL', (0.05, 0.3, 0.19), M['hair'], pos=(0.183, -0.03, hz - 0.1), r=0.02, parent=head),
        L.rbox(f'{name}_jawR', (0.05, 0.3, 0.19), M['hair'], pos=(-0.183, -0.03, hz - 0.1), r=0.02, parent=head),
        L.rbox(f'{name}_chin', (0.3, 0.16, 0.06), M['hair'], pos=(0, -0.11, hz - 0.205), r=0.022, parent=head),
        L.rbox(f'{name}_stache', (0.19, 0.035, 0.04), M['hair'], pos=(0, -0.2, hz - 0.075), r=0.012, parent=head),
        L.rbox(f'{name}_browL', (0.09, 0.02, 0.026), M['hair'], pos=(0.085, -0.19, hz + 0.078), rot=(0, 5, 0), r=0.006, seg=1, parent=head),
        L.rbox(f'{name}_browR', (0.09, 0.02, 0.026), M['hair'], pos=(-0.085, -0.19, hz + 0.078), rot=(0, -5, 0), r=0.006, seg=1, parent=head),
    ]
    L.join(beard, f'{name}_Beard')
    _hair(f'{name}_Hair', M, head, hz + 0.2)
    eyes = L.pivot(f'{name}_Eyes', (0, -0.186, hz + 0.02), head)
    e = [
        L.rbox(f'{name}_eyeL', (0.05, 0.014, 0.062), M['eye'], pos=(0.083, 0, 0), r=0.008, seg=1, parent=eyes),
        L.rbox(f'{name}_eyeR', (0.05, 0.014, 0.062), M['eye'], pos=(-0.083, 0, 0), r=0.008, seg=1, parent=eyes),
        L.rbox(f'{name}_glintL', (0.014, 0.006, 0.016), M['shoe'], pos=(0.097, -0.008, 0.016), r=0.002, seg=1, parent=eyes),
        L.rbox(f'{name}_glintR', (0.014, 0.006, 0.016), M['shoe'], pos=(-0.069, -0.008, 0.016), r=0.002, seg=1, parent=eyes),
    ]
    L.join(e, f'{name}_EyesMesh')

    # --- arms on shoulder pivots, posed for typing
    for side, sx in (('L', 1), ('R', -1)):
        arm = L.pivot(f'{name}_Arm{side}', (sx * 0.245, 0.03, seat + 0.36), root)
        a = [
            L.rbox(f'{name}_upper{side}', (0.13, 0.14, 0.26), M['hoodie'], pos=(0, -0.04, -0.1), rot=(-24, 0, 0), r=0.04, parent=arm),
            L.rbox(f'{name}_fore{side}', (0.12, 0.22, 0.12), M['hoodie'], pos=(-sx * 0.012, -0.175, -0.19), rot=(16, 0, sx * 6), r=0.035, parent=arm),
            L.rbox(f'{name}_cuff{side}', (0.125, 0.04, 0.125), M['hoodieDeep'], pos=(-sx * 0.02, -0.27, -0.165), rot=(16, 0, sx * 6), r=0.015, parent=arm),
        ]
        L.join(a, f'{name}_Sleeve{side}')
        L.rbox(f'{name}_Hand{side}', (0.1, 0.11, 0.07), M['skin'], pos=(-sx * 0.028, -0.32, -0.152), rot=(10, 0, sx * 6), r=0.025, parent=arm)

    # --- laptop on the lap, lid open towards him with the logo facing out
    if laptop:
        lap = L.pivot(f'{name}_Laptop', (0, -0.29, seat + 0.155), root)
        base = L.rbox(f'{name}_lapBase', (0.42, 0.29, 0.026), M['laptop'], pos=(0, 0, 0.013), r=0.008, seg=2, parent=lap)
        deck = L.rbox(f'{name}_lapKeys', (0.36, 0.15, 0.006), M['navyDeep'], pos=(0, 0.035, 0.027), r=0.002, seg=1, parent=lap)
        L.join([base, deck], f'{name}_LaptopBase')
        lid = L.pivot(f'{name}_LaptopLid', (0, -0.14, 0.026), lap, rot=(14, 0, 0))
        L.rbox(f'{name}_lidShell', (0.42, 0.016, 0.28), M['laptop'], pos=(0, 0, 0.14), rot=(0, 0, 0), r=0.008, seg=2, parent=lid)
        # logo on the outside of the lid (the lid's +Y side faces away from him once rotated)
        L.text(f'{name}_Logo', 'CP', 0.085, M['shoe'], pos=(0, -0.0095, 0.15), rot=(90, 0, 0), extrude=0.0015, bold=0.003,
               parent=lid, bevel_depth=0.0006)
        P.uv_plane(f'{name}_LaptopScreen', 0.37, 0.23, L.material('LaptopScreen', '#13232E', rough=0.3, emission='#1B3445', strength=0.4),
                   pos=(0, 0.0085, 0.145), rot=(0, 0, 180), parent=lid)
    return root
