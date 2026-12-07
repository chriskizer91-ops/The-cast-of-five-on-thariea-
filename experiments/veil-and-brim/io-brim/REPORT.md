# Io: a wider hat brim and a shadow over her face (experiment, Dec 6, 2026)

**Christopher's ask, Dec 6, 2026:** "I want to see ... detailed io with a larger brim hat and a face Shadow the goal being able
to remove the shadow ... for close-ups views and talking."

This is a test, not a decision. Coven of the Moon Faire and Eleven Altars were only read. Nothing in either game is changed.

## What to open

| File | What it is |
|---|---|
| `io-brim-sheet.jpg` | One tall picture of everything below. Look at this first. |
| `io-brim.html` | The page to play with. One file, 2.75 MB, no internet needed. Edge on the laptop, Chrome on the phone. |
| `screenshots/` | Every picture on its own (31 of them). |

**On the page:** drag or swipe to turn her. Pinch or scroll to zoom; the camera climbs to her face as you zoom in.
There are four controls, in a small box at the bottom (in the corner on the laptop):

- **Brim**: a slider from today's brim to the wide one. It shows the brim's width in centimetres.
- **Shadow**: a slider from none to deep.
- **World**: wide brim, deep shadow, all of her in view.
- **Talk**: the shadow fades away, the camera moves to her face, and she talks (her own talking move, with her blinks).

The frame count and the triangle count are small, in the top left corner.

## What was built

1. **The wider brim.** The detailed Io's own hat, with its brim pulled outward and down. One number sets it, live, from
   "as it is today" to "wide". The felt, the gold stitching near the edge, the band, the horns, the chain and the crosses
   are her own, untouched. The wide brim is close to the brim in the concept art and to the faceted Io's.
2. **The bent tip of the hat.** Today the soft tip hangs behind her right shoulder, just outside the small brim. A wide brim
   reaches past that spot, so the tip would have stabbed through it. As the brim widens, the tip lifts, lies over the
   brim, and droops past its edge, as on her character sheet.
3. **The face shadow.** It is painted, because neither game draws real shadows. Her face, glasses, neck and the hair near
   her face go dark where they sit under the brim. It has a soft edge, it stays with her hat when she moves her head,
   and it follows the brim's size. At "deep" her eyes and glasses cannot be made out; her nose, mouth and chin stay clear.
   The underside of the brim goes dark with it.
4. **The page.**

## The numbers

| | Today | Wide |
|---|---|---|
| Brim, side to side | 33 cm | 58 cm (25 cm wider) |
| Brim, front to back | 37 cm | 60 cm |
| Brim's front edge, ahead of the tip of her nose | 6 cm | 20 cm |
| Brim's front edge, height | 1.57 m | 1.50 m (her eyes are at 1.51 m) |
| Her height with the hat | 1.73 m | 1.73 m |
| Triangles, her whole model | 688,014 | 688,014 |
| Triangles drawn on the page | about 593,850 | about 593,850 |

- The triangle count does not change: the brim's points are moved, none are added. (The 688,014 counts her spell props
  too, which are hidden on this page. That is why the page shows a smaller number.)
- Half way on the slider is 46 cm across.
- The page is 2.75 MB. She builds in about 1.4 seconds here.
- Moving the brim slider one step takes about 3 thousandths of a second here. Changing the shadow costs nothing.
- **Does anything cut through the brim?** Checked at eleven brim sizes on her standing pose (`source/check.py`): her face,
  her glasses and her horns are clear at every size, and the hat's tip stays above the brim at every size. About 330
  points of hair sit a few millimetres above the brim's inner edge, inside the hat. That is how she is built today, and
  the number does not grow as the brim widens.
- No errors on the page in any test.

## What it found

- **With the brim wide and low, the brim itself hides her eyes** from a camera at her eye height or above, even with the
  shadow off. That is what the concept art shows. So the Talk camera sits below her eyes (about 20 cm) and
  looks up slightly. From there her whole face, her blinks, her talking mouths and her feelings all show
  (pictures 21 to 24). If talk scenes should be shot level or from above, the brim must also shrink or lift for them.
  The Brim slider shows what that looks like: at about half way (46 cm) the brim's edge is 3 cm above her eyes, so by
  the numbers a level camera sees them.
- **Today's brim cannot shade her eyes.** It is small and sits high, so even at "deep" only her forehead and brows go
  dark (picture 08). The shadow needs the wider brim to do its job.
- From above, as a game camera usually looks, the wide brim covers her face completely (picture 14).

## The calls I made (Christopher can overrule any of them)

