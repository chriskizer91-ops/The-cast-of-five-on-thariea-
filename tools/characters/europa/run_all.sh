#!/bin/bash
# Europa (v1), both her forms in one go:  bash tools/characters/europa/run_all.sh
# 1. reads the art: the witch's sheet brought to the fox sheet's size, outline masks, the art's colour blocks (patchwork, mask, fur),
#    the gold stitches, colour ramps; for the witch (europa) and the fox (europa-fox)
# 2. builds each form's detailed and game models, shades, grades, bakes, writes assets/3d/characters/Europa.glb and Europa-Fox.glb
#    and adds them to the viewer's list
# 3. renders proofs from the written files, runs the checks against the art, makes the pictures in docs/europa/v1
# 4. makes her own one-file viewer play/europa-viewer.html (both forms) and opens it from disk once, as a downloaded file would be
set -e
cd "$(dirname "$0")/../kit"
python3 ../europa/prep_sheet.py
mkdir -p ../../../docs/europa/v1
for C in europa europa-fox; do
  export CHAR=$C
  python3 mask.py
  python3 ../europa/labels.py
  python3 ../europa/stamps.py
  python3 ../europa/ramps.py
  node run.cjs $C build
  node run.cjs $C checks
  node phone.cjs $C
  python3 sheets.py
done
(cd ../../.. && python3 tools/characters/europa/viewer.py)
node ../europa/viewer_test.cjs
echo "done: see docs/europa/v1, tools/characters/europa/out/checks.json and tools/characters/europa-fox/out/checks.json"
