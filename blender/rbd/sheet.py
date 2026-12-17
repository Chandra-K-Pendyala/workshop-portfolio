"""Contact sheet for reviewing renders: composites images (with alpha) onto a background colour.

    blender -b --factory-startup -P blender/rbd/sheet.py -- out.png --cols 4 --bg F2F3EE a.webp b.webp ...
"""

import argparse
import sys

import bpy
import numpy as np


def main():
    argv = sys.argv[sys.argv.index('--') + 1:]
    p = argparse.ArgumentParser()
    p.add_argument('out')
    p.add_argument('files', nargs='+')
    p.add_argument('--cols', type=int, default=4)
    p.add_argument('--bg', default='F2F3EE')
    p.add_argument('--bgs', help='comma-separated background per image (hex)')
    a = p.parse_args(argv)
    imgs = []
    for f in a.files:
        im = bpy.data.images.load(f)
        w, h = im.size
        px = np.empty(w * h * 4, dtype=np.float32)
        im.pixels.foreach_get(px)
        imgs.append(px.reshape(h, w, 4))
    h = max(i.shape[0] for i in imgs)
    w = max(i.shape[1] for i in imgs)
    cols = min(a.cols, len(imgs))
    rows = (len(imgs) + cols - 1) // cols
    bgs = a.bgs.split(',') if a.bgs else [a.bg] * len(imgs)
    sheet = np.ones((rows * h, cols * w, 4), dtype=np.float32)

    def lin(hexs):
        c = [int(hexs[i:i + 2], 16) / 255 for i in (0, 2, 4)]
        return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]

    for k, im in enumerate(imgs):
        r, c = divmod(k, cols)
        y0 = (rows - 1 - r) * h  # Blender images start at the bottom row
        x0 = c * w
        bg = np.array(lin(bgs[k]) + [1.0], dtype=np.float32)
        tile = np.tile(bg, (h, w, 1))
        ih, iw = im.shape[:2]
        alpha = im[:, :, 3:4]
        tile[:ih, :iw, :3] = im[:, :, :3] * alpha + tile[:ih, :iw, :3] * (1 - alpha)
        sheet[y0:y0 + h, x0:x0 + w] = tile
    out = bpy.data.images.new('sheet', cols * w, rows * h, alpha=False)
    out.pixels.foreach_set(sheet.ravel())
    out.filepath_raw = a.out
    out.file_format = 'PNG'
    out.save()
    print('sheet', a.out)


main()
