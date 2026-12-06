# Young Pip: the three touch-ups

This is young Pip from your Pip the Cartographer game (5,066 triangles with his sword). He got the three touch-ups you approved and nothing else. His shape, size, colours, face, expressions, moves and sword are the same.

**To try him on your phone:** download `play/young-pip-viewer.html` and open it from Downloads. It works with no internet.
- **Before / After** switches between the old Pip and the touched-up one.
- **Whole / Head** zooms in on his head.
- Drag to spin him.
- The bottom buttons play his moves. **Face** steps through his expressions.

## What changed

**1. The hair tuft.** The old tuft was lumpy and patchy. Part of the reason: the eyes from the top-view drawing had been painted onto it. It is now three clean, sharp, flat-faced shards placed from your head turnaround:
- the tall spike at the back;
- the big leaf sweeping down to the left;
- the small leaf resting on the forehead.

The patch of skull under the old tuft was rebuilt and repainted from the drawings.

**2. The smudge by the ear.** The pale cream patch on the side of his head, in front of the ear, was the ear's lining colour landing on the skull. The paint there now takes colour only from the head in your drawings, never from the ear next to it. It is clean orange fur like the art. The face (eyes, brows) was kept out of this repaint.

**3. The back of the head.** The crumpled edge where the skull meets the ears at the back was smoothed. The ragged cheek fluff was replaced with two clean spikes on each side, like your back view. Each spike's tip sits where the old fluff reached furthest, so his outline from the front stays the same width.

## The pictures

- `head-before-after.png`: head close-ups. Before on top, after in the middle, your head turnaround underneath, all at the same size.
- `closeups-before-after.png`: each touch-up up close (tuft, both sides by the ear, back of the head), before and after.
- `before-after-five-views.png`: the whole of Pip from five sides, before and after, with your body turnaround underneath. This uses the same method as the old `pip-v5-vs-turnaround.png`.
- `phone/`: screenshots of the viewer on a Pixel 7a-sized screen (412 x 915), opened offline from a file:
  1. after, whole
  2. before, whole
  3. before, head
  4. after, head
  5. after, head from the side
  6. after, head from behind
  7. after, an attack with a happy face
  8. after, turned by a finger drag
- `glb-check.png`: the new `assets/pip/young-pip.glb` opened by a standard 3D loader: front, turned, and with his head and arm bones moved.

## The numbers

**Triangles** (the sword is 592 of them in both):

| | whole model | head |
|---|---|---|
| before | 5,066 | 2,150 |
| after | 4,931 | 2,015 |

The new tuft and cheek spikes are simpler than the lumpy old ones. That is why the count went down a little.

**Outline match against your body turnaround.** This measures how much of his outline lands on the drawing's outline, where 1.000 would be a perfect match:

| view | before | after | head only, before | head only, after |
|---|---|---|---|---|
| front | 0.916 | 0.909 | 0.936 | 0.921 |
| three-quarter | 0.885 | 0.885 | 0.860 | 0.862 |
| side | 0.886 | 0.885 | 0.888 | 0.884 |
| back three-quarter | 0.804 | 0.804 | 0.810 | 0.809 |
| back | 0.912 | 0.913 | 0.914 | 0.924 |
| average | 0.881 | 0.879 | 0.882 | 0.880 |

The back of the head matches your drawing better now (0.914 to 0.924). The front head is a little lower (0.936 to 0.921). The new cheek spikes are slimmer than the old fluff lobes, and the old lobes happened to fill more of the drawing's cheek outline. Everything else is within 0.004.

**Unchanged, checked file by file:**
- every body piece except the head (same shape, same triangles);
- the rig, the 8 faces and the sword.

About 3.5% of the old painted picture was repainted, all of it on the head. The rest changed by about 1% on average, from saving the picture again. You cannot see that by eye.

## Where things are

- `game/pip/young-pip.js`: young Pip's code: model, look, moves, faces and sword.
- `assets/pip/`: the touched-up Pip. `assets/pip/original/` holds him exactly as he was. `assets/pip/README.md` says where each file came from in the Pip the Cartographer repo.
- `assets/pip/young-pip.glb`: the touched-up Pip with bones, in one file.
- `tools/young-pip/`: the scripts that made all of this:
  - `make_touched.py`: the touch-ups;
  - `export_glb.py`: the GLB;
  - `build_viewer.py`: the phone file;
  - `body_compare.py`, `head_compare.py`, `closeups.py`, `phone_shots.js`: the proof pictures.

  To run `make_touched.py`, first run `pipeline/head_carve.py` and `pipeline/head_bare.py`. They rebuild the detailed head it measures against, into `tools/young-pip/work/`.
