#!/bin/sh
# runs.sh <WxH> <outdir> <pics 0|1> <extra query> <run names...>: the camera test's runs, one Chrome at a time
T=/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/arena/source/tests/camera_test.py
P=/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/arena/arena.html
S=$1; O=$2; PICS=$3; Q=$4; X=$5; shift 5
for R in "$@"; do
  case $R in
    A) F=tough; IO=attack,flame,crescent,briars,mend,waxing; KO=rebuke,jab,hheal ;;
    B) F=tough; IO=moonsteel,harvest,thorn,salve,garden,cradle,defend; KO=doom ;;
    C) F=tough; IO=guardian,lunara,envoi; KO=- ;;
    D) F=tough; IO=moonlight; KO=curtain ;;
    E) F=mixed; IO=-; KO=seal ;;
    F) F=pair; IO=-; KO=- ;;
    G) F=tough; IO=revive; KO=- ;;
    H) F=mixed; IO=-; KO=curtain ;;
    I) F=pair; IO=flee; KO=- ;;
    A1) F=tough; IO=attack,flame,crescent; KO=rebuke ;;
    A2) F=tough; IO=briars,mend,waxing; KO=jab ;;
    A3) F=tough; IO=moonsteel,harvest; KO=hheal ;;
    B1) F=tough; IO=thorn,salve,garden; KO=- ;;
    B2) F=tough; IO=cradle,defend; KO=doom ;;
    C1) F=tough; IO=guardian; KO=- ;;
    C2) F=tough; IO=lunara; KO=- ;;
    C3) F=tough; IO=envoi; KO=- ;;
    J) F=pair; IO=-; KO=flee ;;
  esac
  echo "== run $R ($F) =="; timeout 150 python3 -I $T $P $S $F $IO $KO $O tag=${TAG:-$R} max=${MAXS:-118} pics=$PICS look=$PICS worst=$PICS query="$Q" $X 2>&1 | grep -v '"id"' | cut -c1-300
done
