#!/bin/sh
# fits.sh <WxH> <run names...>: the camera pass's own check (camera_test.py) on this page, for Kore's five casts: does each stay whole in the wide shot
T=/home/claude/work/arena-kore/source-kore/tests/camera_test.py; P=/home/claude/work/arena-kore/out/arena-kore.html; O=/home/claude/work/arena-kore/runs/fits
S=$1; shift
for R in "$@"; do
  case $R in
    A) F=tough; IO=defend,defend,defend; KO=rebuke,jab,hheal; ST=hheal ;;
    D) F=tough; IO=-; KO=curtain; ST=curtain ;;
    E) F=mixed; IO=-; KO=seal; ST=seal ;;
  esac
  echo "== fits $R $S =="; timeout 150 python3 -I $T $P $S $F $IO $KO $O tag=$R-$S max=118 pics=0 stop=$ST query='?witches=light' 2>&1 | grep -E 'n_errors|ran_out' | cut -c1-200
done
