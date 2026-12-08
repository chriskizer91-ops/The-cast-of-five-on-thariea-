# The test meadow: Kore's fabric, worked out a cheaper way (Dec 8, 2026)

(Written by the helper that built it: Fable 5.2, high effort. A test, not a decision. Coven of the Moon Faire, Eleven
Altars and `trees/` were only read: no changed files in any of them.)

**Christopher's ask, Dec 8, his words:** "Do you think we could get a fable 5.2 set to effort high sub agent to redo her
fabric so that it looks better or at least as good but renders with less like complexity"

## The short answer

- **Her cloth's thinking went from about 36 ms a frame to about 2.7 ms** on this machine (1.5 ms at 60 frames a second,
  3 ms in a fight). The target was 4 ms or less.
- **It no longer costs more when frames are slow.** One cloth step a frame at 60 frames a second, two at anything slower,
  never more.
- **Her outfit is not changed.** Same pieces, shapes, layers, colours, pictures and triangles (724,722 for Kore, old and
  new). Only how the fabric is worked out changed.
- **At rest she looks the same.** In motion the stills are close, with a few honest differences listed below. The old
  spin is still a little the prettier.
- **The old cloth is still there:** add `?korecloth=old` to the page address, or in the test panel: Kore's cloth
  New / Old / Frozen. New is the default in both pages.
- **How it MOVES could not be judged here.** This machine has no graphics card and draws about one frame a second. Only
  stills and thinking time were judged. The motion is for the Pixel and the laptop to show.
- **One real risk to check first on the phone:** the new way asks the graphics chip to place the fine fabric. Here that was
  only ever done by software. It uses a standard feature every recent phone has, but the first look on the Pixel is the
  real test. If her cloth looks wrong or is missing, add `?korecloth=old` and tell Claude.

## Look at these first

- `cloth-sheet.jpg`: one tall picture for the phone (1080 x 7756). OLD next to NEW, 14 pairs, then the numbers.
- `test-meadow.html` and `../arena/arena.html`: both rebuilt in place with the new cloth.
- `screenshots/cloth/` (33 pictures): each picture on its own, plus the panel's new switch and Kore in the real meadow
  with each cloth.

## Where the 36 ms went (measured inside the old cloth)

Her cloth is 14 sheets: the skirt, the overskirt, four tiers, two shoulder kerchiefs, the shawl tier, the great veil, the
top tier, the two front falls, and the front swag Christopher had taken away on November 11.

- **15,268 points**, about 2 cm apart, joined by about 90,000 threads.
- They moved in steps of 1/120 of a second: 2 steps a frame at 60 frames a second, 4 at 30, and 5 (the most) at 24 or
  slower. So a slow frame did more work, which made the next frame slower still.
- **One step cost 6.6 ms:** 4.4 ms pulling every thread three times, and 2.2 ms moving every point and pushing it out of
  her body (21 rounded shapes on her bones). Five steps: 33 ms.
- **Then 126,760 points of fine fabric** were placed one by one, with their shading: 3.5 ms. All of them (3 MB of
  numbers) were also sent to the graphics chip again, every frame.
- Finding where her bones put each sheet: 0.3 ms.
- **Total: about 37 ms** for a 5-step frame. That agrees with the panel's 36.5.
- The swag that was taken away in November is not drawn, but it was still being worked out: 1.3 ms a frame for nothing.

| Sheet | Points | ms a frame (5 steps) |
|---|---:|---:|
| The great veil | 3,796 | 8.7 |
| The shawl tier under it | 1,960 | 6.7 |
| The top tier | 1,710 | 3.8 |
| The skirt | 1,512 | 3.4 |
| The four tiers | 3,294 | 7.1 |
| The two front falls | 1,080 | 3.2 |
| The overskirt | 848 | 1.9 |
| The two kerchiefs | 408 | 0.8 |
| The hidden swag | 660 | 1.3 |

## What I changed, and why

