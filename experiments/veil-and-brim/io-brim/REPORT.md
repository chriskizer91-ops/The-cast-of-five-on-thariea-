# Io: the 58 cm hat, no shadow (experiment, Dec 6, 2026)

**Christopher's ask, Dec 6, 2026:** "I want to see ... detailed io with a larger brim hat and a face Shadow the goal being able
to remove the shadow ... for close-ups views and talking."

**His call after trying round 1 (Dec 6, 23:15):** "I think no shadow just a big hat fixed it 58cm".

This is a test, not a decision for the game. Coven of the Moon Faire and Eleven Altars were only read. Nothing in either
game is changed.

## What to open

| File | What it is |
|---|---|
| `io-brim-sheet.jpg` | One tall picture of everything below. Look at this first. |
| `io-brim.html` | The page. One file, 2.74 MB, no internet needed. Edge on the laptop, Chrome on the phone. |
| `screenshots/` | Every picture on its own (27 of them). |

**On the page:** drag or swipe to turn her. Pinch or scroll to zoom; the camera climbs to her face as you zoom in.
Two buttons, at the bottom (in the corner on the laptop):

- **World**: all of her.
- **Talk**: the camera moves to her face, a little below her eyes, and she talks (her own talking move, with her blinks).

The frame count and the triangle count are small, in the top left corner.

## What changed in round 2

- **The brim is fixed at 58 cm.** The Brim slider is gone.
- **There is no painted shadow.** The Shadow slider is gone. Her face, glasses, neck and hair are exactly as Coven paints
  them: the add-on now touches none of her materials (checked: zero touched). The shadow's code is still in
  `source/io_brim.js`, marked "NOT USED" and switched off, so it can be found again.
- The page has only the two buttons.
- The reshaped tip of the hat is kept as it was in round 1.
- The pictures and the sheet were retaken for this version.

## What she is now

The detailed Io's own hat with its brim pulled outward and down to 58 cm. The felt, the gold stitching near the edge, the
band, the horns, the chain and the crosses are her own, untouched. The hat's soft bent tip, which today hangs just outside
the small brim, is lifted so it lies over the wide brim and droops past its edge, as on her character sheet.

## The numbers

| | Today | Now |
|---|---|---|
| Brim, side to side | 33 cm | 58 cm (25 cm wider) |
| Brim, front to back | 37 cm | 60 cm |
| Brim's front edge, ahead of the tip of her nose | 6 cm | 20 cm |
| Brim's front edge, height | 1.57 m | 1.50 m (her eyes are at 1.51 m) |
| Her height with the hat | 1.73 m | 1.73 m |
| Triangles, her whole model | 688,014 | 688,014 |
| Triangles drawn on the page | about 593,850 | about 593,850 |

- The triangle count does not change: the brim's points are moved, none are added. (The 688,014 counts her spell props
  too, which are hidden on this page.)
- The page is 2.74 MB. She builds in about 1.5 to 2 seconds here.
- **Does anything cut through the brim?** Checked on her standing pose (`source/check.py`): her face, her glasses and her
  horns are clear, and the hat's tip stays above the brim. About 330 points of hair sit a few millimetres above the
  brim's inner edge, inside the hat. That is how she is built today; the wide brim does not add to it.
- No errors on the page in any test (phone-sized window, laptop-sized window, her moves).

## How her face reads under the big hat, with no shadow

