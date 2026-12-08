# The test meadow, step 4: trees pilot (Dec 8, 2026)

Written by the Opus 5.5 helper (high effort) that built it; saved here by the coordinator, whose own check and view are
at the end. Christopher, Dec 8: "use the trees that are already in coven of the moonfaire as the reference ... We just
need to make them look. You know a little more realistic or a little more stylized like the trees we've pulled from 11
Altars". The pilot is one leafy tree and one fir, each in Look A (a little more realistic) and Look B (a little more
stylized), for him to choose. Nothing in `world/` or `arena/` changed. Coven and Eleven Altars were only read.

## Look at these first
- **`trees-pilot-sheet.jpg`**: one tall picture for the phone, 1080 x 7,273. For each tree: the four side by side at
  the same scale in the meadow's dusk (Coven today, 11 Altars today, Look A, Look B); A and B close up (trunk and foot,
  the crown from below, from above as when gliding); a stand of 30 of each look, in dusk and near the blight, with the
  1.7 m witch height marked; the sway (two moments 1.6 s apart, and both laid together); the numbers.
- **`trees-pilot.html`**: one file, 2.7 MB, works offline. Turn the tree with a finger or mouse; pinch or scroll to
  zoom. Buttons: Coven / 11 Altars / A / B; Leafy / Fir; Turn / Stand. In Stand: Dusk / Near blight, and Gust (a band
  of stronger wind rolls across the stand). Triangles drawn show in the top-left corner (including the ground patch,
  about 3,200 in Turn).
- **`screenshots/`**: the 30 pictures. **`source/`**: the scripts, with a `README.md` on how to rerun.

## The two looks
**Look A, a little more realistic.**
- The trunk flares into root lobes at the foot (5 for the oak, 6 for the fir) and goes 0.45 m into the ground, so it
  doesn't float on slopes.
- Leafy tree: the limbs fork and thin four times. Leaves are in 82 clumps at the twig ends and along the outer limbs.
- Fir: 143 boughs in whorls, longest low down; each sweeps out and down, then lifts at the tip, with a spray of needles.
- From below, the oak's clumps show their own darker undersides with the twigs visible.

**Look B, a little more stylized, toward Eleven Altars' bold shapes.**
- The same Coven skeleton, trunk, fork, root flare and painted colours.
- The leafy crown becomes 12 big lobed clumps. The fir becomes six drooping scalloped tiers with a spire on top.
- Each tree is coloured in four tones taken from Coven's bough picture. Everything is solid shape, no see-through cards.

## How they were made (his model rule)
1. **Sculpt (kept only in memory; only the triangle counts are saved).** A skeleton is grown first. The bark is carved
   from the light and dark of Coven's `shared_bark_oak` and `shared_bark_pine`. Every leaf is its own lobed shape and
   every needle its own sliver. Colours come from the painted pixels of his `shared_bough_oak` and `shared_bough_fir`.
2. **Bake.** Leafy, Look A: four sculpted clumps drawn from the front, side, above and below into one 1024 px picture.
   Fir, Look A: four sculpted boughs drawn from above. Each whole Look A sculpt was also drawn from far off, for the
   distant levels. Look B: the sculpt's tones were sampled onto the corners of the game shapes.
3. **What stayed real shape.** Look A keeps the trunk, root flare and limbs as real shape; leaf clumps and boughs are
   the baked pictures on light cards, cut out (no square edges), fading when seen edge-on, lit as a rounded mass. The
   fir's boughs are two crossed cards each. Look B is real shape at every level.
4. **Not baked.** No normal maps: Coven's pictures already carry painted shading, and normal maps cost more on the
   phone. The game trunk wears Coven's bark picture itself.

## Numbers
Triangles per tree, near / middle / far. Eleven Altars' Phone numbers are the limit.

| | Near | Middle | Far | Sculpt |
|---|---:|---:|---:|---:|
| **Leafy, Look A** | 3,357 | 260 | 14 | 2,968,962 |
| **Leafy, Look B** | 5,290 | 1,114 | 126 | 1,071,392 |
| Eleven Altars' oak, Phone (Laptop) | 8,200 (18,800) | 1,214 (2,698) | 192 | |
| Coven's Bur Oak model | 5,442 | 1,400 | 844 | |
| **Fir, Look A** | 814 | 16 | 6 | 6,264,942 |
| **Fir, Look B** | 895 | 90 | 30 | 1,258,176 |
| Eleven Altars' pine, Phone (Laptop) | 990 (2,358) | 94 | 52 | |
| Coven's Spruce model | 4,303 | 1,077 | 106 | |

