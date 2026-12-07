#!/bin/sh
# setup.sh: gets a work folder ready to build the test meadow (run once). Reads Coven and the veil-and-brim experiment;
# writes only in /home/claude/work/meadow. Then: cd /home/claude/work/meadow && node <this folder>/build.mjs
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
WORK=/home/claude/work/meadow
COVEN=/home/claude/chriskizer91-ops/coven-of-the-moon-faire/game/witches
VB=$HERE/../../../veil-and-brim
mkdir -p "$WORK/coven" "$WORK/gen"
cp "$COVEN"/io/* "$COVEN"/kore/* "$WORK/coven/"
cp "$VB/io-brim/source/io_brim.js" "$VB/kore-veil/source/kore_face_veil.js" "$WORK/coven/"
WORK_IO="$WORK/coven" && WORK="$WORK_IO" node "$VB/io-brim/source/make-io.mjs"      # Coven's own make-io: io_plus.js
cd /home/claude/work/meadow
[ -f package.json ] || echo '{ "name": "test-meadow-work", "private": true, "type": "module", "dependencies": { "esbuild": "^0.28.2", "three": "0.187.0", "three-mesh-bvh": "^0.10.0" } }' > package.json
npm install --silent
python3 -I "$HERE/make_tex.py"
