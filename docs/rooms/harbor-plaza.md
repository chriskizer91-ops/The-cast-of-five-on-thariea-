# The harbour plaza (Lantern Quay): how the painting became a room

Dec 4, 2026. The first room you can walk in (Phase 3). Play it: `play/harbor-plaza.html` (one file, 5.2 MB, opens from
Downloads with no internet). Proof pictures and a short film: `docs/rooms/harbor-plaza/`.

## The painting's camera

The painting (`assets/2d/backgrounds/harbor-compass-plaza.png`, 1672 x 941) is the room's camera shot. To stand 3D
things in it, the camera it was "taken" with has to be found again.

**What the painting tells us**
- Upright things stay upright in it (door frames, crate edges, posts). So the camera is **level**; it does not tilt down.
  The painter lowered the horizon instead, like a shifted lens.
- The horizon is where the far water meets the far shore and the far boats sit: **row 292** (of 941).
- The compass rose is a circle on the ground. Its outer gold ring is seen as an ellipse: left edge 744, right 1251,
  top 401, bottom 508 (pixels). A circle seen from a level camera with a known horizon fixes the focal length.

**The numbers** (`game/rooms/harbor-plaza/room.js`, `camera`)

| | |
| --- | --- |
| Focal length | 711 pixels (the picture is about 99 degrees wide; a wide lens) |
| Picture's middle column | 836 |
| Horizon row | 292 |
| Camera height | 2.56 m above the stones |
| Compass rose | 8.3 m across, its middle 12.6 m from the camera and 2.5 m right of centre |
| The plaza | from 3 m in front of the camera (bottom of the picture) to the railing, 15 m away; about 40 m wide at the railing |

The camera height sets the size of everything. It was chosen so the **map shop's door is 2.2 m tall** (255 pixels tall,
standing on three steps 0.45 m high, about 6.3 m away).

**Pip's size:** 1.64 m to the tips of his ears, the same size as in the fights (his model at Moon Faire scale, 1/0.6076).
Beside the 2.2 m door he is three quarters of its height. He is 389 pixels tall at the front of the plaza, 89 at the
compass rose and 78 at the railing; the painting's own people-sized things (the telescope, the railing posts) agree.

**The proof:** `camera-match-overlay.jpg`, drawn by the game itself with `?wire=1`: the 1 m floor grid (blue), the
compass rose as a true circle on the floor (pink, it lies on the painted ring), the walk outline (green), what blocks it
(red), the exit rings (yellow) and the stand-ins (gold).

## How the set is built (`game/room/`)

- **The painting** is drawn flat behind everything, untouched (a sparkle is added to the water and the wet stones).
- **The floor and the near things are stand-ins.** Each near thing is its outline traced on the painting, stood upright
  at its distance (`at`: the floor row it stands on, or `wall`: two floor points for the slanted shop front, the inn side
  and the quay edge), and pushed back along the camera's rays to give it depth. Stand-ins draw no colour of their own:
  the painted pixels stay exactly as painted, and the stand-ins only tell the screen what is in front of what. So Pip is
  hidden by the painted crate when he is behind it, and drawn over it when he is in front. They also catch his shadow.
  15 stand-ins: crate and lantern, mooring post, rope coil, barrel, shop steps, shop wares, easel, telescope, the map shop,
  the inn and stairs, crates by the stairs, lantern crate, small barrel, the quay edge with its bollards.
- **The walk map** is the plaza's outline plus what stands in it (rope coil, mooring post, barrel, the two townsfolk),
  traced in painting pixels and turned into metres on the floor. Pip is a 0.26 m circle that slides along edges. The
  compass rose is open floor.
- **The camera follows Pip.** Upright, the screen shows the painting's full height and slides sideways across it;
  sideways it shows the full width and slides up and down a little. The slide is slow and soft (it waits until Pip
  leaves the middle band, then eases over about a second). It is done with `camera.setViewOffset`, so the painting and the
  3D never part.
- **The stick moves Pip where you push on the screen**: push up and he walks up the picture, wherever he stands.
- **Pip in the night** (`night-look.js`): his colours are multiplied by a soft night blue, the three nearest lanterns add
  a warm wash and a warm edge to the facets turned toward them (with a faint flicker), and the moon behind the harbour
  adds a cool edge. A wide lens stretches things near the picture's sides; Pip is drawn as a camera turned toward him
  would see him, at the painting camera's size, so he never looks sheared at the edges.
- **Shadows:** a soft moon shadow (one shadow map over the whole plaza; it falls toward you and left), and a soft
  dark patch under each pair of feet. The townsfolk cast them too.
- **Polish:** Pip's faint reflection in the wet stones (only where the floor shows), wisteria petals drifting down from
  the tree over the shop, a breathing glow over the lantern flames, sparkle on the water and the puddles.

## The townsfolk

Flat cut-outs (cut from their painted backgrounds with a background-removal model, `tools/rooms/prepare_harbor.py`),
standing on the floor facing the camera, tinted to the night, with a shadow. The magpie clerk (1.55 m) stands in front
of the map shop's wares; the blacksmith (1.78 m) by the inn wall. Walk within 1.5 m and "Talk" shows over their head
and the button glows; each tap shows the next line. **Their lines are placeholders** (see `docs/OPEN_QUESTIONS.md`, A4).

## The ways out

Soft glowing rings: the map shop's steps, the foot of the inn stairs, and the quay's edge on the right past the
bollards. Walking into one shows "This way to ... (coming later)".

## Tests (`tools/rooms/`)

- `walk_test.cjs`: a pretend Pixel 7 (412 x 915 upright, 915 x 412 sideways), opening the file from disk with
  `history.replaceState`/`pushState` made to throw (as on Android). Real touches on the stick and the button walk Pip to
  the shop, round the compass rose, behind the crate (49% of him hidden), to each person (talk, one line per tap, the
  box closes), into all three exits. 16 of 16 pass (`docs/rooms/harbor-plaza/test-results.json`).
- `record.cjs`: the film, stepped one frame at a time (`walk.mp4`, 22 s, 1.3 MB).
- Frame rate: headless Chrome draws with the processor (no graphics chip), so it manages only 4 to 6 frames a second at
  the Pixel's full 1081 x 2402; that is not a phone's number. The game's own work is 0.1 ms a frame; the drawing is one
  painting, Pip (46,000 triangles, drawn three times: himself, his shadow, his reflection) and two cut-outs. Chris's
  phone is the real test.

## Rebuilding

```
python3 tools/rooms/prepare_harbor.py [isnet-general-use.onnx]   # the WebP painting and the cut-outs
python3 tools/rooms/build_room.py                                # play/harbor-plaza.html
node tools/rooms/walk_test.cjs                                   # the tests and proof pictures
```
For changes to the room, edit `game/rooms/harbor-plaza/room.js` (all in painting pixels) and look at `?wire=1`.
