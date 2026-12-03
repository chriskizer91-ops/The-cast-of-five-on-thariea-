# Bringing Moon Faire's spells into the game: the plan

Dec 4, 2026. Chris: "fully rig all three of these models, starting with Kore, getting her spells animated in. We can
reuse animations. The animations don't have to be faceted. I would appreciate using Coven of the Moon Faire / Moon Faire
type spells for all of them. Those have the most work."

This is a study and a plan. Nothing in the game was built. A later helper builds it, Kore first.

## The short version (for Chris)

- **Moon Faire already has about 60 finished moves for the four witches**, with their spell lights and sounds. Coven
  of the Moon Faire already plays them in a turns-on-a-timer fight. The pictures in `docs/spells/moonfaire/` are those
  moves, rendered fresh from Coven's code today.
- **Kore and Io get their own moves back.** Every spell in the spell book with a Moon Faire move gets that move:
  Kore's Gilded Rebuke, taunts, Sealed Fate, Curtain Call, Gravity, Hush, Stop and the rest; Io's Harvest Crescent,
  Thornwake, Salve, Garden, Guardian and the rest.
- **Pip borrows from the others.** He is a fox and a sword fighter, so he takes Callisto's sword cut, Europa's fox
  pounce for Pilfer, Europa's nine fox tails for True North, and Kore's clock ring for Chart.
- **How:** we play each Moon Faire witch's move in a hidden browser, write down where every bone is 20 times a second,
  and copy that onto our models. The moves are stored as small animation files (about 0.3 MB a hero). The spell lights
  are code, brought over and updated, smooth rather than faceted.
- **Kore first**, then Io, then Pip. At each step you get picture strips like these: Moon Faire's move on the left
  row, ours on the right row, same moments.
- **The big risks:** some Moon Faire spells are long (Curtain Call 13 s, the Guardian 15 s, Heal Taunt 8 s), which
  slows a turn-based fight; our models have no finger bones and miss a few props (Io's sickle, Pip's drawn blade).

---

## 1. What Moon Faire has: every move, per witch

Source: `chriskizer91-ops/coven-of-the-moon-faire` (read only), folder `game/`. All of it is three.js r128 with a
global `THREE`. The models are built in code, and so are their moves and lights.

**How a move is made there.** Every witch model has the same face: `play(name)`, `animate(...)`, an `ACTIONS` table
with each move's length (`dur`), the moments its blows land (`hits`) and its effects start (`cues`), as shares of the
move, and `anchor(name)` for points on her (hand, fingertip, chest, feet, bells, pendant). The battle screen plays a
move, waits for each `hit`, then shows the numbers, a flash and a shake. That contract is worth keeping as it is.

There are two kinds of body motion:

- **Keyframed (Kore and Europa).** A pose is a short list of channels: hip shift and turn, spine bend, head turn,
  each hand's target point in her own space (metres), elbow and knee directions, wrist, finger curl, feet. Keys are
  read from Chris's flipbook frames. Arms and legs are solved by two-bone IK onto the targets. Because the keys are
  target points, not bone angles, **the moves are nearly rig-free data.**
  (`kore/jester_kit.js` 1918-2176: the pose system, ~260 lines.)
- **Procedural (Io and Callisto).** Each frame her bones go back to rest, then the move's code adds turns to named
  bones and sends her hands to points with IK (`body(N, T)` in `io/io_lod.js` 2557-3045; `callisto/ranger_lod.js`
  2118-2812). This is code tied to her own bone names, but her bones are a plain human set (hips, three spine,
  neck, head, arms, legs), so **it can drive another rig if we sample it** (see section 3).

All four models also run cloth or springs (veils, skirt, hair, horns, bells) on top. None of that is needed here; our
models get light springs instead.

### Kore, the Jester: `game/witches/kore/jester_kit.js` (3,874 lines; model and moves in one function)

Body: keyframed (above). Effects: the shared spell kit at 2177-2326 (one pool of 900 glowing points drawn in one call,
glow sprites, a painted sigil wheel, floor sigils, shock rings, a shaft of light, the gravity well's rim shader, the
bell flail rope and its gold trail), and "the look under the lore" at 2941-3170 (shaders: a magic circle that draws
itself, a pillar of light, rim-lit shells, star dust moved on the graphics chip, holes in the world with the night sky
inside, a black hole with its disc of light, darkness round a point). Everything is drawn in code; no picture files.

