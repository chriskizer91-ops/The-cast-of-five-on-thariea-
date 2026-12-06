# Where the triangles go: Eleven Altars' home valley with the witches in it

Measured Dec 6, 2026 on the experiment page (`altars-x-coven.html`), on the "Laptop" setting, at a 640 x 400 window.
Test script: `tests/t5-measure.py`. Raw numbers: `tests/t5-results.json`. Pictures: `screenshots/t5-*.jpg`.

**How it was measured, in plain words.** The game draws its picture as normal. Then, in one frozen moment (so nothing
moves between steps), the test draws the same picture again several times: once with everything, once with only one
kind of thing switched on (grass only, trees only, and so on), and once with everything except that kind. The computer
reports how many triangles it was asked to draw each time. The "only this" number and the "everything minus this" drop
matched exactly for every kind, and the kinds add up exactly to the whole picture, so nothing is double-counted or missed.

The computer here draws in software at about one picture a second, so speed numbers mean nothing here. Triangle counts and
"draw calls" (how many separate batches the picture is sent in) are exact.

## View 1: where the game starts (the play camera behind the witches)

![start view, Coven witches](screenshots/t5-full-spawn.jpg)

| What | Triangles a frame (Eleven Altars' own witches) | Share | Triangles a frame (Coven witches, full detail) | Share | Draw calls |
|---|---:|---:|---:|---:|---:|
| Ground | 2.09 million | 31% | 2.09 million | 27% | 1 |
| Grass, far ring (38 to 125 m away) | 1.20 million | 18% | 1.20 million | 16% | 1 |
| Grass, near ring (closer than 38 m) | 1.04 million | 15% | 1.04 million | 14% | 1 |
| Witches, Io + Kore | 0.42 million | 6% | **1.30 million** | **17%** | 43 / 90 |
| Landmarks (big set pieces) | 0.76 million | 11% | 0.76 million | 10% | 15 |
| Creatures (foes and animals, about 19 awake) | 0.32 million | 5% | 0.32 million | 4% | 46 |
| Spires, the Hollow Star, altars | 0.26 million | 4% | 0.26 million | 3% | 73 |
| Trees (about 900 on screen) | 0.25 million | 4% | 0.25 million | 3% | 6 |
| Other set pieces (floating islands and a few more; not traced to one game part) | 0.22 million | 3% | 0.22 million | 3% | 25 |
| Flowers | 181 thousand | 3% | 181 thousand | 2% | 1 |
| Valley edge / far scenery | 35 thousand | 0.5% | 35 thousand | 0.5% | 2 |
| Giant glowing mushrooms | 22 thousand | 0.3% | 22 thousand | 0.3% | 2 |
| Rocks, stones, crystals | 4 thousand | under 0.1% | 4 thousand | under 0.1% | 6 |
| Small bits (landing spot, signs) | 4 thousand | under 0.1% | 4 thousand | under 0.1% | 25 |
| Sky dome | 2 thousand | under 0.1% | 2 thousand | under 0.1% | 1 |
| Bushes and ferns | 1 thousand | under 0.1% | 1 thousand | under 0.1% | 2 |
| Small mushrooms | 1 thousand | under 0.1% | 1 thousand | under 0.1% | 2 |
| Water (the whole lake is one flat sheet) | 2 | 0% | 2 | 0% | 1 |
| Fireflies (2,200) and spell sparks (9,000) | dots, not triangles | 0% | dots, not triangles | 0% | 2 |
| Glow effect and final colour step | 14 | 0% | 14 | 0% | 14 |
| **Whole frame** | **6.83 million** | | **7.70 million** | | **269 / 316** |

## View 2: lifted 25 m over the witches, looking north-west across the valley toward the lake

![across the valley, Coven witches](screenshots/t5-full-across.jpg)

| What | Eleven Altars' witches | Share | Coven witches, full | Share |
|---|---:|---:|---:|---:|
| Ground | 2.09 million | 39% | 2.09 million | 33% |
| Grass, far ring | 1.21 million | 22% | 1.21 million | 19% |
| Grass, near ring | 0.46 million | 8% | 0.46 million | 7% |
| Witches (**not on screen in this view**) | 0.42 million | 8% | 1.30 million | 21% |
| Creatures | 0.32 million | 6% | 0.32 million | 5% |
| Landmarks | 0.26 million | 5% | 0.26 million | 4% |
| Spires, star, altars | 0.17 million | 3% | 0.17 million | 3% |
| Trees | 0.16 million | 3% | 0.16 million | 2.5% |
| Flowers | 121 thousand | 2% | 121 thousand | 2% |
| Other set pieces | 113 thousand | 2% | 113 thousand | 2% |
| Everything else together | 60 thousand | 1% | 60 thousand | 1% |
| **Whole frame** | **5.38 million** | | **6.25 million** | |

The witches are below the bottom of the picture here, yet they are still drawn in full. The creatures count the same in both
views too: they are drawn whether or not the camera faces them (see "what each thing is made of").

## Grass thickness

Each patch of grass (8 m x 8 m) is the same bunch of blades copied over and over: 6,500 blades in a near patch,
1,200 in a far patch, 5 triangles a blade. Bare spots (paths, rock, water's edge) do not get fewer blades; the blades there
are squashed to nothing, but they are still sent. So the grass number depends only on how many patches are in view,
not on how lush the meadow looks.

How it was thinned for the test: the game was told to draw only the first 70% (or 50%, 25%) of the blades in each patch.
The blades sit at random spots inside a patch, so this is an even thinning everywhere.

| Grass thickness | Start view: whole frame | Grass alone | Saved | Across view: whole frame | Saved |
|---|---:|---:|---:|---:|---:|
| 100% (as the game is now) | 6.83 million | 2.24 million | - | 5.38 million | - |
| 70% | 6.15 million | 1.57 million | 0.67 million | 4.89 million | 0.50 million |
| 50% | 5.71 million | 1.12 million | 1.12 million | 4.55 million | 0.83 million |
| 25% | 5.15 million | 0.56 million | 1.68 million | 4.14 million | 1.25 million |
| no grass | 4.59 million | 0 | 2.24 million | 3.72 million | 1.66 million |

(Numbers with Eleven Altars' own witches; with the Coven witches every row is 0.87 million higher, and the savings are the same.)
Flowers are separate and were left at 100%.

## What each thing is made of

- **Ground**: one sheet covering the whole 2 km x 2 km valley, a point every 2 m (1,023 x 1,023 squares). It is drawn whole,
  every frame, at the same detail near and far, even behind the camera. That is why it is the same 2.09 million in both views.
- **Grass**: two rings of grass patches that follow the camera. Near ring out to 38 m (thick blades), far ring out to 125 m
  (fewer, wider blades), and nothing past 125 m. Only patches the camera faces are drawn. One draw call each.
  The "Phone" setting uses 2,600 / 600 blades a patch out to 22 / 70 m; "Ultra" uses 11,000 / 2,000 out to 52 / 170 m.
- **Flowers**: the same patch trick, 280 flowers a patch (8 triangles each), out to 70 m.
- **Trees, giant mushrooms, rocks, bushes, ferns, small mushrooms, lily pads**: one stamped-out shape per kind, copied many
  times in one draw call, with three versions of each by distance. An oak is 18,800 triangles closer than 55 m, 2,700 out to 200 m,
  and 192 out to 540 m; past that it is not drawn. In the start view about 900 trees cost 0.25 million: 3 full-detail oaks are 56 thousand, 27 middle-distance
  trees 69 thousand, and about 880 far trees 128 thousand. Ferns and small mushrooms are only drawn within 35 to 70 m.
  The valley holds about 11,000 trees and 2,300 giant mushrooms in all.
- **Witches**: Eleven Altars' Io and Kore are 0.18 and 0.23 million. Coven's full-detail witches draw 1.30 million together
  (Io about 0.6 million; Kore 0.34 million plus 0.36 million of cloth pieces), which is the whole 0.87 million difference between the two pages.
  Both sets are told never to skip drawing when off screen.
- **Creatures**: each awake creature is a full model of 5 to 31 thousand triangles with no simpler far-away version, and they
  are also never skipped when off screen. About 19 were awake.
- **Landmarks**: big hand-made places. One near the start (about 110 m away) is 0.50 million triangles on its own.
  These are skipped when the camera faces away (0.76 million facing them, 0.26 million in the other view).
- **Spires, the Hollow Star, altars**: modest in triangles, but the most separate batches (73 to 78 draw calls).
- **Sky**: one ball, 2,200 triangles. **Water**: one flat square for the whole valley, 2 triangles; the ripples are painted on.
- **Fireflies and spell sparks**: dots, not triangles (2,200 + 9,000; 900 more with the Coven witches).
- **Shadows**: off. No shadow pass, so nothing is drawn twice.
- **The glow (bloom) effect**: it works on the finished picture, not on the world, so it adds 14 triangles and 14 draw calls.
  The scene itself is drawn once a frame. (The game resets its own triangle counter just before it draws each frame, so the
  in-game "triangles drawn now" number is one whole frame, glow included. The test checked this: the game's own frame count
  and the test's redraw differ by exactly those 14.)

## Takeaways for filling a whole continent at this detail

1. **The cost of a frame depends on how far you draw, not on how big the land is.** Grass stops at 125 m, trees at 540 m,
   small things at 70 m. Fill a continent with the same density and the frame stays near today's 6 to 8 million,
   as long as everything keeps a "stop drawing past here" distance.
2. **The ground is the one thing that would not survive a continent as it is.** It is 2.1 million today, about a third of
   every frame, because the whole valley is drawn at full detail all the time. At the same detail a 20 km x 20 km continent
   would be about 210 million. Cut into tiles that are fine near you and coarse far away, the ground could cost about the
   same 1 to 2 million no matter how big the continent is, and likely less than today.
3. **Grass is the biggest thing you can thin.** It is 2.2 million (a third of the frame). At 70% thickness you save 0.7 million,
   at 50% about 1.1 million. The far ring (38 to 125 m) costs more than the near ring (1.2 vs 1.0 million) and is the least
   noticed, so thin or shorten that first. Bare ground also still pays for grass today; skipping bare patches would save more.
4. **Trees, rocks, bushes and mushrooms are cheap. Fill the forests.** About 900 trees on screen cost only a quarter of a
   million, because far trees are 32 to 192 triangle stand-ins. Rocks, ferns and small mushrooms together are under 10 thousand.
5. **Characters and creatures are the next thing to watch.** The full Coven witches are 1.3 million on their own (17 to 21% of
   the frame), and both witches and creatures are drawn even when the camera is not looking at them. More creatures across a
   continent would need simpler far-away versions and should be skipped when off screen. Big landmarks (one is half a million)
   need simple far-away versions too.

## What this test could not measure cleanly

- Triangle counts are what the computer is **asked** to draw. They do not show the pixel work (the glow, the fog, the
  painted water), which on a real laptop or the Pixel 7a can matter as much as triangles. That needs a speed test on his machines.
- Creatures wander, so the creature number depends on which ones are awake (here about 19). It did not change between the two views.
- About 0.1 to 0.2 million triangles of set pieces (floating islands near the start, and a few more) could not be traced to one
  game part, so they are listed as "other set pieces".
- Only the "Laptop" setting was measured.