The method: **work out a coarse cloth, and let the graphics chip place the fine fabric on it.** His phone test showed the
chip has room to spare and the thinking does not, so the work was moved to where the room is.

1. **A coarse net for each sheet:** 2,970 points instead of 15,268. On the skirt, the overskirt, the tiers, the
   kerchiefs and the falls one new point stands for nine old ones. On the three veils worn over everything (the great
   veil, the shawl tier, the top tier) one stands for four, because they are caught at her wrists and they are what a
   spin shows (see "What looks different"). Each net has the same pattern of threads, the same holds (along the top, at
   her wrists), the same weight, wind and flutter, and is pushed out of the same body shapes.
2. **The fine fabric goes to the chip once, when she is made.** Each fine point remembers where it sat on its sheet's
   smooth surface when the old cloth laid the sheet out: how far along, across and off the surface. Every frame the chip
   puts each point back there, reading the coarse points from a tiny picture (48 KB a frame instead of 3 MB). So at rest
   every fold, pleat and hem point is where the old cloth laid it. In motion the folds ride on the coarse surface.
3. **One or two steps a frame, never more.** Each step covers the time that passed. For a point with nothing touching
   it, a step lands exactly where the old cloth's small steps would have left it. So it sags the same, and swings, flares
   and settles at the same pace, at any frame rate.
4. **The threads give a little.** The old cloth stretched a lot in a spin (the great veil went from 1.60 m to 2.14 m
   long), and that stretch is much of why her spin looks so full. The coarse net was too firm at first and her spin
   looked tame. I matched the give to the old stretch: the new veil goes from 1.59 m to 2.1 m.
5. **The hidden swag is no longer worked out.**
6. **A real teleport is cheap now.** Laying the cloth afresh cost 677 ms in that one frame. It costs 13 ms now. The 3 m
   rule is unchanged.
7. **The old cloth is kept whole** in the same file, for `?korecloth=old`, the panel's Old, and Coven's lighter levels
   (which have their own coarser sheets and are exactly as they were).

## The numbers (this machine's milliseconds; old -> new)

Thinking time in one frame, nothing drawn, frames stepped by hand, measured the way `panel_thinking.py` does it
(`source/tests/cloth_thinking.py`; the fight row is `arena/source/tests/cloth_fight.py`, the Rotwarden fight with moves
playing, Curtain Call included).

**Kore's cloth alone**

| | 60 a second | 30 | 15 | 10 |
|---|---:|---:|---:|---:|
| Standing | 19.9 -> 1.6 | 34.4 -> 2.8 | 38.0 -> 2.6 | 34.8 -> 2.6 |
| Walking | 16.6 -> 1.4 | 29.0 -> 2.8 | 36.5 -> 2.7 | 38.1 -> 2.7 |
| Running | 16.9 -> 1.5 | 29.0 -> 2.7 | 35.2 -> 2.7 | 34.9 -> 2.7 |
| Gliding | 16.9 -> 1.4 | 33.3 -> 2.6 | 36.0 -> 2.7 | 38.4 -> 2.8 |
| In a fight | 16.9 -> 1.7 | 29.8 -> 3.0 | 36.1 -> 3.1 | 36.2 -> 3.1 |

**The whole page (everything but drawing)**

| | 60 a second | 30 | 15 | 10 |
|---|---:|---:|---:|---:|
| Standing | 25.1 -> 4.4 | 39.4 -> 6.3 | 43.2 -> 6.6 | 39.6 -> 6.4 |
| Walking | 20.3 -> 4.1 | 33.6 -> 6.8 | 41.8 -> 6.7 | 43.6 -> 6.8 |
| Running | 20.9 -> 4.2 | 34.0 -> 6.3 | 40.5 -> 6.5 | 39.8 -> 6.5 |
| Gliding | 21.1 -> 3.9 | 38.9 -> 6.0 | 41.3 -> 6.8 | 43.5 -> 7.0 |
| In a fight | 23.0 -> 7.6 | 36.5 -> 9.6 | 44.2 -> 11.1 | 44.7 -> 11.5 |

