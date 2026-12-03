# The Cast of Five on Thareia: game plan

Written 2 December 2026 for the next session that picks this game up. Read all of it before doing anything.

**The goal in one line:** build Christopher's dream game, a long, detailed, story-driven adventure in his own world that plays and feels like the Final Fantasy 9 he loved as a kid, starring five heroes who come from his family.

**The method in one line:** make 30 minutes of the game wonderful first (one town, one road, one boss), then widen it one area at a time.

Throughout this plan, **Decided** means Christopher said it himself. **Proposal** means Claude suggested it and he has not confirmed it. A proposal becomes decided only when he says so. Don't build on a proposal as if it were settled.

---

## 1. Who you are working for

Christopher ("Chris"). He directs and makes the pictures; Claude writes all the code. He can't code, and he works mostly from his phone.

- Explain everything in plain words.
- Prove every step with screenshots and simple numbers (triangles, file size, pass or fail). He said: always show him.
- Keep phone screens uncluttered. He dislikes a crowded screen.
- Give him downloads as one self-contained HTML file. The online artifact page was too slow for him to load, and artifact pages can't serve `.glb` files.
- He tests on a Pixel 7a phone and an MSI laptop in Edge.
- He watches his weekly usage. For this game he set a challenge: **Opus 5.5 at medium effort**, helpers allowed to save tokens, see how efficient it can be. His older standing rule for model work was high effort. If a job seems to need more, ask him.

### Why this game matters to him

- He was obsessed with Final Fantasy 9's story as a kid. He wants something "detailed and elaborate" that pays homage to how that kind of game feels and flows. **It is not a copy.** No names, lore or look from FF9.
- The four witches (Io, Kore, Europa, Callisto) come from four Renaissance Faire outfits his wife designed and wore as characters. The fox and the hare are her too. Treat those outfits as fixed: match the art exactly, never redesign them.
- The world, Thareia, began as a D&D world he plays with his sons, and it runs through several of his games.

A model that drifts from his wife's outfit, or a story beat that contradicts his world, is a bigger failure here than a bug.

---

## 2. What is decided

