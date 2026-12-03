#!/bin/sh
# Kore v3 experiments: one command redoes every proof picture in docs/kore/plan-v3/.
#   needs python3 (numpy, opencv, pillow) and node with playwright (headless Chromium, software WebGL)
set -e
cd "$(dirname "$0")"
python3 mask.py                 # the figure cut from the sheet
python3 ramps.py                # colour strips read from the art  -> ramps.json
python3 gold.py                 # leaf sprays lifted from the back view -> gold_stencil4x.png
python3 vine.py                 # vine and star lifted from the portrait -> vine_stamp.png
node shoot.js                   # the hood and cape, from the sheet's three angles
node shoot.js '[["back_flat",{"view":"back","x0":-211.5,"x1":218.5,"y0":96,"y1":856,"grade":0,"decal":0,"mottle":0.04}],["back_cape_m",{"view":"back","x0":-211.5,"x1":218.5,"y0":96,"y1":856,"mode":2,"k":1}],["q_front_all",{"view":0.7,"x0":-240,"x1":240,"y0":96,"y1":856,"pitch":0.12}],["q_back_all",{"view":2.5,"x0":-240,"x1":240,"y0":96,"y1":856,"pitch":0.12}],["q_hood2",{"view":-0.75,"x0":-225,"x1":225,"y0":540,"y1":856,"k":3,"pitch":0.1}]]'
node bakeshoot.js               # one tier: detailed model baked onto the game model
python3 cmp.py                  # outline overlap with the art
python3 tonecheck.py            # share of dark, middle and hot colour against the art
python3 sheets.py               # the labelled sheets (07 needs out/mf_jester.jpg from moonfaire_shot.js; skipped if missing)
