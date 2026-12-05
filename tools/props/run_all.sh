#!/bin/bash
# The prop kit, start to finish: colours from the paintings, the 16 models, the kit sheet, and the harbour trial's
# proof pictures. About three minutes; needs python3 (numpy, scipy, Pillow), node with playwright, and Chrome.
#   bash tools/props/run_all.sh
# Fitting the trial props onto their painted twins again (it rewrites propsTrial in game/rooms/harbor-plaza/room.js):
#   node tools/props/fit_harbor.cjs && python3 tools/props/apply_fit.py
#   node tools/props/harbor_compare.cjs /tmp/h && python3 tools/props/compare.py /tmp/h --grade
set -e
cd "$(dirname "$0")/../.."
TMP=$(mktemp -d)
python3 tools/props/palette.py                                  # tools/props/palette.json
python3 tools/props/build_props.py                              # assets/3d/props/*.glb and props.json
node tools/props/render.cjs "$TMP/render"
python3 tools/props/sheet.py "$TMP/render" docs/props/kit.png
node tools/props/harbor_compare.cjs "$TMP/harbor" pip          # the room camera: cut-outs, the 3D trial, Pip behind
python3 tools/props/compare.py "$TMP/harbor" docs/props/harbor
cp "$TMP/harbor/report.json" docs/props/harbor/measures.json
node tools/props/harbor_compare.cjs "$TMP/demo" demo           # the kit on the open stones
node tools/props/harbor_phone.cjs "$TMP/phone"                  # the phone views
python3 tools/props/pictures.py "$TMP/phone" "$TMP/demo" docs/props/harbor
rm -rf "$TMP"
echo done