| Move (code name) | Spell here | Long | What it looks like | Lines (approx.) |
| --- | --- | --- | --- | --- |
| Gilded Rebuke `gilded_rebuke`, game form `g_rebuke` | Gilded Rebuke (plain attack) | 2.0 s | Her hip bells come off as a flail on their chain; she whips it overhead and down; a gold ring and burst where the bells strike, and in the game a thread of gold carries the blow to the foe. | 25 + 24 |
| Attack taunt `taunt_attack` | Attack Taunt | 6.0 s | Two jig steps, a twirl with a small black hole gathering over her raised hand, she flings it and presses it down on the foe, a ring of violet runs out over the ground, then she laughs. | ~60 |
| Heal taunt `taunt_heal` | Heal Taunt | 8.0 s | Against All Odds danced: she stands on the night sky, seven stars come out and join into a figure, she jigs a full turn inside it, laughs, and the light runs down into her. | ~45 |
| Sealed Fate `sealed_fate`; lore form `doom`; game form `g_seal` | Sealed Fate | 4.8 / 5.4 s | A seal drawn over her right palm, eyes shut; she turns and throws it; rings turn round the foe and clamp shut as she closes her fist; the foe's end runs along the ground to the others. | 32 + 60 + 14 |
| Curtain Call `curtain_call`; `doom_end`; game form `g_curtain` | Curtain Call | 8.0 / 12.9 s | A new moon the size of a coin lit between her hands and lifted; the ground under her becomes night sky; a black hole falls on the last foe; two curtains of night sweep shut and part on her bow; fallen friends rise as lights. | 66 + 70 + 29 |
| Against All Odds `against_all_odds` | Against All Odds | 8.0 s | Arms up, swaying; a gold sigil on the floor, a soft shaft of light, gold and violet motes rising. | 26 |
| Hush `hush` | Hush | 4.8 s | A finger to her lips draws sound in; a sigil over her hand passes across; a violet ring flies and breaks on the foe. | 37 |
| Gravity `gravity` | Gravity | 1.7 s | A black ball with a violet rim grows over her palm, light falling into it; she flings it; it lands with rings. | 25 |
| Ill Omen `ill_omen` | Ill Omen (and Jest Sparks) | 2.0 s | Two fingers to her pendant; a black-violet spark curls into a crooked star; flicked at the foe. | 37 |
| Stop `stop` | Stop | 4.0 s | Palm up; a clock ring with twelve spokes turns, slows, stills, locks round the foe, breaks into hanging points. | 50 |
| Royal Reversal `royal_reversal` | Royal Reversal | 3.0 s | She lifts her veil's edge and bows; a small mirror forms, turns its dark face out, lights, and goes to stand by a friend. | 35 |
| The Last Toll `last_toll` | The Last Toll | 5.0 s | One hip bell lifted on its chain, violet circles gather, the bell hangs still in a dark halo, then one swing and a heavy pulse. | 38 |
| Fate dust and charge (in the game section) | Fate, the charge | always | Dust like sand falls round each foe as its Fate grows; when Sealed it locks into a ring with a small eclipse over it. Round Kore, the blows she has caught gather as dust; small moons circle her, one per blow she will still catch. | 3213-3255, 3590-3675 (~130) |
| Hit at full charge `hit_laugh`, `hit_dust` | hurt | 2.5 / 2.9 s | She rocks back, bounces up, and laughs it off or dusts herself off. | ~35 |
| `bow`, `wave`, `twirl`, `laugh`, `dance`, `caper`, `prance`, `juggle`, `jump`, `talk`, `look_around`, `settle` | win, Doom Dance opening, idle fidgets, story | 1.9 to 11.4 s | Performer's moves. `dance` opens her Hour in Coven. `juggle` tosses three small new moons. | ~150 |
| Stances `kneel`, `squat`, `sit_chair`, `sit_ground`, `hover` | faint (Coven uses kneel), story | 1 to 2 s in | Held poses she settles into and stands up out of. | ~70 |
| Walk, run, breathing | idle, walk, run | loops | `fillBase` (2109-2176): driven by a walking phase, not a clip. | ~70 |

Coven wraps her in `game/witches/kore/moon-jester.js` (35 lines: hurt alternates the two hit moves, faint is the
kneel stance, win is the bow, her Hour opens with the dance).

### Io, the Herbal Witch: `game/witches/io/io_lod.js` (3,047 lines) + `io-new-moves.frag.js` (99 lines)

