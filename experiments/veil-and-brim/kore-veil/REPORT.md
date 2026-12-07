# Kore's veil: report (Dec 6, 2026)

Written by the helper that built it (Fable 5.2, high effort); saved by the coordinator, who also opened the page on a
phone-sized screen and saw no errors and nothing loaded from outside the file.

**Christopher's ask, Dec 6, 2026:** "I want to see the detailed kore with a veil over her face ... the goal being able to ...
make the veil more transparent for close-ups views and talking. But let's play with also the detailed kore is wearing
multiple layers of transparent fabric."

This is a test, not a decision. Coven of the Moon Faire and Eleven Altars were only read. Nothing in them changed.

## Look at these first

- `kore-veil-sheet.jpg`: one tall picture with everything, made for a phone.
- `kore-veil.html`: the page to play with. One file, 2.5 MB. It opens with no internet, in Edge on the laptop and Chrome on the phone.

## What was built

**A sheer veil over her face.** It hangs from the front edge of her cap, temple to temple, down to her collar.
It is the same kind of cloth as her other veils: wine red that turns gold where it folds away from you.
Its picture is cut from the painting her great veil already wears (the part beside the middle band: dotted gold lines and
fine vines, no crescent). The hem is a row of round scallops with a gold cord and beads, in the style of her other hems.
Her model file is not changed. The veil is one extra file that is added to her after she is built.

**It moves with her.** It follows her head. Its top is held like a sewn band. Below that it hangs and sways,
worked out the same way as her other cloth. It cannot pass through her nose, chin, cap, ruff or chest.

**See-through that changes live.** One number, from closed to open. Nothing is rebuilt when it changes.
- Closed: the cloth hides about nine tenths of what is behind it. Her face is a dim shape. The cloth also reads darker, as in the concept painting.
- Open: the cloth hides about one sixth. Her face, blink and mouth read clearly. The gold dots fade a little so they do not sit on her eyes.
- The hem, the edges and the gold work stay nearly solid, so it still reads as a veil when open.

**One, two or three layers.** Each layer is the same sheet set 4.5 mm farther out. With more layers each sheet is thinner,
so the whole stack hides the same amount. What changes is the depth, the doubled gold, and the hems: each outer layer is
cut about 1.5 cm shorter, so the scalloped hems stack like the tiers of her mantle.

**The page.** Drag or swipe to turn her. Pinch or scroll to come closer; coming closer rises to her face.
Under the picture, not over it: a Closed-to-Open slider, **World**, **Talk**, **Layers 1 2 3**, **Veil on/off**.
- **World** closes the veil and steps back to show all of her.
- **Talk** opens the veil, moves to her face, and plays her own talking move (her mouth moves, she smiles, she gestures). She keeps talking until you press World.
- The frame rate and the triangle count are small in the top left corner.
- On a keyboard, **W** makes her walk on the spot, to see the veil sway.

## The numbers

