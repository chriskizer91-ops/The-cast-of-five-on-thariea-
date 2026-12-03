# Kore, the jester witch: plan for the third model (v3)

December 3, 2026. This is a plan and a set of small tests. It is not the finished model.
Everything here is a proposal until Chris says yes.

## The short version (for Chris)

**Why the first two looked wrong**
- **v1** wrapped the three drawings around one lump carved from their outlines. From the front it is the painting.
  Turn it a little and it is a box with a picture stuck on, because a lump cut from three outlines has no layers,
  no undersides and no real pleats.
- **v2** had real parts, but it guessed the cloth instead of reading it: twenty small spiky points on every cape
  where the art has a few wide ones, a short stiff hood, and plain game lighting that turned the colour dull. Measured:
  the art runs from very dark to hot orange (a range of 158); v2 only covered 96.

**What made your older models good**
- Moon Faire and Eleven Altars: every piece of clothing is its own real piece, layered, built from measurements,
  with the pattern painted on from pictures.
- Pip's creatures: the colours come straight from the art, and each one was checked against the art.

**The method for v3: build it like Moon Faire, paint it like the painting**
1. Build every part as its own faceted piece, sized from the three drawings: horns, cap, band, pleated hood, five
   cape tiers, and so on.
2. Paint each facet one flat tone. Then spread those tones so the model has the same share of dark, middle and
   hot colour as the art. The colours themselves are read off the art. This is what makes it glow.
3. Lift the gold vines, stars and leaf sprays from your pictures and stamp them where the art has them.
4. Make a very detailed copy (about 250,000 triangles), and bake its look onto the game copy (about 50,000).
5. Check against the art with numbers, not only by eye.

**What I tested** (about 3,300 triangles, hood and back of the cape only, one rough pass)

![Hood, front and side, beside the art](plan-v3/01-hood.jpg)

![Back of the cape beside the art](plan-v3/02-cape-back.jpg)

![Turned to angles the art does not show](plan-v3/03-turned.jpg)

| Check | Result |
|---|---|
| Outline overlap with the art, hood | front 89%, side 90%, back 89% (v2 whole figure: 82%, 80%, 82%) |
| Outline overlap, cape from the back | 91% |
| Share of dark colour (art 20%) | 18% (before the colour step: 7%) |
| Share of hot orange and gold (art 15%) | 20% |
| Detailed tier baked onto game tier | 8,640 triangles onto 288; the two pictures differ by 0.6% |

**What is still off in the test, honestly**
- The hood's front is darker than the art's. The colour step was done once for all cloth; it needs doing part by part.
- The leaf sprays lifted from the sheet are blobby, because the sheet is small (the whole figure is 837 pixels tall).
  They need tracing clean.
- The face is a few flat shapes. The bells are too bumpy.
- The front of the cape, arms, hands, legs, boots, belt, brooch and hip bells are not built yet. The dark block
  under the cape is a stand-in.

**How sure I am**
- That it reads as the painting at phone size, from any angle: about 8 in 10.
- That the shapes and outline reach 92% or better: high. The test got 89 to 91% fitted by hand, with no fitting tool yet.
- That the glow matches: high. It is measured, not judged.
- The face and the hands are the parts I am least sure of. Nothing here tested them.
- It will not match the painting facet for facet, and nothing can: the three drawings do not agree with each other
  (see "When the drawings disagree").

**How long**: two to three long helper sessions for Kore. Then about one session each for the other four, plus half
a session each for the three animal faces.

---

## 1. Why v1 and v2 failed

