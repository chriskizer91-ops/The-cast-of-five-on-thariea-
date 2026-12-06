# The board

Kept by the hub session. Updated Dec 5, 2026.

## Who does what (Chris, Dec 4 evening)
- **The hub (this session) runs everything** now: story, levels, fights, menus, and the model jobs.
- **The party is Pip, Io and Kore** for now. Europa and Callisto wait ("decide later").
- **The models stay as they are unless Fable can make epic faces.** A $25 face test on Pip comes first, paid from
  Chris's API credits (`docs/slips/fable-handoff.md`).

## Done
| What | Where | Proof |
| --- | --- | --- |
| Kore v4 (approved, the bar) | `assets/3d/characters/Kore.glb` | `docs/kore/v4/` |
| Io v1 (approved) | `Io.glb` | `docs/io/v1/` |
| Pip v4 (approved "for now"; fox eyes Dec 4) | `Pip.glb` | `docs/pip/v4/` |
| Europa witch and fox, v1 second pass | `Europa.glb`, `Europa-Fox.glb` | `docs/europa/v1/`, `play/europa-viewer.html` |
| Callisto witch and hare, v1 second pass | `Callisto.glb`, `Callisto-Hare.glb` | `docs/callisto*/v1/`, `play/callisto-viewer.html` |
| Kore's 23 moves, with spell lights and sounds | `assets/3d/anims/Kore.anims.json`, `game/fx/` | `docs/kore/anim/` |
| Io's 35 moves, with spell lights and sounds | `Io.anims.json` | `docs/io/anim/` |
| Pip's 19 moves (borrowed, approved) | `Pip.anims.json` | `docs/pip/anim/` |
| Move viewers | `play/anim-viewer.html` (Kore, Io), `play/anim-viewer-pip.html` | |
| The move tool (Moon Faire moves to our rigs) | `tools/anim/` | `docs/spells/plan.md` |
| Home valley, step 1: Kore, Io and Pip walk Eleven Altars' land (13 of 13 checks) | `play/home-valley.html` (14.3 MB), `game/world/`, `tools/world/` | `docs/world/home-valley/` |
| Home valley, step 2: touch a beast and a fight starts (22 of 22 checks) | `game/world/encounter.js` | `docs/world/home-valley/step2/` |
| Harbour plaza, first walkable room (Phase 3, waiting for Chris's gate) | `play/harbor-plaza.html`, `game/room/`, `game/rooms/harbor-plaza/` | `docs/rooms/harbor-plaza/` |

## The plan
**When Chris's weekly Fable usage resets** (no API key, Chris Dec 4): the face test on Pip, then, if the face is epic,
the full Pip, Io and Kore jobs (`docs/slips/fable-handoff.md`, run from his own Fable usage).

**The game is Eleven Altars' world with our fights** (Chris, Dec 5). The steps are in `docs/eleven-altars/plan.md`,
section 8. Step 1 is done.

**Step 2 is done too** (22 of 22 checks): touch a corrupted beast, swirl, a stand-in fight on the spot, the beast freed,
flee works. Proof in `docs/world/home-valley/step2/`. To confirm with Chris: Io uses Starbolt as her plain attack (she
has no plain attack move). To tune: the beast reads small in the fight camera; Io is a little cut off at the left.

**Paused** (Chris, Dec 6): Coven of the Moon Faire and Eleven Altars will each be built, and Pip the Cartographer may
be its own game on another planet in the same universe, with the weapons and FF9-style levelling with equipment. What
this repo becomes is open; nothing is being built until Chris decides.

**Next:**
1. Chris walks the home valley and the harbour on his phone.
2. Kore's spells: talk them through and sort them (`docs/kore-spells-sheet.jpg`).
3. Step 3, the real fight against the corrupted boar, with the curtain, Curtain Call and Kindle (`docs/fights.md`).
4. Step 4, altars: rest and save; when the party falls they wake at the last altar.
5. Bring back Eleven Altars' jumping and flying (Chris: "Keep both"). Step 1 has walking and running only.
6. Map the story onto Eleven Altars' lands; ruins become doors to living towns.

## Waiting on Chris
- The harbour plaza: does it feel like standing in the painting? How smooth is it on the Pixel 7a?
- The townsfolk's placeholder lines, their names and the exit names (`docs/OPEN_QUESTIONS.md`, A4).
- Kore's spells: her strongest starting spell, her late upgrade, and whether Sealed Fate stays.
- The story (`docs/story/story-bible.md`): any line to change.

## Known risks
- Long spells (Curtain Call 13 s, the Guardian 15 s). They are played full length for now; the fight's speed is
  still to decide.
- The move viewers are near 8 MB; each area of the game is its own page, so they stay small.
