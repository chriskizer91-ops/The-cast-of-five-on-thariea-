# Copied from Eleven Altars

These files are Eleven Altars' own (`game/src/` in Chris's Eleven Altars repo), copied unchanged by
`tools/world/copy_ea.mjs`. Only the files the land pages really use are here (the bundler's own list).
Eleven Altars itself is read only: never write there. To refresh from a newer Eleven Altars, run the script again.

Source commit: a04b5ed 2026-12-01 Trip tests: Bogmire lays a piece in its own tray; the Heartwood sets off with Bogmire done

Changed lines: none. Everything that differs (our heroes, the party, the controls, the camera, who notices whom, our
turn-based fight in place of its real-time combat) lives in `game/world/`, which uses these files as they are. The
beasts' fight moves are its creatures2 Animator (`creatures2/common/anim.js`), played on the home valley's M7 beasts.

38 files, 11.5 MB:

- `altars.js` (0.11 MB)
- `boss.js` (0.01 MB)
- `creatures.js` (0.02 MB)
- `creatures2/common/anim.js` (0.03 MB)
- `creatures2/common/m7walkers.js` (0.02 MB)
- `edges/bake/baked.js` (0.01 MB)
- `edges/bake/deadfall.baked.js` (0.45 MB)
- `edges/bake/ice_material.js` (0.00 MB)
- `edges/bake/iceblock.baked.js` (0.60 MB)
- `edges/bake/rockface.baked.js` (0.83 MB)
- `edges/bake/ruinwall.baked.js` (0.70 MB)
- `edges/bake/seastack.baked.js` (0.76 MB)
- `edges/bake/stumps.baked.js` (0.52 MB)
- `edges/bake/thicket_briar.baked.js` (0.86 MB)
- `edges/bake/thicket_drowned.baked.js` (0.66 MB)
- `edges/bake/trunk.baked.js` (0.59 MB)
- `edges/farland.js` (0.01 MB)
- `edges/farland_data.js` (0.16 MB)
- `edges/index.js` (0.01 MB)
- `edges/places.js` (0.01 MB)
- `edges/prompt.js` (0.00 MB)
- `edges/region.js` (0.00 MB)
- `edges/styles.js` (0.00 MB)
- `edges/wallkit.js` (0.02 MB)
- `edges/wind.js` (0.01 MB)
- `geo.js` (0.02 MB)
- `kit.js` (0.01 MB)
- `landmarks.js` (0.07 MB)
- `layout.js` (0.00 MB)
- `m7.js` (0.00 MB)
- `m7data.js` (3.69 MB)
- `magic.js` (0.01 MB)
- `noise.js` (0.00 MB)
- `paintings.js` (0.02 MB)
- `skull.js` (0.01 MB)
- `skullbake.js` (1.28 MB)
- `solids.js` (0.00 MB)
- `world.js` (0.04 MB)
