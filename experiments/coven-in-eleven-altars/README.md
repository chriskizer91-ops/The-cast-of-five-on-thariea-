# Experiment: Coven's Io and Kore in Eleven Altars' world (Dec 6, 2026)

**Christopher's ask, Dec 6, 2026:** "I want to see IO and kore the coven of the moonfaire high detailed models In the 11
altars environment with the jump ability from 11 altars but all of the spells from coven of the moonfaire. You can use
the the cast of five in thariea repo is the save spot for this experiment, but make sure we're not influencing anything else."

This is a test, not a decision. It lives only on the branch `experiment/coven-in-eleven-altars` of this repo.
**Eleven Altars and Coven of the Moon Faire were only read, never written to.** Nothing in this repo's `main` changes.

## The page

`altars-x-coven.html` (one file, about 18 MB). Open it in Edge or Chrome. Settings go after the file name:

| Add this | What you get |
|---|---|
| nothing, or `?detail=full` | both witches at full detail |
| `?detail=mixed` | the witch you play at full detail, the one following at light |
| `?detail=light` | both at Coven's light level |
| `?detail=lightest` | both at Coven's lightest level (what Coven's own land uses) |
| `?detail=ea` | Eleven Altars' own witches, for comparing |

The frame count shows at the top, beside the spell's name.

## What's in it

- **The world, the walking and the jump are Eleven Altars' own:** the home valley, its foes, the jump, the glide (hold jump), the Moonleap (jump again in the air), the dash.
- **The witches are Coven's own models, unchanged.** Io and Kore at full detail, with their own walks, Kore's own jump, and Io's float while she is in the air.
- **The spells are Coven's: all 21.** Io's 15 and Kore's 6, as Coven's battle lists them.
  - **Cast** (click, or the Cast button) plays the spell named at the top.
  - **Spell** (E, or the Spell button), or the › beside the name, or F, picks the next spell. Number keys 1 to 9 pick one.
  - **The great spell button** (R) plays her biggest: Elderwood Guardian for Io, Sealed Fate for Kore.
  - **Q** swaps witch, as in Eleven Altars.

| Io | Kore |
|---|---|
| 1 Harvest Crescent, 2 Flame Bolt, 3 Crescent Blades, 4 Nightbloom Briars, 5 Lunar Mend, 6 Waxing Light, 7 Moonsteel, 8 Harvest Moon, 9 Thornwake, 10 Silverleaf Salve, 11 Moonflower Garden, 12 Rootbound Return, 13 Bramble Cradle, 14 Elderwood Guardian, 15 Moonlight (her trance) | 1 Gilded Rebuke, 2 Attack Taunt: Gravity, 3 Heal Taunt: Against All Odds, 4 Sealed Fate, 5 Curtain Call, 6 Doom Dance (her trance) |

## What it found (numbers from tests in Claude's workspace)

**All 21 spells play from start to finish with no errors.** (Test: `tests/t3.py`.)

**The models' size:** Io at full detail is 688,000 triangles, Kore 341,000. Each builds in under 2 seconds.

**What the whole scene draws each frame, the same view in each setting** (test: `tests/t4.py`):

| Setting | Io | Kore | Whole scene, triangles a frame |
|---|---|---|---|
| Eleven Altars' own witches | 182,000 | 229,000 | 6.83 million |
| Coven lightest | 139,000 | 20,000 | 6.47 million |
| Coven light | 163,000 | 33,000 | 6.52 million |
| Mixed (you full, her light) | 688,000 | 33,000 | 7.05 million |
| Coven full | 688,000 | 341,000 | 7.70 million |

- The world is about 6.4 million triangles a frame. Both witches at full detail add about 13% on top of what Eleven Altars draws now.
- Coven's light and lightest witches are *lighter* than Eleven Altars' own.
- The frames a second in these tests are not real: Claude's workspace draws with no graphics card (about 1 a second).
  **The real test is on the Pixel 7a and the MSI**: open each setting, stand in the same spot, read the number at the top.

**Things to weigh:**
- **Their faces show.** Coven's witches have full faces; Eleven Altars' rule is that no face is ever shown.
- **The grass hides low spells.** Some of Io's spells grow along the ground (Moonflower Garden), and the valley's tall grass covers them.
- **The spells don't hurt foes yet.** They play with their own effects, but nothing is wired to Eleven Altars' damage. Foes can still hurt the witches.
- **Some of Io's quick spells look plainer than in Coven.** In Coven's fights, the battle screen adds extra sparks to Flame Bolt,
  Crescent Blades, Briars and the mends; those sparks belong to the battle screen, not to her model, so they're not here yet.
- **Eleven Altars' bangles and charms don't show on Coven's witches** (they were made to fit Eleven Altars' own models).

## How it's made (for a later session)

- `source/coven_chars.js` stands in for Eleven Altars' `game/src/chars.js`. The game asks it for the same two things
  (make a witch, move her each frame) and gets Coven's witches. It runs Coven's files unchanged, with a small bridge for
  the names that changed between three.js r128 (Coven) and r187 (Eleven Altars): texture `encoding` to `colorSpace`, and
  in Coven's face shaders `vUv` to `vMapUv` and `mapTexelToLinear` (no longer needed).
- `source/exp-build.mjs` builds Eleven Altars' home valley the way its own `build.mjs` does, swapping in the bridge and routing
  the Cast, Spell and great-spell buttons to Coven's spells (four small, exact patches to `main.js`, made while bundling).
- `source/make-io.mjs` is Coven's own `tools/make-io.mjs`, pointed at a copy: it makes Io's model file (`io_plus.js`).
- Built from: Eleven Altars (`Io-and-kore-lighting-the-alters-`) at commit `a04b5ed`; Coven (`coven-of-the-moon-faire`) at `0c74ab6`.
- To rebuild: copy Eleven Altars' `game/` folder and Coven's `game/witches/io` and `game/witches/kore` files to a work folder,
  run `make-io.mjs`, then `node exp-build.mjs` from the copied `game/` (after `npm install`). The paths at the top of both
  files say where they expect things.

## Screenshots

`screenshots/`: `start` (the game's own camera on loading), `both_front`, `both_back`, `io_close`, `play_camera` (the witches
up close in the meadow), `kore_02_60` (Gravity), `kore_04_45` and `kore_04_80` (Sealed Fate: the seal, then the rings closing),
`io_09_60` (Thornwake's briars), `io_11_60` (Moonflower Garden, hidden by the grass).
In `both_front`, `both_back` and `play_camera`, Kore's cape stands apart from her: the test held her still in a way that
stopped her cloth from following. In normal play it stays on her (see `start` and `io_11_60`).