Body: procedural (above). The new moves are patched in at build time (`tools/make-io.mjs` makes `io_plus.js`).
Effects: her own spell kit at 1846-2263 (~420 lines: one pool of 1,100 specks that are motes, four-point stars or
glowing leaves; ribbons; vines; the seed, roots of light, the sapling and the stag; the garden's flowers; the briar).
Her look rule: growing light, soft gold with a green edge, pearl at the brightest, never fire. The new moves' lights
are Coven's shared battle kit (`game/battle/fx/battle-fx.js`, `io-spells.js`).

| Move | Spell here | Long | What it looks like | Body lines |
| --- | --- | --- | --- | --- |
| `crescent` | Harvest Crescent (plain attack) | 4.7 s | Feet wide, she sinks on her front knee; the moon pendant unfolds into a gold sickle; one wide cut; the crescent of light flies to the foe and breaks into sparks. | 33 |
| `thorn` | Thornwake | 7.6 s | Book hugged, she draws her dagger, violet witchfire on the blade, drops to her knee and drives it in; a crack of violet runs to the foe, thorned roots push up, a briar bursts up and closes on it; roses open. | 29 |
| `salve` | Silverleaf Salve | 7.2 s | She lifts a pressed leaf from her book; it turns fresh and silver, floats over her palm, breaks into a ribbon of light and leaves that winds round a friend. | 38 |
| `garden` | Moonflower Garden (and Garden Beneath the Moon) | 12.4 s | Book floats open; she flings glowing seeds out in a ring; shoots rise, a vine creeps round, twelve white flowers open and glow like small moons; light rises round her friends. | 35 |
| `guardian` | Prayer: the Elderwood Guardian | 14.6 s | A seed from her pouch glows like a lantern, sinks into the ground; roots of light; a sapling grows under her hand, becomes a fawn, stands up as a stag of living wood, charges and bursts into vines round the foe. | 56 |
| `revive` | Rootbound Return | 9.8 s | She kneels by a fallen friend, a seed on her palm; roots of light trace their outline, small white flowers open, the friend sits up and she takes their hand. | 20 |
| `cradle` | Bramble Cradle | 6.4 s | Book hugged, palm out; a dome of woven living branches grows round her, thorns out; blows bounce off as sparks. | 14 |
| `e_throw` | Flame Bolt, Starbolt, Tidewhisper, Gale Knot | 1.5 s | Witchfire gathers in her palm; she winds back and throws overhand. | 15 |
| `e_raise` | Crescent Blades | 2.4 s | Right hand goes up as blades gather round her, then sweeps forward. | 15 |
| `e_grasp` | Nightbloom Briars, Rootsnare | 1.9 s | She leans in, palm low over the ground ahead, closes her fist as the briars grip. | 15 |
| `e_bless` | Lunar Mend, Moondew, Bitter Remedy, Moonsteel, Harvest Moon | 2.1 s | Right palm offered up toward a friend, book open in her left hand. | 12 |
| `e_sky` | Prayer (Lunara), Waxing Light, her Hour | 2.8 s | Both arms up to the sky, the book floating at her side. | 12 |
| `e_moon` | Moonlight | 3.2 s | Both arms up gathering the moon, then her right hand brings the beam down on the foe. | 15 |
| `e_guard` | Defend | held | Feet set, book hugged, right palm up. | 8 |
| `hit`, `down`, `win` | hurt, faint, win | 1.6 / 5.6 / 3.8 s | Staggers back holding her hat on; sinks to sit on her hip with her hat fallen beside her; snaps the book shut with a puff of dust and tips her hat. | 25 |
| `herb`, `curtsey`, `twirl`, `wave`, `hat`, `glasses`, `look`, `sickle`, `talk`, `read` | item (herb), story | 2.4 to 5 s | Emotes; `herb` is a kneel to pick a sprig and smell it. | ~110 |
| `idle`, `walk`, `jog`, `squat`, `kneel`, `hover` | base | loops | Named loops and postures. | ~60 |

Coven wraps her in `game/witches/io/moon-io.js` (84 lines; the hit and cue seconds for every move, and which move
stands in for each command). Her healing lights in battle: `game/battle/fx/io-spells.js` (373 lines: Waxing Light's
crescent that waxes full over the party, Moonsteel's moon on a blade, Harvest Moon's warm moon, a moth veil).
Summons: `game/battle/models/lunara.js` (1,137 lines, the moth goddess with wings that close over the party) and
`envoi.js` (1,379 lines, the Letter Wyrm).

### Europa, the Fox: `game/witches/europa/fox_lod.js` (4,779 lines)

She was forked from Kore's model, so she has Kore's ten spells and body moves as well (same code, same keys), plus
her own. Body: keyframed, like Kore. Her own effects (3830-4640, ~800 lines): a ribbon of glowing thread that runs
blue, teal, violet, rose and gold; a cut in the air with patches of other places behind it; a ghost double made from
her own meshes; a little fox of foxfire; a quilt of light worked out as cloth each frame; nine fox tails of flame in a
fan that always faces the eye; a coin that grows into a blue full moon.

| Move | Long | What it looks like |
| --- | --- | --- |
| `hemline_fangs` | 2.4 s | Her shears split into two daggers; two quick cuts with a turn, blue thread trailing. |
| `blue_mischief` | 3.7 s | She flicks her bell; the spark jumps to her fingertip and grows into a little fox of foxfire that runs at the foe. |
| `borrowed_face` | 3.7 s | She covers one eye; a ghost double steps out of her side and makes a face at the foe. |
| `same_cloth` | 6.7 s | She snips round the foe's outline from where she stands; a ghost copy of the foe peels away. |
| `crazy_quilt` | 4.6 s | She swings a quilt of light over her head like a bedsheet; it settles over the foes. |
| `slip_stitch` | 6.6 s | On her toes, she cuts a tall slit in the air, steps through, and sews it shut. |
| `bell_silent` | 6.0 s | Two fingers still her bell; her smile goes; nine tails of foxfire open behind her. |
| `moons_little_lie` | 7.0 s | A coin-sized crescent spins on her fingertip, is flicked up, and grows into the moon. |
| `pounce`, `curtsey`, `laugh`, `dance`, `talk`, `shears_out` | 3.5 to 11.6 s | Her own manners: the pounce is a fox taking a mouse (wind up, wiggle, leap). |

Coven wrapper: `europa/moon-fox.js` (45 lines; she has no hit move, so she rocks).

### Callisto, the Ranger: `game/witches/callisto/ranger_lod.js` (2,813 lines)

Body: procedural, by "beats" (each move is a few named phases with IK reaches and planted feet). Effects: a bowstring
of light and the arrow (2202-2221), light that runs down her arms when she touches her gem (1963-1988), the gem's
star, a ring, and the Silverglass pane, a round window of petal facets with a crescent at its centre (2456-2550).

| Move | Long | What it looks like |
| --- | --- | --- |
| `draw` | 5.5 s | Draws from her back and looses one arrow; it lands at 3.25 s. |
| `shots` (the Gem) | 9.6 s | Touches the gem, light runs down her arms, then two arrows (land at 5.5 and 7.35 s). |
| `sword` | 4.5 s | Sword drawn from its scabbard, on guard, one cut, sheathed. |
| `knives` | 3.2 s | Two throwing knives from their sheath, thrown. |
| `gem` | 3.4 s | The touch alone. |
| `glass` | 3.9 s | She raises the Silverglass pane in front of her. |
| `hit`, `hard`, `dodge`, `fall` | 1.3 / 2.4 / 1.3 s | A small hit, a big hit (knocked back), a side step, a fall. |
| `win`, `cheer`, `bow`, `wave`, `limber` | 1.5 to 3.9 s | A jump with an arm thrown up, stretches and bounces. |
| `idle`, `walk`, `jog`, `kneel`, `squat`, `sit`, `hover` | loops | "Ready, light on her feet." |

Coven wrapper: `callisto/moon-ranger.js` (71 lines).

### What all four share

| Part | Where | What it does |
| --- | --- | --- |
| Battle spell kit | `game/battle/fx/battle-fx.js` (334 lines) | Sparks, embers, puffs, bursts, rings, sword slashes, flash lights, projectiles, crescent blades, beams, sigils, tendrils, a black sun, briars, spirals, geysers, converging motes, moonfall, a shield. One call each. |
| A blow landing | `game/battle/screen.js` 1210 `strikeFx` | A slash and a burst on the foe's chest, a flash light, the strike sound, a shake (5 px, 9 px big) and a hit-stop (0.06 s, 0.11 s big). |
| Shake, hit-stop, flash | `screen.js` 716, 929 | The picture shakes and settles (dies away 7 times a second); the clock stops for a few hundredths of a second; the whole screen flashes a colour. |
| Spell camera | `screen.js` 139-560 (the "director") | Close on whoever starts the move, cut to the blow when it lands, back out to the wide shot. Big spells add black bars (`UI.cinematic`) and a dark edge (`UI.vignette`). |
| The Hour's glow | `game/battle/trance.js` (48 lines) | A light in her colour, her surfaces lit from within at their edges, a low mist turning round her feet, square pixel motes rising. |
| Sounds | `game/sound/sound.js` (1,653 lines) | **Every sound is made in the browser, nothing recorded.** Each spell above has its own: `bellFlail`, `chainLash`, `jesterJab`, `jesterHeal`, `sealBegin`, `sealToll`, `fateEnds`, `fateRipple`, `curtainCall`, `curtainBow`, `doomDance`, `witchfire`, `moonBlades`, `thornwakeCast`, `salveOpen`, `seedSow`, `gardenBloom`, `rootCall`, `brambleCradle`, `prayer`, `guardianGrow`, `guardianCharge`, `moonlight`, `lunaraEmbrace` and about 100 more. Music is one recorded loop plus written-out tunes. |
| Spell pictures | in the code | Glow, sigil wheel, star, ring, crescent, slash, beam, the Silverglass pane: all drawn on a canvas at start. No texture files to copy. |

Pictures rendered today from Coven's own code (three.js r128, headless Chrome), four moments each:

| Picture | Shows |
| --- | --- |
| `moonfaire/kore-gilded-rebuke.jpg` | Kore's plain attack, the bell flail |
| `moonfaire/kore-attack-taunt.jpg` | the black hole pressed down on the foe |
| `moonfaire/kore-gravity.jpg` | Gravity |
| `moonfaire/kore-sealed-fate.jpg` | Sealed Fate, game form |
| `moonfaire/kore-curtain-call.jpg` | Curtain Call, flipbook form |
| `moonfaire/io-harvest-crescent.jpg` | Io's plain attack |
| `moonfaire/io-thornwake.jpg` | Thornwake |
| `moonfaire/io-moonflower-garden.jpg` | Moonflower Garden |
| `moonfaire/europa-hemline-fangs.jpg` | Europa's twin daggers (a source for Pip) |
| `moonfaire/callisto-the-gem.jpg` | Callisto's bow (a source for Pip) |

The page and script that made them are in `moonfaire/render/` (it loads Coven's files from a local clone; see the
note at the end). Each strip took 5 to 15 seconds to make. The Moon Faire models are heavy: Kore 341,000 triangles,
Io 688,000, Europa 1,064,000; ours are 44,000 to 46,000.

---

## 2. Which move each spell gets

The names are this game's (`docs/spells.md`, `docs/gear-items-growth.md`). Kore's fight words are Coven's (decided
Dec 3: no "Spotlight" or "Applause").

