#!/bin/sh
# build.sh: makes ../arena.html, the one self-contained page.
# It works on a COPY of Coven of the Moon Faire (never Coven itself): copies this folder's files into the copy, builds the
# page there with Coven's own builder (tools/build.py), and brings the one file back here.
#   COVEN_COPY=/home/claude/work/arena/coven sh build.sh
# The copy must hold Coven's game/ and tools/ (commit 0c74ab6), with the four changed files from ./coven-changes/ in place
# (game/battle/fights.js, game/battle/start.js and, for the camera pass, game/battle/screen.js and one line of
# game/witches/kore/jester_kit.js: every change is marked "Experiment:"), and io_plus.js made by
# `node tools/make-io.mjs`.
set -e
HERE=$(cd "$(dirname "$0")" && pwd)
C=${COVEN_COPY:-/home/claude/work/arena/coven}
mkdir -p "$C/game/arena-test"
cp "$HERE/io_brim.js" "$HERE/kore_face_veil.js" "$HERE/arena-words.js" "$HERE/arena-page.js" "$HERE/camera-pre.js" "$C/game/arena-test/"
cp "$HERE/coven-changes/fights.js" "$C/game/battle/fights.js"
cp "$HERE/coven-changes/start.js" "$C/game/battle/start.js"
cp "$HERE/coven-changes/screen.js" "$C/game/battle/screen.js"
cp "$HERE/coven-changes/jester_kit.js" "$C/game/witches/kore/jester_kit.js"
cp "$HERE/arena.src.html" "$C/game/pages/arena.html"
cd "$C" && python3 tools/build.py game/pages/arena.html
cp "$C/builds/arena.html" "$HERE/../arena.html.new" && mv "$HERE/../arena.html.new" "$HERE/../arena.html"     # (put in place in one move, so a check that is loading the page never reads half of it)
ls -la "$HERE/../arena.html"
