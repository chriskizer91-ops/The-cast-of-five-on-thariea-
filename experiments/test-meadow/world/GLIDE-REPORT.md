# The test meadow: the flying posture, and Kore's veil (Dec 7, 2026)

(Written by the helper that built it. This is a test, not a decision. Coven of the Moon Faire, Eleven Altars and the
veil-and-brim experiment were only read: no changed files in any of them. The arena folder was not touched.)

**Chris's two asks, Dec 7, 2026, his words:**
1. "the way the witches glide can we make that look cooler like get like make them in a more like organic flying posture?" (with his picture, `reference/glide-reference-from-chris.jpg`)
2. After playing at 10 to 12 frames a second: "Also Kores veil is flopping so much when she moves that her face ends up showing."

## Look at these first

- `glide-sheet.jpg`: one tall picture for the phone (1080 x 7870). His picture at the top, then old against new for each witch from three sides, both together, a banked turn, going up, and phone size.
- `veil-sheet.jpg`: one tall picture (1080 x 4740). Old veil against fixed veil at the worst moments, with how much of her face is covered.
- `test-meadow.html`: the page, rebuilt in place. Add `?glide=old` to the address for the old hover, `?veil=old` for the old veil.
- `screenshots/glide/` (22 pictures) and `screenshots/veil/` (24 pictures): each picture on its own.

## 1. The flying posture

