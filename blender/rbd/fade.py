"""Fade the ground shadow of a transparent render to nothing before the image border.

The shadow catcher's key-light shadow is wide and very faint. Cut off by the frame, it shows on
the page as a faint box around the picture. Each edge fades over the empty margin between the
border and the model (pixels above SOLID alpha), so the model itself is never touched.

assets.py calls fade_edges() after every icon render. To treat files that already exist:

    blender -b --factory-startup -P blender/rbd/fade.py -- public/media/icons/srank.webp ...
"""

import os
import sys

import bpy
import numpy as np

SOLID = 0.6  # alpha above this is the model (or the contact shadow right under it)


def _ramp(t, width):
    """0 at the border, 1 once `width` (a fraction of the image) inside it; smoothstep between."""
    if width <= 0:
        return np.ones_like(t)
    u = np.clip(t / width, 0.0, 1.0)
    return u * u * (3.0 - 2.0 * u)


def fade_edges(path, max_frac=0.16, gap=0.012, quality=92):
    img = bpy.data.images.load(os.path.abspath(path), check_existing=False)
    w, h = img.size
    px = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(px)
    px = px.reshape(h, w, 4)  # rows run bottom-up
    solid = px[..., 3] > SOLID
    cols = np.flatnonzero(solid.any(axis=0))
    rows = np.flatnonzero(solid.any(axis=1))
    if cols.size == 0:
        raise RuntimeError(f'{path}: no solid pixels found')
    left, right = cols[0] / w, 1 - (cols[-1] + 1) / w
    bottom, top = rows[0] / h, 1 - (rows[-1] + 1) / h
    xs = (np.arange(w) + 0.5) / w
    ys = (np.arange(h) + 0.5) / h
    fx = _ramp(xs, min(max_frac, left - gap)) * _ramp(1 - xs, min(max_frac, right - gap))
    fy = _ramp(ys, min(max_frac, bottom - gap)) * _ramp(1 - ys, min(max_frac, top - gap))
    px[..., 3] *= fy[:, None] * fx[None, :]
    img.pixels.foreach_set(px.ravel())
    img.file_format = 'WEBP'
    img.save(filepath=os.path.abspath(path), quality=quality)
    bpy.data.images.remove(img)
    print(f'faded {path}: margins L {left:.2f} R {right:.2f} T {top:.2f} B {bottom:.2f}')


if __name__ == '__main__':
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for p in argv:
        fade_edges(p)
