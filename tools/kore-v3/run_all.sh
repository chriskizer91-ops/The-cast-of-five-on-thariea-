#!/bin/bash
# Kore (v4), everything in one go:  bash tools/kore-v3/run_all.sh        (add "fit" to redo the fitting step first, ~1 hour)
# 1. reads the art: outline mask, gold motifs (leaf sprays, band crosses, hem vine), colour ramps
# 2. builds the detailed (~250k) and game (~47k) models, shades, grades, bakes, writes
#    assets/3d/characters/Kore.glb and Kore-cutscene.glb, and updates the viewer's list
# 3. renders proofs from the written files, runs the checks against the art, makes the pictures in docs/kore/v4
# 4. rebuilds the one-file viewer play/kore-viewer.html and opens it from disk once
set -e
cd "$(dirname "$0")"
python3 mask.py
python3 vine.py
python3 stamps.py
python3 ramps_v3.py
if [ "$1" = "fit" ]; then node run.cjs fit; fi
node run.cjs build
node run.cjs checks
python3 sheets.py
node phone.cjs
(cd ../.. && python3 tools/build_single_html.py play/kore-viewer.html characters)
node phone.cjs file
echo "done: see docs/kore/v4 and tools/kore-v3/out/checks.json"
