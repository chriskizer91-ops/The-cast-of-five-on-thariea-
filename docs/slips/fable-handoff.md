# Handoff: Pip, Io and Kore model fixes on Fable 5.2, paid from Chris's API credits

Dec 4, 2026. Chris: "use ... Fable 5.2 set to high effort sub agents to fix the 3d models of them", for Pip, Io and Kore
(Europa and Callisto wait). His own Fable usage has run out, so the jobs are paid from his Claude Console API credits.

## For the new session that reads this

1. Read `CLAUDE.md`, `docs/GAME_PLAN.md`, `docs/decisions.md` (newest first) and this file. Work on branch
   `claude/brave-cerf-bm51et`.
2. Check the key is there **without printing it**: `test -n "$FABLE_API_KEY" && echo present`. If it's missing, tell
   Chris and stop. Never echo it, write it to a file or commit it. Never set `ANTHROPIC_API_KEY` for the whole session:
   that would bill this conversation too. Pass it only to the helper commands, as below.
3. **The face test comes first** (Chris: keep the models we have "unless if fable can make epic faces of the models").
   Run only Pip's job, with `--max-budget-usd 25` and this line added to the end of its prompt: "Face test only: rebuild
   Pip's face and head, make the before/after face close-up and the phone picture, report, and stop." Show Chris the
   before/after. Only if he says the face is epic, run the full jobs below. If he says no, stop: the current models
   stay.
4. The full jobs: run them as headless Claude Code on Fable 5.2, each in its own git worktree, **at most two at a time**. Pip and
   Io first, then Kore. Use the brief files below as the prompt:

   ```bash
   git worktree add ../fix-pip -b fable/pip
   cd ../fix-pip && ANTHROPIC_API_KEY="$FABLE_API_KEY" claude -p "$(cat docs/slips/fable-pip.md)" \
     --model claude-fable-5-2 --effort high --max-budget-usd 100 \
     --dangerously-skip-permissions --output-format stream-json --verbose > ../fix-pip.log 2>&1
   ```

   The caps are Pip $100, Io $100 and Kore $50, so **$250 at most in all**. Run each in the background. Read the last
   lines of its log to follow it. Tell Chris what each job spent, using the cost line at the end of its log.
5. When a job finishes, merge its branch into `claude/brave-cerf-bm51et`, then:
   - re-bake that hero's moves (`tools/anim/`) if a bone's rest position changed;
   - rebuild `play/characters-viewer.html` with `python3 tools/build_single_html.py play/characters-viewer.html characters`;
   - show Chris the before/after sheet, the face close-up and the phone picture, with the numbers.
6. Record what Chris says in `docs/decisions.md`, dated, in his words. Push.

## What Chris does first (he can't code; give him these steps)

1. Open the Claude Console (platform.claude.com), where the credits are. Go to **API keys** and create a new key. Cancel
   the key he pasted in chat on Dec 4.
2. In the Console's **Limits**, set a monthly spend limit, for example $250.
3. In the Claude app, open this session's environment (the environment name in the session's title bar), then
   **Edit**. Add an environment variable named `FABLE_API_KEY` with the new key as its value, and save.
4. Start a new session in this repo and say: "Read docs/slips/fable-handoff.md and start the jobs."

## The briefs

- `docs/slips/fable-pip.md`
- `docs/slips/fable-io.md`
- `docs/slips/fable-kore.md`
