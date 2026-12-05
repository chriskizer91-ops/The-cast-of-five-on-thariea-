# The home valley, step 2: touch a beast and a fight starts (Dec 5, 2026)

Step 2 of `docs/eleven-altars/plan.md`, built on your decision of today: "Touch a beast you see." The download is still
`play/home-valley.html` (14.5 MB, one file, opens straight from Downloads).

## What happens now
- **Some beasts are corrupted.** These are Eleven Altars' own cursed beasts: purple, bruised colours, motes rising off
  them. The others (golden, calm) are peaceful and stay that way, even if you walk right into them.
- **A corrupted beast notices Kore only up close:** about 8 steps (metres) in front of it, or 4 or 5 behind it. A puff
  of pink light shows it has seen her. Then it comes at her, a little slower than she runs.
- **You can avoid fights.** Steer wide of them, or run: a beast that has seen Kore gives up after 7 seconds or once she
  is 16 metres away.
- **Touch one, or let it catch Kore, and the fight starts.** The picture on screen twists into a purple swirl with a
  gold ring and a pale flash (made for this game, not borrowed). Then the fight happens right there: the game picks the
  flattest open patch near where they met (no trees, rocks, water or slopes; it moves a few steps if it must). Kore, Io
  and Pip stand in a line on one side, the beast faces them on the other (two more of its kind join in if they were
  close by). The camera sweeps round once, then stays still, placed where no rock, tree or hillside is in the way.
- **The stand-in fight.** On screen: one big **Attack** button, a small **Flee** button, and small health bars (the
  beast's at the top, the three heroes' above the button; the name of whose turn it is shows in gold). Nothing else.
  - Each Attack tap: the next hero plays her own plain attack (Kore's Gilded Rebuke, Io's Starbolt, Pip's sword cut)
    and the beast flinches. Every second turn the beast strikes back and a hero plays her hurt move.
  - A Thornhound is freed in 3 taps; a Rot-Stag needs 5.
- **Won:** the beast is freed, not killed. It shudders and sinks while its curse is pulled out (calmed), gets its own
  colours back, bows to the party (thanks), goes back to its wild life for a moment (wild), then wanders off,
  peaceful for good. The heroes play their win moves. The screen fades and the party is back walking exactly where
  they were. For 4 seconds after any fight, no beast can catch them.
- **Flee:** the party turns and runs, the screen fades, and they are back walking. The beast stays corrupted, but it
  keeps away from them for 6 seconds.
- On a laptop: Space, Enter or A is Attack; F or Esc is Flee.

## What's in this folder
| File | What it shows |
| --- | --- |
| `phone-1-walking-toward-the-beast.jpg` | Kore walking up to a corrupted Thornhound (the stick under the left thumb) |
| `phone-2-the-swirl.jpg` | Halfway through the swirl |
| `phone-3-lined-up.jpg` | The fight: Io, Kore and Pip in a line, the Thornhound facing them, Attack ready |
| `phone-4-a-hero-attacking.jpg` | Pip has run in and cuts; the beast's bar at the top is going down |
| `phone-5-the-beast-freed.jpg` | The curse pulled out: the burst of light as the Thornhound gets its colours back |
| `phone-6-the-beast-thanks.jpg` | The freed Thornhound bowing to the party |
| `phone-7-walking-on.jpg` | Back walking where they were; the freed hound trots off |
| `fight.mp4` | 33 seconds: walk, it notices and comes, the touch, the swirl, the sweep, three taps, freed, walk on |
| `test-results.json` | 22 pass/fail checks with real touches (`tools/world/fight_test.cjs`) |
| `numbers.json` | Page size and load time for the pictures run (`tools/world/fight_film.cjs shots`) |
| `perf.json` | Frames a second in a fight beside walking (`tools/world/fight_perf.cjs`) |

## The checks (22 of 22 pass)
The test plays the page with real touches on a phone-sized screen: the stick to walk, the Attack and Flee buttons to
fight. It checks: the valley has both kinds of beast; walking right into a peaceful beast starts nothing; a corrupted
one notices Kore at 8 metres or less and comes at her; touching it starts a fight; the swirl lasts about a second, then
the sweep, then the fight; the fight ground is flat (its highest and lowest points within 0.8 m: 0.77 m in the test's fight, 0.44 m in the pictures' fight, with the
heroes' and beast's own spots within 0.5 m of each other),
dry and clear of trees and rock; the camera is clear of rock, trees and the hillside; the heroes and the beast are on
opposite sides; the buttons are there and the walking button is hidden; each tap is the next hero's plain attack (Kore,
Io, Pip); a tap while a hero is still attacking is ignored; the beast flinches and strikes back; 3 taps win; the beast
plays calmed, then thanks, then wild and is no longer corrupted; the party is back where they were; the freed beast
wanders off; no fight can start for 4 seconds after a fight, and one can after; Flee works and the beast keeps its
distance; a fight can be avoided by running; the stick works afterwards; no errors on the page.

## The numbers
- Page: **14.5 MB** (step 1 was 14.3 MB; the fight added 0.2 MB, mostly the heroes' fight moves). Loads in about
  **9 to 10 seconds** in the test browser, as before.
- Frames a second, measured the same way as step 1 (the test browser draws with the computer's processor, not a
  graphics chip, so both numbers are far below your Pixel's; what matters is one beside the other):

  | | Walking | In a fight |
  | --- | --- | --- |
  | At the Pixel 7a's own pixel density | 2.4 | 2.5 |
  | At a lighter density | 3.8 | 4.2 |

  A fight is a little lighter for the phone than walking (1.25 million triangles on screen against 1.38 million),
  because the beasts nearby step out of sight and stop moving while it lasts.
- Finding the fight ground takes about 30 to 50 thousandths of a second, done while the swirl hides the screen.

## Things to know
- **This is a stand-in fight.** The real one (time bars, commands, Kore's curtain and Curtain Call, Kindle) is step 3.
  The health numbers and damage here are placeholders; the party can't lose yet (falling and waking at the last altar
  is a later step).
- **Io has no plain attack** in her move list, so she throws her simplest spell, Starbolt. Tell me if you'd rather
  she did something else.
- Only beasts on the ground start fights for now. The Gloam Moths fly, so they stay out of it.
- The beasts' fight moves (attack, flinch, calmed, thanks, wild) are Eleven Altars' own, from its newer creatures, played
  on the home valley's beasts. They are made in code, so they look a little simpler than our heroes' moves.
- The test for walking alone (`tools/world/walk_test.cjs`, step 1) now opens the page with `?fights=0`, so the beasts
  stay peaceful there.

## How to rebuild
`node tools/world/build.mjs` (once first: `npm install --prefix tools/world`). Proof: `node tools/world/fight_test.cjs`,
`node tools/world/fight_film.cjs shots`, `node tools/world/fight_film.cjs film`, `node tools/world/fight_perf.cjs`.