(Numbers wobble by 1 to 3 ms from run to run. The first old reading, standing at 60, includes the browser warming up.)

- **Triangles drawn: the same.** Kore alone 724,722 old and new. The meadow view 1,615,890 old and new. A fight 1,337,026
  old and new.
- **Page sizes:** meadow 20,816,842 -> 20,865,612 bytes. Arena 8,031,480 -> 8,055,003 bytes. All of it code.
- **Her face veil** is untouched: 1.5 ms here, as before.
- **Standing still, frame to frame** (a check for jitter): on average a cloth point moves 0.2 to 0.4 mm with the new
  cloth and 0.1 to 0.4 mm with the old. The single worst point moves 2 to 8 mm (new) and 1 to 5 mm (old). That is her
  breathing and the flutter, not jitter, but the worst point is a little busier in the new one.

## Against Christopher's Pixel table (`pixel-results/2026-12-08-1405-pixel-7a.txt`)

- His phone, as it was: 56.2 ms of thinking a frame, 50.7 of them Kore's cloth, 16.3 frames a second.
- His "Kore's cloth frozen" row: 4.5 ms of thinking, 58.4 frames a second, at the same 1.71 million triangles.
- The Pixel took about 1.4 times as long as this machine for the old cloth. If that holds, the new cloth is about
  **4 ms on the phone**, and the whole page thinks in about 9 ms where it took 56.
- So the meadow should run near his "cloth frozen" row: close to 60 frames a second standing and gliding, with her cloth
  moving. A fight thinks in 10 to 12 ms here, so about 13 to 16 ms on the phone, where it was dropping to 10 to 12 frames
  a second. **These are forecasts. Only his test says.**

**What to run on the phone (three steps):**
1. Open `test-meadow.html` on the Phone setting. Walk somewhere typical and stop.
2. Tap the small numbers in the top left, then "Run the test". Put the phone down for about two and a half minutes.
3. Tap "Copy results" and paste it to Claude.

The test has one new row, standing and gliding: **"Kore's cloth the OLD way"**. So one run shows new ("As it is"), old
and frozen side by side on the phone itself. It makes her old cloth ready before the clock starts (a second or two).

## What looks different (I looked at every pair)

**The same, to my eye:** standing from the front, side and behind; the top of a jump; gliding from behind and from the
side; Talk; Curtain Call.

**Close, with small differences:**
- **Mid-walk, the sudden stop, the sharp turn, the landing:** the same kind of swing and the same size of swing. The
  folds fall a little differently, as two throws of the same cloth would.
- **Her spin:** it flares as wide as before (the veil stretches to 2.1 m in both). But in the old one the wine tier lifts
  as its own clean ring with its gold hem showing, and the skirt of the bell is rounder. In the new one the layers swirl
  a little more together. **The old spin is the prettier still.**
- **Small wrinkles:** the old cloth made its own little crumples as it moved. The new one carries only the folds that
  were laid into it, so it is smoother. Up close it may read as a little less alive.

**What I fixed after looking:**
- **Her wrists.** My first version used the coarser net for every sheet (1.7 ms). The veil then rode past her wrists and
  covered her hands in the glide, and in Talk its corner hung by her raised hand as a pointed flap. The old veil is
  gathered tight at each wrist. Giving the three veils the finer net fixed it, for about 1 ms more. The pictures in the
  sheet are of this final version.
- **Her spin.** The first version's spin was tame (see "the threads give a little").

**Where the new one is better:**
- **In the glide** the old cloth shows small dark tears where it folded on itself. The new one is clean.
- **After a sudden stop** the old front falls got caught on her shoulders and stayed there, 23 cm from where they belong.
  The new ones swing and come back.
- **At rest, by numbers:** the new fabric sits on average 1.1 to 2.2 cm from where it was laid out; the old 1.0 to 2.2 cm.
  Sheet by sheet the two are within 3 mm of each other.