| | Triangles (her model's own count) | Drawn each frame |
|---|---|---|
| Kore today, no veil | 584,458 | 696,210 |
| Veil, 1 layer | 593,962 (+9,504, +1.6%) | 715,218 |
| Veil, 2 layers | 603,466 (+3.3%) | 734,226 |
| Veil, 3 layers | 612,970 (+4.9%) | 753,234 |

- **Each layer adds 9,504 triangles.** "Drawn each frame" is higher because every sheer sheet is drawn twice, its inside then its outside. Her other veils are drawn the same way.
- **About the 341,000 from step 1:** that figure counted her body only. Her cloth (14 sheets) is another 247,960. Both are right; they count different things. This report uses her model's own count, which includes the cloth.
- The veil is worked out from 575 moving points. Her other cloth uses 15,268. In the test browser the time for a frame's motion was the same with the veil off, on, and at three layers (17 to 18 thousandths of a second), so the veil's own cost was too small to measure there.
- The veil's two pictures are 1024 by 1024 each, shared by all layers.
- The page is **2.52 MB**: three.js 0.59, her painted pictures 1.47, her model 0.36, the veil 0.03, the page 0.01.

**Does it cut through her?** Tested through eleven of her moves (standing, talk, walk, bow, laugh, look around, twirl,
dance, jump, wave, Curtain Call). No point of the veil went inside her face or cap in any of them.
The closest it came to her nose was 2.6 mm, in the jump. Standing, it clears her nose by about 1 cm.

## Sheer cloth and drawing order: what was checked, what is left

Sheer cloth is where 3D drawing often flickers. Checked from the front, three-quarter, both sides, back three-quarter and back.

- **Between the veil's own layers: nothing flickers.** The layers never touch or cross, and they are always drawn in the same order.
- **Against her other veils: steady, with one small change.** Seen from the front half, the veil is drawn after her other veils. Seen from behind the line of her face, it is drawn before them. The switch happens once on each side, as the camera passes her profile (about 80 to 89 degrees round, depending on distance). At that moment the lower back corner of the veil changes from "over" to "under" the cloth beside her cheek. It is small. See `screenshots/side-order-change.jpg`.
- **From behind the veil does not show at all.** The back picture is the same with the veil on and off.
- **Frame to frame it is steady.** Standing, the veil's hem moves a hundredth of a millimetre a frame. Walking, it moves about as much as the cloth beside her cheek does (4 mm a frame at 60 frames a second), and as smoothly.

## What is rough

1. **A gap at the side.** From the side there is a slit about 1 cm wide between the veil's back edge and the cloth that falls past her cheek. A strip of cheek shows there even when the veil is closed. Closing it means either widening the veil until it crosses that cloth, or moving that cloth. Neither was done: that would be changing the costume.
2. **The veil and the cloth beside it can pass through each other** when she turns her head fast (they came within 2 mm in her "look around"). Her own cloths do the same with each other; the kit has no cloth-against-cloth check.
3. **Standing still, the veil is very still.** It is held more firmly than her other veils so it stays off her nose. It sways when she walks, talks or moves her head.
4. **No cords.** The concept painting has red and gold cords down the front of the veil. They are left out, because on November 11 the strands from her crown were taken away for reading as strips. Easy to add if wanted.
5. **From the side the veil stands out from her face like a small awning.** It has to clear her nose. A real veil would rest on the nose.
6. **Open, with one layer, the cloth is nearly invisible** except for its hem, edges and gold lines. That was the aim for talking; the slider's middle keeps more cloth.
7. **The lighting is this page's own** (a soft studio and plain front lights), not one of Coven's scenes. Her veil will look darker or lighter in a real place.
8. **No shadows on this page.** The veil casts none on her face.
9. **(Coordinator's note.)** Closed and seen straight on, the veil reads as a flat rectangle with a square top edge under the cap. The concept painting's veil drapes more softly into the cloth beside it.

## What could not be checked here

- **How smooth it moves, and the real frame rate.** Claude's workspace has no graphics card and draws about 1 to 3 frames a second. The numbers above come from stepping the model by hand. The real test is the page on the Pixel 7a and the MSI: read the number in the top left corner with the veil off, then on, then at three layers.
- **Touch.** Swipe and pinch were written but not tried with real fingers.
- **Edge.** The pictures were taken in Chrome. Edge uses the same engine.
- **How it looks in motion.** Only still frames were looked at.

## Calls made (overrule any of these)

1. Colour and painting come from the great veil's own painting, mirrored so both sides of her face match. The part with the crescent moon was left out so no heavy gold sits over her mouth.
2. Scalloped hem with gold cord and beads (the concept painting's hem), not the pointed hem of the great veil.
3. The veil is the width of the cap's face opening and a little more, and stops at the top of her ruff (hem at 1.37 m).
4. The side edges carry one fine gold thread, not the beaded trim of her other veils. On a face the beads read as a picture frame.
5. "Closed" still lets a tenth through, so her face is a dim shape, as in the concept painting. "Open" keeps a sixth, so it still reads as cloth.
6. Closed cloth is darkened (to 55%) to match the concept painting.
7. More layers do not make the veil darker; each sheet is thinner. Outer layers are shorter.
8. three.js r128 (Coven's own) for the page, so she looks as she does in Coven.
9. The page's controls sit in a bar under the picture, so nothing covers her.
10. A one-line hint ("Drag to turn her...") shows for a few seconds at the start, then fades.

## How it's made (for a later session)

- `source/kore_face_veil.js` is the veil. Load it after Coven's `jester_kit.js` and call `addKoreFaceVeil(model)`.
  It returns a handle: `sheer` (0 closed to 1 open), `layers` (1 to 3), `on`, `camera`, `triangles`.
  It wraps the model's own `animate`, so the veil steps whenever she does. `remove()` takes it off again.
- **Made like her other cloth** (the kit's `makeCloth`, ported): a sheet of 25 by 23 points pinned to the head bone, a soft pull to its laid-out shape, capsules it cannot enter (skull, nose-to-chin, ruff, chest), and fine pleats drawn three times finer than the points. The kit's own cloth code is inside a closed function, so it could not be called from outside; that is why it is ported rather than shared.
- **See-through as a number.** The kit bakes how sheer a veil is into its picture. Here the picture carries a "mask" instead (is there cloth; how much gold; how dense the weave) and the shader reads a number, `uVeilCloth`, which the slider sets.
- **Drawing order:** insides of the sheets from the outer layer in, then outsides from the inner layer out; the whole veil after her other veils (order 11) when the camera is in front of her face, before them (order 5.2) when behind it.
- **The numbers that shape it** are at the top of the file: `PROF` (width and how far forward at each height), `A_HALF` (60 degrees each side), `Y_HEM`, `GAP` (4.5 mm between layers), `SHORTER`, `A_CLOSED`, `A_OPEN`, `SHADE_CLOSED`, `SRC` (which part of the painting).
- **three.js versions.** Written for r128. Tried on **r187 through yesterday's bridge with no change** (`source/tests/t4-r187.html`, picture `screenshots/r187-check.jpg`): it built and drew at every setting. Version-specific points, all handled in the file: the picture's colour setting (`encoding` on r128, `colorSpace` later); the veil carries its own uv to the shader, so it uses neither `vUv` nor `vMapUv`; colours are converted the way the kit converts them, so under r187 it shifts exactly as her other veils do.
- `source/viewer.js` and `source/page.html` are the page. `source/build.py` puts it together as one file (it reads Coven's files where they are: commit `0c74ab6`). `source/shots.py` takes every picture and builds the sheet.
- `source/tests/`: the clearance, steadiness and drawing-order tests, and their results in `t-results.txt`.

## The pictures (`screenshots/`)

- `front-before`, `front-after`: all of her, veil off and on.
- `close-before`, `close-world`, `close-half`, `close-talk`, `close-talk-smile`, `close-talk-3-layers`: her face up close.
- `layers-1`, `layers-2`, `layers-3`, `layers-3-closed`, `side-3-layers`: the layers.
- `three-quarter`, `side`, `side-other`, `back-three-quarter`, `back`: turned, veil closed.
- `walk-three-quarter`, `walk-front`, `walk-side`: walking on the spot.
- `phone-world`, `phone-talk`, `laptop-talk`: the whole page with its controls.
- `side-order-change`: either side of the one drawing-order change. `r187-check`: the veil on three.js r187.
