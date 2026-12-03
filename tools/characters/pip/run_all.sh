#!/bin/bash
# Pip (v3), everything in one go:  bash tools/characters/pip/run_all.sh
# 1. reads the art: outline mask, the fur's colour blocks, gold motifs, colour ramps
# 2. builds the detailed (~250k) and game (~47k) models, shades, grades, bakes, writes
#    assets/3d/characters/Pip.glb (the old one is kept as old/Pip-v1.glb) and updates the viewer's list
# 3. renders proofs from the written files, runs the checks against the art, makes the pictures in docs/pip/v3
# 4. rebuilds the one-file viewer play/characters-viewer.html (every character) and opens it from disk once
set -e
cd "$(dirname "$0")/../kit"
export CHAR=pip
python3 mask.py
python3 ../pip/furmap.py
python3 ../pip/stamps.py
python3 ../pip/ramps.py
node run.cjs pip build
node run.cjs pip checks
mkdir -p ../../../docs/pip/v3
node phone.cjs pip
python3 sheets.py
(cd ../../.. && python3 tools/build_single_html.py play/characters-viewer.html characters)
node phone.cjs pip file
echo "done: see docs/pip/v3 and tools/characters/pip/out/checks.json"
