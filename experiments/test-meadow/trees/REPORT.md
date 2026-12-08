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
