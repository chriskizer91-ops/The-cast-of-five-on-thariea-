#!/bin/sh
# build-kore.sh: Experiment (Kore faces her target, Dec 8, 2026). Builds arena-kore.html from THIS helper's own copy of the
# build tree (/home/claude/work/arena-kore), so the arena's own page and source are not touched.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
C=/home/claude/work/arena-kore/coven
mkdir -p "$C/game/arena-test"
cp "$HERE/io_brim.js" "$HERE/kore_face_veil.js" "$HERE/arena-words.js" "$HERE/arena-page.js" "$HERE/camera-pre.js" "$C/game/arena-test/"
cp "$HERE/coven-changes/fights.js" "$C/game/battle/fights.js"
cp "$HERE/coven-changes/start.js" "$C/game/battle/start.js"
cp "$HERE/coven-changes/screen.js" "$C/game/battle/screen.js"
cp "$HERE/coven-changes/jester_kit.js" "$C/game/witches/kore/jester_kit.js"
cp "$HERE/arena.src.html" "$C/game/pages/arena.html"
cd "$C" && python3 tools/build.py game/pages/arena.html
mkdir -p "$HERE/../out" && cp "$C/builds/arena.html" "$HERE/../out/arena-kore.html.new" && mv "$HERE/../out/arena-kore.html.new" "$HERE/../out/arena-kore.html"
ls -la "$HERE/../out/arena-kore.html"
