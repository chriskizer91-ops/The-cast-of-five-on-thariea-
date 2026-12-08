"""The two pilot trees' own numbers (metres). Shapes read from Coven's Bur Oak and Spruce (his Forest Builder models)
and from his painted oak and fir boughs."""
import math
# Coven's oak: a short stout trunk that forks into two or three big limbs in a V, which spread wide and fork again into
# rounded leaf masses (his painted shared_bough_oak and the Forest Builder's Bur Oak, 10.4 m tall)
OAK = dict(seed=4, depth=4, trunk=2.6, rad=0.42, rmin=0.025,
           seg=[0.5, 0.55, 0.45, 0.35, 0.3], wiggle=[0.04, 0.07, 0.12, 0.18, 0.22], lift=[0, 0.02, 0.03, 0.05, 0.06],
           taper=[0.72, 0.6, 0.55, 0.5, 0.45], fork=[3, [2, 3], [2, 3], 2, 2], spread=[0.8, 0.62, 0.62, 0.6, 0.6],
           up=[0.0, 0.1, 0.12, 0.15, 0.2], rk=[0.7, 0.72, 0.72, 0.7, 0.7], lenK=[1.45, 0.66, 0.64, 0.6, 0.6],
           side=[0, 1, 1, 0, 0], clump=1.1,
           flare=dict(a=1.1, h=0.45, y0=-0.2, ph=0.4), lobes=5)
FIR = dict(seed=3)
