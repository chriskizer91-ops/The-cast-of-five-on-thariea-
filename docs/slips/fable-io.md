# Fable job: fix Io, the Herbal Witch

You are fixing one 3D character model for a game. Work at a high standard, check your own work against the art, and
show it with pictures and numbers.

## Who this is for
Christopher ("Chris") directs this game and makes the pictures; he can't code and checks everything on a Pixel 7a
phone. Read `CLAUDE.md`, `docs/GAME_PLAN.md`, `docs/decisions.md` (newest first: his newest word wins) and
`docs/slips/models.md` (the model work order, the rules, and how the approved models were made) before you start.

## The bar
Kore v4 is the bar for every character (Chris: "it just needs all of them to be at least this good"). See
`docs/kore/v4/` and `docs/reference/eleven-altars-*.jpg`. The style is a high-detail "mock low-poly faceted cel" look:
a detailed model of about 250,000 triangles baked onto a 45,000-50,000-triangle game model, a flat painted tone on
each facet taken from the art, gold motifs stamped from the art, unlit material (`docs/kore/plan-v3.md`).

## Rules that don't bend
- Match the turnaround art in `assets/2d/turnarounds/` exactly. The witches' outfits come from costumes Chris's wife
  designed and wore: never redesign them. Don't invent anything that isn't in the art.
- Keep every bone name and the bone hierarchy: baked moves (`assets/3d/anims/*.anims.json`) drive these skeletons.
  Feet at y = 0, facing +Z. If you must move a bone's rest position, say so in your report.
- Chris's other repos are read only. Don't touch `game/`, `tools/anim/`, `play/anim-viewer*.html`,
  `docs/decisions.md` or `docs/BOARD.md`, and don't commit `play/characters-viewer.html` (the hub rebuilds it).
- Keep the old model in `assets/3d/characters/old/` before replacing it.
- Commit your work on your branch with clear messages. Don't push.

## How to finish
Make the proof pictures in a new version folder (the builder's `run_all.sh` shows how): the model beside the art at
the turnaround's three angles (`*_cmp.png`), a face close-up, hands, boots, and a phone screenshot, plus one
before/after sheet (old model left, new right). Then write a short report at the end of `docs/slips/models.md` under
"Report": what you changed, the numbers (triangles, file size, outline match against the art), the picture paths, and
an honest list of what still doesn't match. Plain words, no jargon: Chris reads it.

## This job: Io, the Herbal Witch
- Builder: `tools/characters/io/` (`run_all.sh` runs everything). Model: `assets/3d/characters/Io.glb and Io-cutscene.glb`. Status: v1, approved.
- Art: `assets/2d/turnarounds/` and `assets/2d/portraits/`.

What to fix, most important first:
- **Her face and hands are the priority** (Chris wants Fable to do "the faces and the bodies"). Her face is mostly
  hidden under her hat; what shows must be clean and match the art. Her hands must look good.
- **Her cloak spreads like a wing when she kneels deep.** Fix how the cloak follows her body so it hangs like cloth
  (check the kneel and revive moves in `assets/3d/anims/Io.anims.json`).
- **Her book is closed only and can't open.** Several of her spells open it. Make it a closed book that can open
  (a cover that hinges), as a separate part on her rig.
- Then look for anything else that doesn't match her turnaround (hat, horns, herbs, skirts, boots) and fix it if it's
  clearly wrong.
