# The test meadow, step 3: joined (Dec 8, 2026)

Written by the Opus 5.5 helper that built it. This is a test, not a decision. Eleven Altars, Coven of the Moon Faire and
the `arena/` folder were only read: no changed files in any of them (checked with `git status`).

**Chris's asks (his words):** Dec 7: "corrupted animals that you like, heal and help and then there should be also
beasties throughout the wild that are random encounters that take you to a battle." Dec 8: "Yes, let's begin step 3."
And: "reduce the amount of grass by half ... as long as there's enough grass to like show wind effects."

## Look at these first

- `joined-sheet.jpg`: one tall picture for the phone (1080 x 5133).
- `test-meadow.html`: the page, rebuilt in place. One file, **17.2 MB** (it was 9.1), works offline.
- `screenshots/joined/`: every picture on its own (32).

## What was built

**1. Half the grass.** Half of what was drawn, on both settings: the near ring now draws 42.5% of Eleven Altars'
blades (was 85%), the far ring 27.5% (was 55%). `?grass=old` brings back step 1's grass.

**2. Corrupted deer, cured in real time.**
- Five red deer graze along the blight's meadow side, 30 to 60 m apart. They are awake by default. Only the nearest few
  move at once: 4 on the Phone setting, 8 on the Laptop.
- They see a witch, give a pink spark, chase and lunge. This is Eleven Altars' own creature code, unchanged.
- **Cure** is Eleven Altars' small spell.
  - Io throws one homing starbolt, and can cast again after 0.32 s.
  - Kore throws three sparks fanned out, and can cast again after 0.42 s.
  - It aims itself at the corrupted animal nearest ahead of the camera.
- **Blade** follows Eleven Altars' light blade strikes: a combo of three quick strikes.
  - **Eleven Altars differs from my proposal here.** Its blade is gentle, but it does not only push the animal off:
    each strike also wears a little of the curse away. So Blade calms too, more slowly than Cure. It also makes the
    animal flinch and slows it down.
  - On top of that, the strike pushes the animal back 2 m and breaks off its lunge (my addition).
- A deer's curse is 75. Alone, Io calmed one with 4 Cures and 1 Blade.
- Calmed, it plays Eleven Altars' own moves: calmed, then thank-you, then back to the wild. It stays cured for the visit.
- **Her light (health):**
  - A lunge that lands takes 15 of her 100 light and knocks her back.
  - The light comes back at 5 a second, after 3 s without a hit.
  - Calming an animal gives both witches 12 light.
  - At 0 the screen fades. Both witches wake at the nearest lesser altar or the camp, facing it, with full light.
    This is what Eleven Altars does (it uses the nearest lit altar or the start).
  - If the other witch runs out of light, she is gone 5 s and comes back with 60 (Eleven Altars).
- **The other witch helps,** as in Eleven Altars. About once a second she casts at an animal within 26 m, or uses
  her blade if one is closer than 2.6 m. In a run where Kore helped, Io cast once and Kore four times.
- **Both witches face what they cast at,** and hold it for about half a second.
- `?creatures=off`: no animals.

**3. Random encounters open the arena.**
- The arena page is carried inside the meadow's file as text. The build reads it from `arena/arena.html` each time,
  so rebuilding picks up a newer arena.
- When the first fight starts, a frame is made from it. Later fights use the same frame again.
- **The transition:** the night closes in from the screen's edges in half a second, with a faint gold rim and no
  flash. The world pauses and its picture is hidden.
- **The arena comes up:** its own opening shot (the painted backdrop and the two witches) shows about 1.4 s after the
  fight starts.
- **At the end:** when the player leaves the end card, the frame is hidden and the night opens back onto the world.
  - Won or fled: the witches are exactly where they were.
  - Lost: they wake at the nearest lesser altar or the camp.
- `?encounters=off` turns encounters off. `?encounter=now` (or `=pair`, `=mixed`, `=tough`) starts one at once.
  `MEADOW.encounter('pair')` does the same for tests.
- `?witches=light` in the meadow's address is passed on to the arena. The default stays full size.

**4. The screen.**
- **Phone:** two new round buttons, **Cure** above Jump and **Blade** above Dash. They are dimmed when no corrupted
  animal is near.
