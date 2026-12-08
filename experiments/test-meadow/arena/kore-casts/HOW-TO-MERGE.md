# Kore faces the foes: how to put it into the arena

Written Dec 8, 2026 by the helper that made it. Nothing outside this folder (`arena/kore-casts/`) was written.

## What is here

| File | What it is |
|---|---|
| `arena-kore.html` | The built page with the change in it. `?kore=old` is the old side-on casting. |
| `jester_kit.js` | Kore's model, changed (5 marks "Experiment:", 4 of them new). |
| `screen.js` | The battle screen, changed (32 marks "Experiment:", 7 of them new). |
| `arena-page.js` | The arena's own page code, changed (1 new mark: the `?kore=old` switch). |
| `changes.diff` | Every changed line of those three files, against the arena's copies as they were on Dec 8 at 07:01. |
| `tests/` | The checks, the pose lab and their results. |
| `kore-casts-sheet.jpg`, `screenshots/`, `REPORT.md` | The proof. |

## To merge (three files replace three files, then one build)

Run from the arena folder (`experiments/test-meadow/arena`):

```
cp kore-casts/jester_kit.js  source/coven-changes/jester_kit.js
cp kore-casts/screen.js      source/coven-changes/screen.js
cp kore-casts/arena-page.js  source/arena-page.js
cp kore-casts/tests/kore_test.py kore-casts/tests/kore_compare.py kore-casts/tests/kore_fx_table.py kore-casts/tests/kore_sheet.py  source/tests/
sh source/build.sh
```

`source/build.sh` itself needs no change: it already copies these three files into the Coven copy and builds `arena.html`.

**Before copying, check that nobody has changed those three files since Dec 8, 07:01.** When this was written they were
still as they were on Dec 7 (jester_kit.js 364,014 bytes, screen.js 284,676 bytes, arena-page.js 7,222 bytes). If any of
them has changed since, do not copy over it: apply `changes.diff` by hand instead (`patch -p1 --dry-run < kore-casts/changes.diff`
from the arena folder shows whether it still fits). The changes are few and each sits beside a comment that begins
"Experiment: (Kore faces her target" or "Experiment: (she faces her target":

- **`jester_kit.js`** (three places):
  1. in `animate`, the line `applyPose(P);` becomes two lines (`turnDt = dt; ...` and `applyPose(turnA ? turnPose(P) : P);`);
  2. a new block just above `const ACTIONS = {};` (the comment, `turnA`, `turnPose`);
  3. in the object the model returns, one new line: `get turn()`, `set turn(v)`, `turnSet`.
- **`screen.js`** (six places):
  1. `const KORE_FACES = window.ARENA_KORE === 'new';` just above `const STAGED = {`;
  2. in `T.beat`, Kore's look shot (the `if (actor && actor.key === 'jester' ...` block);
  3. `jAim` (one addition at its end), and the new `wrapA` and `koreTurn` right under it;
  4. in `jesterCast`, the first line (a cast with no single target faces the middle of the foes);
  5. in the fighters' loop, one line after `f.m.root.rotation.y = f.yaw;`;
  6. in the checks' `facing()`, the new `body` numbers.
- **`arena-page.js`**: one line and its comment after `window.ARENA_CAMERA = ...`.

## After merging, to check it

```
python3 -I source/tests/kore_test.py arena.html 412x892 tough defend rebuke,jab,hheal /tmp/kore-check tag=new query='?witches=light' seed=7
python3 -I source/tests/kore_test.py arena.html 412x892 tough defend rebuke,jab,hheal /tmp/kore-check tag=old query='?witches=light&kore=old' seed=7
```

Each prints one line per cast as it begins and ends, and at the end `"n_errors": 0`. The log lines hold, for every step,
how far her hips, chest and head point from her target. `kore_test.py` reads the fight plan out of `arena_test.py`, so it
must sit in the same folder as that file. One Chrome at a time.

## What the tests folder holds

- `kore_test.py`: plays chosen moves in the page with the clock stepped by hand; measures; takes the pictures.
- `kore_compare.py`: old against new, move by move (body angles). `kore_fx_table.py`: old against new, effect piece by effect piece.
- `kore_sheet.py`: makes the sheet.
- `lab/`: the pose lab (Kore alone on a grid; `lab.html`, `lab_strip.py`, `lab_fx.py`, `chan.py`). It loads Kore's files by a
  path beside it, so it only runs from the helper's work folder, `/home/claude/work/arena-kore/lab/`.
- `build-kore.sh`, `nums.sh`, `final.sh`, `trans.py`, `played.sh`, `fits.sh`: how the helper's own copy was built and which runs were made
  (they hold the helper's work-folder paths; kept as a record).
- `results/`: the numbers (`compare.json`, `fx-table.json`, `turns-in-and-out.txt`, `fits.txt`, `played.txt`) and the logs.

## What does not change

- Coven of the Moon Faire's own pages: they never set `window.ARENA_KORE`, so the switch is off and Kore casts as before.
  With the switch off her model is given no turn and poses exactly as it did.
- The fight's rules, numbers, words, the camera's wide shot, the measured-size table (`camera-pre.js`), Io, the foes.
- Europa and Callisto are not in the arena. Europa's model was made from Kore's and casts side-on the same way; this
  change does not touch her.
