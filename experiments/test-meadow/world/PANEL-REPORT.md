# The test meadow: the test panel (Dec 8, 2026)

(Written by the helper that built it. A test tool, not a decision. Nothing under `arena/` or `trees/`, and nothing in
Coven of the Moon Faire or Eleven Altars, was changed. Christopher approved the step: "Yes, let's continue with the next step".)

## Look at these first

- `panel-sheet.jpg`: one tall picture for the phone (1080 x 7660). The normal screen before and now, the panel upright and
  sideways, every group of switches, what some switches do, the check of every switch, the test running and its results,
  a fight with the light witches, and the thinking-time table.
- `test-meadow.html`: the page, rebuilt in place. 20,787,643 bytes before, 20,816,842 after (29 KB more, all code).
- `screenshots/panel/` (45 pictures): each on its own.

## What the panel has

Tap the small numbers in the top left corner: the panel opens (at the top when the phone is upright, on the right when
sideways). The X closes it. Closed, the page looks and plays as before: same picture, 1,615,890 triangles before and now.

1. **Live numbers**, averaged over the last 3 seconds, twice a second: frames a second; milliseconds a frame spent
   THINKING (posing, cloth, the world); milliseconds in the DRAW call; the rest of each frame (the waiting, mostly for the
   graphics chip); triangles; draw calls. The panel says plainly when the graphics chip's own time cannot be read. If the
   phone's browser does let it be read, the panel shows it.
2. **Where the thinking goes**: posing the witches, split into Kore's cloth, her veil, her springs, and Io's hair and skirt.
   Then moving them, ground and grass, placing trees and plants, deer, sparks, camera and light, and everything else.
3. **Switches**, each with one plain line:
   - The witches: Full / Light (Coven's own lighter level, hat and veil on) / Hidden. The witch you are not playing:
     Shown / Hidden. Their little lamps: On / Off.
   - How they move: all their motion (On / Frozen), Kore's cloth (On / Frozen), Kore's face veil (On / Off), Io's hair,
     skirt and sleeves (On / Frozen).
   - The meadow: Trees (New / Old / Off), Grass, Flowers and small plants, Rocks and crystals, Deer, Water.
   - Air, light and screen: Haze, Sky (Full / Plain), Glow (only on Laptop and 10M View; already off on Phone), Fireflies,
     Sparks, Last copy to the screen (On / Skip). Shadows: the page draws none, so there is nothing to switch.
   - Drawing: Sharpness (Full / 3/4 / Half), View distance (Normal / Short).
   - "Put every switch back".
   Everything takes effect at once except Trees New to Old (or back). That one reloads the page by itself, on the same
   setting, with the other switches kept and the panel open again (7 s here).
4. **Run the test**: one tap, then hands off. Shown in a small strip at the top with what it is doing, how many steps are
   left and a Stop button. Standing: it measures "as it is", then switches off 23 pieces in turn (0.8 s to settle, then 2.5 s
   measured each), then "as it is" again. Gliding: it lifts the witch 12 m and glides her in a slow circle (24 m out, 9 m a
   second; Kore flies beside her), and does it again for the 12 pieces that matter in the air. Then it sets them back where
   they stood. Every switch goes back too. About 2 minutes 10 seconds on the phone, plus a few seconds to make the lighter
   witches the first time.
   The results come up at the top of the panel. There are two small tables, standing and gliding: each piece, frames a
   second with it off, the gain, and thinking and draw milliseconds. They are sorted biggest gain first, and a warning shows
   if the phone slowed down by itself during the test. "Copy results" copies the full text. The same text is in a box he
   can long-press. Results stay until "Close results".
5. **The fights**: the Witches switch reaches the arena. With it on Light, a fight started from the meadow used the light
   witches: 0.16 million triangles in the fight's opening, against 1.34 million with the full ones. Nothing under `arena/`
   was changed: the meadow sets the arena's own `ARENA_WEIGHT` just before each fight starts, because the arena makes its
   witches afresh for every fight.

## How he uses it (three steps)

1. Open the meadow on the Phone setting. Walk somewhere typical (trees ahead, grass around) and stop.
2. Tap the small numbers in the top left, then tap "Run the test". Put the phone down for about 2 to 3 minutes and keep the
   screen on.
3. When the table shows, tap "Copy results" and paste it to Claude. If copying is blocked, long-press the text box, then
   Select all, then Copy.

(Running it twice, a minute apart, tells us whether the phone getting warm moves the numbers.)

## Thinking time, measured here (this machine's milliseconds, not the phone's: only the proportions carry over)

One frame's thinking (everything but drawing), frames stepped at 0.05 s (about the phone's pace), woodland edge, Phone
setting. Measured with the panel's own stopwatches (`source/tests/panel_thinking.py`, `panel-thinking.json`).

