# Decisions

Christopher's decisions, dated, in his words. Anything not here is a proposal.

## 4 December 2026

**Game model size and the sculpt.** "I think that the in-game character should be like 50,000 triangles and so we're putting in a million triangle model onto a 50,000 triangle model. But the goal is to make that million triangle model perfect."

- Today's Pip game model is 5,100 triangles (`GAME` in `tools/character_bake.py`). The new target is about 50,000.
- The work goes into making the million-triangle sculpt right; the game model is baked from it.
