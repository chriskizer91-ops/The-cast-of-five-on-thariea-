# patch_kit.py: the one-line change to the COPY of Coven's game/witches/kore/jester_kit.js (the coordinator's finding, Dec 7, 2026), marked "Experiment:".
import io, sys
ORIG = '/home/claude/chriskizer91-ops/coven-of-the-moon-faire/game/witches/kore/jester_kit.js'   # read only
P = '/home/claude/work/arena/coven/game/witches/kore/jester_kit.js'
s = io.open(ORIG, encoding='utf-8').read()
old = "    if (!st.init || Math.hypot(_va.x - st.px, _va.y - st.py, _va.z - st.pz) > 1.0) { resetCloth(); for (const c of chains) c.reset(); st.init = true; }"
new = ("    // Experiment: (Altars of Thariea's test meadow, Dec 7, 2026) 3.0 (was 1.0). Laying all her cloth afresh costs about fifteen\n"
       "    // frames' work in one frame; at slow frame rates a fast move passes 1 m in a frame and paid that every frame. Over 3 m is still a teleport\n"
       "    if (!st.init || Math.hypot(_va.x - st.px, _va.y - st.py, _va.z - st.pz) > 3.0) { resetCloth(); for (const c of chains) c.reset(); st.init = true; }")
if s.count(old) != 1: print('line not found'); sys.exit(1)
io.open(P, 'w', encoding='utf-8').write(s.replace(old, new)); print('patched jester_kit.js')