| Topic | Decided (Christopher's word) |
| --- | --- |
| World | Thareia, the same planet as his other games. This story is separate from Eleven Altars and Pip the Cartographer, but uses their characters. |
| Feel | Homage to Final Fantasy 9: its mechanics, pacing and flow, rebuilt in our own words. |
| Look | Faceted low-poly with hand-painted texture on every facet, warm lantern light, plum, gold and teal. Grown-up proportions (the sword-carrying Pip, not the round mascot Pip). |
| The party | Pip, Io, Kore, Europa and Callisto. |
| Pip | Fox. Sword fighter and navigator. |
| Io | Witch. Healing and summon magic. Face mostly hidden under her hat. |
| Kore | Jester witch, veiled. Doom and fate magic, extremely powerful. She also draws the foes' attention, has very high hit points, and charges a very powerful move by taking hits. |
| Europa | A fox woman dressed as the Europa witch. Shears, needle, thread, a bell. |
| Callisto | A hare woman, the ranger. Bow and knives. |
| Model method | Sculpt a very detailed model (a million triangles or more), bake it onto a simpler game model, paint it from pictures that already exist. Follow the scripts in his Pip the Cartographer repo. |
| Work style | Items first because they are easier; show him every result. |

### Agreed direction, worth confirming once

- **Diorama game.** He raised it, Claude recommended it, he said "let's begin." It means painted backgrounds with 3D characters walking on them, which is how FF9 itself was made. His 14 backgrounds were all painted with an open floor for this.
- **Two forms for Europa and Callisto.** He has art of each as a masked human witch and as an animal, and said it would be cool if they could transform between the two. *Proposal:* the change is their power-up state (the "Hour"): they fight masked, and the mask comes off when the gauge fills.

---

## 3. What exists today

Repo: `chriskizer91-ops/The-cast-of-five-on-thariea-`, branch `main`. Everything below is pushed.

### Design

- `docs/gear-items-growth.md`: the rules for gear, abilities, passives, levels, elements, status effects, items and reweaving, with 10 tests and 6 open calls. An editable copy lives at https://claude.ai/artifact/U3rzEuHkTmo6w2mn497CTq. **The two can drift apart.** Ask Chris which is newer before relying on either. Most of its numbers and names are proposals he has read but not signed off line by line.
- `docs/image-requests.md`: the picture list Claude asked for. Every group on it has been delivered.

### Pictures (`assets/2d/`)

| Folder | Count | Notes |
| --- | --- | --- |
| `turnarounds` | 7 | Front, side, back of each form on plain grey. All side views face left. |
| `portraits` | 7 | One per form, for menus and dialogue. |
| `characters` | 5 | Scene art: the party line-up, Europa and Callisto in both forms. |
| `backgrounds` | 14 | Harbor plaza, observatory ruins, willow falls, orchard sundial, broken ring plateau, waterworks gate, weaver's shop, inn room, forge, shop counter, airship deck, forest path, reed fen, red mesa bridge. |
| `weapons`, `reweaving`, `wearable-gear`, `consumables`, `key-items` | 57 | Item art on see-through backgrounds. |
| `icons` | 17 | 6 elements, 7 bad effects, 4 good effects. |
| `foes` | 5 | Corrupted boar, owl, fox, heron, and the dead-forest stag boss. One view each, grey background. |
| `spirits` | 3 | Lunara, the Elderwood stag, the Letter Wyrm, each on a scene background. |
| `creatures` | 1 | A star hare spirit. **Whose it is has not been answered.** |
| `npcs` | 2 | A blacksmith and a magpie clerk. |
| `lore-demo` | 2 | Kore before and after, showing gear changing her look. |

The art sheets are headed "The Unwritten Atlas." Chris has not said that is the game's name. Ask.

### 3D models (`assets/3d/`)

- **57 items**, 7.4 MB in all, about 3,500 triangles each. Made by `tools/item_to_3d.py` in about 11 seconds. Each is a puffed, painted shape with closed edges. They look right from the front and at an angle, and thin from the side, which suits pickups and things held in a hand.
- **Pip**, 5,100 triangles (4,600 body, 500 tail), 1.5 MB, baked from a 1,011,948-triangle sculpt by `tools/character_bake.py` in about 9 seconds. He is a standing statue. Nothing bends yet.

### Tools (`tools/`)

- `item_to_3d.py`: every item picture to a model.
- `character_bake.py`: a turnaround sheet to a baked character. It uses helpers from `character_to_3d.py`, the earlier, simpler version.
- `build_single_html.py`: packs the viewer and a set of models into one HTML file. `python3 tools/build_single_html.py out.html characters` or `... items`.
- `items-viewer.html`: the viewer. Add `?set=characters` for characters.
- `lib/three`: three.js 0.170.0, kept in the repo so nothing loads from the internet.

### Known problems, honestly

- Pip: a sliver of tail tip shows by his left boot from the front; faint light streaks on the coat hem and arm edges; banding on the back of his head.
- `character_bake.py` has only been run on Pip. Io's wide hat, Kore's bells, Callisto's ears and the bow on her back, and Europa's tail are all untested.
- The tail finder works by fur colour and has only been checked on Pip.
- Foes have one view each, and spirits sit on scene backgrounds. Neither can go through the character script as they are (see Phase 5).
- No game exists yet: no walking, no fights, no menus, no story.

---

## 4. Decisions that block the work

Ask these first, in this order. Use short tap-to-answer questions.

1. **Are fights in real time or in turns?** This decides how the whole battle screen is built. He described Kore charging "over a couple turns," and FF9 used turns on a timer. Eleven Altars is real time by his rule. *Proposal:* turns on a timer for this game, since that is the feel he is paying homage to.
2. **How many heroes fight at once:** all 5, or pick 4 as FF9 did?
3. **Is it a diorama game?** Confirm once (see section 2).
4. **Does the transformation work the way section 2 proposes?**
5. **Two things to earn (experience and Lore), or Lore alone** as in Eleven Altars?
6. **The game's name.**
7. **Whose spirit is the star hare?**
8. **Which is newer, the repo rules file or the online copy?**

The story questions are in Phase 4. They don't block the early building.

---

## 5. The plan

Each phase ends at a gate: Chris plays or looks, and says go. Don't start the next phase before the gate. Phases 1 to 3 build the stage; Phase 4 runs alongside them, because the story is his and needs his time, not code.

### Phase 1: the whole cast, standing

Run `character_bake.py` on the other six forms. Fix what each one breaks.

- Expect trouble with Io's hat brim, Kore's hanging bells, the hare's ears, the bow, and thin things in general. Follow his Pip repo's lesson: a part that sits in front of or behind the body (tail, bow, satchel, hat) is carved as its own piece, not mixed into the body.
- Make one comparison sheet per character: the model at the turnaround's three angles, above the art, at the same size. This is the proof he checks, and it is how the Pip repo did it (`*_cmp.png`).
- Report, per character: triangles, file size, and an honest list of what still doesn't match.

**Gate:** seven comparison sheets and one download with all seven to spin.

### Phase 2: make them move

- Split each body into parts with named joints (head, body, upper and lower arms, hands, upper and lower legs, tail, ears), the way the Pip repo's `body_parts.py` and `lowbake.py` do.
- Idle, walk and run first. Then one attack, one cast, one hurt and one faint per hero.
- Europa and Callisto: build the witch form and the animal form to share one body and outfit, swapping head, hands, feet and tail. Then the change between them is one short effect, not two full models.
- A weapon is held at a named grip point, so any of the item models can go in the hand.

**Gate:** a "moves" sheet per hero (frozen frames of each motion) and a page where he can make each one walk.

### Phase 3: one room you can walk in

Take `harbor-compass-plaza.png` and make it a place.

- A walk map: where the floor is, what blocks the way, where the exits are.
- A depth trick so characters pass behind the lamp posts, crates and barrels in the foreground.
- Characters get smaller as they walk "into" the picture, and their light matches the scene.
- Phone controls: one thumb stick and one action button. Nothing else on screen.
- Talk to the magpie clerk and the blacksmith (as flat cut-outs at first is fine).

**Gate:** he walks Pip around the harbor on his phone and it feels like standing in the painting. This is the moment the game becomes real. Spend the care here.

### Phase 4: the story (runs alongside, with Chris)

The story is what he loved about FF9, and it is the part only he can decide. Draw it out of him with questions; write up what he says; never fill a gap by inventing canon.

Questions to settle, most important first:
- **The villain with a face.** Cosmic horrors work as the final threat, but FF9 put a person in front of them. Who called them, and why?
- **Each hero's own question**, the thing only the story answers. FF9's heroes each had one. What is Pip's? Io's? Kore's?
- **What Kore's power costs her** beyond the fight mechanics.
- **Where and how Europa and Callisto join**, and why they have two forms.
- **The opening.** *Proposal:* it opens on a show, with Kore the jester performing.
- **The shape:** how many acts, which places, where the party splits up and comes back together.

Read before asking, so you don't ask what he has already answered (all read-only):
- Coven of the Moon Faire's lore notes (`chriskizer91-ops/coven-of-the-moon-faire`, `docs/lore`): Thareia, the continent Aethermoor, the moon Auros, the sky names, the four witches and their powers, Io's prayers.
- The Eleven Altars build plan: https://claude.ai/artifact/KidagZyHQpmrQ2fmCLpXpE (the corruption-as-threads idea, the elements, "freed, not killed").
- His Pip the Cartographer repo for who Pip is.

Write the result into `docs/story/` as a story bible: world, cast, villain, acts, and a scene list for the first hour.

**Gate:** he reads the outline of act one and says "that's it."

### Phase 5: one fight

Build the rules first, then the screen.

- **Rules with no graphics.** Gear, abilities, passives, items and recipes live in data tables, so adding a hat never means changing code. Run the 10 tests in `docs/gear-items-growth.md` and show him plain pass or fail.
- **The battle screen.** A background, the party on one side, a foe on the other, and a command menu that fits a phone.
- **First fight:** Pip, Io and Kore against the corrupted boar. It must show the three things that make this party itself: Pip reads the foe, Io heals, and Kore pulls the hits, fills her gauge and lands the big blow.
- **Foes:** they have one picture each. Either ask Chris for turnaround sheets, or build them as painted cut-outs with a little depth. Ask him which.
- **Summons:** *Proposal:* Io's spirits appear as short full-screen painted scenes, as FF9's did, using the spirit art as it is. No 3D model needed.
- Corrupted beasts are freed, not killed. That is his world's rule.

**Gate:** he wins and loses the boar fight on his phone, and Kore's big move feels worth the wait.

### Phase 6: the menus

Party, gear, abilities, items and save, using the portraits, item art and icons that already exist. Gear shows on the hero. Three save slots (*proposal*, matching his other game). One thing per screen; nothing crowded.

**Gate:** he equips a hat, wins fights until a hero learns its ability, takes the hat off, and the ability stays.

### Phase 7: the first 30 minutes

Join it all into one playable slice:

- the harbor town: the plaza, the shop, the forge, the weaver, the inn
- the opening scene from the story bible
- the forest path with wandering fights
- the dead-forest stag as the boss
- one "meanwhile" scene: a short cutaway to what another character is doing
- sound and music. He has approved sounds in his Pip game and nature sounds in his "What the Water Brings" repo. Ask before reusing them.

**Gate:** he plays it start to finish and wants to keep going. Don't widen the game until this is true. Anything that feels wrong here will feel wrong forty times over later.

### Phase 8: widen, one area at a time

Each area is one loop: he makes the pictures, Claude builds the rooms, foes, gear and story scenes, he plays it, then the next one starts. Each area is its own page so it loads fast on a phone.

Then, in the order that gives the most FF9 feeling for the least work:
1. More "meanwhile" scenes and party splits. Cheap, and a huge part of the feel.
2. The world map and the airship. His other games already have four ships and flight controls to borrow.
3. Reweaving at the weaver's shop.
4. A side game. *Proposal:* Pip's treasure-map digging.
5. Mail carried between characters by the Letter Wyrm.
6. Europa and Callisto joining, with their transformation.

---

## 6. How to run the sessions

He already works this way on another game, and it suits this one:

- **One hub conversation** holds the plan, talks to Chris, and hands out jobs. It starts by reading `CLAUDE.md` and this file.
- **Helpers** each take one job in one folder (one character, one room, one system) and report back with pictures and numbers. Give each a written brief that stands on its own. Run at most two heavy model jobs at once: the workspace has about 7 GB of memory and 2 processors.
- **Keep a board.** Add `docs/BOARD.md` (what's done, what's next, what's waiting on Chris) and `docs/decisions.md` (every decision he makes, dated, in his words). Update both at the end of every session, so the next one starts from the truth.
- Commit small and often to `main`. Don't rewrite history.

---

## 7. Technical notes that will save you time

- **Phone first.** A Pixel 7a, held upright or sideways. Check every screen at phone size before showing him.
- **Page size.** His arcade takes pages under 100 MB, and his other game outgrew that. Keep each page small: one area per page, shared engine.
- **Downloads.** Build one HTML file with everything inside. Test it by opening the file straight from disk, with no server.
- **The side views face left.** `character_bake.py` reads the facing from the boots and flips the picture. If a tail or bow ends up on the wrong side, check that first.
- **Background removal.** The turnarounds sit on plain grey, and the script cuts by distance from the corner colour. A picture on a painted scene can't be cut this way; ask for a plain-background version.
- **Item models** need a see-through background. A new item picture dropped into its folder is picked up by `item_to_3d.py` on the next run.
- **Checking pictures.** Headless Chrome at `/usr/bin/google-chrome` with Playwright renders three.js fine. Start a local server in the repo folder and screenshot the viewer.
- **His Pip repo is the reference for models**: `tools/pip-bake/` (the pipeline), `tools/BRIEF.md` (characters), `tools/BRIEF_PROPS.md` (props), and the finished examples under `models/`. Read it; never write to it. The same goes for every other repo of his.
- **Shell access to GitHub** goes through a proxy that only allows git. `git ls-remote origin main` is the reliable way to confirm a push landed.

---

## 8. What "dream game" means here, so you can judge your own work

Ask of anything you build:

1. Does it look like his pictures? Put it beside the art.
2. Is his wife's outfit exactly right?
3. Would it feel at home in the game he loved as a kid, without copying it?
4. Is it true to his world, or did you make something up that he should have decided?
5. Can he play it on his phone right now?
6. Did you show him, with a picture and a number?

If any answer is no, the work isn't finished.