### Kore

| Spell here | Body from | Effect from | Sound |
| --- | --- | --- | --- |
| Gilded Rebuke (attack) | `g_rebuke` | flail rope, gold trail and strike ring (kit) | `bellFlail`, `chainLash` |
| Attack Taunt | `taunt_attack` | black hole, ground ring (lore look) | `jesterJab` |
| Heal Taunt | `taunt_heal` | seven stars, night floor (lore look) | `jesterHeal` |
| Fate (passive) | none | Fate dust on each foe, sealed ring and eclipse | none (`fateWrite` exists, unused) |
| The charge | none | dust round her, small moons for blows still to catch | none |
| Sealed Fate | `g_seal` | seal, rings, splash to other foes | `sealBegin`, `sealToll`, `fateEnds`, `fateRipple` |
| Curtain Call | `g_curtain` | new moon, night floor, black hole, curtains, rising lights | `curtainCall`, `curtainBow` |
| Doom Dance (her Hour) | `dance` opening, then her normal moves | Hour glow in purple (`trance.js`) | `doomDance`, `tranceBegin` |
| Ill Omen | `ill_omen` | crooked star | borrow `witchfire` |
| Jest Sparks | `ill_omen`, flicked three times | three crooked stars in a fan | borrow `jesterJab` |
| Hush | `hush` | sigil, flying ring | borrow `moonBlades` |
| Stop | `stop` | clock ring | borrow `sealBegin` |
| Gravity | `gravity` | gravity well | borrow `fateRipple` |
| Royal Reversal | `royal_reversal` | the mirror | borrow `blessCast` |
| Against All Odds | `against_all_odds` | gold floor sigil, shaft, motes | borrow `waxingLight` |
| The Last Toll | `last_toll` | bell in a dark halo, heavy pulse | `sealToll` |
| Mirage | `laugh` | Europa's ghost double, made from Kore's mesh | borrow `jesterJab` |
| hurt | `hit_laugh` and `hit_dust`, in turn | Coven's `fxHitTaken` at full charge | `strike` |
| faint | `kneel` stance (as Coven), or Io's `down` | none | none |
| win | `bow` | none | victory music |

