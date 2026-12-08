"""cloth_shots.py: Experiment (cloth, Dec 8): the OLD cloth next to the NEW cloth at the same moment from the same camera.
Uses the cloth lab (cloth-lab/: Kore twice on one spot, one with each cloth, moved by the meadow's own bridge and movement
rules, built from the same patched files as the page; it expects to sit in /home/claude/work/meadow/cloth/lab/).
One Chrome per moment. Pictures go to world/screenshots/cloth/<name>-<view>-old.jpg and -new.jpg.
    python3 -I cloth_shots.py [name ...]"""
import sys, json, subprocess, os
LAB = '/home/claude/work/meadow/cloth/lab/'
OUT = '/home/claude/the-cast-of-five-on-thariea-/experiments/test-meadow/world/screenshots/cloth/'
DT = '1/30'
# name: (what to run, [(view, distance, height looked at, field of view)])
ITEMS = {
    'stand':   ('LAB.resetAll(); LAB.run("stand", %s, 2.0)' % DT, [('front', 4.0, 0.95, 30), ('side', 4.0, 0.95, 30), ('back', 4.0, 0.95, 30)]),
    'walk':    ('LAB.resetAll(); LAB.run("walk", %s, 1.5)' % DT, [('side', 4.0, 0.95, 30)]),
    'runstop': ('LAB.resetAll(); LAB.run("run-stop", %s, 1.37)' % DT, [('side', 4.0, 0.95, 30)]),
    'turn':    ('LAB.resetAll(); LAB.run("sharp-turn", %s, 1.03)' % DT, [('front34', 4.6, 0.95, 30)]),
    'jumptop': ('LAB.resetAll(); LAB.run("jump", %s, 0.9)' % DT, [('side', 4.0, 0.95, 30)]),
    'glide':   ('LAB.resetAll(); LAB.run("glide", %s, 2.5)' % DT, [('behind', 4.4, 0.85, 30), ('side', 4.6, 0.7, 30)]),
    'land':    ('LAB.runLand(%s, 6)' % DT, [('side', 4.0, 0.95, 30)]),
    'spin':    ('LAB.resetAll(); LAB.run("spin", %s, 1.3)' % DT, [('front', 5.0, 0.95, 30)]),
    'talk':    ('LAB.resetAll(); LAB.run("talk", %s, 1.6)' % DT, [('side2', 2.6, 1.2, 30)]),
    'curtain': ('LAB.resetAll(); LAB.run("curtain", %s, %s)' % (DT, os.environ.get('CURTAIN_T', '3.0')), [('front34', 5.0, 0.95, 30)]),
}
for name in (sys.argv[1:] or list(ITEMS)):
    run, views = ITEMS[name]; ops = [['js', '() => { %s; return LAB.T; }' % run]]
    for v, d, h, f in views:
        for who in ('old', 'new'): ops.append(['shot', who, v, '%s-%s-%s' % (name, v, who), d, h, f])
    r = subprocess.run(['python3', '-I', LAB + 'lab.py', json.dumps(ops), '', '534', '440'], capture_output=True, text=True, timeout=170, env=dict(os.environ, LAB_OUT=OUT))
    print(name, [l for l in r.stdout.split('\n') if l.startswith('shot') or l.startswith('errors') or 'NOT READY' in l][-3:], flush=True)
