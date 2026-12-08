#!/bin/sh
# nums.sh <old|new> <run names...>: the number runs (light witches, no pictures), one Chrome at a time
T=/home/claude/work/arena-kore/source-kore/tests/kore_test.py; P=/home/claude/work/arena-kore/out/arena-kore.html; O=/home/claude/work/arena-kore/runs/nums3
M=$1; shift; Q='?witches=light'; [ "$M" = old ] && Q='?witches=light&kore=old'
for R in "$@"; do
  X=""
  case $R in
    A) F=tough; IO=defend,defend,defend; KO=rebuke,jab,hheal ;;
    B) F=tough; IO=defend; KO=doom ;;
    D) F=tough; IO=-; KO=curtain ;;
    E) F=mixed; IO=-; KO=seal ;;
    P) F=pair; IO=defend; KO=rebuke; X="target=swarmling2" ;;
  esac
  echo "== $M $R =="; timeout 140 python3 -I $T $P 412x892 $F $IO $KO $O tag=$M-$R query="$Q" max=115 seed=7 all=1 $X 2>&1 | grep -v '"pic"' | cut -c1-260 | tail -9
done
