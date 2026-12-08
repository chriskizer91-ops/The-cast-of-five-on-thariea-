#!/bin/sh
# finalize.sh: copies this helper's results into arena/kore-casts/ (the only place written to under the repo)
set -e
W=/home/claude/work/arena-kore; K=/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/arena/kore-casts
mkdir -p $K/tests/lab $K/tests/results/logs $K/screenshots
cp $W/out/arena-kore.html $K/arena-kore.html
cp $W/source-kore/coven-changes/jester_kit.js $W/source-kore/coven-changes/screen.js $W/source-kore/arena-page.js $K/
( cd $W && for f in coven-changes/jester_kit.js coven-changes/screen.js arena-page.js; do diff -u --label a/source/$f --label b/source/$f orig/$(basename $f) source-kore/$f || true; done ) > $K/changes.diff
cp $W/source-kore/tests/kore_test.py $W/source-kore/tests/kore_compare.py $W/source-kore/tests/kore_fx_table.py $W/source-kore/tests/kore_sheet.py $K/tests/
cp $W/source-kore/build-kore.sh $W/runs/nums.sh $W/runs/final.sh $W/runs/trans.py $W/runs/played.sh $W/runs/fits.sh $W/runs/finalize.sh $K/tests/
cp $W/lab/lab.html $W/lab/lab_strip.py $W/lab/lab_fx.py $W/lab/chan.py $K/tests/lab/
cp $W/runs/compare-3.json $K/tests/results/compare.json; cp $W/runs/fx-table.json $W/runs/fx-start-landing.json $K/tests/results/
for f in $W/runs/final/log-*.jsonl $W/runs/played/log-*.jsonl $W/runs/fits/log-*.jsonl; do [ -f "$f" ] && gzip -c "$f" > $K/tests/results/logs/$(basename $(dirname $f))-$(basename $f).gz; done
[ -f $W/runs/turns.txt ] && cp $W/runs/turns.txt $K/tests/results/turns-in-and-out.txt
[ -f $W/runs/fits.txt ] && cp $W/runs/fits.txt $K/tests/results/fits.txt
[ -f $W/runs/played.txt ] && cp $W/runs/played.txt $K/tests/results/played.txt; [ -f $W/runs/envoi.txt ] && cp $W/runs/envoi.txt $K/tests/results/envoi.txt; cp $W/runs/fits_summary.py $K/tests/; for f in $W/runs/envoi/log-*.jsonl $W/runs/nums3/log-*.jsonl; do gzip -c "$f" > $K/tests/results/logs/$(basename $(dirname $f))-$(basename $f).gz; done
ls -la $K | head -30; du -sh $K
