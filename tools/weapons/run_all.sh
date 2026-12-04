#!/bin/sh
# Rebuilds the party's nine weapons and every proof picture.   sh tools/weapons/run_all.sh [Name ...]
#   models:  assets/3d/weapons/<Name>.glb
#   proofs:  docs/weapons/<Name>_cmp.png, in-hand-<Hero>.png, all-nine.png; numbers in tools/weapons/out/checks.json
# Needs python3 with numpy, opencv-python-headless and scipy, and node with playwright (headless Chromium).
set -e
cd "$(dirname "$0")"
python3 grid.py "$@" > /dev/null
node render.cjs grips
python3 build.py "$@"
node render.cjs views "$@"
python3 sheet.py "$@"
node render.cjs hands
python3 sheet.py hands
python3 sheet.py all-nine