**What she does now when she glides (both witches, and the follower too):**
- Her whole body tips forward about her waist: 60 degrees at running speed and faster. (Before, Io sat cross-legged and Kore stood, both tipped a stiff 31 degrees about their feet.)
- Head lifted to look ahead. Arms out to the sides like wings, a little swept back, elbows soft, hands open.
- Legs trailing with the knees bent and the boots up behind. The two legs are different: the right knee is bent more than the left.
- Alive, not frozen: a slow bob (3.5 cm up and down, once every 5 seconds), arms and legs drifting a little at their own pace, a small sway.
- She rolls into turns (up to 30 degrees; 16 in the sheet's picture), and looks into the turn.
- A little more tip when dashing in the air (+9 degrees) or dropping fast (+8), with the arms swept further back.
- Coming down, in the last 0.9 m she swings back toward upright, so she lands on her feet.

**Io.** Her hair and skirt lie back along her body and flutter slowly. Her sleeves trail back from her arms. Her hat stays on her head (58 cm brim, unchanged).

**Kore.** Her great veil, tiers, falls and apron stream back behind her. Her horns and pompoms keep their shape and swing a little. Her face veil stays over her face, closed.

**What trails, what cannot, and why:**

| Part | How it is driven | Trails? |
|---|---|---|
| Io's hair and skirt | short chains of bones that hang "down" in her own space | Yes. When she tips forward they lie back along her by themselves; I added a small push toward her back and a slow flutter. |
| Io's sleeves | rings that slide along her arm toward her feet | Yes, they hang back from her arms. |
| Io's hat | a fixed shape on her head bone | No. It stays on, but its soft tip cannot bend back. |
| Io's bodice and robe top | fixed to her body | No. |
| Kore's great veil, tiers, falls, apron, skirt | real cloth, worked out in the world | Yes. Her own speed drags them back; I added air from ahead and below while she flies. |
| Kore's horns, pompoms, bell | springs | A little swing only. They are stiff by design. |
| Kore's face veil | real cloth pinned under her cap | Held over her face on purpose (see part 2). |

**Where it falls short of his picture (honest):**
- The robes do not billow and flare wide as painted. Io's skirt trails as one long shape; Kore's tiers stream as one mass, not separate ruffled layers.
- Io's boots mostly hide inside her long dark underskirt; from behind you see them at the hem. No bare legs show (my call, below).
- Io's hair lies along her back; it does not whip about in big curls.
- The arms are held fairly straight, like a "T". A painter's looser arms would need more hand-tuning.
- Io's right boot comes up through the back of her dark underskirt at the hem. It reads as a kicked-up boot, but it is a boot passing through cloth.

**The other air states (my calls; Chris can overrule any):**
1. **Gliding** (jump held while falling): the flying pose.
2. **Soaring after a Moonleap or an updraft**: the flying pose as soon as she is no longer going up fast (under 3 m a second), whether jump is held or not. Jump let go (the fast drop) is the same pose tipped 8 degrees further.
3. **Going up** (a jump, a Moonleap's climb, riding an updraft): a lighter upright pose, tipped only 5 degrees: arms a little out, legs loose, toes pointed.
4. **Plain falling** (jump not held): the same light pose, tipped up to 16 degrees.
5. **Hanging in the air with no forward speed**: a half-upright float, 38 degrees, arms a little higher and wider. The tip grows to 60 as she picks up speed.
6. **Kore no longer plays her own canned jump move** when she leaves the ground; she goes into the light pose instead. (With `?glide=old` she still does.)
7. **Io's skirt is kept modest.** Tipped forward, the game's camera looks straight up a trailing skirt. A bigger billow (closer to the picture) showed her bare legs from behind, so I kept the lift small.
8. **The follower** uses the same poses. She flies about 7 m behind (that is the game's own following, unchanged).

**The numbers:**
- Forward tip: 38 degrees with no speed, 60 at speed, up to 77 dashing and diving. Measured in the page: 60.9 (Io), 59.9 (Kore).
- Blend times: into the flying pose about 0.5 s; out about 0.45 s (the flare, then touching down). The biggest change of tip in one frame, through a whole jump, glide and landing: 6.5 degrees at 30 frames a second (it was 23 before I added the flare).
- Page size: 9,098,779 bytes before, 9,113,050 after (14 KB more; it is all code).
- Triangles: unchanged. 2,498,432 drawn in the same view, old and new. No new pictures or models.
- Page errors: none, in all 20 or so test runs (Laptop and Phone settings).

## 2. Kore's face veil

**What was wrong.** The veil's cloth hung loose in the still air of the world. Every stop, turn, jump, fall and dash threw it about at her full speed, and it lifted off or was pushed through her face.

**What changed** (in this folder's own copy, `source/kore_face_veil.js`; the veil-and-brim file is untouched; the interface is exactly the same, so the arena can take the file as it is):
1. **It rides with her head.** It now feels a tenth of her movement, not all of it. It still sways and lags, gently.
2. **A leash.** No point of the veil may stray from its place on her face by more than a set distance: at the hem 3 cm out, 2 cm sideways, 2 cm down, 1 cm up; less higher up. The hem hangs 4.5 cm below her chin, so it cannot lift clear at any frame rate.
3. **Held a little firmer while she flies** in the new pose. (The arena has no flying pose; this part simply does nothing there.)
4. **A long step in one frame** no longer lays the veil afresh unless she moved over 3 m (it was 1 m).

**How much of her face stays covered** (the least it ever was in each whole movement; old -> new):

| Movement | 60 frames a second | 20 a second | 10 a second |
|---|---|---|---|
| Run, then stop | 0% -> 100% | 0% -> 100% | 3% -> 100% |
| Sharp turns | 0% -> 100% | 0% -> 100% | 3% -> 100% |
| Dash, then stop | 0% -> 100% | 0% -> 100% | 3% -> 100% |
| Jump and landing | 0% -> 100% | 0% -> 100% | 3% -> 100% |
| A long fall (14 m) | 0% -> 100% | 6% -> 100% | 8% -> 100% |
| Her spin (twirl) | 100% -> 100% | 100% -> 100% | 100% -> 100% |
| Her strike (Gilded Rebuke) | 100% -> 100% | 68% -> 100% | 67% -> 100% |
| Her dance | 9% -> 100% | 69% -> 100% | 71% -> 100% |
| Gliding in the new pose | 0% -> 100% | 2% -> 100% | 100% -> 100% |

- Measured by 144 points on her face, each looked at from straight in front and from 40 degrees to each side.
- The hem now moves 1 to 2.6 cm from its place. Before, it flew up to 24 cm.
- Also checked in the real page at slow frames: running then turning straight back, the old veil bared her whole face; the fixed one stayed closed (bottom of `veil-sheet.jpg`).

**Honest notes:**
- In none of these tests did the fixed veil uncover her.
- It is calmer than before, so it may read a little stiffer. If Chris wants more sway, the leash and the "rides with her" numbers are one line (`VEIL_FIX`).
- Her spin was never the problem: she turns on the spot. Moving across the ground was.
- The old veil sometimes looked fine at 10 steps a second only because it was laid afresh after every long step.
- I did not test the arena itself (not my folder). Its fight moves that travel (lunges) should behave like "dash" and "strike" above.

## What is rough

- The points listed under "Where it falls short of his picture".
- Going up, the light pose is plain: she looks close to standing.
- In the game's own camera the flight sparkles (the game's, from before) cover much of the witch you play. The close-up proof pictures hide them; the sheet says so.
- A short hop with jump held now tips her to almost 60 degrees for a moment before she lands. It may feel like too much for a small hop; one number (`inRate`) slows it.

## What could not be checked here

- **Motion and real frame rates.** This machine has no graphics card: about 1 frame a second. Only still pictures and measurements were judged. How the blend, the bob, the bank and the cloth look moving needs the Pixel 7a and the MSI laptop.
- **Touch**, **Edge**, and the **arena**.

## How it is made (for a later session)

- **`source/coven_chars.js`** (the witches' bridge): a new group tips her model about her waist (1 m up). `flightPose()` runs every frame: it eases into and out of the flying pose, works out the bank from how fast she turns, the bob, the flare near the ground, and the wind on Kore's cloth. All the numbers are together in `GLIDE` at the top.
- **`source/glide_patches.mjs`**: the pose itself. One new held pose, `'air'`, is added to COPIES of Coven's files while the page is bundled (`jester_kit.js`: a new stance; `io_plus.js`: a new held move, and a push on her hair and skirt chains). Each has two sets of numbers, "rise" and "fly", and slides between them. Every change is marked "Experiment:" and must be found exactly once or the build stops.
- **`source/meadow_play.js`**: tells the pose what she is doing (gliding, speed, dashing, dropping, height above the ground). The old stiff tip is kept only for `?glide=old`.
- **`source/kore_face_veil.js`**: the fixed veil, with a note at the top saying what changed. `source/build.mjs` uses it. (`setup.sh` still copies the old one into the work folder; it is no longer used.)
- **Tests** in `source/tests/`: `glide_shots.py` (the pictures in the real page), `make_glide_sheets.py` (the two sheets), `veil-results.json` (all the veil numbers), and `pose-lab/` (a small page with only the two witches, which loads in 5 seconds: used to tune the pose and to measure the veil; its files expect to sit in `/home/claude/work/meadow/glide/lab/`).
- Build as before: `cd /home/claude/work/meadow && node <world>/source/build.mjs`.

## The coordinator's check (Dec 7, 2026)

- Looked at both sheets and at `io-new-behind`, `kore-new-behind` and `together-close` at full size. The pose reads as
  flying: body tipped forward, arms out, legs trailing. Kore's cloth streams well. Io reads as a stiff "T" from behind,
  and her boots are lost in her dark underskirt, as the report says.
- Opened the rebuilt page in a phone-shaped window on the Phone setting for a minute: no page errors, no requests to
  the internet, the same four buttons as before.
- Coven of the Moon Faire, Eleven Altars and `experiments/veil-and-brim/` have no changed files.
- Not re-measured: the tilt angles, blend times and the veil's coverage table. Those are the helper's numbers.
- The fixed veil has been handed to the arena's camera helper to build into the arena.

## Added by the coordinator, Dec 7: the 1.2 frames a second when jumping

Christopher, Dec 7, on his Pixel: "In the meadow when I jump near a tree, especially with the trees in between the camera
and the witch it dropped to 1.2 frame per second".

**Cause.** Kore's model lays all her cloth afresh whenever she moves more than 1 m in one frame. That rule is meant for
teleports, and it costs about 90 cloth steps in a single frame. A Moonleap goes up at 24 m a second and a dash in the
air at 26, so once the page is at 20 frames a second or slower (trees in view do that on the phone), every frame of the
leap passed 1 m and paid that cost. The slow frames kept it slow.

**Fix.** The line is now 3 m (the fastest real move is about 1.8 m a frame). One number, in `source/glide_patches.mjs`.
`?cloth=old` gives the old 1 m. The face veil had the same rule; its fix (above) already moved it to 3 m.

**Measured here** (`source/tests/time_thinking.py`: the time the page spends working out one frame, not drawing it, on
this slow machine; both witches moved by hand):

| How far she moves in one frame | Before | After |
|---|---:|---:|
| Standing still | 57 ms | 71 ms |
| 0.8 m | 285 ms | 77 ms |
| 1.2 m (a Moonleap at 20 frames a second or slower) | 975 ms | 80 ms |
| 1.7 m (a Moonleap and a dash together) | 888 ms | 81 ms |

**Not known:** what the phone's frame rate is near trees once this is gone. The trees themselves still cost what they
cost; this only removes the collapse. Only the Pixel can say.