### Io

| Spell here | Body from | Effect from |
| --- | --- | --- |
| Harvest Crescent (attack) | `crescent` | sickle, crescent of light |
| Prayer: Lunara | `e_sky` | Coven's Lunara model and Embrace (`lunara.js`): a big port, last |
| Prayer: Elderwood Guardian | `guardian` | her wood kit: seed, roots, sapling, fawn, stag, vines |
| Prayer: Envoi | `e_sky` | Coven's `envoi.js`: a big port, last |
| Lunar Mend, Moondew, Bitter Remedy | `e_bless` | `io-spells.js` / battle kit mend lights |
| Silverleaf Salve | `salve` | leaf ribbon |
| Waxing Light | `e_sky` | `io-spells.js` waxing moon over the party |
| Moonflower Garden, Garden Beneath the Moon | `garden` (+ `e_moon` ending for the second) | flowers, vine, rising light |
| Rootbound Return | `revive` | roots of light, white flowers |
| Bramble Cradle | `cradle` | dome of branches |
| Thornwake | `thorn` | crack, roots, briar, roses |
| Nightbloom Briars, Rootsnare | `e_grasp` | battle kit `briars` |
| Crescent Blades | `e_raise` | battle kit `blades` |
| Flame Bolt, Starbolt, Tidewhisper, Gale Knot | `e_throw` | battle kit projectile, one colour per element |
| Moonsteel, Harvest Moon | `e_bless` | `io-spells.js` |
| Twin Moons (her Hour), Moonlight | `e_sky`, then `e_moon` | Hour glow in silver and green; battle kit `beam` and `moonfall` |
| Defend | `e_guard` | battle kit `shield` |
| item | `herb` (shortened) | none |
| hurt, faint, win | `hit`, `down`, `win` | puff of dust from the book on `win` |

### Pip (not in Moon Faire: everything is borrowed)

| Spell here | Body from | Effect from | Why |
| --- | --- | --- | --- |
| Attack | Callisto `sword` (draw, guard, cut; trimmed to the cut) | battle kit `slash` + `strikeFx` | the only sword cut in Moon Faire |
| Flurry | Europa `hemline_fangs` (two cuts with a turn) then the cut above | Europa's thread, recoloured white and gold | quick, many blows |
| Ember Edge | the cut | Io's witchfire on the blade (`e_throw` hand glow), battle kit `embers` and `burst` | Ember element |
| Tide Edge | the cut | Europa's blue foxfire on the blade | Tide element |
| Starfall Cut | Kore `jump` into the cut | Curtain Call's spark canopy turned to rain, battle kit `moonfall` | his big one |
| Chart | Callisto `glass` (holds up the pane) | the Silverglass pane repainted as a map and compass rose; Kore's Stop clock ring locks round the foe | reading a foe |
| Pilfer | Europa `pounce` | battle kit `projectile` from foe back to his hand, a small spark | a fox taking a mouse |
| True North (his Hour) | Europa `bell_silent` | her nine tails of foxfire, gold, behind him (he has a real tail); Kore's floor sigil as a compass rose under him | he is a fox; the tails fit him better than her |
| Counter | Callisto `dodge` into the cut | strike | |
| hurt, big hurt | Callisto `hit`, `hard` | | |
| faint | Callisto `fall` | | |
| win | Callisto `cheer` | | |
| idle, walk, run | Callisto's (light on her feet; sporty) | | closest build to a sword fighter |

