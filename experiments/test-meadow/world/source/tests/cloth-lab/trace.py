"""trace.py scene dt_old dt_new [which sheet stat: 0 mean,1 max,2 ahead,3 up]: prints per-sheet lag over time, old vs new"""
import sys, json, subprocess, os
os.environ['LAB_MAX'] = '200000'
scene, dto, dtn = sys.argv[1], sys.argv[2], sys.argv[3]; q = int(sys.argv[4]) if len(sys.argv) > 4 else 0
ev = lambda dt: max(1, round(0.1 / eval(dt)))
ops = [['js', '() => LAB.trace("%s", %s, %d, "old").old' % (scene, dto, ev(dto))], ['js', '() => LAB.trace("%s", %s, %d, "new")["new"]' % (scene, dtn, ev(dtn))]]
out = subprocess.run(['python3', '-I', 'lab.py', json.dumps(ops), '', '200', '200'], capture_output=True, text=True, timeout=170).stdout.split('\n')
rows = [json.loads(l) for l in out if l.startswith('[[')]
names = ['skirt', 'over', 'tier1', 'tier2', 'tier3', 'tier4', 'kerR', 'kerL', 'shawl', 'VEIL', 'top', 'fallR', 'fallL']
print('t     ' + ' '.join(f'{n:>11}' for n in names)); 
for a, b in zip(rows[0], rows[1]):
    print(f'{a[0]:<5} ' + ' '.join(f'{x[q]:5.1f}/{y[q]:5.1f}' for x, y in zip(a[1], b[1])))
