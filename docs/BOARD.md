# The board

Kept by the hub session. Updated Dec 4, 2026.

## Who does what (Chris, Dec 4)
- **The models session (Fable 5.2):** the 3D models' faces and bodies. Work order: `docs/slips/models.md`.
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

## Next for the hub (from `docs/GAME_PLAN.md`)
1. **Phase 3: one room you can walk in.** The harbour plaza (`assets/2d/backgrounds/harbor-compass-plaza.png`) as a 3D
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
- Europa and Callisto, second pass: good enough, or more?
- Whether the hub runs Fable helpers from here, or he opens a separate Fable session with `docs/slips/models.md`.

## Known risks
- Long spells (Curtain Call 13 s, the Guardian 15 s). They are played full length for now; the fight's speed is
  still to decide.
- The move viewers are near 8 MB; each area of the game is its own page, so they stay small.