**Not measured:** layers passing through each other or through her legs. In the stills I saw no more of it than in the
old ones. I did not count it.

## Everything that hangs on her cloth

- **The flying pose and its wind:** works. Pictures in the sheet.
- **A real teleport:** the cloth is laid afresh, for 13 ms.
- **Facing the foe when she casts** (the kore-casts checks, on the final arena page, full witches, new cloth): hips 4
  degrees or less off the foe, chest 16 or less, head 15 or less, for all five casts. The same as that report.
- **"Fits whole"** for her five casts on both shapes (412 x 892 and 1280 x 720): 10 of 10 yes, 0 page errors.
- **Her face veil:** untouched and still over her face.
- **Taking the veil in two fingers** (Royal Reversal): still takes hold (3 coarse points now, 9 fine ones before).
- **The panel:** the "Kore's cloth" stopwatch works. The switch is now New / Old / Frozen. Tapped with a thumb on a
  phone-shaped screen, six taps: she wore the right cloth after each, 0 page errors.
- **A fight started from the meadow** uses the same cloth as the panel says.

## What was played, on the final pages

| Check | Result |
|---|---|
| Meadow: standing, walking, running, gliding, new and old | 0 page errors |
| Meadow: cure a deer (`joined_play.py cure`) | 6 of 6, 0 errors. I ran it three times in all (once on the final page, twice on the version before the wrist fix). **In one of the three the deer never noticed her**, so 3 of 6 checks could not happen (0 errors). On the page as it was before my work: 6 of 6, run once. I believe it is chance in the deer's own noticing, which I did not touch, but three runs do not prove it. |
| Meadow: a fight opened, won and closed (`joined_play.py win`) | 5 of 5, 0 errors, back at the same spot |
| Arena: two Glowcaps to the end card (the arena's own test, real time) | won, 3 of 3 checks, 0 page errors |
| Arena: the Rotwarden to the end, played by Coven's expert player, clock stepped by hand (`cloth_expert.py`) | won after 151 seconds of fight, 0 page errors |
| Arena: the Rotwarden again, Kore's five casts chosen in turn, clock stepped by hand | won, 0 page errors |
| Arena: the mixed group to the end, clock stepped by hand | won, 0 page errors |
| Arena: the Rotwarden with the arena's own real-time test | **did not finish here**: I stopped it after 8 minutes, and again after 9 and a half (both on the version before the wrist fix). No error showed while it ran; it is a long fight on a machine that draws one frame a second, which is why I played it with the stepped clock instead. |

## Calls I made that Christopher can overrule

1. **How coarse the nets are:** one new point for every 3 by 3 old ones, and for every 2 by 2 on the three veils. That
   costs 2.7 of the 4 ms. The coarser net everywhere costs 1.7 ms but brings back the wrist flap (one number,
   `CLOTH_CK_VEIL`). The finer net everywhere is about 3.5 ms and I did not tune it.
2. **How much the threads give:** matched to the old cloth's stretch in her spin. Firmer is tidier but tamer.
3. **At most two steps a frame.**
4. **The cloth keeps her model's own clock,** which never counts a frame as longer than 1/20 of a second (so on a very
   slow frame her cloth, like her moves, runs a little slow). That is as before.
5. **The hidden swag is not worked out.** If it is ever shown again it starts being worked out by itself.
6. **Coven's lighter levels are left alone.**
7. **The coarse points stand 6 mm further off her body** than the old ones, because each spans more cloth.
8. **The test has one more row** ("Kore's cloth the OLD way"), about 7 seconds longer.
9. **New is the default** in both pages.

## What is rough

- The spin, as above.
- **Neither page draws shadows today.** If a later page turns shadows on, the new cloth needs a small extra piece so its
  shadow follows it. The old cloth does not.
- The new cloth needs a browser with the newer graphics standard (WebGL 2). The meadow page already needs it. The arena
  page did not until now.
