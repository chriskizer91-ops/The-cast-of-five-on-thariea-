# How fights work (the one page)

Dec 3, 2026. **This page is the current word on fighting.** Chris has made several versions of this game, and their
fight rules disagree. Where `docs/spells.md`, `docs/gear-items-growth.md` or any of his other games say something
different, this page wins. Chris's own words are quoted; everything else is Claude's call, because he asked Claude to
make the decisions ("I do want you to make decisions"). He can change any line with a word.

---

## Who matters most

Chris: Kore is "the most main character with Io being secondary and then the rest is supporting party."

| Rank | Hero | Job in a fight | Health at level 1 |
| --- | --- | --- | --- |
| 1, the lead | **Kore** | The powerhouse and the wall. She takes the hits, and every hit she takes charges the strongest move in the game. | 220 |
| 2 | **Io** | The healer and summoner. She keeps Kore standing, which is how Kore charges. Her spirits are the second-strongest things in the game. | 90 |
| Support | **Pip** | "The map guy and the standard DPS" (Chris): the steadiest damage, plus Chart (shows a foe's weak spot and what it carries) and Pilfer (steals it). | 120 |
| Support | **Europa** | Tricks and chaos: turns foes on each other, steals their good effects, learns their skills. Her raw magic is strong but wild. | 100 |
| Support | **Callisto** | Speed: acts first, pins and marks foes, and in her power-up quickens the whole party. | 105 |

**Kore is always in the party.** She is the lead, and the player walks as her. The other three places are the
player's choice from Io, Pip, Europa and Callisto. The story sometimes splits the party and picks for you.

Io and Kore are the heart of the fight, just as they are the heart of the story. Kore can only charge by surviving a
lot of damage, and she only survives it because Io keeps healing her.

---

## Kore

Chris: she's the tank, "she takes the hits", has "a high HP", and "charges up her like most powerful attacks". Most of
her attacks are "mid-tier", and she has the strongest attack.

**Always hers**

| Move | What it does |
| --- | --- |
| Gilded Rebuke | Her plain attack. Middling. |
| Attack Taunt | She strikes, then catches the next 3 blows aimed at anyone in the party. |
| **Curtain Call** | Her greatest move. It takes **75% of every foe's full health, bosses included** (Chris's number). Ready only when her curtain is full, once per fight. |

**The curtain (how Curtain Call charges).** A small curtain on Kore's portrait fills as she takes damage. It's full when
the damage she has taken this fight adds up to **one and a half times her full health**. At level 1 that's 330 damage
on a 220-health Kore. She can't survive that without heals, which is the point: Kore and Io charge it together.

- It counts damage she takes, not damage dealt. Blows she catches for others with Attack Taunt count.
- It never empties on its own. It does empty if she falls.
- The gear passive **Quick Fate** makes it fill 25% faster.

**Why 75% "ends the fight"** (Chris: in his other game it "literally ends the fight"): if the party has already
knocked a quarter off a foe, Curtain Call finishes it. A boss with 3,000 health loses 2,250 in one move. Ordinary foes
fall to it outright once they've been scratched.

**What changed from the older versions.** Coven's per-foe Fate, Sealed and Sealed Fate are retired, because the
curtain does the same job more simply. The **Sealed** icon now just shows that Kore's curtain is full. Her taught spells
stay as in `docs/spells.md`, all mid-tier. **The Last Toll** becomes her strongest single-foe blow, still well below
Curtain Call.

*To rebalance later* (Chris: this "can be reworked and rebalanced"), the numbers to tune are 1.5× (how much she must
take), 75% (how much it takes off), and "once per fight".

---

## The power-up: Kindle (replaces "the Witching Hour")

Chris wants something like Final Fantasy 9's trance, under a better name than the Witching Hour.

**The name is Kindle.** In Chris's world "a soul is a light" (Coven), and in this story the End puts lights out early.
When a hero's gauge is full, her light flares as bright as it will ever burn. That's the opposite of what the enemy
does, so the power-up *is* the story's theme.

- **The gauge:** a thin glow under each hero's name. It fills mostly from damage taken, a little from hits dealt.
- **When full:** at her next turn the hero is **Kindled** for **4 of her own turns**, and her portrait burns bright.
  The screen says one word: **KINDLED**.
- **Each hero's Kindle keeps its own name and power:**

| Hero | Kindled as | What it does |
| --- | --- | --- |
| Kore | **Doom Dance** | Her own blows also fill her curtain, and her catches fill it double. A Kindled Kore can charge Curtain Call in a few turns. |
| Io | **Twin Moons** | Heals cost half and land on the whole party. Lunara stays out the whole time. |
| Pip | **True North** | Every sword hit lands on a weak spot. Outside fights, the map shows every secret nearby. |
| Europa | **When the Bell Falls Silent** | Her mask comes off and she is the fox. Magic and blades hit harder, and fox tails spill out behind her. |
| Callisto | **Full Moon Ascendant** | Her veil comes off and she is the hare. The whole party acts twice as often. |

The witches' own faces are still never shown. When the mask comes off, the face you see is the fox's or the hare's.

---

## Everything else stays

Turns on a timer, pick commands when a hero's bar fills, experience and Lore, gear that teaches spells, combining old
gear into new: all as in `docs/gear-items-growth.md` and `docs/decisions.md`. The spell lists are in `docs/spells.md`.
