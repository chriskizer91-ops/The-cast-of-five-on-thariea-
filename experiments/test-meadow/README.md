# Experiment: the test meadow (started Dec 7, 2026)

A test location for Altars of Thariea: "an exploration into the concepts we're going to use" (Christopher, Dec 7).
It lives only on the branch `experiment/test-meadow` of this repo until he decides what goes into the actual game.
**Coven of the Moon Faire and Eleven Altars are only read, never written to.**

## What he asked for (his words, Dec 7, 2026)

> "let's build a test location that is an exploration into the concepts we're going to use. So coven of the moonfaire
> environment populated with 11 altars environmental objects. Maybe making some more natural looking 3D tree models and I
> think we could have areas that are close to the like corrupted areas that are more of the colors of 11 altars"

> "I don't know if we even need a lighter model, I think we should use the full size model"

> "Yes I like your suggestion for where it should be the whole meadow And I would like to do the walking and looking and
> combat And I think maybe real time curing animals that attack and cutscene combat arena fighting the like like full
> beasties that are not just corrupted animals but the entity things with the lesser versions of them and then still the
> 2 sub bosses and bosses for each of the five level Gates"

> "I think that there should be corrupted animals that you like, heal and help and then there should be also beasties
> throughout the wild that are random encounters that take you to a battle."

> "the way the witches glide can we make that look cooler like get like make them in a more like organic flying
> posture?" (Dec 7, on seeing step 1, with a picture of the two witches flying, seen from behind)

> "it dropped to 10 or 12 frames per second during the combat, especially when summoning. I think that the camera
> angles need to be worked on so that it encompasses the entirety of each move so when kore casts curtain call at least
> the size of her full black hole the big circle. And the witches should be facing the foes And the camera can look at
> them as they cast." (Dec 7, after playing step 2; he suggested a Fable 5.2 helper at medium or high effort)

> "Yes, let's begin step 3." ... "use the trees that are already in coven of the moonfaire as the reference there
> already are 3D models of trees. We just need to make them look. You know a little more realistic or a little more
> stylized like the trees we've pulled from 11 Altars and I think that we should reduce the amount of grass by half the
> amount that is currently as long as there's enough grass to like show wind effects because the wind is a big part of
> how things are going to happen. Narratively the ship arriving different beasties obviously the witches walking
> around" ... "Yes kores body Not being side on when she casts" (Dec 8, morning)

