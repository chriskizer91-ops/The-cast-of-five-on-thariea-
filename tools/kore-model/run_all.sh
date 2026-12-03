#!/bin/sh
# Kore, the jester witch (v2): one command rebuilds everything.
#   the detailed model (~250,000 triangles) and the game model (~50,000) from the same shapes -> bake the detailed one
#   onto the game one (small facets as a normal map, facet tones in the colour, ambient occlusion) -> Kore.glb
#   -> renders from the GLB as three.js loads it -> proof sheets in docs/kore/v2/ -> the one-file viewer download.
# Run from anywhere:  sh tools/kore-model/run_all.sh [chin]     (needs node + playwright, python3 + opencv + numpy)
set -e
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../.." && pwd); cd "$HERE"
mkdir -p out "$ROOT/docs/kore/v2" "$ROOT/play"
NODE_PATH=${NODE_PATH:-$(npm root -g)} node run.cjs build "$@"
python3 sheet.py cmp "$ROOT/docs/kore/v2/Kore_cmp.png"
python3 sheet.py oldnew "$ROOT/docs/kore/v2/Kore_old_new.png"
python3 sheet.py close "$ROOT/docs/kore/v2/Kore_close.png"
cp out/phone.png "$ROOT/docs/kore/v2/Kore_phone.png"
python3 "$ROOT/tools/build_single_html.py" "$ROOT/play/kore-viewer.html" characters