---

## 3. Moving Moon Faire's bodies onto our rigs

### The two skeletons

Both sides keep every bone **unrotated at rest**, face **+Z**, and stand with feet at y = 0. So a bone's turn in the
world means the same on both. The differences are size, a few angles, and which bones exist.

| | Moon Faire Kore | Our Kore (`Kore.glb`) |
| --- | --- | --- |
| Height | about 1.66 m, hips at 0.885 m | 1.0 unit, hips at 0.54 |
| Arms at rest | 15 degrees out from straight down | about 23 degrees (Io 29, Pip 36) |
| Arm, leg share of height | 0.28, 0.44 | 0.27, 0.44 (Pip's shin is shorter: 0.16) |
| Fingers | 3 bones per finger | none (Kore, Io); Pip has `fingers`, `fingersTip`, `thumb`, `grip` |
| Cloth | particle cloth, springs | named cape, skirt, hood, horn, hat, hair, tail, ear bones |

The share of height is nearly the same, so one scale works: **our unit is about 0.6 of Moon Faire's metre** (0.54 /
0.885 = 0.61 for Kore).

### Bone name map

| Moon Faire (all four) | Kore.glb / Io.glb / Pip.glb |
| --- | --- |
| `hips` (turn and position) | `hips` |
| `spine1` | `spine` |
| `spine2` + `spine3` (their turns combined) | `chest` |
| `neck`, `head` | `neck`, `head` |
| `clavR`, `clavL` | `shoulder_R`, `shoulder_L` |
| `uarmR`, `uarmL` | `upperArm_R`, `upperArm_L` |
| `farmR` (+ Io's `ftwR` twist) | `lowerArm_R` |
| `handR`, `handL` | `hand_R`, `hand_L` |
| `thighR`, `shinR`, `footR` (+ `toeR`) | `thigh_R`, `shin_R`, `foot_R` |
| fingers (average curl of index to little; thumb) | Pip only: `fingers_*`, `fingersTip_*`, `thumb_*` |
| Kore `bell0..3` | Kore `chain` |
| Kore `horn*`, `pom*` | Kore `horn_*`, `hornTip_*`, `hornBell_*` (springs) |
| Io `book` | Io `book` (moved from her belt to her hand when she reads or casts) |
| Io hat and hair chains | Io `hat`, `hatTip*`, `hair*` (springs) |

Note: Moon Faire's R is her right, at negative x; ours is the same (`_R` at negative x). No mirror needed.

### How: sample, then bake to clips (recommended)

1. **Play the real Moon Faire move** in a hidden browser (the render page in `moonfaire/render/` already does this).
2. **Write down every mapped bone's turn in the world, 20 times a second**, plus the hip position and each hand's and
   foot's position relative to the hips.
3. **Copy onto our rig:** our bone's world turn = Moon Faire's world turn times a fixed small correction for its
   rest direction (the arm rest angle above; worked out once per bone from the two rest poses). Then turn that back
   into each bone's own turn under its parent.
4. **Fix contact points** with two-bone IK: hands go to Moon Faire's hand position (scaled by 0.6, measured from the
   chest) when a key touches the body (pendant, lips, hat, hands together); feet stay planted where Moon Faire's
   feet are (scaled); the hips' height scales by 0.6.