- In the sheet, the arena pair for Curtain Call is not the very same instant: the two fights' clocks differ by a moment,
  so her arm is at a slightly different point of the move. The other 13 pairs are exact.
- The 13 exact pairs were taken in a small test room (Kore twice on one spot, one with each cloth, moved by the meadow's
  own code), not in the meadow itself. `screenshots/cloth/meadow-kore-old.jpg` and `-new.jpg` show her in the real page.

## What could not be checked here

- **How it moves.** Stills and numbers only.
- **A real graphics chip.** See the risk at the top.
- The Pixel's real frame rate, the MSI laptop, Edge, and touch on a real phone.

## The face veil (left alone, as asked)

It is now the second cost: 2.8 ms on the phone. It is not trivial to make cheaper without touching how it behaves. It is
built the old way (851 points, 1/120 s steps, about 7,300 fine points placed one by one), with its own leash that keeps
it over her face. The same treatment would bring it to about 0.3 ms. It would take about an hour, plus running the
"how much of her face stays covered" table again, because that table is the whole point of the veil's fix.

## How it is made (for a later session)

- **`source/cloth_patches.mjs`** (new): all of the new cloth, as changes made to a COPY of Coven's `jester_kit.js` while
  bundling. Each is found exactly once or the build stops, and each is marked "Experiment (cloth):". `makeClothOld` is
  the old cloth under a new name; `makeClothNew` the new; `makeCloth` picks. The numbers to tune are at the top of the
  new block: `CLOTH_CK` and `CLOTH_CK_VEIL` (how coarse), `CLOTH_GIVE` and `CLOTH_GIVE_FINE` (the threads' give), `CLOTH_PAD` (the
  extra 6 mm).
- **`source/build.mjs`**: runs the cloth patches first, then the glide and panel patches (both still match). It now
  writes the page to a temporary name and moves it into place.
- **`source/coven_chars.js`**: `makeWitch(kind, level, cloth)`.
- **`source/meadow_play.js`**: `setKoreCloth`, `koreCloth`; her full model is kept once with each cloth after the panel
  asks; the arena is told the choice before each fight (`KORE_CLOTH` in its frame).
- **`source/meadow_panel.js`**: the switch New / Old / Frozen, and the test's extra row.
- **Arena:** `arena/source/apply-cloth.mjs` runs the same patch list over `coven-changes/jester_kit.js` (done; the file
  carries 8 marks). Then `sh source/build.sh` from the arena folder, then the meadow build.
- **Build:** arena first, then `cd /home/claude/work/meadow && node <world>/source/build.mjs`.
- **Tests** in `source/tests/`: `cloth_thinking.py` (the tables), `cloth_panel.py` (the switch, the address),
  `cloth_shots.py` (the pairs), `make_cloth_sheet.py`, and `cloth-lab/` (the small test room and its measuring scripts;
  it expects to sit in `/home/claude/work/meadow/cloth/lab/`). In `arena/source/tests/`: `cloth_fight.py`,
  `cloth_arena.py`, `cloth_expert.py`. Results are the `.json` files beside them.
- **The files as they were before** are in `/home/claude/work/meadow/cloth/before/` (scratch: it will not last).

## The coordinator's check (Dec 8, 2026)

- Looked at `cloth-sheet.jpg` at full size: in all 14 pairs the outfit is the same and the drape is close. The spin is
  the pair that differs most, as the report says.
- Opened the rebuilt meadow in a phone-shaped window on the Phone setting and opened the test panel: no page errors, no
  requests to the internet. The panel's own reading on this machine: 6.6 ms of thinking a frame, of which Kore's cloth
  was 3.0. The same check before the cloth was redone read 42.9 and 39.0.
- Opened the rebuilt arena at phone size: no page errors.
- Coven of the Moon Faire, Eleven Altars and `trees/` have no changed files.
- Not re-run by the coordinator: the timing tables, the played fights, the facing and "fits whole" checks. Those are the
  helper's results. Nobody has seen the new cloth on a real graphics chip yet.