- **How wide is "wide":** 58 cm across. Measured roughly off the art, the meadow painting's brim is about 64 cm on her and the character
  sheet's nearer 45 cm; the faceted Io's is about 63 cm at this Io's size. 58 keeps clear of her shoulders and sleeves.
- **How low:** the wide brim's edge is level all round at her eye line. Today's is level in front and hangs 9 cm at the back.
- **One slider moves width and droop together.** They could be two sliders.
- **Talk keeps the brim as it is** and only removes the shadow, as asked. See the first finding above.
- **Deep means her eyes truly cannot be seen**, glasses included. The shadow's lower edge crosses the middle of her nose.
- **Where the shadow falls is a painter's choice, not real light.** A real 58 cm brim under a high light would darken
  her whole face and neck. Here the shadow hangs from the brim's edge and falls gently, so her mouth and chin stay lit.
- **The hat's tip was reshaped** (lifted to lie over the brim). It is the one part of the hat besides the brim that moves.
- **three.js version:** Coven's own (r128), because it shows her exactly as Coven does.
- **The light on the page** is a plain soft studio light, after Coven's walking scenes. It is not either game's world light.

## What is rough

- **Her hat-tipping moves reach for the old brim.** In her "hat" move and her win pose, her fingers go to where the small
  brim's edge was, which is now the middle of the wide brim, so they poke through it (pictures `30-move-hat`,
  `30-move-win`). Those two moves would need new hand positions.
- The hat's tip lies a little stiffly over the brim. It does not sway.
- The shadow's edge on her hair is sharper than on her face, and from low side angles the hair under the brim goes
  nearly black in a block (picture 16).
- Half shadow is quite gentle from the front, because the brim hides the part of her face where it is strongest.
- The brim's plain felt is stretched to cover the wider brim, so its grain is a little coarser. The gold stitching keeps its size.
- Only her full detail level was built and checked. At her lightest level her hat is merged with other cloth, and
  the add-on would need a small change.

## What could not be checked here

- **Real frame rates and how smooth it feels.** This workspace has no graphics card; it draws about one frame a second.
  Read the number in the top left corner on the laptop and on the phone.
- **Touch.** Swiping and pinching were written with care but only clicks and a mouse-sized window were tested here.
- **How the motion looks**: the brim sliding, the shadow fading in Talk, her talking. Only still frames were looked at.
- **The shadow inside a game's world light.** It was only seen in this page's plain light.

## How it's made (for a later session)

- **Nothing in her model files is changed.** One add-on file, `source/io_brim.js`, is run after she is built:
  `const B = IO_BRIM.attach(model); B.setBrim(0..1); B.setShadow(0..1);`. It keeps itself up to date every frame.
- **The brim:** each brim point already knows where it sits (how far round, how far out) from its place on the brim's
  picture. The add-on works out each point again with a wider, lower edge, using her hat's own formula. The rolled edge
  follows. Normals are worked out again. The fallen hat (her "down" move) shares the same points, so it is wide too.
- **The tip:** each point of the crown knows how far along the crown it is. Past the top of the crown, points are turned
  about two hinges: one lifts the tip (36 degrees at most), one lets its end droop (34 degrees).
- **The shadow:** a few lines added to the shaders of her face, neck, hair and glasses materials (the same way Coven's own
  face material adds its lines). For each point it asks: how far in from the brim's edge, and how far below it? One
  shared set of numbers drives all of them, so the depth changes without rebuilding anything. When her hat falls off,
  the shadow switches itself off.
- **three.js versions:** built on r128. Also checked on r187 through the same bridge the Eleven Altars experiment uses
  (`source/r187-check/`, picture `40-r187-check`): the brim and the shadow both work there, with no errors. In that
  setup, attach the add-on right after the witch is made and before the bridge wraps her materials. Nothing in the
  add-on differs between versions. One thing to know: it gives each material it touches its own name for three.js's
  shader store, so her face's shader is never swapped for another material's.
- **To rebuild the page:** copy Coven's `game/witches/io/io_lod.js` and `io-new-moves.frag.js` to a work folder, run
  `source/make-io.mjs` (Coven's own tool, pointed at the copy) to make `io_plus.js`, then `node source/build.mjs`.
  The paths at the top of both files say where they read from. `source/shots.py` takes the pictures,
  `source/make-sheet.py` joins the sheet, `source/check.py` prints the numbers.
- Built from Coven of the Moon Faire at commit `0c74ab6`. Eleven Altars (read for its faceted hat's size) at `a04b5ed`.