- **The brim alone decides what you see, and it depends on the camera's height.**
  - From a level camera at the height of her eyes, the brim hides her eyes and the top half of her glasses. Her nose,
    mouth and chin show (picture 06, beside today's hat in 05).
  - From above, as a game camera usually looks, the brim covers her whole face (picture 14).
  - From chest height or lower, her whole face shows. That is why you can see her eyes in the World view on the page:
    its camera stands back at about 1.2 m up, below her eyes.
- **Under the brim her face is as bright as the rest of her.** Nothing is darkened, so from below she looks fully lit
  (picture 16). The mystery now comes only from the brim covering her, not from darkness.
- **Talk works with no change to the hat.** The Talk camera sits about 20 cm below her eyes and looks up slightly. From
  there her eyes, brows, blinks, talking mouths and feelings all show (pictures 21 to 24). A talk camera at her eye
  height or above would not see her eyes.

## The calls I made (Christopher can overrule any of them)

- **The hat's tip was reshaped** in round 1 (lifted to lie over the brim). It is the one part of the hat besides the
  brim that moves. Kept in round 2.
- **The brim's edge is level all round at her eye line.** Today's is level in front and hangs 9 cm at the back.
- **The Talk camera is below her eyes** so the brim does not hide them.
- **The World camera stands about 1.2 m up**, so her face shows in that view. A higher camera would hide it.
- **three.js version:** Coven's own (r128), because it shows her exactly as Coven does.
- **The light on the page** is a plain soft studio light, after Coven's walking scenes. It is not either game's world light.

## What is rough

- **Her hat-tipping moves reach for the old brim.** In her "hat" move and her win pose, her fingers go to where the small
  brim's edge was, which is now the middle of the wide brim, so they poke through it (pictures `30-move-hat`,
  `30-move-win`). Those two moves would need new hand positions. Not started, as asked.
- The hat's tip lies a little stiffly over the brim. It does not sway.
- The brim's plain felt is stretched to cover the wider brim, so its grain is a little coarser. The gold stitching keeps its size.
- Only her full detail level was built and checked. At her lightest level her hat is merged with other cloth, and
  the add-on would need a small change.

## What could not be checked here

- **Real frame rates and how smooth it feels.** This workspace has no graphics card; it draws about one frame a second.
  Read the number in the top left corner on the laptop and on the phone.
- **Touch.** Swiping and pinching were written with care, but only clicks in phone-sized and laptop-sized windows were tested.
- **How the motion looks**: the camera moving to Talk, her talking. Only still frames were looked at.
- **How she looks in a game's world light.** She was only seen in this page's plain light.

## How it's made (for a later session)

- **Nothing in her model files is changed.** One add-on file, `source/io_brim.js`, is run after she is built:
  `IO_BRIM.attach(model);`. That is all: she then wears the 58 cm brim.
- **The brim:** each brim point already knows where it sits (how far round, how far out) from its place on the brim's
  picture. The add-on works out each point again with a wider, lower edge, using her hat's own formula. The rolled edge
  follows. Normals are worked out again. The fallen hat (her "down" move) shares the same points, so it is wide too.
  `setBrim(0..1)` still moves it between today's size and 58 cm; the pictures of today's hat were taken that way.
- **The tip:** each point of the crown knows how far along the crown it is. Past the top of the crown, points are turned
  about two hinges: one lifts the tip (36 degrees), one lets its end droop (34 degrees).
- **The shadow (not used):** its code is kept in the same file and does nothing unless a page asks for it by name
  (`attach(model, { paintedShadow: true })`). Round 1's pictures of it were replaced by this round's.
- **three.js versions:** built on r128. The brim also works on r187 through the same bridge the Eleven Altars experiment
  uses, with no errors (`source/r187-check/`, picture `40-r187-check`). There, attach the add-on right after the witch is made.
- **To rebuild the page:** copy Coven's `game/witches/io/io_lod.js` and `io-new-moves.frag.js` to a work folder, run
  `source/make-io.mjs` (Coven's own tool, pointed at the copy) to make `io_plus.js`, then `node source/build.mjs`.
  The paths at the top of both files say where they read from. `source/shots.py` takes the pictures,
  `source/make-sheet.py` joins the sheet, `source/check.py` prints the numbers.
- Built from Coven of the Moon Faire at commit `0c74ab6`. Eleven Altars (read for its faceted hat's size) at `a04b5ed`.
