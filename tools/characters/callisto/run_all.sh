#!/bin/bash
# Callisto (v1), both forms in one go:  bash tools/characters/callisto/run_all.sh
# 0. scales her two turnarounds to the kit's frame (prep.py)
# then for the witch (callisto) and the hare (callisto-hare):
# 1. reads the art: outline mask, gold motifs, colour ramps
# 2. builds the detailed (~255k) and game (~46k) models, shades, grades, bakes, writes
#    assets/3d/characters/Callisto.glb and Callisto-Hare.glb, and adds them to the viewer's list
# 3. renders proofs from the written files, runs the checks against the art, makes the pictures in docs/callisto/v1
#    and docs/callisto-hare/v1 (the hare also gets her ears, tail and bow on one picture)
# 3b. sets her height beside the others (scale_glb.py: crown 2% over Europa's), then takes the phone pictures
# 4. makes play/callisto-viewer.html (one file, both forms) and opens it from disk once
# It does not rebuild play/characters-viewer.html.
set -e
cd "$(dirname "$0")/../kit"
python3 ../callisto/prep.py
for C in callisto callisto-hare; do
  export CHAR=$C
  python3 mask.py
  python3 ../callisto/stamps.py
  python3 ../$C/ramps.py
  node run.cjs $C build
  node run.cjs $C checks
  python3 sheets.py
done
CHAR=callisto-hare python3 ../callisto/extras.py
python3 ../callisto/scale_glb.py
for C in callisto callisto-hare; do
  node phone.cjs $C
done
python3 ../callisto/viewer.py
node ../callisto/viewer_test.cjs
# (before_after.py makes the before/after sheets against the first round's proofs; run it by hand)
echo "done: see docs/callisto/v1, docs/callisto-hare/v1 and play/callisto-viewer.html"
