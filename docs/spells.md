# The spell book

Dec 3, 2026. Chris: "we use moonfair and coven of the moon fair and eleven altars as the spells." So every witch's
spell here comes from one of his three games. Nothing was invented for the witches; only the wiring between the
games is new, and it is marked.

> **Fights: `docs/fights.md` wins** (Dec 3). Kore's curtain and Curtain Call, Kindle (was the Witching Hour), and who
> leads are there. Where this file disagrees, that page is right.

**Where each spell comes from**

| Mark | Game | How settled it is there |
| --- | --- | --- |
| **C** | Coven of the Moon Faire, `game/battle/rules.js` | Built, balanced and played. The strongest source. |
| **MF** | Moon Faire, `assets/design/moves_v03.json` (the Move Bible) | Written and reviewed; it says "awaiting Chris approval." |
| **EA** | Io & Kore: Eleven Altars, `game/src/rules/data/abilities.json` | Built and tested, for a real-time game. |

Where the same spell is in two games, Coven's version wins, because it was built for turns on a timer, the same
kind of fight this game has.

**A find worth knowing:** Coven's battle code is already a turns-on-a-timer fight with these four witches, with Kore's
Fate, the taunts, the trance gauge and the summons all working and balanced. The fight for this game should start
from that code, not from nothing. (Read it; never write to that repo.)

---

## How spells are learned

As in `docs/gear-items-growth.md`: each hero has a small kit that is always hers, and everything else is taught by
gear. Wear the gear and the spell works; earn enough Lore wearing it and she keeps it.

## The Witching Hour

