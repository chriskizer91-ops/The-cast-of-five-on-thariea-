# Experiment: a veil for Kore, a wider brim and a face shadow for Io (started Dec 6, 2026)

**Christopher's ask, Dec 6, 2026:** "I want to see the detailed kore with a veil over her face and detailed io with a larger
brim hat and a face Shadow the goal being able to remove the shadow and make the veil more transparent for close-ups views
and talking." And: "Let's save the experiment on the cast of five repo until we decide what is going on the actual game."

This is a test, not a decision. It lives only on the branch `experiment/veil-and-brim` of this repo.
**Coven of the Moon Faire and Eleven Altars are only read, never written to.** Nothing in this repo's `main` changes.

| Folder | What it is |
|---|---|
| `step1-four-models/` | One picture of all four models (faceted and detailed Io and Kore), same camera and light, taken from yesterday's experiment page with nothing changed. `shots.py` is the script that took it. |
| `kore-veil/` | Detailed Kore with a see-through veil over her face. |
| `io-brim/` | Detailed Io with a wider hat brim and a shadow over her face. |

Who builds what (Christopher, Dec 6): Fable 5.2 at high effort for each character model and as coordinator; Opus 5.5 at
high effort for the environment and most other work.

## Step 1: what the picture showed
- With hats, faceted Io stands about 2.0 m and detailed Io about 1.7 m; Kore about 1.9 m against 1.7 m.
- The faceted Io's hat is wide and already hides her eyes. The detailed Io's hat is small and sits back on her head.
- The faceted Kore's veil is a solid dark panel over her face. The detailed Kore has sheer cloth beside her face and none over it.
- From behind, in this light, the detailed Kore is nearly black; the faceted Kore reads clearly.
- A correction to the picture's label: the detailed Kore's 341,000 triangles count her body only. Her 14 cloth sheets are
  another 248,000, so her model's own count is about 584,000 (found by the veil helper; see `kore-veil/REPORT.md`).

## Step 2: Kore's veil (done Dec 6)
`kore-veil/kore-veil.html` is the page to play with (2.5 MB), `kore-veil/kore-veil-sheet.jpg` the pictures,
`kore-veil/REPORT.md` the numbers, the rough spots and how it is made.

## Step 3: Io's wider brim and face shadow (done Dec 6)
`io-brim/io-brim.html` is the page to play with (2.75 MB), `io-brim/io-brim-sheet.jpg` the pictures,
`io-brim/REPORT.md` the numbers, the rough spots and how it is made. The coordinator opened the page on a phone-sized
screen: no errors, nothing loaded from outside the file.

Two things from it for Christopher to weigh: the wide, low brim hides her eyes by itself from a level camera, so the Talk
view sits a little below her eyes; and the helper reshaped the hat's bent tip (not asked for) so the wide brim would not
cut through it.

## Christopher's words on the first versions (Dec 6, 2026, 23:15)

> "Ok so I think for Kore the transparent veil should be barely visible while walking around and halfway transparent in
> talking mode. I think we should attempt to have it drape more softly. The side slit that shows her cheek on both sides
> should be fixed by pulling the veil more around to the sides of her face. And I I think no shadow just a big hat fixed
> it 58cm"

What round 2 does with them:
- **Kore:** a softer drape; the veil carried round past each cheek so the side slits close; the "Talk" button sets the
  veil halfway see-through. The coordinator's reading of the first sentence is that in "World" her face barely shows
  through the veil. It could also mean the veil itself is barely there while walking; the slider covers both, and the
  two buttons are two numbers, easy to swap. To be confirmed with him.
- **Io:** the brim is fixed at the wide 58 cm and there is no painted shadow.

## Round 2, Io (done Dec 6, late)
The brim is fixed at 58 cm and the painted shadow is off (its code is left in the add-on, marked not used). The page has
only World and Talk. What you see of her face now depends only on how high the camera is: level with her eyes, the brim
hides her eyes; from above, her whole face; from chest height or lower, all of her face shows.

## Round 2, Kore (done Dec 6, late)
The veil comes out from under the cap with soft folds and no sewn top line, goes round past each cheek so the side
slits are closed, and "Talk" sets it halfway see-through. Each layer is now 14,256 triangles. `kore-veil/REPORT.md`
starts with round 2. Still rough: closed and straight on it is still a tall dark panel.