- Every look and level is at or under Eleven Altars' Phone numbers. The same models also serve the Laptop setting.
- **Pictures per kind:** Look A: leaves or boughs 1024, whole tree from far 512, bark 512 (about 8 MB on the graphics
  chip). Look B: bark 512 plus a 256 leaf picture as a faint grain (under 2 MB).
- **Heights:** leafy 12.1 m (Coven's Bur Oak 10.4 m, Eleven Altars' oak 11.2 m); fir 14.5 m (Coven's Spruce 15.9 m,
  Eleven Altars' pine 13.0 m). The meadow scales each tree 0.75 to 1.35 times.
- **The meadow's heaviest view (an estimate, not measured):** today on Phone it is 2.49 million triangles, of which
  548,000 are plants and rocks. These trees are cheaper than Eleven Altars' at every level, so swapping can only lower
  it: at most about 2.39 million with Look A and 2.44 million with Look B, likely lower.
- **Hidden costs triangle counts don't show:** Look A's cut-out cards make the phone's graphics chip work harder per
  pixel than solid shapes do; Look B doesn't have this cost. Each kind draws its bark and leaves separately.

## The wind
- The trees use the meadow grass's own wind, taken at the tree's foot: the same direction (east-north-east) and rhythm.
- The foot doesn't move. Movement grows up the trunk and out along the limbs; leaves and boughs flutter a little.
- Normal wind moves the outer tips about 0 to 0.35 m. A gust adds about 0.9 m. The flutter is about 4 cm.
- **Ready for a gust later:** three settings carry the wind, `uWind` (direction and strength) and `uGust` (where the
  front is, how wide, how strong). The same three can go into the meadow's grass shader so one gust moves grass and
  trees together (`world/JOINED-REPORT.md`, "The wind").

## What is rough
- **Colour:** Coven's fir picture is deep navy-blue, so both firs look bluer than the meadow's dusk greens. All leaves
  are leaned a little toward green with one setting (`uLeaf`) and brightness matched with another (`uGain`, 1.9). Both
  are guesses for him to judge.
- **Leafy, Look A:** from high above, a few faint straight lines show where cards cross. There are only four sculpted
  clumps, so repeats show up close.
- **Leafy, Look B:** from below it is a dark solid underside. The clumps can read as soft pillows rather than leaves.
- **Fir, Look B:** the lowest tier comes down to about 2 m, so a witch can't walk freely under it.
- **Fir, Look A:** from the side the boughs show as layers; less solid than Coven's Spruce. Its middle level is crossed
  picture cards and can look like a star from above.
- **Placeholders:** the near-blight colours are made by a simple rule; the 1.7 m figure is a plain pale shape.

## What could not be checked here
- **Motion and frame rates:** this machine has no graphics card and draws about one frame a second. The sway was only
  seen as still pictures. The real test is `trees-pilot.html` on the Pixel 7a and the MSI laptop.
- **Touch:** not tried by hand. **The meadow itself:** nothing was planted in it, so its numbers are estimates.

## The helper's view
- Look A sits better in the meadow, to its eye: it reads as a real tree, carries Coven's painted leaves and bark most
  faithfully, and is the lightest in triangles. Its risk is the phone's work on cut-out leaves.
- Look B matches Eleven Altars' bold shapes best and is cheapest for the graphics chip; up close and from below it is
  plainer.
- A mix could also work: Look A for the leafy trees, and Look B's fir only in the far edge woods.

## Time
The computer takes about 12 s for the leafy tree and 18 s for the fir. The helper's working time was about two hours.

## Stage 2 (only after his choice)
1. Every kind the meadow needs, in the chosen look, from Coven's pictures: leafy oak and fir (done), the bare and thorny
   tree, Coven's birch, and two or three skeleton variants of each so stands don't repeat.
2. Planting (proposal): Coven trees replace Eleven Altars' oaks, firs and birches across the dusk meadow and the edge
   woods; Eleven Altars' giant glowing caps and lilac birches stay near the blight; the willows stay for now; the bare
   and thorny trees go along the blight's rim and the wild edge.
3. Eleven Altars' region kit already lets a place bring its own kinds (`place.kinds`, `place.species`).
4. `uWind` and `uGust` go into the meadow's grass shader too.
5. Before and after: the meadow's own `measure.py` gives the 120-view triangle table, the heaviest view and page size.

## Files
- Results here: `trees-pilot-sheet.jpg`, `trees-pilot.html`, `screenshots/` (30 jpg).
- Scripts in `source/`: `tree_kit.py`, `params.py`, `bake.py`, `make_oak.py`, `make_fir.py`, `extract_coven.mjs`,
  `page_src.js`, `build_page.mjs`, `shots.py`, `make_sheet.py`, `README.md`.
- Scratch (not in the repo): `/home/claude/work/trees/`.

## The coordinator's check and view (Dec 8, 2026)

- Looked at the sheet and at `oak_lineup`, `fir_lineup` and `oak_A_stand_dusk` at full size. Opened `trees-pilot.html`
  in a phone-shaped window: no page errors, no requests to the internet; eight buttons in two rows.
- Coven of the Moon Faire, Eleven Altars, `world/` and `arena/` have no changed files.
- Not re-measured: the triangle counts and the heaviest-view estimate. Those are the helper's.
- **My view: this pilot is not yet at the level of the item models.** Three things stand out in the pictures:
  1. **Colour.** Both looks are teal to navy blue. Coven's own tree, in the same line-up, is plainly green, and the
     meadow is dusk green. The blue comes from Coven's bough pictures being read too literally.
  2. **Leafy Look A** has the right idea (real limbs, clumps at the twig ends) but its clumps repeat and straight lines
     show where cards cross, even in the stand picture.
  3. **Look B** reads as pale balloons on the leafy tree and as stacked umbrellas on the fir: bold, but not yet a tree.
- Look A is the better base. It wants greener colour, more clump shapes and the card lines hidden before stage 2.

---

# Step 4, stage 2: Coven's trees in the meadow, in Look A (Dec 8, 2026)

Written by the same helper; saved here by the coordinator, whose check is at the end. Christopher chose: "Look A oh my
goodness it's beautiful", and then, on the coordinator's three suggested fixes (greener colour, more clump shapes, the
card lines hidden): "I would like you to do these".

## Look at these first
- **`trees-meadow-sheet.jpg`** (1080 x 5,199): before and after from the same spots (the start view, the edge woods,
  under a leafy tree looking up, gliding above the woods, the blight's rim, a birch stand, the phone screen upright);
  the pilot's colour next to the new one for the oak and the fir; a gust in three stills; the numbers.
- **`world/test-meadow.html`**: the rebuilt page, 20.8 MB. `?trees=old` brings back Eleven Altars' trees; `?leaf=pilot`
  the pilot's exact colours; `?gust=demo` sends a gust across the meadow every 20 seconds; `MEADOW.gust()` is the test
  hook. Nothing new was added to the screen.
- **`screenshots/meadow/`**: the 22 pictures. **`measure/`**: `before.json`, `after.json`, the play check, and the cure
  and flee results for the new page.

## What was built
Four kinds in Look A, each painted from Coven's own pictures: **leafy oak** (`shared_bark_oak`, `shared_bough_oak`),
**fir** (`shared_bark_pine`, `shared_bough_fir`), **birch** (new: `shared_bark_birch`, `shared_bough_birch`) and **bare
and thorny** (new: `thorn_bark_black`, `shared_bough_thorn`; a leaning, crooked trunk, gnarled limbs, sprays of fine
twigs with sculpted thorns). Each was sculpted in detail and baked onto near, middle and far game models. Trunks, root
flares and limbs are real shape; leaf clumps, twig sprays and boughs are baked pictures on cut-out cards; each tree is
also baked whole onto cards for far off.

Triangles per tree, near / middle / far (all at or under Eleven Altars' Phone limit for the tree each replaces):

| Kind | Near / middle / far | Eleven Altars' limit | Sculpts (two skeletons) |
|---|---|---|---|
| Leafy oak | 3,309 / 260 / 12 | 8,200 / 1,214 / 192 | 2.80 and 3.34 million |
| Fir | 814 / 16 / 6 | 990 / 94 / 52 | 6.31 and 6.06 million |
| Birch | 2,835 / 248 / 18 | 6,900 / 1,052 / 192 | 2.38 and 2.47 million |
| Bare and thorny | 1,983 / 202 / 12 | 4,956 / 600 / 32 | 1.92 and 2.17 million |

**The three fixes:**
1. **The greener colour is now the default.** One setting per kind, `uGreenK` in `world/source/meadow_trees.js`: the
   leaves move part of the way from the pilot's colour toward the meadow's dusk green (0.30, 0.42, 0.20) at the same
   brightness: leafy oak 70%, fir 55% (so it stays a little cooler and darker), birch 55%, thorny 0% (no leaves).
   `?leaf=pilot` brings the pilot's colour back.
2. **The card lines are gone.** They were neighbouring baked pictures bleeding in at a distance. Every baked picture
   now has a clear border, and cards fade out when seen edge-on.
3. **Fewer repeats.** Six sculpted clumps for the oak and birch (eight boughs for the fir), up from four; four twig
   sprays for the thorny tree; clumps mirrored and turned at random; two skeletons for every kind (oak 12.1 and 10.1 m;
   fir 14.5 and 13.2 m; birch 12.8 and 13.1 m; thorny 8.0 and 6.4 m), each scaled 0.75 to 1.35 times by the meadow.

## The planting (a proposal; Christopher can overrule any of it)
- Coven's oaks, firs and birches replace Eleven Altars' oaks, pines and birches across the dusk meadow and the edge
  woods, in the same shares as before.
- Bare and thorny trees grow along the blight's rim (55% of the trees within 40 m of its edge) and on the wild side of
  the edge woods (18% of the wall's trees).
- Kept from Eleven Altars: its giant glowing caps and lilac birches near the blight, and the willows by the water.
- Counts (Laptop): 4,278 oaks, 6,997 firs, 1,078 Coven birches plus 157 lilac birches, 1,164 thorny trees, 213 caps,
  42 willows: 13,929 trees (13,977 before).
- Trunks keep their collision. The clearings round the camp, the tower, the altars and the water work as before.
- Near the blight the Coven trees take Eleven Altars' vivid colours smoothly, as the ground and grass do.

## One wind
`uWind` (direction and strength) and `uGust` (a band of stronger wind) are now in the meadow's shared shader code and
move the new trees, the grass, the flowers and Eleven Altars' remaining trees, bushes and ferns. A gust starts 150 m
upwind of the witch you play, travels 300 m at 25 m/s (about 12 s) and is about 30 m wide. Normal wind is unchanged.

## The numbers (the meadow's own measure, 120 views, window 640 x 400)

| | Phone before | Phone now | Laptop before | Laptop now |
|---|---:|---:|---:|---:|
| Start view | 1.77 M | **1.69 M** | 2.50 M | **2.11 M** |
| Average | 1.98 M | **1.80 M** | 3.23 M | **2.51 M** |
| Heaviest view | 2.41 M | **2.05 M** | 4.75 M | **2.92 M** |
| From the air | 1.05 M | 0.95 M | 1.61 M | 1.26 M |
| Draw calls, average | 160 | 173 | 176 | 191 |

**Costs that went up:** about 13 to 15 more draw calls; the page is 20.8 MB (17.2 before); about 45 MB more picture
memory on the graphics chip (Eleven Altars' trees used no pictures at all). That memory is the main risk on the Pixel;
it can be halved by baking at half size. The cut-out leaf cards also cost the phone more per pixel than solid shapes.

## Checks (the helper's)
No page errors in any run. The deer cure near the blight ran to the end (six checks). An encounter opened over the
meadow, both witches fled, the meadow drew nothing meanwhile and they came back to the same spot. Walking, gliding over
the south-east woods and `MEADOW.gust()` ran. Every picture was looked at; no floating trunks, no trees in the water or
through the tower, no rows of identical trees were seen.

## What is rough
- The blight's rim: the thorny trees are mixed in with oaks and firs and read less strongly than a solid thorny wood
  would. Raising the 55% share is a one-number change.
- Near the blight the Coven firs turn quite purple under the curse colours.
- Birch clumps show some dark twigs inside the hanging shoots up close. The thorny tree's twig sprays are sparse.
- Picture memory and draw calls both went up.

## What could not be checked here
Motion and frame rates (no graphics card: about one frame a second). The sway and the gust were only seen as stills.
Touch was not tried. Floating trunks on steep slopes were not checked tree by tree.

## Changed and new files (stage 2)
- `world/source/` (each change marked "Experiment (step 4)"): `meadow_trees.js` (new), `meadow_place.js`,
  `meadow_patches.mjs`, `meadow_look.js`, `meadow_play.js`; `world/test-meadow.html` rebuilt.
- `trees/models/meadow_{oak,fir,birch,thorn}.json` with their numbers files.
- `trees/source/`: `meadow_kinds.py`, `meadow_measure.py`, `meadow_shots.py`, `meadow_play_check.py`,
  `make_meadow_sheet.py`; `README.md` updated.

## The coordinator's check of stage 2 (Dec 8, 2026)

- Looked at the sheet and at `after_6_birch_stand` and `after_4_glide_above` at full size. The woods now read as real
  trees with Coven's leaves, in dusk green; the white birch trunks stand out well. From above, one tree close to the
  camera looks flat, like a sheet lying on its side; the rest read as full crowns.
- Opened the rebuilt page in a phone-shaped window on the Phone setting: no page errors, no requests to the internet;
  the same six buttons as before.
- Coven of the Moon Faire, Eleven Altars and `arena/` have no changed files.
- Not re-measured: the triangle table, draw calls, memory and the play checks. Those are the helper's results.
