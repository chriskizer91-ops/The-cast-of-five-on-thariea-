"""Shared helpers for the weapon builder: the art, its mask, and the weapon's own upright frame.

The art is one front view on a see-through background, the weapon drawn on a slant. Each weapon is turned so its
handle points straight up ("the upright frame", art pixels, u across to the right, row down). Every part is described
in those upright pixels (see weapons.json), and the turned picture is also the model's paint.
"""
import os, json, math
import numpy as np, cv2

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.abspath(os.path.join(HERE, '../..'))
ART = os.path.join(ROOT, 'assets/2d/weapons')
OUT = os.path.join(HERE, 'out')
SPEC = json.load(open(os.path.join(HERE, 'weapons.json')))
NINE = list(SPEC['weapons'].keys())


def load_art(name):
    return cv2.imread(os.path.join(ART, name + '.png'), cv2.IMREAD_UNCHANGED)   # BGRA


def upright(name, spec=None):
    """the art turned so the handle points up. Returns (bgra, M, angle) where M maps art px -> upright px (2x3)."""
    spec = spec or SPEC['weapons'][name]
    im = load_art(name)
    (x0, y0), (x1, y1) = spec['axis']               # two points on the handle line, art px: low end, high end
    ang = math.degrees(math.atan2(x1 - x0, y0 - y1))  # clockwise lean of the handle from straight up
    h, w = im.shape[:2]
    M = cv2.getRotationMatrix2D((w / 2, h / 2), ang, 1.0)
    c, s = abs(M[0, 0]), abs(M[0, 1]); W, H = int(h * s + w * c) + 2, int(h * c + w * s) + 2
    M[0, 2] += W / 2 - w / 2; M[1, 2] += H / 2 - h / 2
    rot = cv2.warpAffine(im, M, (W, H), flags=cv2.INTER_CUBIC, borderMode=cv2.BORDER_CONSTANT, borderValue=(0, 0, 0, 0))
    return rot, M, ang


def mask_of(bgra):
    return bgra[..., 3] > 128


def pad_colours(bgra):
    """fill the see-through pixels with the nearest solid colour, so sampling at the outline never picks up the background"""
    from scipy import ndimage
    m = mask_of(bgra)
    _, (iy, ix) = ndimage.distance_transform_edt(~m, return_indices=True)
    out = bgra[iy, ix].copy(); out[..., 3] = 255
    return out
