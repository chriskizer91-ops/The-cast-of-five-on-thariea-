#!/bin/sh
# run-all.sh: every part of arena_test.py, one after the other (one browser at a time). Logs and pictures into $OUT.
#   OUT=/home/claude/work/arena/shots sh run-all.sh [parts...]
HERE=$(cd "$(dirname "$0")" && pwd)
PAGE=${PAGE:-$HERE/../../arena.html}
OUT=${OUT:-/home/claude/work/arena/shots}
mkdir -p "$OUT"
PARTS=${*:-moves win-pair win-mixed win-tough lose flee seal frame phone}
for P in $PARTS; do
  echo "=== $P $(date +%H:%M:%S)" >> "$OUT/run-all.log"
  python3 -I "$HERE/arena_test.py" "$PAGE" "$P" "$OUT" > "$OUT/log-$P.txt" 2>&1
  echo "=== $P exit $? $(date +%H:%M:%S): $(tail -1 "$OUT/log-$P.txt")" >> "$OUT/run-all.log"
done
