# The home valley, step 1: Pip, Io and Kore walking (Dec 5, 2026)

Step 1 of `docs/eleven-altars/plan.md`. The download is `play/home-valley.html` (14.3 MB, one file, opens straight
from Downloads). Built by `node tools/world/build.mjs` (once: `npm install --prefix tools/world`).

## What's in this folder
| File | What it shows |
| --- | --- |
| `phone-1-together.jpg` | The three standing together after a short walk (phone upright) |
| `phone-2-behind-kore.jpg` | Running, with the camera the player gets: Kore leads, Io and Pip behind on her trail |
| `phone-3-beside-a-beast.jpg` | Stopped beside a Rot-Stag, which wanders peacefully |
| `phone-4-wide-valley.jpg` | A wide view: the party (small, bottom middle) at the foot of the Moonstair |
| `sideways-*.jpg` | The same four with the phone held sideways |
| `look-check.jpg` | Our painted heroes under four light settings in Eleven Altars' night (B was chosen) |
| `walk.mp4` | 20 seconds: walk, run, bear right (the camera swings behind), stop, turn the camera, run back |
| `test-results.json` | 13 pass/fail checks with real touches (`tools/world/walk_test.cjs`): 13 of 13 pass |
| `numbers.json` | Load time and triangles on screen (`tools/world/shot.cjs`) |
| `perf.json` | Frames a second, ours beside Eleven Altars' own page in the same test browser (`tools/world/perf.cjs`) |

## The numbers
- Page: **14.3 MB**. Loads in about **10 s** in the test browser (Eleven Altars' own page: about 11 s).
- Triangles on screen: **1.4 million** walking with the phone upright, **1.9 million** sideways, 1.8 to 2.1 million
  looking at the Moonstair. Our three heroes are 134,570 of that (Eleven Altars' two witches were about 400,000).
- Frames a second: the test browser draws with the computer's processor, not a graphics chip, so it is very slow for
  both games. At the Pixel 7a's own pixel density: **ours 2.3, Eleven Altars' 2.2**. At a lighter density: ours 3.9,
  theirs 3.6. So ours runs at least as fast as Eleven Altars' home valley, which Chris measured at 34 to 60 on his Pixel.
  On the phone, tap three times quickly in the top-left corner to show the real frames a second and triangles.
