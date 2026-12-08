# The arena: camera and facing pass (Dec 7, 2026)

A helper's report, for Chris, in plain words. It took about 2 hours 15 minutes, not the 60 to 90 aimed for: two jobs were
added on the way (the fixed veil, one line of Kore's cloth), the machine restarted once more, and three things I found
in my own pictures had to be fixed and photographed again.

## Look at these first
- **`camera-sheet.jpg`**: one tall picture for the phone (1080 x 6,558).
- **`arena.html`**: the page, rebuilt in place. `arena.html?camera=old` is the camera as it was this morning.
  `arena.html?witches=light` is the lighter witches (a test switch, not a decision). Both can be used together with `&`.
- **`screenshots/camera/`**: every picture on its own (149 of them).

## What changed

**1. Every move is now seen in two shots, and no more.**
- **A short look at whoever makes the move** (0.8 seconds): from the foes' side, a little below eye height, so Io's eyes
  show under her hat and Kore's face shows through her veil. A foe is looked at from the party's side.
- **Then one wide shot that holds the whole move** until it is over: who makes it, who it lands on, both witches (always),
  and the effect itself at its biggest. It is fitted to the part of the screen that the menus, the black bars of a big
  move and (on the phone) the foes' name box do not cover. On the laptop the name box in the top left corner is not
  kept clear, as before. It is taken from behind the party, the same side every time, so it reads as one
  steady battle view. It never swings round; if an effect turns out bigger than expected it only backs out.
- Then it eases back to the resting view.
- The sizes are measured, not guessed. The page now measures every effect as it plays (10 times a second), and each
  move's biggest size was measured beforehand in this page, on both screen shapes, and written into a small table the
  camera starts from (`source/camera-pre.js`).
- The old camera's extra cuts are gone: it used to cut in close each time a blow landed, and each move asked for two or
  three shots of its own.
- While you choose a move, the resting view now sits above the tallest menu, so the menu no longer covers the witches'
  feet on the laptop (it covered Kore's by 30 px before; 0 now).

**2. The witches face the foes** (details below).

**3. Two address switches:** `?camera=old` and `?witches=light`.

**4. Added on the way, at the coordinator's request:** the fixed veil file is in, and one line of Kore's cloth code was
changed (both have their own sections below).

Not changed: the fight's rules, numbers, moves, words and the witches' outfits. The opening shot, the win pose and the
end card are as they were.

## Does every move fit whole?

Checked on the final page by stepping the fight's clock by hand and, every tenth of a second, comparing where the
measured effect is on the screen with the uncovered part of the screen. "yes" means it never left that part during the
wide shot. Where it says "no", the number is the most it was outside and for how many of the looks taken.

| Move | Upright phone (412 x 892) | Laptop (1280 x 720) |
|---|---|---|
| Io: Harvest Crescent | yes | yes |
| Io: Flame Bolt | yes | yes |
| Io: Crescent Blades | yes | yes |
| Io: Nightbloom Briars | yes | yes |
| Io: Lunar Mend | yes | yes |
| Io: Waxing Light | no: 13 px, 2 of 21 looks | no: 65 px, 2 of 21 looks |
| Io: Moonsteel | yes | yes |
| Io: Harvest Moon | yes | yes |
| Io: Thornwake | no: 20 px, 4 of 54 looks | yes |
| Io: Silverleaf Salve | yes | yes |
| Io: Moonflower Garden | yes | yes |
| Io: Rootbound Return | no: 15 px, 1 of 92 looks | yes |
| Io: Bramble Cradle | yes | yes |
| Io: Defend | seen in the look only (it is over in 0.7 s) | the same |
| Io: Lunara arrives | yes | yes |
| Lunara strikes | yes | yes |
| Io: Envoi arrives | yes | yes |
| Envoi strikes | no: 219 px, 1 of 87 looks (seen once, on an earlier build today; not in the final check) | not seen |
| Io: the Elderwood Guardian | yes | yes |
| Io: her trance begins | yes | yes |
| Io: Moonlight | yes | yes |
| Kore: Gilded Rebuke | yes (16 times) | yes (14 times) |
| Kore: Attack Taunt | yes | yes |
| Kore: Heal Taunt | yes | yes |
| Kore: Sealed Fate | yes | yes |
| Kore: Curtain Call | yes | yes |
| Kore: the Doom Dance begins | yes | yes |
| Flee | seen in the look only (she turns and runs) | not checked |
| Rotwarden: lifts the root | yes | yes |
| Rotwarden: the root falls | no: 64 px, 6 of 22 looks | yes |
| Rotwarden: swipe | no: 66 px, 9 of 61 looks | yes |
| Glowcap: dart | no: 33 px, 1 of 14 looks (once of twice) | not seen |
| Glowcap: nip | no: 16 px, 1 of 19 looks | yes |
| Wisp: cling | no: 74 px, 2 of 17 looks | not seen |
| Wraith: bolts | no: 8 px, 1 of 9 looks | yes |
| Wraith: grasp | yes | not seen |
| Wraith: sweep | no: 77 px, 4 of 15 looks | no: 171 px, 5 of 39 looks |
| Wisp: flicker | not seen | yes (once, on an earlier build today) |
| The wisp's wail and gutter, the wraith's eclipse | not seen since the size table was made | not seen |

What the "no" rows are: an edge of the effect is outside for 0.1 to 0.5 seconds, then the camera has backed out and it
is in. They are mostly the foes' moves, where something of Kore's (her catching a blow) appears that the table did not
expect. Every one of the witches' own moves fits on both shapes except three with a brief 13 to 65 px edge.

**Curtain Call.** Measured: the black moon is 16.5 m across and its middle stands 8.6 m up; the rings on the ground
reach 15.6 m across. Before, on the phone, the camera stood inside the effect (first picture on the sheet). Now the whole
moon and the rings are in the picture with room round them, on both shapes.

## Where the witches faced wrong, measured (angle away from the foes; 0 is straight at them)

| Moment | Before | Now |
|---|---|---|
| Waiting, choosing a move, the opening | 0 | 0 |
| After one of two foes falls | 2 off (they kept facing the middle of where both stood) | 0: they turn to the one left |
| A foe walks up to strike | Io up to 25 off | 4 |
| Io: Moonflower Garden | 114: she turned to a fixed angle, side-on to the foes | 0 |
| Io calls Lunara | 35: she turned to the Moonwell | 0 |
| Io calls Envoi | 33: she turned to where Envoi lands | 0 |
| Io: Moonsteel, Harvest Moon | 82: she turns to Kore, whom she is helping, then back | the same (allowed) |
| Io runs home after Harvest Crescent, Thornwake, Rootbound Return, the Guardian | 180: her back is to the foes for the run | **not changed** |
| Kore, all five of her casts | body 90 (113 at a foe off to one side) | **not changed** |
| Kore when Envoi arrives | 99: she turns to Envoi | **not changed** |
| Being hit | 5 or less | the same |
| Flee | 178: they turn and run | the same (meant) |
| The win pose | they turn to the camera for the bow | the same (meant) |

**Kore's casts are the big one, and I could not fix it here.** Her model is built to cast to her left: every one of her
moves turns her left side to her target, and the effect is placed from that. Turning her body to face the foe would
send her spells off to the side. Her head does turn to the foe (the veil pictures show it). Facing her body at the foe
means re-posing her casts in her own model, which is a model job, not a camera one. What I did instead: her look shot
is taken from between where she faces and where her target stands, so her face is seen three-quarters on.

## The calls I made that you can overrule
1. **Curtain Call shows the whole moon, so the witches are tiny in that shot on the phone** (about 20 px tall; about 45
   on the laptop: my estimates from the pictures). The other way is a nearer shot with the moon's sides cut off.
2. **Pillars of light are counted to 85% of their height** (they fade toward the top): the two trances (12 m) and
   Moonlight (14 m) pull the camera back to hold them. The other way: let them run off the top and keep the witches bigger.
3. **Both witches are always in the wide shot**, even for a move that has nothing to do with one of them.
4. **Every move gets the 0.8 s look**, a plain attack and a foe's move too. It may feel like too much. Limiting it to
   spells, summons and trances is a small change.
5. **No close cut when a blow lands** (the old camera had one).
6. **The look to the wide shot is a cut, not a glide**, so the effect is never seen cut off on the way out.
7. **Io calls Lunara and Envoi facing the foes**, not turned to them.
8. **Io still turns her back to run home.** Making her back-step would need a motion she does not have.
9. **What counts as "the effect":** soft glows to half-way out, thin streaks of light to half their length, flying
   sparks only by sample, and two sheets Curtain Call holds right in front of the lens not at all.
10. **The resting view is fitted above the tallest menu**, so the party is a little smaller while you wait on the phone.

## What is rough
- **Attack Taunt stands far back** on the phone: its ground circle is 8.3 m across for a moment, and the shot is
  fitted to that for the whole move.
- **Defend and Flee never reach the wide shot.** Defend is over in 0.7 s, inside the look. In Flee's look you see her back.
- **On the laptop, the look at Io shows a dark strip at the far left edge** where the painted backdrop ends.
- **The end card comes up over the win pose** (as before); on the phone it covers the witches from the chest down.
- **In a very close view during Curtain Call, the black moon is drawn over Kore's hood**, so her face looks like a mask
  on black. Seen only in the veil test's close-up; in the real shot she is tiny then. I did not look into it.
- **On the phone the move's name box overlaps the frame-rate counter** at the top right (it did before).
- **Some pictures in `screenshots/camera/` are from earlier in the day.** Names ending `-worst` are the worst moment
  found for a move; `-look` is the look shot. I could not clear the folder (a safety check refused the delete), so a few
  older ones remain, for example `phone-jester-jab-look` from before Kore's look was turned to her face, and the two
  Rotwarden root pictures, which have Envoi or Lunara on the field.
- **Two pictures on the sheet show Envoi out during the Rotwarden's move**; that is why there is an orange burst.
- One setting in the code, `turnHome`, does nothing.

## What could not be checked here
- **Motion, pacing and feel.** This machine has no graphics card and draws about one frame a second, so everything was
  checked as stills with the clock stepped by hand. Whether 0.8 s feels right, whether the cuts feel calm, and how the
  backing-out looks in motion are for you to judge on the phone.
- **Real frame rates**, with either the full or the light witches.
- **What the measuring costs on a phone.** Ten times a second the page now walks through the effects and the pieces of
  the witches' models. I expect it to be small beside drawing 1.4 million triangles, but I could not measure it.
- **Sound, touch, and a real Pixel 7a.**
- **Envoi's strike, the wisp's wail, gutter and flicker, and the wraith's eclipse** on the final page: those fights did not get to them in the time a run is allowed. The camera still measures them as they play and backs out to hold them.

## The numbers
| | |
|---|---|
| The page | 7,986,711 bytes before, **8,022,090 after** (8.0 MB both; 35 KB more, under half of one percent) |
| The look at the caster | 0.80 to 0.85 s (147 measured) |
| The wide shot | shortest 0.95 s, longest 16.95 s (the Elderwood Guardian; Curtain Call is 13.4 s) (148 measured) |
| Between two moves | the camera starts easing back to the resting view; if the next move begins at once (as little as 0.05 s later) the next look cuts in. That easing is not a cut |
| Triangles a frame, full witches (the default) | 1.39 to 1.44 million in a normal turn; up to 1.53 million with a summon out |
| Triangles a frame, `?witches=light` | 0.22 to 0.23 million; 0.30 to 0.33 million with a summon out (about a sixth) |
| Page errors | 0 in all 65 runs |
| Coven of the Moon Faire's own files | none changed |

The light witches are Coven's own next level down, with the hat and veil still on. I only looked at them from the wide
shots; how they look up close is for you to judge.

## Kore's veil (the fixed file)
- The fixed `kore_face_veil.js` from the meadow is copied over `source/kore_face_veil.js`; the old one is beside it as
  `kore_face_veil.old.js`. The page is built with the fixed one.
- Checked in the Rotwarden fight with the clock stepped 0.1 s a frame. That is harsher than the arena ever is: the
  battle never takes a step longer than 0.05 s, so at 10 frames a second it plays in slow motion rather than in jumps.
- The camera was held 1.1 m in front of her head (for the test only) and a picture taken at the moment her head moved
  fastest in each move: Attack Taunt (0.94 m a second), Gilded Rebuke (0.64), her trance dance (0.69), Curtain Call
  (0.47), being hit (1.2).
- **Her face stays covered in all five**, at the half see-through fight setting: the veil's fine lines lie over her
  forehead, cheek, mouth and chin, and the hem hangs below her chin. In Gilded Rebuke and Curtain Call her head is
  turned, so those two are judged from a side view, enlarged; the other three are from the front.
- I did not run the old veil for a before picture.
- The pictures are the last row of the sheet (`veil2-*` and `veil3-*` in the folder).

## Kore's cloth: the one-line change
- Done in the arena's copy of `jester_kit.js` (1.0 m is now 3.0 m), marked "Experiment:", saved in
  `source/coven-changes/jester_kit.js`, and the build copies it in.
- **In the arena it changes nothing, and it was not the cause of the slow frames there.** Kore never travels in this
  fight: she casts from where she stands. Counted over one whole Rotwarden fight (Gilded Rebuke, both taunts, her trance
  dance, Curtain Call, and being hit): her feet moved 0 m in every frame, so 0 frames passed 1 m and 0 passed 3 m, at
  0.05 s steps (2,556 frames) and at 0.1 s steps (2,005 frames). The one re-lay is at the start of the fight.
- Nothing in the battle moves her 1 to 3 m in one frame, so nothing needs the old 1 m rule.

## How it is made, for a later session
- **`source/coven-changes/screen.js`** is the changed copy of Coven's `game/battle/screen.js`; every change is
  marked "Experiment:" (25 marks). The settings are together in one block named `STAGED`, with a comment on each. The pieces:
  `fxBox` (the measure), `stagedPts`, `stagedShot` and `stagedStep` (the wide shot), `topLimit` (the black bars), and
  the changed `T.beat` (the look).
- **`source/camera-pre.js`**: the measured sizes, one table for an upright phone and one for a wide screen. A move
  missing from it is still held whole; the camera just has to back out as the effect grows.
- **`source/arena-page.js`** reads the two switches. **`source/build.sh`** copies the four changed Coven files in and
  builds the page (`sh source/build.sh`).
- **`source/tests/`**:
  - `patch_screen.py` and `patch_kit.py` make the two changed files again from Coven's originals.
  - `camera_test.py` plays chosen moves, steps the clock by hand, measures and takes the pictures.
  - `make_pre.py` prints the yes/no table from its logs and writes `camera-pre.js`.
  - `rest_test.py` (waiting), `veil_test.py`, `relay_test.py` (the cloth count), `camera_sheet.py` (the sheet),
    `runs.sh` (which moves go in which run).
  - `results-camera/` holds the final logs and `summary.txt`.
- To measure a new move: play it with `camera_test.py` on both shapes, then `make_pre.py <phone logs> <laptop logs> --write`,
  then build.
- The laptop numbers and the phone's big moves were run on the final page. The phone's other numbers and most of the
  phone pictures were taken just before the last change (keeping shots under the black bars), which by its own
  arithmetic does not move anything on the phone; I did not re-run them to prove it.
- Scratch work and notes are in `/home/claude/work/arena/camera/` (`NOTES.md`).

## The coordinator's check (Dec 7, 2026)

- Looked at the sheet, and at `new-curtain-at.jpg` and `phone-io-flame-look.jpg` at full size: the whole black moon and
  its ground rings are in the phone picture with room round them, and the look shot shows Io's face under her hat.
- Opened `arena.html?fight=pair` at phone size, with the full witches and with `&witches=light`, for a minute each: no
  page errors, no requests to the internet. The corner read 1.36 to 1.44 million triangles full and 0.26 million light.
- Coven of the Moon Faire and Eleven Altars: no changed files.
- Not re-run by the coordinator: the fits-whole table, the facing angles, the veil and cloth counts. Those are the
  helper's results.
- The older pictures the helper could not delete from `screenshots/camera/` were left where they are.
