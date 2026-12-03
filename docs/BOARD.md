# The board

Kept by the hub session. Updated Dec 4, 2026.

## Who does what (Chris, Dec 4)
- **The models session (Fable 5.2):** the 3D models' faces and bodies. Chris opens it himself and points it at
  `docs/slips/models.md`; the hub merges its work.
- **The hub (this session):** the levels and the rest of the game: rooms, fights, menus, story scenes, moves and spell
  lights.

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

## Next for the hub (from `docs/GAME_PLAN.md`)
1. **Phase 3: one room you can walk in.** *Built Dec 4; waiting for Chris to walk it on his phone.* The harbour plaza (`assets/2d/backgrounds/harbor-compass-plaza.png`) as a 3D
   set behind its painting:
   - Pip walks it with one thumb stick and one action button.
   - The camera slides slowly to keep him in frame.
   - He passes behind the near crates and posts.
   - He talks to the magpie clerk and the blacksmith.

   The gate: Chris walks it on his phone and it feels like standing in the painting.
2. Phase 5: one fight. Pip, Io and Kore against the corrupted boar. The rules come first (`docs/gear-items-growth.md`
   tests), then the screen.
3. Phase 6: the menus.
4. Europa's and Callisto's moves, once their models settle.

## Waiting on Chris
- The harbour plaza: does it feel like standing in the painting? How smooth is it on the Pixel 7a?
- The townsfolk's placeholder lines, their names and the exit names (`docs/OPEN_QUESTIONS.md`, A4).
- Europa and Callisto, second pass: good enough, or more?

## Known risks
- Long spells (Curtain Call 13 s, the Guardian 15 s). They are played full length for now; the fight's speed is
  still to decide.
- The move viewers are near 8 MB; each area of the game is its own page, so they stay small.
