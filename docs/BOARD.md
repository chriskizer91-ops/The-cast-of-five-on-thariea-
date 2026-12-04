# The board

Kept by the hub session. Updated Dec 4, 2026 (evening).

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
| Harbour plaza, first walkable room (Phase 3, waiting for Chris's gate) | `play/harbor-plaza.html`, `game/room/`, `game/rooms/harbor-plaza/` | `docs/rooms/harbor-plaza/` |

## The plan
**When Chris's weekly Fable usage resets** (no API key, Chris Dec 4): the face test on Pip, then, if the face is epic,
the full Pip, Io and Kore jobs (`docs/slips/fable-handoff.md`, run from his own Fable usage).

**Running now (two helpers, high effort):**
- **The party's nine weapons** rebuilt as real 3D, with grip points for the hands: `tools/weapons/`,
  `assets/3d/weapons/`, proofs in `docs/weapons/`.
- **A 3D prop kit** matched to the paintings (crates, barrels, lanterns, posts, rope...), tried in the harbour against
  the painted cut-outs: `tools/props/`, `assets/3d/props/`, proofs in `docs/props/`.

**Next (no key needed):**
1. Walk the harbour plaza on the phone (`play/harbor-plaza.html`): the Phase 3 gate.
2. Kore's spells: talk them through and sort them (`docs/kore-spells-sheet.jpg`).
3. The first fight: Kore, Io and Pip against the corrupted boar, with the curtain, Curtain Call and Kindle
   (`docs/fights.md`).
4. Vigil Night, the opening, in the harbour (`docs/story/story-bible.md`).
5. Then the menus, then the forest road.

## Waiting on Chris
- The harbour plaza: does it feel like standing in the painting? How smooth is it on the Pixel 7a?
- The townsfolk's placeholder lines, their names and the exit names (`docs/OPEN_QUESTIONS.md`, A4).
- Kore's spells: her strongest starting spell, her late upgrade, and whether Sealed Fate stays.
- The story (`docs/story/story-bible.md`): any line to change.

## Known risks
- Long spells (Curtain Call 13 s, the Guardian 15 s). They are played full length for now; the fight's speed is
  still to decide.
- The move viewers are near 8 MB; each area of the game is its own page, so they stay small.