| With this off | Standing | Gliding | of which Kore's cloth | her veil |
|---|---:|---:|---:|---:|
| As normal | 41.4 | 41.4 | 36.5 | 2.0 |
| Witches at the light level | 5.4 | 5.6 | 1.4 | 1.8 |
| The other witch (Kore) hidden | 1.7 | 1.6 | 0 | 0 |
| Both witches hidden | 1.1 | 0.9 | 0 | 0 |
| All their motion frozen | 1.0 | 1.0 | 0 | 0 |
| Kore's cloth frozen | 3.6 | 4.2 | 0 | 1.9 |
| Kore's face veil off | 39.4 | 41.2 | 36.6 | 0 |
| Io's hair and skirt frozen | 39.5 | 40.3 | 35.3 | 2.0 |
| Deer off | 43.1 | 40.2 | 38.0 | 2.1 |
| Trees off | 42.1 | 41.5 | 38.7 | 2.1 |
| View distance short | 39.4 | 39.6 | 35.4 | 2.0 |
| Sparks off | 40.5 | 40.0 | 35.8 | 2.0 |

The numbers wobble by about 2 to 5 ms from run to run. Io's hair and skirt cost about 0.5 ms; placing trees and plants
about 1 to 2 ms; the deer about 0.3 ms when you stand near them; the world's own update, the camera and sparks under 0.2.

**What it suggests:**
- **Kore's full-detail cloth is nearly all the thinking: about 36 of 41 ms.** If the phone thinks at a similar speed, its
  frame rate cannot pass about 24 a second whatever the graphics chip does. Only the phone can say.
- It gets worse as the frame rate drops. The cloth takes a fixed small step (1/120 s), so a slow frame needs more of them:
  2 a frame at 60 frames a second, 4 at 30, and 5 (the most) at 16 to 20. Slow frames make the cloth cost more per frame.
- Coven's own light level of Kore takes bigger cloth steps (1/60 s, at most 2 a frame, fewer threads): 1.4 ms. Both light
  witches together think in 5.5 ms instead of 41, and draw 0.44 million triangles instead of 1.62 million.
- Gliding thinks no more than standing. The cloth costs the same either way.
- The phone's own run will show the drawing side: what the full witches, sharpness, trees and grass cost on its graphics chip.

**Also found:** the Phone setting asks for smooth edges, but the picture is drawn off-screen and then copied, so the smooth
edges are never used. "Last copy: Skip" draws straight to the screen, and then they are used. On this machine (no graphics
card) that made it slower: 0.7 frames a second instead of 2.1. A phone's chip may do smooth edges almost free. His test will say.

## The checks

- **Every switch** (`source/tests/panel_switches.py`, `panel-switches.json`, `screenshots/panel/switch-*.jpg`): triangles,
  draw calls and thinking before and after each. Table on the sheet, part 5. Those that change nothing in triangles or
  thinking were each checked in their picture: lamps, haze, plain sky, fireflies, sparks, last copy. Their cost is on the
  graphics chip, which only the phone shows. Everything put back: 1,615,890 triangles and 143 draws, the same as before.
  0 page errors.
- **"Run the test", run to the end here** (`source/tests/panel_run.py`, `panel-run.json`): tapped on the panel, in the
  page's own loop, at phone size. Here the waits were cut to 0.12 of their length, because this machine draws about one
  frame a second, and each step still waited for real frames. It took 69 s. Afterwards: the same triangles (1,615,890),
  both witches on the same spot to the centimetre, the same facing, every switch as before. 0 page errors. "Copy results"
  worked ("Copied. Paste it to Claude."). Its numbers are this machine's and coarse (2 to 6 frames a second), so they are
  not the phone's.
- A first run came back 795 triangles different (0.05%). The cause: the flying camera's wider view was easing back slowly
  after the glide. Fixed (it is put back at once), and the second run came back exact.
- **Trees Old** reloaded by itself in 7 s, on the Phone setting, with the panel open and three other switches kept
  (grass off, sharpness 3/4, veil off). The trees changed: 11,816 of Coven's and 157 of Eleven Altars' before; 0 and 11,987 after.