### v1 (`tools/kore-bake/`, 5,144 triangles)
| Cause | Evidence |
|---|---|
| The hood, hands and boots were carved from the front and side outlines. A shape cut that way is the biggest lump that fits the outlines. It cannot have an underside, an overlap or a hollow. | `tools/kore-bake/sculpt.py`, first lines: "rounded visual hulls carved row by row". In `docs/kore/Kore_phone.png` the hood is a box and the tiers are slabs. |
| The colour is the drawing itself, thrown onto the lump from three sides. Where the lump's surface is not where the painter imagined it, the picture slides: hems smear across edges. | `docs/kore/Kore_cmp.png`: outline match 91 to 94%, the best of any attempt, and it still looks wrong when turned. |
| Between the three angles, two different drawings are blended. They were painted separately and do not line up. | Same picture, cape edges at the sides. |
| The face was never built, so the hood is a black hole. | `docs/kore/Kore_cmp.png`, front. |
| The sheet is small. One pixel is about 2 mm of costume, so anything seen close is blurred. | The sheet is 1774 x 887; the figure is 837 pixels tall. |

The lesson: **a high outline score proves nothing by itself.** v1 scored 94% and was rejected.

Why the same tools worked for Pip's creatures: they are round, solid shapes with nothing hanging over anything, and
their sheets have five angles, not three (`Pip-the-cartographer-/models/bramble/bramble_cmp.png`). Kore is the
opposite: thin layered cloth, deep overhangs, three angles.

### v2 (`tools/kore-model/`, 47,200 triangles)
| What Chris saw | Cause | Evidence |
|---|---|---|
| Cape is rows of small spiky saw-teeth | Each tier was given 16 to 20 fine pleats, and every pleat got its own point 13 to 34 pixels long. | `tools/kore-model/kore.js` lines 138 to 142: `k2: 16` / `k2: 20`, `pz: 13` to `pz: 34`. The art has one flat panel at the centre back, knife pleats 30 to 40 pixels wide beside it, and wide points only at the centre back, the sides and the front corners. |
| Hood drape short and stiff | Built as a straight skirt from a level band. In the art the band peaks at the forehead and the drape is a bell: 104 pixels long at the front, 70 at the sides, 100 at the back, and it flares. | `docs/kore/v2/Kore_close.png` beside the portrait. |
| Face is a black hole | No lower face was built; a dark ball stands in. | Same picture. |
| Dull colours, weak facet contrast | The facets were lit by the game's lamps, which only make a colour lighter or darker. The painter also changes the colour: shadows go to deep plum, lights go to pink, edges and hems go to orange. And the flat base colours were averages, which are always greyer than the paint. | Measured on v2's own render and the art: darkest-to-lightest range 96 against 158; three-quarter point 85 against 110; hot orange share 9% against 16%. |
| Thin legs and boots, outline about 80% | Sizes were typed in by hand from a few measurements, with no step that pulls each part onto its outline. | `tools/kore-model/out/g_iou.json`: 0.823, 0.801, 0.820. |

## 2. What made the liked models good

### Moon Faire's four witches (`coven-of-the-moon-faire/game/witches/`)
I rendered the jester: `plan-v3/07-moon-faire-jester.jpg`.