- **Laptop:** F or a click is Cure (Eleven Altars' keys). C is Blade. These are shown only on the laptop's start screen.
- **One small light bar,** top middle. It shows only while an animal is near or she is hurt. On an upright phone it
  sits under the corner numbers.
- No other new text stays on screen. The first time a deer notices her, a short hint tells her which buttons to use.

## The numbers

**The page:** 9.1 MB before, **17.2 MB** after (17,210,927 bytes). The arena carried inside it is 8.08 MB.

**The grass** (640 x 400 window, as in step 1). "Blades" are the blades sent to be drawn, in the rings near the camera.

| | Phone: before | Phone: after | Laptop: before | Laptop: after |
|---|---:|---:|---:|---:|
| Start view: grass blades | 20,460 | 10,230 | 176,860 | 88,426 |
| Start view: grass triangles | 102,300 | 51,150 | 884,300 | 442,130 |
| Start view: the whole frame | 1.83 M | 1.77 M | 2.94 M | 2.50 M |
| Heaviest view: grass blades | 58,460 | 29,065 | 313,665 | 156,816 |
| Heaviest view: grass triangles | 292,444 | 145,211 | 1,589,641 | 784,300 |
| Heaviest view: the whole frame | 2.49 M | 2.34 M | 5.46 M | 4.64 M |

**Triangles a frame with the animals awake** (against step 1's 1.83 / 2.49 million on the Phone and 2.94 / 5.47 on
the Laptop):

| | Phone | Laptop |
|---|---:|---:|
| Start view (the deer are 220 m away, asleep) | 1.77 M | 2.50 M |
| Step 1's heaviest view (2 deer awake) | 2.41 M | 4.74 M |
| The heaviest view looking at the deer (4 awake on the Phone, 5 on the Laptop) | 2.12 M | 3.52 M |

- Each deer is 30,016 triangles.
- An awake deer is drawn even when it is off screen. That is Eleven Altars' own choice, and I kept it.
- The frame is lighter than step 1 everywhere I measured.
- I did not re-run step 1's 120-view search for the heaviest view.

**Encounter odds (my proposal, flagged for Chris):**
- **Chance per metre walked:**
  - 1 in 700 in the open meadow
  - rising to 1 in 260 at the blight's edge
  - 1 in 190 deep inside the blight
- **A calm spell** after every fight: the next 200 m walked bring none. That is about 30 s at a run. After the start
  of the game it is 120 m.
- **With the calm spell, at a run (7 m a second), on average:**
  - about one fight every 2 minutes in the open meadow
  - one a minute near the blight
  - one every 55 s deep inside it
- **Never:** in the camp's circle (50 m), within 30 m of a lesser altar, in the air, swimming, while talking, or while
  corrupted deer are chasing her (that is already a fight).
- **Which fight:**
  - the pair, most of the time
  - the mixed group 15% of the time in the meadow, rising to 35% in the blight
  - the tough one only more than halfway into the curse, 15% of the time there
- All of these are numbers at the top of the encounter part of `source/meadow_play.js` (`ENC`).

## What was checked here (driven by hand in headless Chrome; 0 page errors in every run)

| Check | Result |
|---|---|
| Walk east toward the blight with W held until a deer noticed Io; it lunged; the lunge landed (light 100 to 85) | yes |
| Blade on it: its curse went 75 to 70, and it was pushed from 0.5 m to 2.1 m away | yes |
| Cure it to the end (Kore's help switched off for clear pictures): 4 Cures | calmed |
| Calmed, then thank-you, then back to the wild played | yes |
| The same with Kore helping (an earlier run): Io 1 cast, Kore 4 | calmed |
| Encounter, won (the Glowcap pair) and back: Io at the same spot before and after, to the hundredth of a metre | yes (run twice, the second on the final page) |
| Encounter, fled (the pair): same spot | yes |
| Encounter, lost (the Rotwarden, both witches at 1 Life, from deep in the blight): woke at the lesser altar by the blight, light full | yes |
| In all three: the meadow drew 0 or 1 frames while the arena was open (1 is the frame already under way), and drew again after; the arena's frame had no 3D canvas left after the fight | yes |
| The arena told the meadow the right result (won, fled, lost) | yes |
| `?witches=light` reaches the arena (it reported "light"; without it "full") | yes |
| Encounters from walking (the fight replaced by a counter): one came after 174 m walking east from the camp. With the chance made 20 times higher, none came in the camp circle, near an altar or in the air | yes |
| Phone, upright 412 x 880 and sideways 880 x 412: the four buttons are clear of the middle; the bar shows with a deer near | yes |

**How the fights were played:**
- I chose the fights' results with test hooks: the foes' Life set to 1 to win, Flee chosen every turn to flee, the
  witches at 1 Life to lose.
- Coven's own players chose the moves.
- The fight's clock was stepped by hand. While it was, the arena's drawing loop was held, so each run fit in about
  two minutes.
- The cure, win and flee runs used the page from before three small last changes: the bar's place on an upright phone,
  the facing at the altar, and the encounter numbers. The final page re-ran the win, the loss, the phone screen and the
  odds.

## Every call I made that Chris can overrule

1. **Cure and Blade on the phone** (the coordinator's proposal, which I built): two round buttons above Jump and Dash.
2. **Blade calms a little, as Eleven Altars' blade does.** On top of that, it pushes the animal back 2 m. That push is
   mine; Eleven Altars' blade only makes it flinch.
3. **Aiming falls back to the nearest animal.** If no animal is ahead of the camera, Cure aims at the nearest one
   within 30 m (Eleven Altars would throw it straight ahead).
4. **Her own moves for Cure and Blade:**
   - Cure: Io's quick throw; Kore's Ill Omen.
   - Blade: Io's sickle; Kore's Gilded Rebuke.
   - A move stops when she runs on, so she never slides.
   - Kore's casts still turn her side-on (the step 2c model job).
5. **Five deer** at the blight's meadow side. A red deer's numbers are the Heartwood's (curse 75, a hit of 15).
6. **The light bar** is top middle (under the numbers on an upright phone). It shows only near animals or when hurt.
7. **The encounter numbers above.** They include no fights while deer are chasing her.
8. **The frame is kept after the first fight** so later ones open faster. That costs memory (below). The other way is
   to make it afresh each time, which means a slower start for every fight.
9. **The waking spot:** at a loss in a fight, or at 0 light, both witches wake at the nearest lesser altar or the camp,
   facing it.
10. **The transition** is a half-second iris to the night's violet with a faint gold rim, both ways.

## What is rough

- **No heavy blade swing** (hold) and **no blade models.** Eleven Altars' blades are fitted to its own witches' arms,
  not Coven's. The strike is a crescent of light and her own move.
- **Coven's moves are long** (1.5 to 3.4 s) and are cut off when she moves. They will look abrupt sometimes.
- **I did not look closely at the moves I picked** for Kore's Cure and for both witches' Blade. They play without
  errors, but I only saw Io's cast in the pictures. They are one line each in `CURE` and `BLADE`.
- **The deer are dark and small in the meadow's grass** from the game camera. The sheet's cure pictures use a camera
  placed to the side; the first one (noticing) is taken from 34 m away.
- **The first fight waits on the arena loading.** Here (no graphics card) the fight's 3D took about 15 s to build.
  Its opening shot covers the wait: the painted backdrop and the witches show at 1.4 s, and "Skip intro" is there.
  How long it takes on the Pixel is not known.
- **Only the red deer.** Eleven Altars' other animals are left out to keep the page small.
- The corner numbers show "…" for the first moment after the arena closes.

## What could not be checked here

- **Real frame rates.** This machine has no graphics card and draws about 1 frame a second, so the numbers in the
  corner mean nothing here. The real test is the Pixel 7a and the MSI laptop: walk to the blight's deer, cure one, and
  let a fight come.
- **Touch, feel and motion.** Nobody touched the buttons. The iris, the cut-off moves, the knock-back and the arena
  opening were judged only from stills.
- **Memory.** I measured only the page's script memory (Chrome's own count). It went from 310 MB before a fight to
  600 MB during it, and stayed at about 495 MB after, because the arena's page is kept for the next fight. The memory
  the graphics use (textures, models) cannot be measured here. Two full 3D pictures are never drawn at once: the
  meadow's picture is hidden and stops drawing during a fight, and the arena lets its 3D go after.
- **Edge, and sound.** The arena's fight sounds were not listened to.
- **The 120-view heaviest search** was not re-run.

## What the arena might want (nothing under `arena/` was changed)

- **Needed, and worked around here:**
  - The arena reads `?witches=light` from its own address. A frame made from text has no address.
  - In the meadow's copy only, the build makes that one line read `window.ARENA_Q` first.
  - Suggested change inside the arena: also accept `witches` in the `arena-start` message (or read `window.ARENA_Q`).
    Then the meadow's build would need no change to the arena's text.
  - If that line changes in a later arena, the meadow's build still works but prints a warning, and the switch is not
    passed on.
- **Nice to have:** a message such as `{type:'arena-shown'}` when the fight's first picture is up. The meadow now
  looks inside the frame for the battle screen, which works only because the frame shares the page's origin.
- **Worked as written:** the hand-off itself (`arena-ready`, `arena-start`, `arena-result`).

## The wind (for a later step: "the wind is a big part of how things are going to happen")

- **How the grass moves now:** Eleven Altars' grass shader (`world.js`, about line 330) bends each blade by two sine
  waves of time and place: `sin(uTime*1.5 + x*0.11 + z*0.08)*0.5 + sin(uTime*3.3 + x*0.6)*0.12`.
- **One wind drives it:** always the same direction, `(1, 0.35)`, about east-north-east, and the same strength. There
  is no wind setting to change; only the clock (`uTime`) moves it.
- **Elsewhere:** the flowers (about line 377) and the trees and bushes (about line 435) sway by their own small sines.
- The wind at the meadow's edge (`windAt`) only pushes the witches; it does not touch the grass.
- **For a gust passing over the meadow,** a later step could add three uniforms to the grass shader, and the same to
  the flowers and trees, through `meadow_patches.mjs` like the other shader changes:
  - `uWindDir`: the direction
  - `uWindAmp`: the strength
  - `uGust`: a band, `smoothstep` of `dot(wp, uWindDir) - uTime * speed`, that leans the blades further as it rolls
    over them
  - The same three numbers could drive the particle streaks that `windFx()` already draws at the edge.

## How it is made (for a later session)

- **Build:** `cd /home/claude/work/meadow && node <world>/source/build.mjs`, as before.
  - `build.mjs` now also reads `../arena/arena.html`, makes its one switch line read `window.ARENA_Q` first, and
    writes it into the page as JSON, with every `<` written as `<`.
  - It goes in a `<script type="application/json" id="arenaSrc">` block in `page.html`. The meadow parses it once,
    when the first fight starts, and makes an `<iframe srcdoc>` from it.
- **`source/meadow_play.js`:** every change is marked "Experiment (step 3)".
  - `GRASS_HALF` and `thinGrass()`.
  - `DEER_AT` and `wakeCreatures()`.
  - The curing part: `CURE` and `BLADE` (the numbers), `cast`, `blade`, `taint`, `overwhelm`, `wakeNearest`,
    `allyThink`.
  - `fightUI()`.
  - The encounter part: `ENC` (the odds), `encounterTick`, `startEncounter`, `arenaFrame`, `openArena`,
    `onArenaResult`, `irisTo`.
  - `MEADOW.onStagedFight` now opens the arena.
- **`source/coven_chars.js`:** `playMove`, `stopMove`, `moveName` (her own moves for Cure and Blade).
- **`source/page.html`:** the two buttons, the bar, the hurt glow, the fade, the iris and the frame's style.
- **Tests,** in `source/tests/`:
  - `joined_grass.py`: grass numbers and pictures.
  - `joined_play.py`, in parts: `cure`, `win`, `flee`, `lose`, `phone`, `odds`, `tris`. Each writes `joined-<part>.json`.
  - `make_joined_sheet.py`: the sheet, and copies the pictures.
  - The fight tests step the arena's clock with its own `__battle.step` and hold its drawing loop while they do.
  - Test-only switches in the page: `S.noDraw` (think without drawing), `S.noAllyHelp`, `__M().loop()`.
- **Built from:** Eleven Altars and Coven at the same commits as step 1, and `arena/arena.html` of Dec 7, 20:02.

## The coordinator's check (Dec 8, 2026)

- Looked at `joined-sheet.jpg` at full size.
- Opened the page in a phone-shaped window (412 x 880, touch on) on the Phone setting: no page errors, no requests to
  the internet; the buttons showing were Io, Talk, Blade, Cure, Dash and Jump.
- Opened it again with `?encounter=pair`: the arena came up over the meadow inside the same file, on the two-Glowcap
  fight ("The Glowcaps close in!"), with no errors.
- Coven of the Moon Faire, Eleven Altars and `arena/` (apart from the other helper's own `arena/kore-casts/` folder)
  have no changed files.
- Not re-run by the coordinator: the cure, win, flee and lose play-throughs, the triangle and grass counts, the
  encounter odds and the memory figures. Those are the helper's results.
