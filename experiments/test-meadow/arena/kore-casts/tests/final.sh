#!/bin/sh
# final.sh <old|new> <WxH> <tag suffix> <run names...>: the sheet's pictures on the final build (full witches), one Chrome at a time
T=/home/claude/work/arena-kore/source-kore/tests/kore_test.py; P=/home/claude/work/arena-kore/out/arena-kore.html; O=/home/claude/work/arena-kore/runs/final
M=$1; S=$2; SUF=$3; shift 3; Q=''; [ "$M" = old ] && Q='?kore=old'
for R in "$@"; do
  V=game,top; [ "$M" = new ] && V=game,top,face
  case $R in
    A1) F=tough; IO=defend; KO=rebuke; PI='g_rebuke:1.1' ;;
    A2) F=tough; IO=defend; KO=jab; PI='taunt_attack:2.9' ;;
    A3) F=tough; IO=defend; KO=hheal; PI='taunt_heal:3.6' ;;
    E) F=mixed; IO=-; KO=seal; PI='g_seal:3.25' ;;
    D) F=tough; IO=-; KO=curtain; PI='g_curtain:3.85' ;;
    B) F=tough; IO=defend; KO=doom; PI='dance:2.4' ;;
  esac
  echo "== $M $R $S =="; timeout 170 python3 -I $T $P $S $F $IO $KO $O tag=$M-$R$SUF query="$Q" max=150 seed=7 look=1 pics="$PI" views=$V stopact=${PI%%:*} 2>&1 | grep -E 'errors|ran_out' | cut -c1-250
done