- **A fight with the witches set to Light** (`source/tests/panel_reload_arena.py`): the arena got "light", 0.16 million
  triangles. The same fight with Full: 1.34 million. 0 page errors.

## What could not be checked here

- Everything about the phone's graphics chip: real frame rates, and whether the browser lets the panel read the chip's own
  time. It could be read here (software drawing), but many phones do not allow it.
- A thumb on a real phone, and Chrome on Android. Copying to the clipboard worked here. If the phone blocks it, the
  long-press box is there.
- The Trees reload from a downloaded file opened on the phone. It keeps the settings after a `#panel:` in the address. That
  works for a file here, but the phone's way of opening files was not tried.
- The test held sideways (the panel was only pictured sideways), the Laptop and 10M View settings (Glow switch, MSI laptop),
  and a full-length test run (only the shortened one).

## Calls he can overrule

1. Tapping the corner numbers now opens the panel. Before, it showed a small extra line; that line's place name and
   position are in the panel's heading now. (Tab on the laptop still shows the line.)
2. "Hidden" witches are not posed either, since nobody sees them, so hiding shows the whole cost of a witch.
3. The lighter witches, once made, are kept in memory so switching is instant (a little more memory on the phone).
4. The Trees reload puts the witches back at the camp. The other switches are kept, but not where she stood.
5. The glide circle: 12 m up, 24 m out, 9 m a second, about one turn every 17 seconds.
6. The test's timing: 0.8 s to settle and 2.5 s to measure each piece. Shorter is noisier; longer makes the whole test longer.
7. "Plain sky" keeps the sky dome but paints it one flat colour. A bare background came out the wrong brightness through the
   last copy step.
8. In a fight, "Hidden" means Full (a fight needs its witches).
9. The stopwatches always run (they only read the clock, under 0.1 ms a frame). The graphics-chip timer runs only while the
   panel is open or the test is running.

## How it is made (for a later session)

- `source/meadow_panel.js` (new): the panel. The switch list (`GROUPS`), the test's steps (`STAND`, `GLIDE`, `WAIT`,
  `MEASURE`), what each switch does (`apply`), the frame records and averages, the results text. `window.__PANEL` for tests.
- `source/meadow_play.js`: every change marked "Experiment (panel):". `animateWitch` goes through a wrapper (timed, skipped
  when hidden or frozen). The frame is timed in parts (`PANEL.mark`). Drawing goes through `PANEL.draw`. Added: the
  hold, glide and set-back for the test (`panelHold`, `panelGlideStart`, `panelGlide`, `panelGlideStop`), the light-witch
  swap (`prepareLevel`, `setWitchLevel`), the arena weight (`arenaWeight`), and guards so no touch, spell or fight interferes
  while the test runs.
- `source/panel_patches.mjs` (new): stopwatches round Kore's cloth and springs, Io's hair and skirt, and Kore's face veil,
  plus the freeze switches. They are made to COPIES of Coven's files while bundling (after the glide patches), each found
  exactly once or the build stops. `build.mjs` runs them.
- `source/coven_chars.js`: `makeWitch(kind, level)` (level 'light' for the panel; 'full' as before).
- `source/meadow_trees.js`: the Trees choice can come from the panel's reload (`#panel:` in the address).
- Tests in `source/tests/`: `panel_smoke.py`, `panel_switches.py`, `panel_run.py`, `panel_reload_arena.py`,
  `panel_thinking.py`, `panel_shots.py`, `make_panel_sheet.py`, with their `.json` results.
- Build as before: `cd /home/claude/work/meadow && node <world>/source/build.mjs`.

## The coordinator's check (Dec 8, 2026)

- Looked at `panel-sheet.jpg` at full size.
- Opened the page in a phone-shaped window (412 x 880, touch on) on the Phone setting: with the panel closed the screen
  is as before. Tapped the corner numbers: the panel opened at the top with "Run the test" in view. No page errors, no
  requests to the internet.
- The panel's own reading on this machine during that check: 42.9 ms of thinking a frame, of which Kore's cloth was
  39.0, her veil 1.8, Io's hair and skirt 0.5. That agrees with the helper's table.
- Coven of the Moon Faire, Eleven Altars, `arena/` and `trees/` have no changed files.
- Not re-run by the coordinator: "Run the test" to the end, the switch-by-switch table and the light-witches fight.
  Those are the helper's results.