![Moon Faire's jester](plan-v3/07-moon-faire-jester.jpg)

- **Built by code, part by part.** `kore/jester_kit.js` is one long builder: a skeleton first, then every garment as its
  own surface with its own measurements. Nothing is carved from an outline.
- **Full detail first, lighter copies after.** At full detail she is about 710,000 triangles. `kore/lod.js` then thins
  each part by a set share (face to 10%, cloth to a quarter) with a tool that only removes points and never moves one,
  so the paint and the rig stay exactly right. The "lightest" jester is about 30,000; the board records 49,999 for a
  later witch.
- **Painted from pictures.** `jester_tex.js` is 1.5 MB of pictures (face, cloth prints) laid onto the parts. Small parts
  share three plain colours.
- **Cloth is layers of separate sheets** that hang and overlap. That is the main reason it looks rich.
- **What does not carry over:** her look is lifelike, with shine and soft shading. The new art is flat and faceted.
  We take how she was built, not how she was shaded.

### Eleven Altars' Io and Kore (`Io-and-kore-lighting-the-alters-/game/src/`)
Renders: `docs/reference/eleven-altars-*.jpg`.
- **One kit of shapes** (`wkit.js`): surfaces drawn from numbers, and a cloth kit with folds and hems.
- **Every surface knows its own place in the paint sheet**, so pattern is painted flat and lands in the right place.
- **Detailed and game models come from the same code**, with one "how fine" setting (`bake.js`, `LOD.k`). Because
  both share the same paint sheet layout, baking is just drawing the detailed one into the game one's sheet. No guessing
  which point matches which.
- Hems, trims and embroidery are painted with rules ("a gold line 2 mm from every hem"), so they are crisp at any size.

### Pip's creatures (`Pip-the-cartographer-/tools/pip-bake/`, `tools/BRIEF.md`)
- **Colours come from the art**, never from words.
- **Every model is proved** with a side-by-side sheet and an outline number (77 to 98%).
- **One command rebuilds everything** (`run_all.sh`).
- Works for solid, round creatures with five drawn angles. Not for layered cloth with three.

### What v3 takes from each
| From | v3 keeps |
|---|---|
| Moon Faire | Real separate parts on a skeleton; cloth as layered sheets; a detailed model thinned to a game model |
| Eleven Altars | One shape kit; detailed and game model from the same code; baking through the shared paint sheet |
| Pip | Colour read from the art; proof sheets and numbers; one command |
| New in v3 | Facets are real flat faces sized like the art's; tone is painted in and spread to match the art; motifs are lifted from the art |

## 3. The method, step by step

The test code is in `docs/kore/plan-v3/experiment/` (`sh run_all.sh` redoes every picture). The final build should
start from it: `soup.js` is the shape kit, `kore_x.js` is the hood and tiers, `page.html` holds the painting rules,
the colour step and the bake.

### Step 0. Measure the sheet
- Work in the sheet's own pixels. From `mask.py`: soles at row 856, figure 837 pixels tall; centre column 363 (front),
  1391.5 (back); the side view's middle is column 860.
- So: `x = column - 363`, `y = 856 - row`, `z = 860 - column` (side view). Her left is +x, front is +z.
- For each part, write down the landmark points from each view in one file (`measure.json`): hem corners, band line,
  horn centre line and width, cuff, boot top. The test's numbers for the hood and five tiers are in `kore_x.js`.

**When the drawings disagree.** They were painted separately and they do. Two found so far:
- the band at the back of the head is at row 139 in the back view and row 178 in the side view;
- the hood's hem at the sides is at row 227 in the front view and row 250 in the back view.

The rule: **the front view decides what faces front, the back view decides what faces back, and the side view only
decides depth.** Blend smoothly in between. Write each disagreement in the report so Chris can overrule it.

A third one is Chris's to settle: the band has stitched crosses on the sheet and a leaf vine in the portrait. The
plan follows the sheet unless he says otherwise.

### Step 1. Build every part as its own piece
Three kinds of shape cover the whole costume:

| Shape | Used for | How it is made |
|---|---|---|
| **Faceted tube** (`loft` in `soup.js`) | horns, bells, arms, legs, boots, fingers, cap | Rings of corners along a curved centre line. Every other ring is turned half a step, so the skin is triangles, as on the art's horns. |
| **Pleated sheet** (`fan`) | hood drape, five cape tiers, skirts, sleeves | Hung between a top line and a hem line. A list of creases, each a ridge or a valley. The hem line carries the points. |
| **Hand-placed facets** | lower face, brooch gem, buckle | A short list of corner points. |

Rules for the pleated sheets, read off the art:
- **Knife pleats, not zigzags.** A wide face (74% of the pleat) then a short return (26%). Depth 8 to 10 pixels at the
  hem, about a third of that at the top, so pleats open as they fall.
- **Pleat width at the hem:** 18 to 22 pixels on the hood drape, 30 to 40 on the cape tiers.
- **A flat panel at the centre** of the hood's front and of each tier's back.
- **Few points.** A hem is straight between its corners. Points only where the art has them: centre back, the two
  sides, the front corners. The small steps along the art's hems come from the pleats themselves.
- **Straight or slightly hollow from top to hem**, never bulging. Bulging tiers were the first mistake in the test.
- **The hood drape is a bell.** Its top edge is the band: a peak at the forehead (y 778), level round the sides and
  back (y 706). Its hem is higher at the front (y 674), lower at the back (y 606), and wider than the top.

Then **fit each part to its outline**, one part at a time:
1. Draw the part alone from the front, side and back.
2. Compare with the art's outline for that part.
3. Let a small solver nudge the part's own numbers (at most ten per part) until the overlap stops improving.
   v2 skipped this. The test did it by hand and reached 89 to 91%.

Parts and a rough share of the 50,000 triangles:

| Part | Triangles |
|---|---|
| Horns, cap, band, two horn bells | 4,500 |
| Hood drape and its lining, inner hood | 5,500 |
| Lower face, neck | 1,500 |
| Collar, lapels, brooch | 2,000 |
| Five cape tiers with linings | 20,000 |
| Tunic, belt, buckle, chain, two hip bells | 4,000 |
| Under-skirts | 4,500 |
| Sleeves, cuffs, hands | 4,500 |
| Legs, boots | 3,500 |

The art's own facets need only about 8,000 triangles. The rest is spent on things that make it hold up close:
linings as real inner faces, hems with a folded lip, each long pleat face cut into four or five rows so it can bend,
and real studs, buckle and chain links.

### Step 2. Make it faceted the way the art is
- **Every face is flat.** No smoothing anywhere. Corners are not shared between faces.
- **Facet size from the art:** horn facets 25 to 40 pixels on a side (9 corners round, 9 rings along). Inside every
  cloth face the painter put small triangles about 17 pixels across; those are paint, not shape.
- **Calm faces.** Each pleat face gets one tone. Giving every triangle its own random tone made the cloth look
  shattered (second mistake in the test). The small triangles vary only a little.

### Step 3. Paint the tone: this is the glow
**Do not project the sheet onto the model.** That was v1. The sheet is too small, its three drawings disagree, and
the light is painted into it.

Paint in three passes instead. All of it is in `page.html`.

**Pass 1, one tone per facet** (`tone()` in `kore_x.js`). Two numbers per facet: how light, and how warm.
- Faces that look up are lighter. Faces that look down are warmer (the art puts orange under the horns and on linings).
- A pleat's wide face is light; its return is dark.
- A little chance per pleat face.

**Pass 2, per pixel:**
- the small painted triangles;
- a thin light line along every ridge;
- a deep shadow on each tier just under the tier above (in the final build this comes from the real shadow test v2
  already has, not from a rule);
- a warm band along every hem, then a thin gold trim at the edge.

**Pass 3, the grade.** This is the step v2 did not have.
1. From the art, take all the pixels of one material and sort them dark to light. That sorted strip is the material's
   colour ramp (`ramps.py`; picture below). In each band keep the more saturated half, so the colours do not go grey.
2. On the model, sort every pixel's tone the same way, seen from the sheet's three angles.
3. The darkest tenth of the model gets the darkest tenth of the art's colours, and so on up.

So the model ends up with the art's own colours in the art's own proportions, whatever the first two passes did.
The passes only have to get the order right: which face is lighter than which.

Cloth has two ramps, plum-to-pink and brown-to-orange, and the warmest quarter of the cloth takes the orange one,
because a quarter of the art's cloth is orange (measured: 25%).

![Before and after the grade](plan-v3/04-grade.jpg)

**Do the grade part by part** (drape, each tier, horns, boots). The test did all cloth at once and the hood front
came out too dark.

**In the game the tone is in the picture, not from the lamps.** The model is drawn with its baked colours. A room's
lamps may tint it gently (a proposal: up to a fifth) but must never be what makes the facets.

### Step 4. The gold: lift it, do not draw it
![Colours and motifs lifted from the art](plan-v3/06-from-the-art.jpg)

- **Vine and star:** lifted from the portrait, where it is painted large (`vine.py`). Stamped along every hem at a set
  distance, sized from the sheet.
- **Leaf sprays** on the centre back panels: lifted from the back view (`gold.py`). Because each panel's corners were
  fitted to the art in step 1, the spray lands in the right place.
- **Band stitches, tunic buttons, cuff studs:** the same way.
- **Clean each stamp before use:** trace its outline, smooth it, redraw it four times larger. Straight off the sheet
  they are blobby.
- **Place by rule, check by overlay:** lay the art over the render at half strength and look at every hem.
- Never draw a motif from memory. v2's sprigs were drawn by rule and came out as fern-like combs, not the art's leaves.

### Step 5. The detailed model and the bake to 50,000
- The detailed model is the **same code with detail turned on** (`sub` in `fan`): every face cut into triangles 3.5 to
  5 pixels across, each tipped a hair; a narrow bevel along every ridge; folded hem lips; raised trim; rounder studs.
  About 250,000 triangles.
- The game model is the same code with detail off, about 50,000.
- **Bake:** both lay their paint out the same way (each pleated sheet is its own rectangle; along the hem one way, top
  to hem the other). So the bake is: draw the detailed model, fully painted and graded, into the game model's sheet.
  No matching by distance, nothing can smear.
- One picture, 4096 x 4096, halved for the phone. At least 3 picture dots per sheet pixel on the hood and face, 2 on the cape.
- Also bake the bump map as v2 did. It only matters if a room's lamp is allowed to tint.

![One tier, detailed and baked](plan-v3/05-bake.jpg)

Tested on tier C: 8,640 triangles baked onto 288. The two renders differ by 1.6 parts in 255.

### Step 6. The rig
- **A-pose as drawn.** One skeleton, about 26 bones: hips, spine, chest, neck, head; each horn (2), each horn bell;
  hood drape (front, left, right, back); shoulder, upper arm, forearm, hand each side; thigh, shin, foot each side;
  four sway bones for the cape (front left, front right, left side and back, right side and back); hip bells.
- **Each part says which bone it follows when it is built**, as in Moon Faire and v2. Hard parts follow one bone.
- **Cloth follows two:** the top row of a sheet follows the body; the hem row follows a sway bone; rows between blend.
  That is why each pleat face is cut into rows.
- The tier over the arms also follows the upper arms, so lifting an arm lifts that side of the cape.
- Sway bones swing on a soft spring in the game. Bells swing from their own bones.
- Moves the fights need: idle, walk, run, attack, cast, hurt, down, victory.

### Step 7. Checking against the art
Outline overlap stays, but v1 showed it is not enough. Add:

| Check | How | Pass mark (proposed) |
|---|---|---|
| Outline, whole figure, three views | as before | 92% |
| Outline, each part alone | same, one part drawn | 88% |
| Lines inside the outline | distance between the art's hem and band lines and the model's | under 4 pixels on average |
| Share of dark, and of hot orange and gold | `tonecheck.py` | within 3 points of the art, per part |
| Dark-to-light range | same | within 10 of the art |
| Squint test | shrink both to 48 pixels wide, compare colour | lower than the last version |
| Facet size | count edges crossed along lines through the art and the model | within a fifth |
| Turned views | eight angles and one from above: no holes, no see-through, no flicker | all clean |
| Phone size | the model at game size beside Kore in `party-lineup.png` | Chris's eye |
| Weight | triangle count; five on screen | 45,000 to 52,000 |

Then a viewer page and screenshots, before it goes into the game.

## 4. The experiments

All in `docs/kore/plan-v3/experiment/`. One command: `sh run_all.sh`.

| Test | What it proves | Picture | Numbers |
|---|---|---|---|
| Hood from real parts | The bell-shaped drape, peaked band and faceted horns can be built from measurements and land on the outline | `01-hood.jpg` | 89%, 90%, 89% |
| Five cape tiers | Big calm panels, wide points, knife pleats | `02-cape-back.jpg` | 91% |
| Turned views | It is a real object, not a picture on a lump | `03-turned.jpg` | |
| The grade | The glow can be measured and matched | `04-grade.jpg` | dark 7% to 18% (art 20%); range 105 to 163 (art 146) |
| The bake | Detail carries onto a model 30 times lighter | `05-bake.jpg` | 1.6 in 255 |
| Lifting from the art | Ramps, vine, star and sprays come out of the pictures | `06-from-the-art.jpg` | |

What the tests did not cover: the fitting solver, the face, hands, boots, the front of the cape, the rig, the real
shadow test, the cleaned-up motifs, and the full 250,000 to 50,000 bake.

## 5. Pip, Io, Europa and Callisto with the same method

The kit, the grade, the bake and the checks are shared. Each character needs its measurements, its ramps, its stamps,
and these new pieces:

| Character | Mostly reuses | New pieces | Hardest part |
|---|---|---|---|
| **Io** | Pleated sheets (tiered skirt, cape), faceted tubes | Wide-brimmed hat; long curls (faceted tubes along spirals); satchel | The curls. Her face is mostly under the brim, like Kore's. |
| **Pip** | Tubes (limbs, tail, boots), sheets (tunic, cloak) | A fox head with open eyes; ears; fur tufts as flat spikes; sword | The face. |
| **Europa** (fox form) | Sheets (patchwork skirt), tubes (tail) | Fox head; big curls; patchwork squares, each lifted from the art | The face, and the patchwork. |
| **Callisto** (hare form) | Tubes (limbs, ears), a few sheets | Hare head; bodice lacing; bow | The face. Her outfit is the simplest. |

- Three of them show a full face with eyes. That is a job the Kore build never does. Plan: build each head from
  hand-placed facets fitted to the front and side views, and lift the eyes and mouth from the portrait as stamps.
  Test it on Pip's head before promising it.
- Europa and Callisto each have a witch sheet and an animal sheet. Which one is the party model is Chris's call.
- Rough time once Kore is done: one session each, plus half a session for each of the three animal faces.

## 6. Order of work for the builder

1. Copy `plan-v3/experiment/` to `tools/kore-v3/`. Keep one command.
2. `measure.json` for every part. List every place the drawings disagree.
3. The fitting solver. Refit the hood and tiers; then build and fit the rest. Stop when every part passes its outline mark.
4. The face and hands. Show Chris a close-up early, before anything else is polished.
5. Paint: pass 1 and 2, real shadow test, then the grade part by part. Run `tonecheck.py` per part.
6. Motifs: lift, clean, place, overlay check.
7. Detailed model, bake, game model. Rig. Export.
8. Proof sheets, the table from step 7, a viewer page. Then Chris looks.

## 7. Proven, and not proven

**Proven by a test here**
- Real faceted parts built from measurements land on the art's outline: 89 to 91% on the first hand fit.
- The bell-shaped hood, the peaked band, and tiers with a flat centre panel and a few wide points can all be built
  with two shapes (faceted tube, pleated sheet).
- The model keeps its look from angles the art does not show.
- The grade gives the model the art's share of dark, middle and hot colour.
- A vine and star can be lifted from the portrait and stamped along a hem.
- A detailed tier bakes onto a game tier 30 times lighter with almost no visible change.

**Guesses, not tested**
- That a solver will lift the outline from about 90% to 92% or more.
- That the lower face and the hands will look right built from hand-placed facets.
- That traced motifs will come out clean enough from so small a sheet.
- The triangle shares in step 1 and the pass marks in step 7.
- That 26 bones and two-bone cloth are enough for the cape to move well.
- Everything in section 5 about the other four characters. No test was run on any of them.
- The time estimates.

**What I would have checked next, in this order**
1. The grade done part by part, to fix the dark hood front.
2. The lower face and one hand, close up, beside the portrait.
3. The front of the cape, fitted to the front view (the opening, the lapels, the brooch).
4. The fitting solver on the hood, to see how far above 90% it gets.
5. One leaf spray traced clean and laid on its panel.
6. The whole model at 250,000 baked to 50,000, to see the real triangle count and picture size.
7. The model at phone size beside Kore in the party picture.
8. One cape tier on two bones, bent, to see whether the pleats hold.
