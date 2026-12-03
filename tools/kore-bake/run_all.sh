#!/bin/sh
# Kore, the jester witch: sculpt (dense, in parts) -> paint from the turnaround -> cut down + bake one atlas -> GLB
# -> browser renders -> proof sheet, phone shot and the one-file download.
# Run from anywhere:  sh tools/kore-bake/run_all.sh        (needs python3 libs + node playwright, see README in the slip)
set -e
HERE=$(cd "$(dirname "$0")" && pwd); ROOT=$(cd "$HERE/../.." && pwd); cd "$HERE"
mkdir -p out "$ROOT/docs/kore" "$ROOT/play"
python3 sculpt.py | tail -1
python3 sil.py | tail -1
python3 paint.py > out/paint.log 2>&1 || { tail -5 out/paint.log; echo "PAINT FAILED"; exit 1; }
python3 lowbake.py | tail -1
# a local server for the renders (module scripts don't load from file://)
(cd "$ROOT" && exec python3 -m http.server 8765 --bind 127.0.0.1 >/dev/null 2>&1) & SRV=$!
trap 'kill $SRV 2>/dev/null' EXIT
sleep 1
NODE_PATH=${NODE_PATH:-$(npm root -g)} node shoot.js out 8765 phone 0
python3 cmp.py "$ROOT/docs/kore/Kore_cmp.png" unlit        # the baked colours as painted
python3 cmp.py "$ROOT/docs/kore/Kore_cmp_lit.png" lit     # under the viewer's lights
cp out/phone.png "$ROOT/docs/kore/Kore_phone.png"
python3 "$ROOT/tools/build_single_html.py" "$ROOT/play/kore-viewer.html" characters