The power-up gauge is **the Witching Hour** (Chris's name for it in Eleven Altars). It fills from damage taken and a
little from hits dealt. When it is full, the hero's Hour starts free at her next turn and lasts **4 of her own
turns** (Coven's number). Each hero's Hour has its own name, taken from his games.

---

## Kore, the Jester (new moon)

Chris, Dec 2: she "pulls the attention of the foes," has "super high hit point" and "can do a really powerful move
but it takes like a couple turns to charge up from getting hit." That is Coven's **Fate**, exactly as built.

**Always hers**

| Spell | From | What it does |
| --- | --- | --- |
| Gilded Rebuke | C | Her plain attack. |
| Attack Taunt | C | She strikes, then catches the next 3 blows aimed at anyone in the party. |
| **Fate** | C | Every blow a foe lands on Kore writes Fate on that foe. A blow the foe warned of writes double. When a foe's Fate reaches the Life it has left, that foe is **Sealed**. Great foes take Fate at a third. |
| Sealed Fate | C | Ends a Sealed foe outright, and takes a fifth of their Life off every other foe. |
| Curtain Call | C | When Sealed Fate leaves no foe standing: the show is over, and every fallen friend gets up at a quarter of their health. |

She has no guard. Catching blows is how she defends, and it is how she charges.

**Her Hour: Doom Dance** (C). She glows purple, and her own blows write Fate too, half a blow's worth each.

**Taught by gear**

| Spell | From | What it does |
| --- | --- | --- |
| Heal Taunt | C | Heals herself and catches the next 3 blows. |
| Ill Omen | MF | A cheap bolt of fate. |
| Hush | MF | Silences a foe and breaks the spell it is casting. |
| Stop | MF | Freezes a foe for a turn. |
| Gravity | MF | Takes a quarter of the Life a foe has left. |
| Royal Reversal | MF | The next bad effect aimed at a friend bounces back on whoever cast it. |
| Against All Odds | MF | Heals the party over a few turns and quickens them; twice as strong when the party is nearly down. |
| The Last Toll | MF | One huge blow of fate, with one deep bell note. |
| Jest Sparks | EA | A fan of three mocking sparks. |
| Mirage | EA | A laughing double draws the foes away. |

---

## Io, the Herbal Witch (waxing moon)

**Always hers**

| Spell | From | What it does |
| --- | --- | --- |
| Harvest Crescent | C | Her plain attack: one wide cut of her crescent knife. |
| Prayer | C, EA | Calls a spirit, once a fight each. She starts with Lunara. |

**Her prayers**

| Spirit | From | What it does |
| --- | --- | --- |
| Lunara, the moth goddess | C | The Embrace: heals the party by more than half, raises the fallen, and softens the next blows. Then Silver Requiem strikes on Io's next turn. |
| The Elderwood Guardian | C, MF | The stag of living wood charges, bursts into vines and holds the foe. Earned by freeing the dead-forest stag. |
| Envoi, the Letter Wyrm | C | Its Folding Ward takes the next enemy attack whole, then it strikes. Kore's bells light its heart, so Kore must be standing. |
| Each great beast the party frees | EA | One new prayer per area. |

**Her Hour: Twin Moons** (C). Her healing spells cost half and every heal lands on the whole party. **Moonlight** cashes
it in: three blows of moonlight that end the Hour. From Eleven Altars: during her Hour, Lunara stays for the whole
of it.

**Taught by gear**

| Spell | From | What it does |
| --- | --- | --- |
| Lunar Mend | C | Heals one friend. Quick. |
| Silverleaf Salve | C, MF | A bigger heal for one, slower to cast. |
| Waxing Light | C | Heals the whole party a little. |
| Moonflower Garden | C | Heals the whole party a lot. |
| Moondew | MF | Heals one friend a little every turn for a while. |
| Bitter Remedy | MF | A small heal that also clears two bad effects. |
| Rootbound Return | C, MF | A fallen friend gets up at 30% health. |
| Bramble Cradle | C | Her guard: blows on her are halved until her next turn, and a third comes back on the striker as thorns. |
| Thornwake | C, MF | Roots burst up, hurt the foe and hold it. Root. |
| Nightbloom Briars | C | Hurts a foe and slows it. Root. |
| Crescent Blades | C | Five small cuts of moonlight. Moon. |
| Starbolt | EA | A bolt of moonlight that always finds its foe. Moon. |
| Flame Bolt | C | A bolt of fire. Ember. |
| Tidewhisper | EA | A cold whisper of the sea. Tide. |
| Rootsnare | EA | Roots grab the foe's feet. Root. |
| Gale Knot | EA | A knot of wind, untied in the foe's face. Gale. |
| Moonsteel | C | A friend's next blow lands with a moon edge. |
| Harvest Moon | C | For Kore's next three moves, every blow she lands writes Fate. |
| Garden Beneath the Moon | MF | Her greatest spell: a big heal for all now, more over the next turns, and every foe held. |

Io is how the party reaches all six elements.

---

## Europa, the Fox (waning crescent)

**Always hers**

| Spell | From | What it does |
| --- | --- | --- |
| Hemline Fangs | C | Her plain attack: her shears split into two daggers. |
| Unravel | new | She snips one thread from a foe. If it carries a skill she can learn, she keeps it. (From the gear doc; Chris has read it, not confirmed it.) |
| Slip Stitch | C | The party slips away from a fight. |

**Her Hour: When the Bell Falls Silent** (MF). Her bell falls silent and spectral fox tails appear: her magic and her
blades both hit harder. *Claude's call:* this is the moment her mask comes off and she is the fox. The Move Bible
already drew it as a fox change.

**Taught by gear**

| Spell | From | What it does |
| --- | --- | --- |
| Stitch | C | A single stitch of blue fire through one foe. |
| Pins and Needles | C | Pins rain on every foe. |
| Loose Thread | MF | Unravels a foe over three turns; it hits softer meanwhile. |
| Borrowed Face | C, MF | A ghost of her eats the next two blows aimed at the party. |
| Same Cloth | C | A foe's next blow lands on the foe itself, doubled, and writes Fate on it as if it had hit Kore. Then she rests two turns. |
| Crazy Quilt | C | Small and middling foes lose their next moves and strike the biggest foe. Great ones are not fooled. Then she rests three turns. |
| Blue Mischief | MF | A burst of cold foxfire on one foe. Tide. |
| Switcheroo | MF | Swaps a friend and a foe in the line and spoils the blow aimed at that friend. |
| Finders Keepers | MF | Steals a foe's good effect and wears it. |
| Bellbound Bargain | MF | A friend's magic grows; Europa pays for it with her own health. |
| Ninefold Lie | MF | Three waves of foxfire across the foes, nine foxes in the air. |
| The Moon's Little Lie | MF | Her greatest spell: foxfire on every foe, and a decoy for every friend. |

---

## Callisto, the Ranger (full moon)

In Coven she has no magic points: her bow's gem lights, is spent, and lights again two turns later.

**Always hers**

| Spell | From | What it does |
| --- | --- | --- |
| Moonsteel Draw | C | Her plain attack: one arrow. She acts sooner than anyone. |
| The Gem | C | She touches the gem on her bow and looses two arrows. Then two turns before the gem is lit again. |
| Hare's Ear | new | The party can't be ambushed, and her first shot of a fight hits hard. (From the gear doc; not confirmed.) |

**Her Hour: Full Moon Ascendant** (MF). *Claude's call:* her veil comes off and she is the hare. For those turns the
moment stretches and the party acts twice as often (the gear doc's "Long Second"). It ends with the Move Bible's
blow: moonlight on every foe and a ward on every friend.

**Taught by gear**

| Spell | From | What it does |
| --- | --- | --- |
| Silver Arrow | MF | One strong shot of light. Moon. |
| Pin the Shadow | MF | Pins a foe where it stands. |
| Lantern Flare | MF | Light on up to four foes: it shows the hidden and dazzles them (Fog). |
| Guiding Star | MF | Marks a foe; every blow on it lands harder for a while. |
| Crescent Volley | MF | Three bolts, shared among the foes as you choose. |
| Silverglass Ward | MF | A ward on one friend. |
| Moonlit Passage | MF | Each friend slips the next blow aimed at them. |
| Beacon's Mercy | MF | Heals a friend and clears one bad effect. |

---

## Pip

Pip is not in the three games, so none of this applies to him. His kit stays as the gear doc has it (Chart, Pilfer,
sword arts, True North as his Hour), all still a proposal. His own game, Pip the Cartographer, is the natural source
for his later gear: the Clover Blade, Star Compass, Ember Acorn, Gale Feather, Glowcap Lantern, Thistle Shield,
Surveyor's Spyglass, Conch Horn, Wind Lens and Inkwell Quill already exist there as models.

---

## How the games' words map onto this game's icons

The icons are already painted, so the spells use their names.

| In the source game | Here |
| --- | --- |
| Bound (Coven) | Slowed |
| Root (Moon Faire) | Pinned |
| Silence | Hush |
| Dazzle | Fog |
| Doom, Sealed | Sealed |
| Haste | Quickened |
| A shield | Warded |
| A heal every turn | Blooming |
| Slipping the next blow | Light-footed |

| Damage in the source game | Element here |
| --- | --- |
| Moon, light | Moon |
| Fate | Hollow |
| Nature | Root |
| Fire | Ember |
| Cold foxfire | Tide |

## Still to do

- Numbers. The source numbers were tuned for each game's own scale. Tune them here with the rules tests.
- The Move Bible was written for a real-time fight. Its seconds become turns.
- Spells not yet placed on a piece of gear wait for the later areas, a few per area.
