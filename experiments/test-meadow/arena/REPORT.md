# The arena: report (Dec 7, 2026)

Step 2 of the test meadow, built by a helper on Opus 5.5 at high effort; saved here by the coordinator, whose own check
is at the end. The machine restarted twice while the helper worked, so some checks are unfinished. They are listed below.

## Look at these first
- **`arena-sheet.jpg`**: one tall picture of the fight, sized for a phone.
- **`arena.html`**: the page. It is one file of 8.0 MB and needs no internet. Use Edge on the laptop and Chrome on the phone.
- **`screenshots/`**: the 17 pictures, each on its own.

## What was built
A battle screen on its own page. It is Coven of the Moon Faire's staged fight, cut down for this test.
- **The party is Io and Kore only**, at full detail. Io wears the 58 cm hat and Kore wears her face veil. Europa and Callisto are left out, and nothing about the witches was redesigned.
- **Every move is there from the first turn**, at level 10 (halfway through Coven's 1 to 20).
  - **Io:** Harvest Crescent, Flame Bolt, Crescent Blades, Nightbloom Briars, Lunar Mend, Waxing Light, Moonsteel, Harvest Moon, Thornwake, Silverleaf Salve, Moonflower Garden, Rootbound Return, Bramble Cradle and Defend. Also her summons (Lunara, Envoi and the Elderwood Guardian) and her trance, Moonlight.
  - **Kore:** Gilded Rebuke, Attack Taunt, Heal Taunt, Sealed Fate, Curtain Call, and her trance (the Doom Dance).
  - Both can run away.
- **Three fights against zone 1's beasties**, on zone 1's meadow stage (Wickhollow's river glade), unchanged:
  - **Two Glowcaps:** a pair of lesser beasties.
  - **A mixed group:** a Glowcap, a wisp and a wraith.
  - **The Rotwarden:** one tough foe that stands in for a sub-boss.
- **The screen** is Coven's own. The frame rate and the triangle count are shown small in the top right corner.
- **Left out:** the walking world, the other zones, the townsfolk, the story, all spoken dialogue, the menus, saves and maps.
  - The fight sounds stay.
  - The battle music file was left out to keep the page small.

## The numbers

| | |
|---|---|
| The page | **8.0 MB** (Coven's full pages are 81 to 94 MB) |
| Io: model and painted pictures | 2.3 MB |
| Kore: model and painted pictures | 1.9 MB |
| Glowcap and Rotwarden, with their pictures | 1.1 MB |
| three.js, the 3D library | 0.6 MB |
| The battle itself (rules, screen, sounds) | 0.6 MB |
| Everything else (wisp, wraith, Lunara, Envoi, the stage, the hat and veil, the words) | 0.7 MB |
| Triangles drawn each frame | about 1.40 to 1.45 million in a normal turn; the most was **1.51 million**, when Envoi arrived |
| Moves seen playing in the page | **17 of 25** |
| Page errors | **0** in every run |

**How long a fight lasts.** These come from Coven's own simulator: 500 fights each, with its careless, average and expert pretend players. A "turn" is one witch choosing one move.

| Fight | Won | Turns, both witches together | Minutes |
|---|---|---|---|
| Two Glowcaps | 100% | 6 to 7 (about 3 each) | about 1 |
| Mixed group | 100% | 8 to 10 (4 or 5 each) | 1.2 to 1.5 |
| The Rotwarden | 100% | 16 to 22 (8 to 12 each) | 2 to 3 |

## What was checked in the page (in a browser with no screen)
- **Two Glowcaps, played to the end by Coven's expert player:** won, with the end card shown and 0 page errors. Leaving the end card told the page "won". The battle then stopped drawing and released its 3D.
- **The Rotwarden, played to the end:** won with Kore's Curtain Call, 0 page errors.
- **Moves seen playing** (chosen, played on screen, no error):
  - **Io:** Harvest Crescent, Flame Bolt, Crescent Blades, Nightbloom Briars, Lunar Mend, Waxing Light, Moonsteel, Harvest Moon, Thornwake, Defend, Lunara, Envoi and the Elderwood Guardian. Envoi and the Guardian were seen arriving, but the runs ended before their blows landed.
  - **Kore:** Gilded Rebuke, Attack Taunt, Heal Taunt, her trance, and Curtain Call (played to the end).
- **The phone-sized screen (412 by 892):** the choice of three, and a fight opening, with nothing covering the middle.

## What I did not get to (the restarts cut these off)
- **Eight moves were not seen on screen:** Silverleaf Salve, Moonflower Garden, Bramble Cradle, Rootbound Return, Io's trance Moonlight, Kore's Sealed Fate on one foe of several, and Flee for each witch. They are on the menu and the simulator plays them, but nobody watched them in the page.
- **The mixed group** was opened and pictured, but not played to its end.
- **A loss and running away** were not played.
- **The messages to and from a frame** were written but never tested. The test page (`source/tests/frame-test.html`) and the test (`arena_test.py frame`) exist but never ran.
- **The win card in the sheet is out of date.** It comes from the first test, before I hid the experience and shards, so the real card is now shorter.
- **No close picture** of the Elderwood Guardian itself, or of Moonlight.

## What could not be checked here
- **Real frame rates and smoothness.** This machine has no graphics card and draws about 1 frame a second, so read the number in the corner on the laptop and phone. The two full-detail witches come to about 1.4 million triangles together, which is a lot for the Pixel 7a.
- **Touch, and how it looks moving.** Only still pictures were looked at.
- **Sound.** Nobody listened to it.

## The calls I made (Christopher can overrule any of them)
1. **Kore's veil is half see-through in every fight** (his "talking" setting), because the fight camera is close. It is one number in `source/arena-page.js` (`VEIL_IN_FIGHT`).
2. **Both witches are level 10**, with every move open.
3. **The three fights** are the ones above. Coven's foes are set for four witches, so I strengthened them to last a few turns against two:
   - the two Glowcaps have twice their usual Life;
   - the Rotwarden has 1.6 times its Life and hits twice as hard.

   The foes' names are Coven's stand-in names, not lore.
4. **Every fight can be fled from**, the Rotwarden included.
5. **No experience or shards** on the end card.
6. **No battle music.** The fight sounds stay.

## What is rough
- The opening shot shows the witches small and far off. The battle's own close shots fix this during a fight.
- At fight distance Kore's veil reads as a dark panel. Up close it reads well.
- **Kore slows down on slow screens.** Her model advances at most a twentieth of a second of motion per drawn frame. Below about 20 frames a second her moves fall behind the rest of the fight. This is worth watching on the phone.

## How it is made, and how another page uses it
- **Nothing in Coven was changed.** Coven was copied to `/home/claude/work/arena/coven`, and two files were changed in the copy. Every change is marked "Experiment:".
  - **`game/battle/fights.js`:** full-weight witches dressed with the hat and veil, and Io and Kore only.
  - **`game/battle/start.js`:** the triangle count beside the frame rate, and a way to stop a fight.

  Both changed files are kept in `source/coven-changes/`.
- `source/arena.src.html` lists the pieces of the page. `source/arena-page.js` is the page's own code, and `source/arena-words.js` holds all its words.
- `sh source/build.sh` builds `arena.html` with Coven's own builder.
- **The tests** are in `source/tests/`:
  - `arena_test.py`, in parts: moves, faces, win-pair, win-mixed, win-tough, lose, flee, seal, frame, phone.
  - `turns-sim.mjs` gives the turn counts above.
  - `sheet.py` makes the sheet.

**Starting a fight from another page** (the meadow, with the arena in a frame):

```
arena.html?fight=pair     opens straight into that fight: pair, mixed or tough
arena.html                shows the choice of three
```

```js
// the arena says it has loaded:  { type: 'arena-ready' }
frame.contentWindow.postMessage({ type: 'arena-start', fight: 'mixed' }, '*');   // start or restart a fight
window.addEventListener('message', (e) => {
  if (e.data && e.data.type === 'arena-result') { /* e.data.result: 'won' | 'lost' | 'fled'; e.data.fight: 'mixed' */ }
});
```

- **When the result is sent:** when the player leaves the end card. A fight that is cut short by a new `arena-start` sends no result.
- **When it draws:** only during a fight. The arena draws nothing before a fight or after one.

## The coordinator's check (Dec 7, 2026)

- Opened `arena.html?fight=pair` in a phone-shaped window (412 x 880) and waited a minute: no page errors, no requests
  to the internet. It opened straight into the two-Glowcap fight ("Two Glowcaps wake in the grass."), with both
  witches, Io's hat and Kore's hood and veil in place, and 1.44 million triangles in the corner.
- Looked at the sheet at full size. Its last picture (the end card) still shows experience and shards; the page no
  longer does.
- Coven of the Moon Faire and Eleven Altars: no changed files in either clone.
- Not re-run by the coordinator: the won fights, the 17 moves and the turn counts. Those are the helper's results.
- Still to do in step 3: test the messages between the meadow and the arena, play a loss and a flee, and watch the
  eight moves nobody has seen in the page.
