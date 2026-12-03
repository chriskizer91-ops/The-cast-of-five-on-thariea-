# Work order: the 3D models (faces and bodies)

Dec 4, 2026. Chris: "I think we have to let Fable 5.2 do the 3D models for the faces and the bodies, and we should do
the levels and all the rest of the game."

This order is for the models session. The hub session (levels, fights, menus, story) keeps everything else.

## Read first
1. `CLAUDE.md` and `docs/GAME_PLAN.md`: who Chris is and how he works. He can't code; prove every step with
   pictures and simple numbers; he checks on a Pixel 7a.
2. `docs/decisions.md`: his decisions, newest first. His newest word wins.
3. The bar he set (Dec 4, about Kore v4): "it just needs all of them to be at least this good." See
   `docs/kore/v4/` and `docs/reference/eleven-altars-*.jpg`.
4. How the approved models were made: `docs/kore/plan-v3.md`. In short:
   - The style is a high-detail "mock low-poly faceted cel" look.
   - A detailed model of about 250,000 triangles is baked onto a game model of 45,000 to 50,000.
   - Each facet gets a flat tone from the art, graded to the art's colour shares, with gold motifs stamped from the art.
   - The material is unlit.
   - Checks: outline match against the three turnaround views, hem lines, colour shares, and a squint test.

## Rules that don't bend
- The four witches' outfits come from costumes Chris's wife designed and wore. Match the art exactly; never redesign.
- Don't invent canon. Ask Chris.
- Chris's other repos are read only.
- **The bones are now used by the moves.** Kore, Io and Pip have baked moves (`assets/3d/anims/*.anims.json`,
  `docs/spells/plan.md`). Keep every bone name and the bone hierarchy. The model stands with its feet at y = 0 and
  faces +Z.
  - If you move a bone's rest position, re-run that hero's bake (`tools/anim/`) or tell the hub.
  - Europa and Callisto: each pair of forms (witch and animal) shares one skeleton with the same bone names.
- Every viewer page is one self-contained HTML file, tested opened straight from disk with `history.replaceState`
  made to throw. Android opens downloads as `content://`, where that call fails, and the page went blank once.

## What you own
- `tools/characters/**`
- `assets/3d/characters/**` (keep old versions in `assets/3d/characters/old/`)
- `docs/kore/v*`, `docs/io/v*`, `docs/pip/v*`, `docs/europa/`, `docs/callisto/`, `docs/callisto-hare/`
- The model viewers: `play/characters-viewer.html`, `play/kore-viewer.html`, `play/europa-viewer.html`,
  `play/callisto-viewer.html`

Not yours: `game/`, `tools/anim/`, `play/anim-viewer*.html`, `docs/decisions.md`, `docs/BOARD.md`. The hub
rebuilds the move viewers after a model changes.

## Where each model stands

| Model | File | Status | What still looks off |
| --- | --- | --- | --- |
| Kore | `Kore.glb`, `Kore-cutscene.glb` | v4, **approved**, the bar | Little leg shows through the robe at some angles. |
| Io | `Io.glb`, `Io-cutscene.glb` | v1, **approved** | Her book is closed only and can't open; her cloak spreads like a wing when she kneels deep. |
| Pip | `Pip.glb` | v4, **approved "for now"** | From the front his face reads as a small cream snout, not the art's flat cream face; the back of the head is spiky; the satchel is boxy. |
| Europa, witch | `Europa.glb` | v1 (second pass), not yet judged | Hair is a dense curly ball (the art's curls are longer and looser); the mask is a little narrow, with short ears; the skirt's flowers and stitches go soft in the game texture. |
| Europa, fox | `Europa-Fox.glb` | v1 (second pass), not yet judged | The skirt reads too orange and blotchy; the bun is not the art's rose; some curls stick up. |
| Callisto, witch | `Callisto.glb` | v1 (second pass), not yet judged | The corset's two strips show as wide tan bars, where the art has thin bronze strips with studs; the bun is looser than drawn. |
| Callisto, hare | `Callisto-Hare.glb` | v1 (second pass), not yet judged | The headband bow is big at the back; the muzzle is too white; the trouser print is faint from the front. |

Builders: `tools/characters/kit/` (shared), `tools/kore-v3/`, `tools/characters/{io,pip,europa,europa-fox,callisto,callisto-hare}/`.
Each has a `run_all.sh`.

## How to finish
Show Chris each model beside its art (the `*_cmp.png` sheet), plus a face close-up and a phone screenshot. Write a
short report at the bottom of this file: what changed, the numbers (triangles, file size, outline match), the
pictures, and what's left.

## Report
(empty)