5. **Save as animation clips** (three.js `AnimationClip`: one turn track per bone, one position track for the hips,
   and for Pip a position-and-turn track for the `sword` bone when the sword is in his hand). Store each hero's clips in
   one small file next to the GLB (`assets/3d/anims/Kore.anims.json`: turns as 16-bit numbers, 20 frames a second,
   bones that don't move left out), with each move's `dur`, `hits` and `cues` copied from Moon Faire's `ACTIONS`.
6. **Springs at run time** for capes, skirt, hood, horns, hat, hair, ears and tail: a small spring on each of those
   bones (about 60 lines), not baked. Moon Faire's cloth is far too heavy for a phone.

Why bake, not port the code: one tool handles all four witches the same way (Kore and Europa are keys, Io and
Callisto are code; sampling doesn't care); Pip reuses any of them; clips blend and cross-fade in three.js's own
mixer; nothing of the heavy Moon Faire models goes into the game. The only cost is that a clip can't react to how
far off a foe stands; Moon Faire's moves don't do that either (Coven walks the hero to a set distance first).

**Facing.** Moon Faire's spells fly to the witch's left (+X, screen right), as in Chris's sprite sheets. Coven
turns her side to her foe before a cast (`jAim`). Keep that: the clips are baked as they are, and the fight turns the
hero. Then the effects code needs no change of direction.

**Where the tool lives.** `tools/anim/` (new): `bake.cjs` (Playwright, as here), `retarget.js` (the map, the
corrections, the IK fix-ups), `clips.js` (writing and reading the small clip files). It reads Coven's files from a
local clone at build time only. The game never loads anything from that repo.

---

## 4. Bringing the spell lights to three.js 0.170

The effects stay code. Port them once into one module per part (`game/fx/kit.js` for the shared pieces,
`game/fx/kore.js`, `io.js`, `pip.js`), as ES modules importing `three` from `lib/three`. They are not faceted: plain
smooth meshes, points and sprites, as in Moon Faire.

What has to change from r128:

| r128 | 0.170 |
| --- | --- |
| `texture.encoding = THREE.sRGBEncoding` | `texture.colorSpace = THREE.SRGBColorSpace` |
| `renderer.outputEncoding` | `renderer.outputColorSpace` |
| shader chunk `#include <encodings_fragment>` (used by Coven's `witch-look.js`) | `#include <colorspace_fragment>` |
| colours given as hex were used raw | hex colours are now read as sRGB and converted: the violet and gold come out a bit different. Retune by eye against the strips in `moonfaire/`. |
| point lights in "old" units | lights are physical now (brightness about 3 times higher needed, distance falls off as the square) |
| global `THREE` | `import * as THREE from 'three'` |

Two things that matter more than the renames:

- **Our characters are unlit** (`KHR_materials_unlit`; the shading is painted into the picture). Moon Faire's spell
  lights brighten the witch; here they would do nothing to her. Replace the light on the hero with a small tint added
  to her material (an extra glow colour and an edge glow, through `onBeforeCompile`), driven by the same numbers the
  spell light used. The Hour glow (`trance.js`) needs the same change.
- **The effects are sized in Moon Faire metres.** Either draw the fight at Moon Faire's scale (hero root scaled by
  1/0.61, so Kore stands 1.64 tall) or scale every effect by 0.61. Pick the first: the effects' numbers stay as written,
  and all three heroes take the same scale.

Everything else ports nearly line for line: the point pool's shader, `CustomBlending` "glow only" materials, sprites,
ring meshes, the void shaders. Effects read positions from `anchor(name)`; in the port these become named points on
our bones (hand, fingertip, chest, feet, bells, pendant), worked out from the GLB.

The battle's own shared kit (`battle-fx.js`, 334 lines) and sounds (`sound.js`, 1,653 lines, no recordings) come over
whole. Sound is pure Web Audio and needs no change for three.js.

---

## 5. The base moves every hero needs

| Move | Kore | Io | Pip |
| --- | --- | --- | --- |
| idle (field) | her breathing stance (`fillBase`, sampled as a 4 s loop) | `idle` | Callisto `idle` |
| walk, run | her walk and run by phase, sampled as one loop each | `walk`, `jog` | Callisto `walk`, `jog` |
| battle stance (waiting for her bar) | new: her `hit_dust` settle held, light sway (short new keys in her channel format) | `e_guard` without the shield, loosened | Callisto `sword` held at "on guard" |
| attack | `g_rebuke` | `crescent` | the sword cut |
| cast (generic) | `ill_omen` | `e_bless` | Callisto `gem` |
| item | Io `herb`, shortened to 2 s, on her rig | `herb`, shortened | the same |
| hurt | `hit_laugh` / `hit_dust` | `hit` | Callisto `hit`; `hard` for big blows |
| faint | `kneel` (Coven) or Io's `down` | `down` | Callisto `fall` |
| win | `bow` | `win` | Callisto `cheer` |
| dodge (a miss) | none: Callisto `dodge` | Callisto `dodge` | Callisto `dodge` |
| defend | none (she has no guard) | `e_guard` | Callisto `dodge` held |

Pip's ears and tail ride on springs; his satchel and sword on their own bones.

---

## 6. Build order, and what Chris sees at each step

Each step: strips of four moments, Moon Faire's row above ours; a short looping clip; a phone screenshot; and simple
numbers (clip size, bones moved, frames a second on the laptop test).

| Step | Build | Chris sees |
| --- | --- | --- |
| 0 | The bake tool, the clip file, and an animation viewer page (new page, e.g. `anim-viewer.html?hero=kore&move=g_rebuke`, with play, pause and a slider). Kore in her rest pose with bones drawn. | Kore's bones in place; one move playing on the phone. |
| 1 | Kore's base moves: idle, walk, run, battle stance, hurt, faint, win; springs on cape, horns, hood. | Strips of each; her horns and cape swinging. |
| 2 | Kore's attack: Gilded Rebuke with the flail and the gold strike; the first ported effects (point pool, sprites, rings, flail, trail). | The rebuke strip next to `moonfaire/kore-gilded-rebuke.jpg`. |
| 3 | Her taunts, the charge dust and the Fate dust on a stand-in foe. | Attack and Heal Taunt strips; dust thickening on a foe. |
| 4 | Sealed Fate and Curtain Call (the void look: black hole, night floor, curtains). The Doom Dance glow. | Strips next to `kore-sealed-fate.jpg` and `kore-curtain-call.jpg`; a phone screenshot of the curtains. |
| 5 | Her gear spells: Ill Omen, Jest Sparks, Hush, Stop, Gravity, Royal Reversal, Against All Odds, The Last Toll, Mirage. Sounds wired. | One strip each. |
| 6 | Io's base moves, Harvest Crescent (needs a sickle prop), Defend, her `e_*` spells with the battle kit, Salve, Garden, Thornwake (needs a dagger prop), Cradle, Rootbound Return, the Guardian. | Strips next to `io-*.jpg`. |
| 7 | Pip: first a separate drawn blade (see risks), then his base moves from Callisto, attack, Flurry, Ember Edge, Chart, Pilfer, True North. | Strips; his tail with the nine fox tails. |
| 8 | All three in one fight on the phone, one self-contained HTML. Lunara and Envoi summons after this, as their own job. | Phone video and frame rate on the Pixel 7a. |

---

## 7. Size and phone cost

| Item | Estimate |
| --- | --- |
| Kore's clips | about 90 s of moves, 23 tracks, 20 frames a second, 16-bit: about 300 KB (about 400 KB inside the HTML) |
| Io's clips | about 100 s (her spells are long): about 330 KB |
| Pip's clips | about 50 s: about 170 KB |
| Ported effect code | shared kit about 1,500 lines (~110 KB); Kore's spells ~1,200 lines; Io's ~900; Pip's ~400 (mostly reuse) |
| Sounds | `sound.js` about 120 KB of code, no audio files |
| Draw calls during a spell | about 15 to 30 (one for all the points, a few sprites and rings) |
| Points | 900 (Kore's pool), 1,100 (Io's), stepped in plain code each frame: cheap |
| Triangles | effects add a few thousand; the heroes stay 44,000 to 46,000 each |

The phone cost to watch is **fill rate**: the void shaders (holes with the night sky inside, the curtains of night)
cover much of the screen and do a lot per pixel. Draw them at half resolution, or with fewer star layers, on phones.
Springs on 20 to 30 bones per hero cost nothing next to that.

---

## 8. What's risky

1. **Long spells in a turn-based fight.** Moon Faire's moves were made to be watched: Curtain Call 12.9 s, the
   Guardian 14.6 s, Garden 12.4 s, Heal Taunt 8 s, even Io's plain attack 4.7 s. If everyone's bar waits during a
   spell, the fight drags. Options: play the long ones a third faster, trim the openings, or let a hero skip with a
   tap after the first time. **Chris's call.**
2. **No finger bones** on Kore and Io. Moon Faire's Kore talks with her hands (pointing, cupping, the hush finger).
   Ours will have flat hands. Adding fingers means changing approved models; worth asking Chris before doing it.
3. **Missing props.** Io's sickle (her pendant unfolds into it) and dagger; her book opening (ours is a closed book on
   her belt); Kore's flail (fine: Moon Faire builds it in code from her bells, and ours can hide the hip bells by
   shrinking the `chain` bone while it is out). **Pip's sword is one bone with its scabbard, and there is no blade
   inside**, so he can't draw it. His builder needs a separate blade and hilt on their own bone. A face pass is
   running on Pip now: this waits for it.
