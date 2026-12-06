"""Which pixels of Chris's head turnaround show which part of young Pip (the same outlines head_carve.py carves from).

Every polygon here is copied from Pip the Cartographer's tools/pip-bake/head_carve.py, except TOP_TUFT (new, traced from the top view)
and EAR_S_PAINT (the side-view ear widened a little so its cream lining stays off the skull when painting).
"""
import os, sys
import numpy as np
from scipy import ndimage as ndi
sys.path.insert(0, os.path.join(os.path.dirname(__file__), 'pipeline'))
import views as V

_cache = {}


def head_masks():
    if _cache:
        return _cache
    rgb, fg, bg = V.sheet('head')
    sc = V.teal(rgb)
    head = fg & ~ndi.binary_dilation(sc, iterations=2)
    P = lambda pts: V.poly(fg.shape, pts)
    uu = np.arange(fg.shape[1])[None, :].astype(np.float32); vv = np.arange(fg.shape[0])[:, None].astype(np.float32)
    earL_f = P([(87, 84), (20, 232), (48, 352), (112, 332), (204, 226), (192, 204)]) & head
    earR_f = P([(375, 84), (442, 232), (414, 352), (350, 332), (258, 226), (270, 204)]) & head
    fore_f = P([(197, 140), (240, 150), (290, 186), (304, 226), (264, 270), (238, 288), (203, 285), (197, 254), (136, 232), (175, 205), (205, 185)]) & head
    ear_s = P([(1110, 62), (1066, 240), (1088, 332), (1160, 348), (1217, 332), (1202, 225)]) & head
    fore_s = P([(1010, 141), (1078, 150), (1082, 228), (1042, 264), (1002, 292), (926, 286), (934, 229), (975, 213), (1000, 188), (1030, 178)]) & head
    # new: the tuft as the top view shows it (perspective drawing, used only to keep the tuft's colours off the skull)
    top_tuft = P([(1905, 262), (1960, 262), (2000, 300), (1995, 345), (1955, 390), (1935, 425), (1900, 410), (1880, 372), (1835, 352), (1870, 318)]) & head
    ear_s_paint = ndi.binary_dilation(ear_s, iterations=6) & head
    # the back view: ears are the two dark-tipped triangles above the skull line
    _cache.update(rgb=rgb, fg=fg, head=head, earL_f=earL_f, earR_f=earR_f, fore_f=fore_f, ear_s=ear_s, ear_s_paint=ear_s_paint,
                  fore_s=fore_s, top_tuft=top_tuft, uu=uu, vv=vv)
    return _cache
