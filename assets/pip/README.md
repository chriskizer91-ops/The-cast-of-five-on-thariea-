# Young Pip: where every piece came from

Young Pip comes from Christopher's repo **chriskizer91-ops/pip-the-cartographer-** (commit `fd35b4c`). That repo was only read. Nothing in it was changed.

## The files

| Here | What it is | Where it came from |
|---|---|---|
| `original/young-pip-mesh.bin` | the game model as it was, every body piece (4,474 triangles) | `src/tex.json`, key `pipmesh` (base64, unchanged) |
| `original/young-pip-atlas.webp` | the painted picture wrapped round him | `src/tex.json`, key `pipatlas` |
| `original/young-pip-rig.json` | joint positions and where the face sits | `src/tex.json`, key `piprig` |
| `original/faces/*.webp` | the 8 faces (neutral, happy, determined, hurt, surprised, worried, smug, blink) | `src/tex.json`, keys `pipface_*` |
| `original/sword-mesh.bin` | the Clover Blade (592 triangles) | `src/tex.json`, key `gear_mesh`, only its `sword` piece |
| `original/sword-atlas.webp` | the blade's picture (its see-through layer marks the glowing edge) | `src/tex.json`, key `gear_atlas` |
| `young-pip-mesh.bin`, `young-pip-atlas.webp` | young Pip with the three approved touch-ups | made by `tools/young-pip/make_touched.py` from the originals |
| rig, faces, sword files next to them | copied unchanged from `original/` | |
| `young-pip.glb` | the touched-up Pip in one file with bones, for Blender | made by `tools/young-pip/export_glb.py` |
| `files.json` | the list a viewer reads to find the files | |

The before and after models use the same rig, faces and sword. Only the head piece and its picture changed.

## The code

`game/pip/young-pip.js` is copied from the source repo's `src/app.js`. Only the names changed, so it can stand on its own:

- `makePipBakeMat` (line 202) became `bakeMat()`. It is the painted look with the face laid on top.
- `makeGearBakeMat` (1302) and `makeCloverBlade` (1323) became `swordMat()` and `makeSword()`.
- `makePip` (253) became `makeYoungPip()`.
- `ACTS` (272) and `animPip` (287) became `ACTS` and `animate()`. The moves are unchanged.

## The tools and the pictures

- `tools/young-pip/pipeline/` is a copy of the source repo's `tools/pip-bake/`, the scripts that first built him. Only the file paths changed. Two new variants, `head_noforelock.py` and `head_bare.py`, carve the detailed head without its tuft, and without the tuft and cheek fluff. The touch-ups use them to know where the skull really is.
- `assets/2d/pip-sheets/` holds Christopher's turnaround pictures, copied from the source repo's `art/reference/pip-sheets/`. Everything was painted from those six sheets: `body_turnaround_a/b`, `head_turnaround`, `head_turnaround_b`, `expressions_a` and `blade_a_clover_guard`.
