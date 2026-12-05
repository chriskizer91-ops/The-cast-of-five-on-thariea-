# Video work

Short story videos of the party, made from Grok (and a few Gemini) clips. Christopher generates the clips. Claude cuts them, replaces their sound, and fixes small problems with code.

Only the **audio** is kept here, not the video files themselves (they are too big for the repo).

## What's in this folder

| Folder | What it holds |
|---|---|
| `audio/clips/` | The full audio pulled out of every clip so far. **No talking in any of them**: each was checked with a speech detector and a spectrogram. Most are Grok's music beds, with a few natural sounds. |
| `audio/library/` | Clean sound effects cut from the sound-only clips, with Grok's steady hum filtered out. Use these first. |
| `audio/soundtracks/` | The finished soundtracks of the edits. |
| `tools/` | The scripts behind the edits (see below). |
| `prompts.md` | The prompts and character blocks for Grok. |

## The clips (audio)

| File | What the clip shows | Notes |
|---|---|---|
| `test1-kore-sealed-fate-curtain-call` | Kore's Sealed Fate into Curtain Call, plaza | First test, Dec 3 |
| `test1-kore-dance-rings` | Kore's dance with rings and curtains | First test, Dec 3 |
| `grok-kore-curtain-call-30s` | Kore's Curtain Call, long montage | |
| `gemini-kore-sealed-fate-10s` | Kore's Sealed Fate, follows the move list closely | Made in Gemini |
| `grok-rail-city-strike` | Io and Kore at the rail; a vortex strikes the city | |
| `grok-deck-turn-and-run` | The creature over the mountain; they turn and run | |
| `grok-corridor-book-orbs-part1/2` | Corridor: Io's book and runes, Kore's void orbs | **Talking from 4.4 to 8.3 s was cut out**; part 1 is 0 to 4.3 s, part 2 from 8.4 s |
| `grok-counterattack` | Io's gold beams and Kore's black hole against the creature | |
| `grok-tentacle-over-city` | The creature over the city, black holes, the blast | |
| `grok-rail-calm-sky` | Calm at the rail under a swirling sky | |
| `grok-portals-stairs-beam` | Portals, up the stairs, the beam, the creature rises | |
| `grok-thunder-raw` | Sound-only clip: thunder | Raw; the clean cuts are in `library/` |
| `grok-explosions-raw` | Sound-only clip: a burning city | Raw; the clean cuts are in `library/` |

## Library

- `thunder-1-big-roll` (2.1 s), `thunder-2-short` (1.5 s), `thunder-3-crack-and-roll` (1.4 s), `thunder-full` (5 s)
- `explosions-burning-city-bed` (5 s), `explosions-1` (2.4 s), `explosions-2-rising` (1.7 s)

## Tools

- `sfx.py`: the sound pieces made from scratch (wind, creaks, bells, magic, booms).
- `sound.py`, `sound2.py`, `sound3.py`: the soundtracks for the first edit, the 48-second edit, and its v2 (which uses the library's real thunder and explosions).
- `io_shadow.py`: Io's hat shadow. It turns Grok's flat black face into a soft shade with drifting smoke and faint specks, and casts the brim's shade over her hair and shoulders. The only per-shot work is marking where her face is about every 20 frames (the `KEYS` list).
- `vad.py`: the speech detector used to check every clip for talking.

The scripts were written in Claude's workspace and read their files from there (`/home/claude/work`). Point the paths here to run them again.

## Round 2 clips (Dec 4, evening): faceted style, natural sound, no music

All `r2-*` files in `audio/clips/`. These came back with real scene sound instead of music: wind, rumbles, and clear footsteps. **`r2-deck-run-footsteps` has steady, clean footsteps on wood.** `r2-kore-jig-forest` had talking in its last half-second, which was cut off. The intro cut "Intro - The Calamity" (57 s) uses the sound of its own clips.