4. **Retarget looks.** Sampling copies the motion faithfully, but our arms rest wider (up to 21 degrees more for Pip)
   and Pip's legs are a different shape. Hands touching the body and feet on the ground need the IK fix-up; expect a
   round of hand tuning per hero.
5. **Colour and light.** The r128 to 0.170 colour change and our unlit characters both mean the spells won't look
   identical without retuning. The strips in `moonfaire/` are the reference to match.
6. **Cloth.** Moon Faire's veils and skirts fly out in twirls (Kore's twirl, the taunts) because they are simulated.
   Our capes are a few bones on springs; spins will look stiffer.
7. **Pip has no moves of his own in any of Chris's games.** Everything in his list is borrowed and is a proposal until
   Chris sees it.
8. **The source must stay untouched.** The bake tool reads a local clone of Coven at build time. A later session needs
   that clone (`/home/user/chriskizer91-ops/coven-of-the-moon-faire`); the game must still build and run with it
   deleted, because the clips are saved here.
9. **Summons are big.** Lunara and Envoi are 1,100 to 1,400 lines each of their own models. Leave them to a later job;
   until then Prayer can show the Guardian (which lives in Io's own code) or a simple glow.

---

## Note: re-making the pictures

`moonfaire/render/` holds the page and script used here. To run: clone Coven read-only, run `make-io.mjs` (it builds
Io with her new moves into a scratch folder: `MF=<clone> node make-io.mjs <scratch>/io_plus.js`), put `look.html`,
`look.js` and `shoot.cjs` in that scratch folder (replace `__SCRATCH__` in `look.html` with its path, and point the
Coven paths at the clone), then `node shoot.cjs <out folder> jobs.json`. Chromium flags:
`--use-angle=swiftshader --enable-unsafe-swiftshader --ignore-gpu-blocklist --allow-file-access-from-files`.
