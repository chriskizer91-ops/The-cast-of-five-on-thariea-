"""timing.py: her cloth's thinking time a frame in the lab (ms), old and new, four frame steps, four scenes. Saves timing.json"""
import json, subprocess, os
os.environ['LAB_MAX'] = '100000'
js = '''() => { const o = {}; for (const sc of ['stand', 'walk', 'run', 'glide', 'spin']) { o[sc] = {}; for (const who of ['old', 'new']) { o[sc][who] = {}; LAB.resetAll(); LAB.run(sc, 1/30, 0.5);
  for (const [nm, dt] of [['60', 1/60], ['30', 1/30], ['15', 1/15], ['10', 1/10]]) { LAB.timeIt(who, sc, dt, 4); const n = who === 'old' ? 14 : 40, r = LAB.timeIt(who, sc, dt, n); o[sc][who][nm] = +r.cloth.toFixed(2); } } } return o; }'''
out = subprocess.run(['python3', '-I', 'lab.py', json.dumps([['js', js]]), '', '200', '200'], capture_output=True, text=True, timeout=175).stdout
line = [l for l in out.split('\n') if l.startswith('{"stand')][0]; r = json.loads(line); json.dump(r, open('timing.json', 'w'), indent=1)
print('scene   frame step   old ms   new ms')
for sc in r:
    for k in ('60', '30', '15', '10'): print(f'{sc:7} 1/{k:3}       {r[sc]["old"][k]:6.2f}   {r[sc]["new"][k]:6.2f}')
