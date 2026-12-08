#!/bin/sh
# played.sh <fight> <WxH> [query]: one whole fight on the page, played to its end by Coven's expert player (clock stepped by hand)
T=/home/claude/work/arena-kore/source-kore/tests/kore_test.py; P=/home/claude/work/arena-kore/out/arena-kore.html; O=/home/claude/work/arena-kore/runs/played
F=$1; S=$2; Q=$3; W=full; case "$Q" in *light*) W=light ;; esac
echo "== played $F $S $W =="; timeout 200 python3 -I $T $P $S $F - - $O tag=played-$F-$S-$W query="$Q" max=${MAXS:-175} endpic=1 2>&1 | grep -E '"over"|errors|ran_out' | cut -c1-300