Where: the home meadow by the Faire, with one edge running into a corrupted patch (Claude's suggestion, which he accepted).
World size: Coven's one third. The faceted witches are out; the detailed Io (58 cm hat, no shadow) and Kore (face veil) are used.

## The steps

| Step | Folder | What it is | Who |
|---|---|---|---|
| 1 | `world/` | The meadow to walk and look at: Coven's land and colours, Eleven Altars' plants and objects and movement, the two detailed witches, a corrupted patch at one edge. | Opus 5.5, high effort |
| 2 | `arena/` | The staged fight as its own small page: Coven's battle screen with Io and Kore against beasties. | Opus 5.5, high effort |
| 1b | `world/` | A real flying posture for the glide, matched to the picture he sent (`world/reference/`). | Fable 5.2, high effort |
| 2b | `arena/` | Camera and facing pass: every move fits in the frame, the witches face the foes, the camera can look at them as they cast. | Fable 5.2, high effort |
| 3 | `world/` | Join them: corrupted animals in the meadow that are cured in real time, and random encounters that open the arena. Also half the grass, keeping the wind readable. | Opus 5.5, high effort |
| 2c | `arena/kore-casts/` | Kore faces the foes when she casts (her model casts side-on today). | Fable 5.2, high effort |
| 4 | (after step 3) | Trees: Coven's own tree models as the reference, made a little more realistic or stylized to sit with Eleven Altars' trees. | Opus 5.5, high effort |

Coordinator: Fable 5.2, high effort. Targets: 30 frames a second on the Pixel 7a, 60 on the MSI laptop.

## Where each step stands (Dec 7, evening)

- Step 1: done and sent to Christopher. "This is all beautiful. I love it!" Page, sheet, pictures and report in `world/`.
- Step 1b: done and sent to Christopher (flying posture, plus a fix for Kore's face veil after he said: "Also Kores
  veil is flopping so much when she moves that her face ends up showing."). `world/GLIDE-REPORT.md`, `glide-sheet.jpg`,
  `veil-sheet.jpg`. `?glide=old` and `?veil=old` bring back the earlier look.
- Step 2: done and sent to Christopher. Page, sheet, pictures and report in `arena/`. Some checks were cut short by
  restarts and are listed in its report (the meadow-to-arena messages are untested; a loss and a flee were not played).
- Step 2b: done and sent to Christopher. `arena/CAMERA-REPORT.md`, `camera-sheet.jpg`. `?camera=old` gives the earlier
  camera; `?witches=light` is a test switch for Coven's lighter witch models. Open: the fights ran at 10 to 12 frames a
  second on his Pixel, worst when summoning (the cloth re-lay was measured and is NOT the cause in the arena); Kore's
  body is side-on when she casts, which is a model job.
- Dec 8, morning: step 3 and step 2c started. Step 4 waits for step 3.
- Step 3: done and sent to Christopher (Dec 8). `world/JOINED-REPORT.md`, `joined-sheet.jpg`. One file, 17.2 MB:
  half the grass, five corrupted deer cured in real time (Cure and Blade buttons), random fights that open the arena
  and return to the same spot. Switches: `?grass=old`, `?creatures=off`, `?encounters=off`, `?encounter=now`,
  `?witches=light`. The buttons, the Blade push-back and all encounter numbers are proposals.
- Step 2c: done, merged into `arena/` and sent to Christopher (Dec 8). Kore's hips and chest face the foe when she
  casts; the spells land where they did. `arena/kore-casts/REPORT.md`. `?kore=old` gives the side-on casting. The
  joined meadow page was rebuilt to carry it. Next: step 4, the trees.
- Step 4: started Dec 8 ("Yes please start on the trees now"). First a pilot in `trees/`: one leafy tree and one fir,
  each in two looks (a little more realistic; a little more stylized toward Eleven Altars), for Christopher to choose.
- Step 4 pilot: done and sent to Christopher (Dec 8). `trees/REPORT.md`, `trees-pilot-sheet.jpg`, `trees-pilot.html`.
  Waiting for his choice of look. The coordinator's view: Look A is the better base, but the colour is too blue and
  the pilot is not yet at the level of the item models.
- Step 4: Christopher chose: "Look A oh my goodness it's beautiful". Stage 2 started (all the kinds in Look A,
  planted in the meadow, one wind for grass and trees). His colours are kept as in the pilot.
- Step 4: done and sent to Christopher (Dec 8). Four Coven tree kinds in Look A planted in the meadow, greener by
  default, one wind for grass and trees. `trees/REPORT.md`, `trees-meadow-sheet.jpg`. The page is 20.8 MB. Switches:
  `?trees=old`, `?leaf=pilot`, `?gust=demo`. The planting is a proposal. All four planned steps are now in.

## Christopher's own readings (Dec 8, midday, the page with Coven's trees)

"Beautiful. So beautiful. Okay. Um, I think that it's absolutely time to move on to the next. Um, I want to say that
while playing it on my laptop at the 10 million um, view level, it looks gorgeous. It drops to about 40 frames per
second. top level. It's about 50 to 60 frames per second. And then on my phone, both of those numbers were on the
laptop. And then on my phone, I'm doing it at the phone setting. It's at 16 frames and 17 frames a second while jumping
and flying."

- MSI laptop: about 40 frames a second on 10M View; about 50 to 60 on the Laptop setting. The target is 60.
- Pixel 7a, Phone setting: 16 to 17 frames a second while jumping and flying. The target is 30. (Before the cloth fix
  it fell to 1.2 here.)

## The test panel (Dec 8, afternoon)

Christopher: "Yes, let's continue with the next step" (a test panel in the meadow page, so the phone shows what each
piece costs). Done and sent: `world/PANEL-REPORT.md`, `panel-sheet.jpg`. Tap the corner numbers, then "Run the test";
about two minutes; "Copy results" gives a table to paste. Measured here: Kore's full-detail cloth is about 36 of the
41 ms a frame the page spends thinking. Waiting for his results from the Pixel.

## Kore's fabric (Dec 8, afternoon)

Christopher, on hearing that Kore's full-detail cloth is most of the page's thinking time: "Do you think we could get a
fable 5.2 set to effort high sub agent to redo her fabric so that it looks better or at least as good but renders with
less like complexity". Started: a Fable 5.2 helper at high effort. Her outfit is not redesigned; only how the fabric is
worked out and moves. The old cloth stays reachable (`?korecloth=old`, and in the test panel).

Christopher ran the panel's test on his Pixel 7a at 14:05 and pasted the table: `world/pixel-results/`. On the phone
Kore's cloth is 50.7 of the 56.2 ms a frame spent thinking; with it frozen the same scene runs at 58 to 60 frames a
second at the same 1.71 million triangles. Nothing else moved the frame rate. The graphics chip is not the limit.

Kore's fabric redone (Dec 8, about 16:00): `world/CLOTH-REPORT.md`, `cloth-sheet.jpg`. Her cloth is worked out on a
coarse net (about 3,000 points, not 15,300) and the graphics chip places the fine fabric. Here it thinks in about
2.7 ms a frame where it took about 36; the outfit and its triangles are unchanged. Both pages rebuilt. The old cloth:
`?korecloth=old`, or the test panel. Waiting for Christopher's second run on the Pixel.

Christopher's second Pixel run (Dec 8, 17:42), with the new cloth: `world/pixel-results/`. Standing 59.6 frames a second
(16.3 before); gliding 53.0, falling to 37.2 as the phone warmed (15.8 before). Kore's cloth 2.0 to 2.9 ms a frame
(about 50 before). The Pixel's target of 30 is met.
