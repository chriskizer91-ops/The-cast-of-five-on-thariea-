"""Take the pilot's pictures from trees-pilot.html with headless Chrome (no graphics card here: about 1 frame a second).
python3 -I shots.py <set> [w h]   sets: check, main, phone. Pictures go to /home/claude/work/trees/shots/ (the sheet maker copies
them into trees/screenshots/)."""
import base64, json, os, sys, time
from playwright.sync_api import sync_playwright

HERE = os.path.dirname(os.path.abspath(__file__))
PAGE = 'file://' + os.path.abspath(os.path.join(HERE, '..', 'trees-pilot.html'))
OUT = '/home/claude/work/trees/shots/'


def oak_or(tree, a, b): return a if tree == 'oak' else b


def jobs(which):
    J = []
    if which == 'check':
        for tree in ('oak', 'fir'):
            for look in ('coven', 'ea', 'A', 'B'):
                J.append((f'check_{tree}_' + look, dict(S=dict(tree=tree, look=look, view='turn', still=True))))
        return J
    for tree in ('oak', 'fir'):
        H = 12.1 if tree == 'oak' else 14.5
        # the four side by side, true size, meadow dusk
        J.append((tree + '_lineup', dict(size=[1080, 480], S=dict(tree=tree, look='A', view='lineup', mood='dusk', lod='near', still=True))))
        for look in ('A', 'B'):
            # trunk and foot
            J.append((f'{tree}_{look}_foot', dict(size=[360, 480], S=dict(tree=tree, look=look, view='turn', lod='near', still=True), cam=dict(pos=oak_or(tree, [3.6, 2.9, 4.2], [-4.5, 0.7, 5.2]), target=[0, oak_or(tree, 0.9, 1.4), 0], fov=55))))
            # the canopy from below, standing under it
            J.append((f'{tree}_{look}_below', dict(size=[360, 480], S=dict(tree=tree, look=look, view='turn', lod='near', still=True), cam=dict(pos=[oak_or(tree, 1.6, 1.3), 1.6, oak_or(tree, 1.2, 1.4)], target=[0.4, H * 0.75, 0.3], fov=80))))
            # from above, as when gliding over
            J.append((f'{tree}_{look}_above', dict(size=[360, 480], S=dict(tree=tree, look=look, view='turn', lod='near', still=True), cam=dict(pos=[9, H + 11, 12], target=[0, H * 0.55, 0], fov=50))))
            # the stand, dusk and near the blight
            for mood in ('dusk', 'blight'):
                J.append((f'{tree}_{look}_stand_{mood}', dict(size=[540, 400], S=dict(tree=tree, look=look, view='stand', mood=mood, lod='auto', still=True))))
            # sway: two moments 1.6 s apart, with a gust passing
            for k, t in enumerate((0.0, 1.6)):
                J.append((f'{tree}_{look}_sway{k}', dict(size=[270, 360], S=dict(tree=tree, look=look, view='turn', lod='near', still=True), time=t, gust=[0, 14, 1.0 if k else 0.0, 0],
                                                          cam=dict(pos=[0, H * 0.5, H * 1.75], target=[0, H * 0.5, 0], fov=50))))
    return J


def run(which, w=540, h=720, only=None):
    os.makedirs(OUT, exist_ok=True)
    J = jobs(which)
    if only: J = [j for j in J if any(o in j[0] for o in only)]
    res = {}
    with sync_playwright() as p:
        b = p.chromium.launch(executable_path='/usr/bin/google-chrome', headless=True,
                              args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'])
        try:
            pg = b.new_page(viewport={'width': w, 'height': h})
            errs = []
            pg.on('pageerror', lambda e: errs.append(str(e)))
            pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            pg.set_default_timeout(100000)
            pg.goto(PAGE + '?still=1'); pg.wait_for_function('window.READY === true')
            time.sleep(1.5)
            for name, o in J:
                if 'size' in o: pg.set_viewport_size({'width': o['size'][0], 'height': o['size'][1]}); time.sleep(0.2)
                r = pg.evaluate('(o) => window.TREES.shot(o)', o); time.sleep(0.3)
                r = pg.evaluate('(o) => window.TREES.shot(o)', o)   # twice: pictures finish loading after the first
                pg.screenshot(path=OUT + name + '.png')
                res[name] = r
                print(name, r, flush=True)
            res['_counts'] = pg.evaluate('() => window.TREES.counts()')
            res['_errors'] = errs
        finally:
            b.close()
    old = json.load(open(OUT + 'shots.json')) if os.path.exists(OUT + 'shots.json') else {}
    old.update(res); json.dump(old, open(OUT + 'shots.json', 'w'), indent=1)
    print('errors:', errs)


if __name__ == '__main__':
    a = sys.argv[1:]
    which = a[0] if a else 'check'
    only = [x[1:] for x in a if x.startswith('+')]
    nums = [int(x) for x in a[1:] if x.isdigit()]
    run(which, *(nums or []), only=only or None)
