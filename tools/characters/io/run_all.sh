#!/bin/bash
# Io (v1), everything in one go:  bash tools/characters/io/run_all.sh
# 1. reads the art: outline mask, gold motifs, colour ramps
# 2. builds the detailed (~290k) and game (~44k) models, shades, grades, bakes, writes
#    assets/3d/characters/Io.glb and Io-cutscene.glb, and adds Io to the viewer's list
# 3. renders proofs from the written files, runs the checks against the art, makes the pictures in docs/io/v1
# 4. rebuilds the one-file viewer play/characters-viewer.html (every character) and opens it from disk once
set -e
cd "$(dirname "$0")/../kit"
export CHAR=io
python3 mask.py
python3 ../io/stamps.py
python3 ../io/ramps.py
node run.cjs io build
node run.cjs io checks
python3 sheets.py
node phone.cjs io
(cd ../../.. && python3 tools/build_single_html.py play/characters-viewer.html characters)
node phone.cjs io file
echo "done: see docs/io/v1 and tools/characters/io/out/checks.json"
