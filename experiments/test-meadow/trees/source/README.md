# Trees pilot: the scripts (step 4 of the test meadow)

In plain words: each tree is grown as a branching skeleton. A very detailed tree (over a million triangles) is sculpted
from it, with every leaf or needle made as its own small shape. That tree is painted from Coven's own bark and bough
pictures. The detailed tree is then drawn into pictures (the bake), and light game trees at three levels of detail
(near, middle, far) wear those pictures. The sculpts live only in memory. Only their triangle counts are saved.

| File | What it does |
| --- | --- |
| `tree_kit.py` | Shared tools: grow a skeleton, tubes for trunks and limbs (with the root flare), Coven's colours read from his pictures, picture cards, packing for the page. |
| `params.py` | The leafy tree's numbers (trunk, forks, spread, clump size, root flare). |
| `bake.py` | Draws parts of the sculpt into pictures with headless Chrome and three.js (r187, the meadow's own). |
| `make_oak.py` | The leafy tree, Look A and Look B. About 12 seconds. |
| `make_fir.py` | The fir, Look A and Look B. About 18 seconds. |
| `extract_coven.mjs` | Copies Coven's Bur Oak and Spruce out of his packed Forest Builder models (read only), for the "Coven today" view. |
| `page_src.js`, `build_page.mjs` | The pilot page. Everything is in one file that works offline. |
| `shots.py` | Takes the pictures from the page (`check`, or `main` with `+name` filters; keep each run under 2 minutes). |
| `make_sheet.py` | Makes `trees-pilot-sheet.jpg` and copies each picture into `screenshots/`. |

Run, in order:
```
cd <this folder>
node extract_coven.mjs
python3 -I make_oak.py ; python3 -I make_fir.py          # -> /home/claude/work/trees/out/
cd /home/claude/work/meadow && node <this folder>/build_page.mjs   # -> ../trees-pilot.html
cd <this folder>
python3 -I shots.py main +oak_lineup +oak_A ; python3 -I shots.py main +oak_B
python3 -I shots.py main +fir_lineup +fir_A ; python3 -I shots.py main +fir_B
python3 -I make_sheet.py
```
Needs: python3 with numpy, Pillow, OpenCV, trimesh and Playwright; Chrome at /usr/bin/google-chrome; three.js r187 and
esbuild in /home/claude/work/meadow/node_modules; the meadow's ground pictures at /home/claude/work/meadow/gen/meadow_tex.js.
Coven of the Moon Faire and Eleven Altars are only read.

## Stage 2 (Dec 8): Coven's trees planted in the meadow (Look A)
| File | What it does |
| --- | --- |
| `meadow_kinds.py` | All four kinds for the meadow (oak, fir, birch, bare and thorny), two skeletons each, one shape per level (bark and cards together), gutters round the baked pictures. `python3 -I meadow_kinds.py oak` and so on (12 to 25 s each). Writes to /home/claude/work/trees/out/. Copy `meadow_*.json` into `../models/`, which the meadow's build reads. |
| `../../world/source/meadow_trees.js` | The trees' material in the meadow: Coven's colours (greener by default; `?leaf=pilot` gives the pilot's), the blight colours, and the one wind with its gust. |
| `meadow_measure.py` | The meadow's own measure (120 views) on a chosen copy of the page. Results: `../measure/before.json`, `../measure/after.json`. |
| `meadow_shots.py`, `make_meadow_sheet.py` | Before and after pictures (`?trees=old` gives before), the gust, the colours, and `trees-meadow-sheet.jpg`. |
| `meadow_play_check.py` | A quick walk, glide and gust check (`../measure/play_check.json`). |
