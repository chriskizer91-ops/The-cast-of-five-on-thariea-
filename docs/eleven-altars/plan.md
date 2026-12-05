# Eleven Altars' world, our fights: the plan

Dec 5, 2026. A study and a plan. Nothing here is built yet. Chris's decision (Dec 5, `docs/decisions.md`): "I want to
reuse everything from 11 altars and add to it." How: **"Its world, our fights."**

What I read: this repo (`CLAUDE.md`, `docs/GAME_PLAN.md`, `docs/decisions.md`, `docs/BOARD.md`, `docs/fights.md`,
`docs/story/story-bible.md`, the hero models, the move files and `game/room/`), and Eleven Altars, read only, at
`/home/user/chriskizer91-ops/eleven-altars` (commit `a04b5ed`, Dec 1 build). **Every claim below about Eleven Altars
comes from that copy. Nothing was written to it.**

About the "files over 2 MB left out": in this copy every file is there. Git reports no missing objects, and the big
ones open (the play pages, `m7data.js`, the great beasts' data, the Heartisle bakes, the map page). If a later clone
does leave out files over 2 MB, these are the ones that matter: `game/src/m7data.js` (3.7 MB, the home valley's
beasts), the great beasts (`creatures2/*/heronqueen|oldgulp|nightwing|chalkmare|horncliff|hoarmantle|hearthswan|
heartroot.data.js`, `heartwood/antlers_grove.data.js`), `heartisle/bake/*.baked.js` (the keep), `map/aethermoor-map.html`
and every `play/*.html`.

**Step 1 is built (Dec 5):** `play/home-valley.html`, code in `game/world/` and `game/ea/`, proof in
`docs/world/home-valley/`.

Picture: `docs/eleven-altars/road-on-the-map.jpg` shows our story's road drawn over Eleven Altars' map. It is a
proposal to talk over, not a decision.

---

## The short version, for Chris

1. Eleven Altars has a finished home valley, three finished lands with fights (Mirrormere, Bogmire Fen, the Heartwood),
   and seven more lands whose ground is built but which have no beasts or altars placed yet. Every beast is already modelled.
2. We copy its world into this game. Its own files are never changed.
3. Kore walks the land with Io and Pip following behind her, in a line. On the phone: one thumb stick, one action button, and drag to turn the camera.
4. Every corrupted beast you can see is a fight waiting. Touch one and the screen swirls. The fight happens right
   there, on that patch of ground: your three on one side, the beasts on the other, turns on a timer like FF9.
5. Win, and the beasts are freed, not killed. Each one bows, sheds its curse and wanders off wild. Eleven Altars
   already has those moves for every beast.
6. Towns and inside rooms stay painted, like the harbour. Walking through a door fades to the painted room, and
   walking out fades back.
7. Each land is its own download: about 23 MB for the home valley and under 40 MB for the biggest, well under 100 MB.
8. First step: Pip, Io and Kore walking in the home valley on your phone. Second step: touch a beast and a fight starts.
9. Some things in the two games disagree (levelling up by building altars, the Witching Hour, ruined towns, whose story
   it is). They're listed as questions for you at the end. I haven't decided them.

---

## 1. What Eleven Altars has

### 1a. The places

Sizes are the files in `eleven-altars/play/` (1 MB = 1,000,000 bytes). Areas come from the region kit's own
measurements (`tools/regionkit/out/<id>.border.json`). The beasts are listed from `game/src/creatures2/catalog.js`.

| # | Place (chapter) | Page | Size | Area | Land and props | Beasts (great one in bold) | Altars and rites | How finished |
|---|---|---|---|---|---|---|---|---|
| 1 | Home Isle valley, "Curse of the Moonwood" (I) | `eleven-altars.html` | 14.4 MB | ten-sided, 2 km across | Grass, flowers, trees, a lake, a gorge and falls, a cave, mesas, the Moonstair, Windneedle, updraft wells, the Drift and Sky Garden, the Veilfall and the Hidden Library, Thimble Cottage, the Starfall Observatory | Chris's M7 beasts: Rot-Stag, Thornhound, Wickstoat, Glowcap, Gloam Moth. Blight Wraiths, three Spires, **the Hollow Star** | 11 little altars with 6 rites (puzzles that teach travel spells), 8 lesser altars (rest and save), the great altar on the observatory floor | **Done**: a whole chapter, played on the Pixel 7a |
| 2 | Mirrormere, "Moonlight in the Mere" (II) | `chapter-mirrormere.html` | 22.1 MB | 5.2 km², a crater lake | Pines, the lake, a lodge jetty, a drowned island, standing stones, a drowned village | Grey heron, pike, dragonfly, otter, lake elk (cow, bull), **Stillwater, the Heron Queen**. Snarls and mirrorlings (small Gnaw), **the False Moon** (great Gnaw, fought in 3 parts) | Lesser altars, a great altar on the island, the Rite of the Still Mere (teaches Reedbreath) | **Playable chapter**, its whole trip tested |
| 3 | Bogmire Fen, "Lamps of the Black Fen" (III) | `chapter-bogmire.html` | 24.6 MB | 6.9 km², flat fen | Black water at many levels, drowned thickets, rotten poles with dead lamps, a peat island, peat cutters' huts | Bittern, fen toad, eel, marsh lantern, water vole, bogcap, **Old Gulp the fen toad**. Snarls, pole-walkers, **the Lantern Choir** | Lesser altars, a great altar in the dark heart, the Rite of the Rush-Lights (teaches Featherfoot) | **Playable chapter** |
| 4 | The Heartwood, "The Tolling" (IV) | `chapter-heartwood.html` | 28.9 MB | 3.1 km², 4 lakes at 4 heights | Huge old trees, green lakes, ruined town, a ruined chapel, a fallen belfry inside a ring of the oldest trees | Tawny owl, badger, wild boar, red deer (hind, stag), pine marten, Sapwight, **the Elder Hart**. Snarls, Rotwardens, **the Knell** (a bell) | Lesser altars, a great altar by the chapel, the Rite of the Rings (teaches Rootway) | **Playable chapter** |
| 5 | Northwood, "Midnight" (V) | `region-northwood.html` | 3.8 MB | 4.6 km², pine forest | Pines too thick to pass, fallen trunks, charcoal clearings | Lynx, raven, wild boar, pine marten, **Nightwing the great owl** (built, not placed) | none placed | **Land only** |
| 6 | Harvest Downs, "The Reaping" (VI) | `region-harvest.html` | 12.4 MB | 3.1 km², farm vale | Fields, hedgerows, ruined farms, a great barn, a windmill, a river all round | Feral goat, crow, rook, brown hare, harvest mouse, wild horse, wild boar, **the Chalk Mare**, a swarm of harvest mice (Gnaw) | none placed | **Land only** |
| 7 | The Stormwall, "Cliffs of the Wrecklight" (VII) | `region-stormwall.html` | 6.9 MB | 7.6 km², coast | Granite headlands, coves, sea stacks, the surf, a causeway | Gull, puffin, sea eagle, grey seal, shore crab, cliff goat, **Horncliff the great ram** | none placed | **Land only** |
| 8 | Frostcrown Peaks, "Crown of Frost" (VIII) | `region-frostcrown.html` | 4.6 MB | 7.0 km², snowfield 1.9 to 2.6 km up | Drifts, blue ice, crevasses, a whiteout. The lore has a ruined ice town and a **mountain observatory with a great orrery** | Snow hare, snow lynx, mountain goat, ptarmigan, snow wickstoat, **the Hoarmantle** | none placed | **Land only** |
| 9 | Red Mesas, "The Third Sun" (IX) | `region-mesas.html` | 5.6 MB | 9.6 km², mesas and canyons | Red tablelands, canyon walls, slickrock, sand washes | Jackrabbit, bighorn, vulture, rattlesnake, collared lizard, **Old Shellback the tortoise**, Forge-Spark (Gnaw) | none placed | **Land only** |
| 10 | Glass Desert, "The Hourglass" (X) | `region-glass.html` | 4.0 MB | 9.7 km², open desert | Dunes, fields of glass, the Old Burn (a black glass crater), a caravan town ruin (lore) | Fennec fox, oryx, sand viper, glass scorpion, desert moth, **Old Sounding the sand whale** | none placed | **Land only** |
| 11 | The Heartisle, "The Eleventh Altar" (XI) | `region-heartisle.html` | 30.2 MB | 4.4 km², an island | Open grass, **Hearthstone Keep inside a ring wall of ten towers**, the greatest altar, a drowned causeway | Wild pony, swan, brown hare, **the Hearth Swan**. The Gnaw's Cold Heart is built | greatest altar built, not wired | **Land and keep**, no chapter yet |

Also built: 96 creatures in all (66 beasts, 28 Gnaw, 2 spirits), in viewers of 15.6 to 39.1 MB
(`play/creatures-*.html`). Others: the airship (`airship-test.html` 10.4 MB), the Altar Workshop (2.3 MB), props
(7.1 MB), edges (8.0 MB), blades (7.5 MB), gear (4.2 MB), and the Aethermoor map (`map/aethermoor-map.html` 8.8 MB).

**Every beast has the moves a turn-based fight needs.** The shared animator (`creatures2/common/anim.js`) gives each one
idle, walk, run, attack, flinch (hurt), calmed (the curse shaken loose), thanks (its thank-you bow) and wild (its
ordinary life). Each Gnaw also has cutloose. Four of our five foe pictures already exist there as 3D beasts:
the boar (Heartwood, Northwood, Harvest), the owl (Heartwood's tawny owl, Northwood's Nightwing), the heron
(Mirrormere) and the stag (the red deer and the Elder Hart). The only one missing is a red fox: the Glass Desert has a fennec fox, a desert kind.

### 1b. The systems

| System | Where | How it's built |
|---|---|---|
| The engine | `game/src/main.js` (896 long lines), `game/build.mjs` | three.js **0.187** from npm, esbuild, three-mesh-bvh. One `main.js` builds every page. A chapter page is the same code with `chapter/current.js` swapped for the place's module, and other places' data left out. Each page is one HTML file with everything inside, except Google fonts. |
| Land | `world.js` (home), `regions/region.js` (`RegionWorld`, the ten lands), `tools/regionkit/` | Heights are cut from Coven's Aethermoor map on a 40 m grid, then detailed on the fly: tiles near the witch at full detail, far land at low detail (`edges/farland*.js`). Three quality settings (Phone, Laptop, 10M View). |
| Walls at the edge | `edges/`, `chapter/edges.js`, `placeedge.js` | On foot there's a real wall that suits the land (a ridge, thickets, cliffs, sandstorm). In the air a wind pushes back. Push against it and you're offered "Call the airship?". |
| Walking and camera | `main.js` `stepWitch`, `allyAI`, `moveVec`, the camera block in `loop` | The witch walks at 7 m/s, jumps, Moonleaps, glides, rides updrafts and swims. The second witch follows beside and behind, and jumps to the leader if she's left 45 m behind. The camera orbits 6.5 m behind and keeps out of rock and walls (`solids.js`, a bounding-volume tree). |
| Phone controls | `main.js` `bindInput`, `index.html` | The left 45% of the screen is a thumb stick, the right side drags to look. Buttons: Cast, Special, Ultimate, Dash, Jump, Blade, Rite, next Rite, Build, Swap, Pause, plus the mini map. **That's eleven buttons**, more than our rule allows. |
| Real-time combat | `main.js` (`cast`, `special`, `ultimate`, `dash`), `blades/`, `magic.js`, `ults.js`, `entity.js`, `boss.js`, `chapter/gnaw.js` | Aimed spell bolts, blades (tap or hold), great rituals, dodging. A beast sees you, gives an alert burst, chases, winds up and lunges (`creatures.js` states: wander, alert, chase, windup, attack). Beasts are calmed, the Gnaw are cut loose. A great Gnaw is fought in 3 parts (blades for the rim, spells for the spokes, a great ritual for the heart). |
| Rules, XP, levels | `rules/` (`fight.js`, `growth.js`, `gear.js`, 9 data tables in `rules/data/`) | Real time: "anything the old spec said per turn is per second". XP comes from deeds (calming, cutting threads, solving rites, lighting altars, finding places). **Levelling up is building an altar** in the Altar Workshop, and the pieces you place decide what grows. Both witches share one level. |
| Altars and saves | `altars2/` (`rest.js`, `levelup.js`, `sites.js`), `altars.js`, `workshop/` | Lesser altars are raised, then rested at: light restored, game saved. A great altar is lit once (a milestone, saves by itself). Overwhelmed, you wake at the nearest lit altar. Saves live in the browser (`eleven-altars.rules`, `.rests`, `.chapters`). |
| Gear | `gear/` (`screens.js`, `fit.js`, `trinkets.js`), `rules/data/gear.json` | FF9 style: gear teaches abilities while worn. Bangles and charms show on the witches, blades sit in their hands. Two pieces laid on an altar weave into a new one. |
| Witching Hour | `trance/trance.js` (the look), `trance/curtain.js` | A gauge filled by hits, calming and cutting. Tap the purple meter to start it. Kore's great ritual becomes Curtain Call while it runs. |
| Rites (puzzles) | `rites.js`, `fieldspells.js`, `chapter/rite.js` | Puzzle panels at altars teach travel spells: Lantern Sight, Windcall, Moonstep, Threadbridge, Starfold, Vinecall, plus Reedbreath, Featherfoot and Rootway, which carry from land to land. Some places can only be reached with them. |
| Airship | `airship/` (Noi, his ship, `places.js`, `travel.js`) | Noi lands at a post, you talk and climb aboard. The ship lifts off, a menu shows the places, and the next page opens. `travel.js` carries every save to the next page, in the link and in browser storage. |
| Map | `ui.js` (mini and full map), `chapter/map.js`, `map/aethermoor-map.html` | A mini map in the corner, a full map in the pause menu, and the whole continent as its own 3D page. |
| Story | `docs/lore/`, `chapter/story.js`, Grimoire in `ui.js` | Io and Kore on a walkabout when the Starfall comes. The Gnaw steal the Heartfire, and relighting the eleven great altars closes their doors. There are no townsfolk: Noi is the one friendly face. The Heartisle ending: "Kore cuts the last thread, steps through the door after the Cold Heart, shuts it from the far side, and walks back out laughing." Each chapter has a title card and short lines. |
| Its witches | `chars.js`, `wkit.js`, `witchbake.js` (1.55 MB) | Io and Kore built in code, piece by piece, **about 180,000 to 230,000 triangles each**, with a baked normal map. Their joints are simple named groups (hips, torso, head, shoulders, elbows, hands, hips, knees, cloak, skirt), not a skeleton file. |
| Phone speed | `docs/design.md` (Budget) | Chris's Pixel 7a, home valley, Phone setting: 34 to 60 frames a second, 1.1 to 2.2 million triangles drawn. Smooth up to about 1.8 million. The weak spot was the top of the Moonstair, which has since been trimmed. **I found no Pixel numbers for the chapter pages.** |

---

## 2. Reuse as is, adapt, or leave out

| Part | Choice | Why |
|---|---|---|
| The lands (home valley, ten lands), edges, far land, quality settings | **Reuse as is** | This is the world Chris chose. |
| Beasts and Gnaw (all 96), their moves and curse look | **Reuse as is** | Their idle, attack, flinch, calmed and thanks moves fit a turn-based fight as they are. |
| Beast brains (see, alert, chase) | **Adapt** | Keep wander, alert and chase. When a chasing beast reaches the leader, start our fight instead of the windup and lunge. |
| Props, kits, landmarks, ruins, the keep | **Reuse as is** | |
| Lesser and great altars as rest and save points | **Reuse, adapt** | Resting heals the party and saves, like FF9's save points. Our save goes in its own browser slot (below). |
| Airship, Noi, the travel ticket | **Reuse, adapt** | Same ship and Noi. The ticket also carries our party, items and story. Noi's lines become ours. |
| Mini map, full map, the Aethermoor map page | **Reuse** | Labels and pins changed to our story. |
| Camera | **Adapt** | Keep its follow camera and its rock avoidance. Add a slow swing behind Kore while she walks, so the camera needs no thumb. Drop pointer lock. |
| Controls | **Replace** with ours | Our `game/room/controls.js` (one stick, one action button) plus drag-to-turn on the right side, which needs no button. A small corner button opens the menu and map. |
| Real-time combat (spells, blades, great rituals, dash, boss bars) | **Leave out** | Replaced by our turns-on-a-timer fight. Its spell lights can be borrowed as looks. |
| Its rules: fight math, XP from deeds, altar levelling | **Leave out**, keep the data as a source | Our rules are `docs/gear-items-growth.md` (turns, two kinds of growth, synthesis). Its beast numbers seed our foe table. Both games already use the same six elements (Ember, Tide, Root, Gale, Moon, Hollow). |
| Its gear screens and trinkets | **Leave out the code** | Our gear rules differ. Its 3D bangles, charms and blades could become item models. |
| Witching Hour | **Leave out the gauge**, maybe borrow its look | Our power-up is **Kindle** (`docs/fights.md`). |
| Its Io and Kore models | **Replace with ours** | The decision says to walk with Pip, Io and Kore. Ours share one skeleton and one move system, and theirs don't match it. Ours are also about a fifth the triangles (44,000 against about 200,000). |
| Rites (the puzzles) | **Keep for later**, a question | They teach travel spells that open paths (Reedbreath into Bogmire's heart, Vinecall into the Heartwood's belfry). |
| Flight (jump, Moonleap, glide, updrafts) | **Leave out at first**, a question | FF9 has no jumping, and Pip can't fly. But some places can only be reached by flying (the Moonstair top, the Sky Garden, the Drift). |
| Home valley set pieces (Spires, Blight Wraiths, the Hollow Star) | **Adapt later** as boss fights | They're built for real-time fighting. |
| Its story text (title cards, lines, Grimoire, Noi's lines) | **Leave out the words, keep the machinery** | Our story is `docs/story/story-bible.md`. |
| The Altar Workshop | **A question** | Building altars is its levelling. Ours levels by experience. |

### Where the two games disagree: questions for Chris (not decided)

1. **Levelling.** Eleven Altars levels by *building an altar* when XP is ready. This game decided "experience raises
   the level, Lore teaches the abilities" (Dec 3). Keep ours, and should the Workshop stay as decoration, or as where a
   level-up is spent?
2. **Kindle or the Witching Hour.** `docs/fights.md` renamed the power-up Kindle (Claude's call, Chris's to change),
   and Chris said he'd like a better name than Witching Hour. Eleven Altars' gauge is called the Witching Hour. I've assumed Kindle.
(Curtain Call is no clash: in Eleven Altars it's Kore's great ritual while the Hour runs, and here it fills from damage
she takes and takes 75% off every foe. I've assumed ours.)

3. **The Gnaw and the End.** Both games have the Gnaw. Here they serve the End, and there the greatest is the Gnaw's
   Cold Heart. Does the Cold Heart (already modelled) appear in this story, for example as the Snarl at the Broken Ring?
4. **Whose story runs in its lands.** Its lands carry its story (the walkabout, the Starfall, relighting eleven altars),
   and this game has its own (Vigil Night, the End). I've assumed our story and its places. Does relighting the great
   altars matter in our story, or are they only save points? Its Hollow Star ("fell from between the stars") sits close
   to our Vigil going out. Is that a match Chris wants?
5. **Ruins or living towns.** In its lands the towns are ruins ("nature and ruins only, no townsfolk"). This thread of
   Thareia has living towns. Are its ruins still ruins here, or does a ruin site become the door to a painted living town?
6. **Random or visible fights.** FF9 starts fights at random. Eleven Altars shows every beast. I propose visible:
   touch one to fight. It shows off its beasts and you can choose to avoid them.
7. **Flying.** Keep Moonleap and the glide for the witches, give everyone a plain jump, or no jumping at all, like FF9?
8. **Losing.** FF9 shows Game Over. Eleven Altars wakes you at the nearest lit altar. I propose Eleven Altars' way.
9. **Is Eleven Altars still growing?** Its board plans round 4 (chapters V to XI). If Chris keeps building it, our copy
   should be refreshed from it now and then (section 7). If it's finished, the copy becomes ours to change.
10. **Its witches.** Ours replace them in this game. Is that right? Its Io and Kore set the detail bar Chris named on Dec 3.

---

## 3. How our three heroes walk its lands

**The models fit with no rescaling.** Its world is in metres, and so is ours once the hero's own scale is applied (as
`game/room/hero.js` already does: model units ÷ the `scale` in `<Hero>.anims.json`):

| Hero | Model height | Scale | Height in metres | Triangles | File |
|---|---|---|---|---|---|
| Kore | 0.990 | 0.61 | 1.62 m | 44,606 | `Kore.glb` 1.97 MB |
| Io | 1.010 (with hat) | 0.5629 | 1.79 m | 43,566 | `Io.glb` 1.88 MB |
| Pip | 0.994 | 0.6076 | 1.64 m | 46,398 | `Pip.glb` 2.11 MB |

Its witches stand about 1.7 m (hips at 0.93 m) plus hats, so the sizes match. All three of ours carry 134,570
triangles together. Its two witches carry about 400,000, so **swapping lightens every frame by about a quarter of a
million triangles**, which is roughly 15% of the phone's 1.8 million budget.

**Joints.** Ours are a real skeleton with the same names in all three (`hips, spine, chest, neck, head, shoulder_L/R,
upperArm, lowerArm, hand, thigh, shin, foot`, plus each hero's extras: tail, ears, hat, hood, capes, bells). Its
witches are code-built groups that `main.js` reaches into directly (`w.m.arms[1].hand`, `w.m.cloak`, the flying pose).
So we don't fit our heroes into its witch slot. We write our own small walker that uses its ground and its walls, and
our own `hero.js` for the body (idle, walk and jog blended by how hard the stick is pushed, springs on cloth, tails and ears).

**three.js versions.** It uses 0.187 and we use 0.170 (`lib/three`). Our engine files take three.js handed in
(`hero.js`, `clips.js`, `springs.js`, `hold.js`), so they work with either. `game/fx/battle.js` imports `three`, and the
bundler gives it 0.187. One shared engine means the land pages build on 0.187. The painted-room pages can stay on 0.170
until they're moved too. The risk is low: nothing we use changed between those versions in a way I found.

**The look.** In the harbour our heroes use `night-look.js` (a painted tint, not real lights). In its lands they'll
need its lights, its ACES tone mapping and fog, plus the soft cool rim light its witches use so they read at night
(`chars.js` `witchMat`). This is the first thing to check by eye: faceted painted textures can wash out under that tone mapping.

**Speed.** Its lands are big: 3 to 10 km² each. Its witch walks at 7 m/s. Pip's jog keeps his feet still at 2.2 m/s,
which would take about 15 minutes to cross Mirrormere. We need a run: Kore already has `run`, and Io and Pip need one
baked by `tools/anim/`. Expect a run of about 5 to 6 m/s.

**The party: Kore leads, Io and Pip follow in a line.** `docs/fights.md` already says the player walks as Kore.
- **The simplest way to follow is a breadcrumb trail.** Kore leaves a trail of points as she walks. Io walks to where Kore was about
  1.2 seconds ago, and Pip to where Io was. No pathfinding is needed, and they go round the same rocks she did.
  If one gets stuck more than 20 m behind, she fades in behind the leader, as its `allyAI` already does at 45 m.
- **The FF9 way** is to show only the leader on the field, with the others appearing in the fight. I'd keep a setting for that,
  "Show only Kore", because it saves about 90,000 triangles on a slow spot. Showing all three is what Chris asked
  for ("with Pip, Io and Kore"), so it's the default.
- Each follower has her own idle, walk and jog, so she stops when Kore stops and turns to face the way Kore faces.

**On the phone.** One stick, which appears where the left thumb lands (ours). One action button: talk, rest, open, and
it glows when something's near (ours). Dragging on the right side turns the camera, and the camera also swings behind Kore by
itself while she walks. A small corner button opens the menu (party, items, map, save). Nothing else on screen: no
health bars while walking, and the mini map only when asked for.

---

## 4. From a beast to our fight and back (the battle swirl)

**Meeting.** A cursed beast you can see wanders. When it sees Kore it gives an alert burst and gives chase (its own
behaviour). When it reaches her, the fight starts. Nearby cursed beasts within about 15 m that are also chasing join
in, up to 4 foes in all. A Gnaw snarl works the same way. Walking slowly and wide past a beast avoids it.

**The swirl (about 1 second).** Everything in the land freezes. The current frame is grabbed and twisted into a swirl
with a flash and a chime, then clears onto the fight camera. It all happens in the same page and scene, so nothing loads.

**Where the fight is: right there, an arena cut from the land around it.**
- The centre is the meeting spot, moved to the flattest open ground within about 10 m. It checks heights with `world.h`
  and keeps clear of trunks and walls with `world.collide` and `solids`.
- The party stands in a line about 4 m from the centre and the foes face them about 4 m the other way, both on the real ground.
- Other beasts beyond the fight are frozen and hidden within about 25 m. The land, grass, sky and weather stay as they
  were, so a fight in the fen looks like the fen.
- The camera follows the decided rule: a short sweep as the fight opens, then one steady angle. That's three-quarters
  behind the party, about 8 m back and 4 m up.
- A soft fog ring at about 20 m hides clutter. Far tiles and grass beyond it stop updating, so fights are lighter for
  the phone than walking.

**The fight itself** is the one planned in `docs/fights.md` and `docs/gear-items-growth.md`: time bars, the command menu,
Kore's curtain and Curtain Call, Io's heals and spirits, Pip's Chart and Pilfer, and Kindle. It uses our heroes' baked
moves (Kore 23, Io 35, Pip 19, all with idle, battle stance, hurt, faint and win) and the spell lights in `game/fx/`.
Foes use their own idle, attack and flinch. Their numbers go in a new foe table keyed by Eleven Altars' creature names,
seeded from its beast tables (health, damage, element).

**Freed, not killed.** When a beast's health runs out it isn't killed. It plays `calmed` (it shakes, sinks, and the
snarl is pulled out of its chest), then `thanks` (its own bow), then goes `wild`. This is exactly the story bible's
"beat the snarl out of them". A Gnaw plays `cutloose`, its stolen thing drops, and a pale moth rises. A sub-boss gets
Kore's line, "Not yet. Not for a long while." Freed beasts stay calm in that land and stay remembered in the save.

**Big ones.** A great beast (the Elder Hart, the Heron Queen, Old Gulp and the rest) becomes a sub-boss fight. A great
Gnaw keeps its three parts as three targets: the rim is weak to weapons, the spokes to spells, and the heart only
falls to Curtain Call or a spirit. That's its own rule, turned into turns.

**Back.** The swirl runs in reverse, or there's a fade. The party stands where the arena was, and a short safe time
(about 3 seconds) stops another beast catching you at once. After Flee, the beast is dazed and loses track of you
(its own "search" state). If the party falls, you wake at the nearest lit altar (question 8).

---

## 5. Painted rooms and the 3D lands

- **Doors in the land.** A door, gate or dock in a land (a hut door in Bogmire, the chapel in the Heartwood, a pier on
  the Home Isle) gets an exit marker, the same glowing ring the harbour uses (`ambience.js`). Standing on it lights the
  action button: "Enter the inn".
- **One area per page.** A painted town is its own page, as `play/harbor-plaza.html` already is (5.2 MB). Going in:
  fade to black, save the trip in the travel ticket (party, items, story, and which door), and open the room's page.
- **Coming out.** The room's exit (`room.js` `exits`, which already has its markers) opens the land's page with "arrive at
  door X". The party stands outside that door, facing out. FF9 also fades between field screens, so a short fade feels right.
- **The ticket** is Eleven Altars' `airship/travel.js` idea (the link plus browser storage), widened to carry our save.
  **Our saves must use our own names** (`cast-of-five.*`), not `eleven-altars.*`. Otherwise a download of this game
  could overwrite Chris's Eleven Altars saves in the same browser.
- **Small inside rooms** can go full 3D later, as decided on Dec 3. Nothing here blocks that.

---

## 6. The story's places and its places (data for the hub, not decisions)

Picture: `docs/eleven-altars/road-on-the-map.jpg`.

| Our road (story bible) | Best match in Eleven Altars | How good | Notes |
|---|---|---|---|
| **Lantern Quay** (prologue, painted town) | None. Its world has no living towns. The nearest land is the **Home Isle** (Io and Kore's island) | Gap | The story bible already says a boat brings Io and Kore from "the island" across the bay. Lantern Quay could stand on the mainland coast facing the Home Isle. Where it goes is Chris's call. |
| **The forest road and the orchard sundial** (Act 1) | **The Heartwood**: old forest, ruined chapel and town, and a bell that tolls the hours (time, like a sundial) | Good | **The Elder Hart** (its great beast, an antlered stag) fits the **Dead-Forest Stag**. Its lore already says "the big antlered stag belongs to the Heartwood". The orchard and sundial would be a painted room at a ruin site. Harvest Downs has the farms, but it's far north. |
| **The reed fen** (Act 1) | **Bogmire Fen**: a fen, black water, dead lamps on poles, peat cutters' huts | Strong for the land | The lamps going out fit our theme. The **Fen Heron** fits **Stillwater, the Heron Queen**, but she lives in **Mirrormere**, next door (Mirrormere's "still mere" also fits "the water has stopped moving"). Bogmire's own great beast is a toad. The boardwalk town is the painted `Reed-Fen-Boardwalk`. |
| **The red mesas and the waterworks** (Act 2) | **Red Mesas** | Strong for the land | Its great beast is a tortoise, Old Shellback. **Envoi the Letter Wyrm has no model there** (a gap). The waterworks gate would be painted. On the map the mesas are far east, across the sea, which fits **the airship joining in Act 2**. |
| **Willow Falls** (Act 3) | The **home valley's** falls, gorge and Veilfall. Or Mirrormere | Fair | Lunara's time coming on Io's own island would carry weight. The willow falls painting would be a painted room. |
| **The owl at night** (Act 3) | **Northwood's Nightwing, the great owl** ("Midnight": a forest dark at noon), or the Heartwood's tawny owl | Good | |
| **The star observatory** (Act 3) | **Frostcrown's ruined mountain observatory with its great orrery** (lore). Or the home valley's **Starfall Observatory** | Strong | The Astronomer "pulling stars down into her orrery" fits Frostcrown's orrery, the Rime Orrery. Frostcrown's observatory isn't built in its land yet (lore only). |
| **The Broken Ring** (Act 4) | **The Heartisle**: Hearthstone Keep inside a ring wall of ten towers, the greatest altar, and the Cold Heart's door | Very strong | Its own ending is Kore stepping through a door and walking back out laughing. Our Broken Ring is "the door Kore came back out of". **The Snarl** could be the Cold Heart (question 3). |
| **The Afterward** | None | Gap | New art, as the story bible already plans. |
| (not on our road) | Northwood, Harvest Downs, the Stormwall, the Glass Desert | Spare | Side places, optional fights, or later acts. Also Callisto's and Europa's joining places, if Chris wants. |

The order fits the map: the west on foot (the coast, the Heartwood, Bogmire), then the airship east (the mesas), then
anywhere (the falls, Frostcrown, the Heartisle in the middle). How the party gets from land to land before the airship
is open: a road exit at a land's edge opens the next page (like FF9 stepping off a field screen). Its edges are walls
and wind for now. Later idea: a walkable world map at low detail from its far-land data and the Aethermoor map page,
which would be very FF9. It's large work, so I've kept it for later.

---

## 7. Page size and phone speed

**Rule:** one area per page, a shared engine, each page under 100 MB, smooth on the Pixel 7a.

**Estimate for the home valley page** (measured file sizes, and base64 adds a third for anything packed into a page):

| | MB |
|---|---|
| Eleven Altars' home valley page today | 14.4 |
| Take out its witches (`witchbake.js` 1.55), blades (bakes 1.25) and trinkets (0.39) | −3.2 |
| Add our three heroes (5.97 MB of .glb, packed) | +8.0 |
| Add their move files (`*.anims.json`) | +1.4 |
| Add one weapon each (about 0.4 MB each, packed) | +1.6 |
| Add the fight, its menus and the spell lights (`game/fx/` is 0.35 MB) | +0.5 |
| **About** | **23 MB** |

The same change adds about 8 MB to every page: Mirrormere about 30, Bogmire about 33, the Heartwood about 37, the Heartisle
about 38 once it has its beasts. **All are well under 100 MB.** The 7 land-only pages (4 to 12 MB) will grow when
their beasts and altars are placed. The Heartwood at 28.9 MB today shows a full land lands at about 30.

**Phone speed.**
- Walking: the frames should get *better* than Eleven Altars' own, since there are about 250,000 fewer triangles in the
  heroes. Its own benchmark (pause menu, "Run all three settings") works on our pages and is the proof.
- Fights: the far land stops updating and beasts beyond the arena are hidden, so fights should be lighter than walking.
  The spell lights are the unknown, and Curtain Call and the Guardian are long (13 s and 15 s).
- Loading: its home page loads in about 14 s in the test browser. There are no Pixel numbers yet for pages over 20 MB. Measure at step 1.
- Memory: a 30 to 40 MB page decodes to perhaps two or three times that in the phone's memory, which is fine on the 7a's 8 GB.
- Downloads stay one HTML file per area. Its pages already work this way, so `tools/build_single_html.py` isn't needed here.

**Where the code would live (proposal).**
- `game/ea/`: a copy of only the Eleven Altars files our pages actually use, about 160 MB of its 213 MB. The bundler's own list
  decides which ones (`esbuild --metafile`). Leave out viewers, bake tools and tests. `game/ea/COPIED.md` names the
  source commit (`a04b5ed`) and every line we change.
- `game/lands/`: our new parts: the walker, the party trail, the meeting and swirl, the arena, our save and ticket. It reuses
  `game/room/`, `game/anim/` and `game/fx/`.
- `tools/lands/build.mjs`: builds `play/lands-<place>.html`, using its esbuild and three.js 0.187.
- `tools/lands/copy_ea.py`: redoes the copy from a newer Eleven Altars, if Chris keeps building it (question 9). This is
  the same idea as its own `tools/mapedit/`, whose changes can be redone on a newer copy of Coven's map.

---

## 8. Steps, smallest first

Each step ends with something Chris can open on his phone, with screenshots and simple numbers (page MB, frames a
second at its benchmark spots, pass or fail).

| # | Step | Size | Chris sees | What could go wrong |
|---|---|---|---|---|
| 1 | **Pip, Io and Kore walk the home valley.** Copy its home valley in, swap in our heroes, add the breadcrumb follow, our stick and action button, the camera swing, and a run. Beasts are there but peaceful for now. | Medium | A download (about 23 MB): Kore walking the Moonwood with Io and Pip behind. Four phone screenshots, page MB, frames a second at its 7 benchmark spots beside its own numbers. | Our faceted look washing out under its lights. Our heroes too small or large beside its trees (check against a lesser altar). Feet sliding at run speed. Places only reachable by flying. 0.170 to 0.187 surprises. |
| 2 | **Touch a beast and a fight starts.** The swirl, the arena on the spot, party and foes lined up, the camera sweep, and a stand-in fight (one Attack command, a few taps to win). The beast is freed (calmed, thanks, wild) and you're back walking. Flee works. | Medium | A short screen recording: walk, touch a Thornhound, swirl, fight, freed, walk on. | No flat ground near the meeting spot (trees, slopes, water). A second beast catching you at once. The camera clipping into rock in tight spots. |
| 3 | **The real fight (Phase 5)** inside the land. First the rules with no pictures (the 10 tests in `docs/gear-items-growth.md`, pass or fail). Then time bars, commands, the curtain and Curtain Call, Io's heals, Pip's Chart and Pilfer, Kindle, using our moves and spell lights. The first foe is the corrupted boar: Eleven Altars' wild boar data (1.0 MB), brought into the home page. | Large | Win and lose the boar fight in the home valley. Kore's big move lands. | This is the biggest step. Long spells (13 s, 15 s) slow fights. The command menu crowding the phone. Balance. |
| 4 | **Altars as save points and the menu.** Rest at a lesser altar (heal and save), reload and carry on, party and items screens (Phase 6 overlap). | Medium | Rest, close the page, open it again, and you're where you saved. | Save slots clashing with its saves (use our own names). |
| 5 | **A door to a painted room.** A pier on the Home Isle leads to the harbour (Lantern Quay) and back. | Medium | Walk onto the pier, fade, you're in the painted harbour. Walk to the dock exit and you're back on the island. | Two three.js versions in two pages (fine for now). The ticket losing state between pages. |
| 6 | **The airship.** Noi lands, the party boards, and you fly to a second land (the Heartwood). A fight there with its beasts. | Medium | Board, fly, land in the Heartwood, fight a boar or deer, freed. | Its airship scenes assume two witches (Noi's lines, the boarding walk). Page size (about 37 MB). |
| 7 | **A sub-boss.** The Elder Hart as the Dead-Forest Stag, freed into the Elderwood Stag spirit. Then a great Gnaw in three parts. | Large | The first boss, start to finish. | Big beasts in a small arena (the camera must pull back). The story beats need Chris's yes. |
| 8 | **One land at a time.** Fit each further land: the three playable chapters first, then the land-only ones, which need their beasts, altars and paths placed. | Medium to large each | One new land per round. | The seven land-only pages have no placement yet. That's the work its round 4 would have done. |
| 9 | **The map.** Mini map and full map with our pins, later the Aethermoor map page as the world map. | Small to medium | The map with Kore's pin and the road. | Its map labels are its story's names. |

Steps 1 and 2 need none of the questions above answered. Steps 3 and later need questions 1, 2, 6 and 8. Step 6 needs 4,
and step 8 needs 5 and 9. (Numbers from the list below.)

---

## Questions for Chris, in one list

1. Levelling: ours (experience), or building altars? Should the Altar Workshop stay?
2. The power-up: Kindle (ours) instead of the Witching Hour?
3. Does the Gnaw's Cold Heart appear in our story (for example as the Snarl)?
4. Our story in its lands: do the great altars matter, or are they only save points? Is the Hollow Star a match for the Vigil?
5. Its ruins: still ruins, or doors to living painted towns?
6. Fights: touch a beast you can see (my proposal), or random like FF9?
7. Flying and jumping: keep, simplify, or leave out?
8. Losing: wake at the nearest altar (my proposal), or Game Over?
9. Is Eleven Altars still growing, or finished?
10. Our Io and Kore replace its witches in this game. Is that right?
11. Where does Lantern Quay stand: on the coast facing the Home Isle?
