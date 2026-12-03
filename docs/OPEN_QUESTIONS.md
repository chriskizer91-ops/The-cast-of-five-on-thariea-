# Open questions

Started Dec 3, 2026. These are the things only Chris can decide. Any session can add information under a question:
write it under **Info**, with the date and where it came from. When Chris answers, write his words under
**Answer**, copy them into `docs/decisions.md`, and move the question to "Answered" at the bottom.

On Dec 3 Chris asked Claude to make "the most logical and best story telling decisions." Every question from then is
answered in the table below and written up, with reasons, in `docs/decisions.md`. Rows marked "Claude's call" are
Chris's to change with a word. New questions go here as they come up.

## Open

### A1. Long spells in a fight (Dec 4)
Some Moon Faire spells are long: Curtain Call 13 s, the Elderwood Guardian 15 s, Moonflower Garden 12 s. Play them
in full every time, in full the first time and short after, or always short?
- **Until Chris answers:** every move is baked at full length; how it plays in a fight is decided later.
- **Answer (Dec 4):** the default stands for now ("I think that that'll work"). The fight's speed is still to decide.

### A2. Finger bones for Kore and Io (Dec 4)
Moon Faire's Kore talks with her hands (pointing, the hush finger, cupping). Our approved Kore and Io have no finger
bones, so their hands stay flat. Adding them changes the approved models slightly.
- **Until Chris answers:** no fingers added.
- **Answer (Dec 4):** the default stands for now ("I think that that'll work"). Can be revisited.

### A3. Pip's borrowed moves (Dec 4)
Pip has no moves in any of Chris's games. Proposed (see `docs/spells/plan.md`): Callisto's sword cut for his attack,
Europa's twin-dagger cuts for Flurry, fire or foxfire on the blade for Ember Edge and Tide Edge, Kore's jump into
the cut with falling sparks for Starfall Cut, a map pane and Kore's clock ring for Chart, Europa's fox pounce for
Pilfer, nine gold foxfire tails for True North.
- **Answer (Dec 4):** "I like the suggestions for moves." Approved.

### A4. What the magpie clerk and the blacksmith say (Dec 4)
The harbour plaza (`play/harbor-plaza.html`) has the two townsfolk talking. Their words are Chris's canon, so these are
placeholders, written plain and kept small (no names, no new places):
- **Magpie clerk:** "Charts, compasses, a spyglass or two. If it shows the way, I sell it." / "The Moon Faire came in
  on the evening tide, and half my maps went with the first crowd." / "Mind the telescope, little fox. I have only just
  pointed it at the moon."
- **Blacksmith:** "Bring me two old blades and a little coin, and I will make you one better." / "I never mend a blade
  you already carry. Old into new, that is how my forge works." / "Can't hear my own hammer over the Faire drums
  tonight. Good for trade, though."
- Also open: their names, and the exit notes' names for the places ("the map shop", "the inn", "the docks").
- **Until Chris answers:** these lines stay, marked as proposals.

---

## Answered

| Date | Question | Chris's answer |
| --- | --- | --- |
| Dec 3 | Fights: real time or turns? | Turns on a timer, like FF9 |
| Dec 3 | How many heroes fight at once? | Pick 4 of the 5 |
| Dec 3 | Experience and Lore, or Lore only? | Both, like FF9 |
| Dec 3 | How do weapons get stronger? | Combine old into new: the blacksmith does weapons, the weaver the rest |
| Dec 3 | What "the 3 model technique" means | "The 3d modeling technique used in Pip the Cartographer, there is a script for it" (`tools/pip-bake/`) |
| Dec 3 | Effort level for model work | High |
| Dec 3 | Diorama game? | 3D sets with painted backgrounds and pre-planned camera angles |
| Dec 3 | 1.1 How the camera moves inside a room | Each planned shot slides slowly to keep you in frame, like FF9 |
| Dec 3 | 1.2 How much of a room is real 3D | The floor and the near things; the painting does the rest. Small indoor rooms can go full 3D later |
| Dec 3 | 1.3 Do the 14 backgrounds become the sets? | Yes. Each painting is that room's main camera shot |
| Dec 3 | 1.5 Which room first? | The harbour plaza |
| Dec 3 | 1.4 Fight camera | Claude's call: a short sweep as the fight opens, then one steady angle |
| Dec 3 | 2.2 Kore's bells | Claude's call: they swing |
| Dec 3 | 2.3 Under Kore's veil | **Chris:** shadow in the game (if her hands look good); chin and lips visible in cut scenes |
| Dec 3 | 2.4 Foes | Claude's call: ordinary foes are cut-outs with depth; bosses get turnaround sheets |
| Dec 3 | 3.1 The game's name | Claude's call: The Cast of Five: The Unwritten Atlas |
| Dec 3 | 3.2 Europa and Callisto's change | Claude's call: masked until their Hour starts, then the fox and the hare |
| Dec 3 | 3.3 Whose spirit is the star hare? | Claude's call: Callisto's |
| Dec 3 | 3.4 The power-up's name | The Witching Hour (his Eleven Altars name); each hero's Hour named from his games |
| Dec 3 | 3.5 How long a power-up lasts | 4 of the hero's own turns (Coven's number) |
| Dec 3 | 3.6 Io's spirits | Claude's call: short full-screen painted scenes |
| Dec 3 | 3.7 Save slots | Claude's call: three |
| Dec 3 | 3.8 Sounds | Claude's call: yes, reuse his Pip and What the Water Brings sounds |
| Dec 3 | 3.9 Which rules file is newer | The repo's |
| Dec 3 | Where the spells come from | Chris: Moon Faire, Coven of the Moon Faire and Eleven Altars (`docs/spells.md`) |
| Dec 3 | 4.1 The villain | Claude's call: the Unwriter, who is Ganymede, the forgotten fifth witch |
| Dec 3 | 4.2 Each hero's question | Claude's call: see `docs/decisions.md` |
| Dec 3 | 4.3 What Kore's power costs | Claude's call: she sees every ending she loves and can't say |
| Dec 3 | 4.4 Where Europa and Callisto join | Claude's call: Callisto on the forest road, Europa in the fen |
| Dec 3 | 4.5 The opening | Claude's call: Kore's show on Faire night; a fox steals Pip's map |
| Dec 3 | 4.6 The shape | Claude's call: a prologue and four acts; the party splits in the fen and at the Broken Ring |
| Dec 3 | 4.7 Pip's missing parent | Claude's call: his mother, and she comes back |
| Dec 3 | 4.8 The enemy | Claude's call: the Gnaw, as in Eleven Altars |
| Dec 3 | 4.9 Which timeline | Claude's call: another thread of the same world, with living towns |
| Dec 3 | 4.10 The airship | Claude's call: Noi is the captain, Pip the navigator |
| Dec 3 | 4.11 The wink between games | Claude's call: keep it, once |
| Dec 3 | 4.12 Spelling | Claude's call: Thareia |
| Dec 4 | Pip v3 | "Good enough for now" |
| Dec 4 | Pip's borrowed moves | "I like the suggestions for moves" |
| Dec 4 | A1, A2 animation defaults | "I think that that'll work" |
