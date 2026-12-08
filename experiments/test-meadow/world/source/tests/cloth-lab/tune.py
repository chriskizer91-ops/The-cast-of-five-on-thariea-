"""tune.py scene dt '<json list of tune objects>' : old once at 1/60, then new for each tune; prints veil/shawl/top/kerchief/fall/skirt length at chosen times"""
import sys, json, subprocess, os
os.environ['LAB_MAX'] = '400000'
scene, dt, tunes = sys.argv[1], sys.argv[2], json.loads(sys.argv[3]); q = int(sys.argv[4]) if len(sys.argv) > 4 else 0
ev = max(1, round(0.1 / eval(dt)))
ops = [['js', '() => LAB.traceShape("%s", 1/60, 6, "old")' % scene]]
for t in tunes: ops.append(['js', '() => { Object.assign(window.KORE_TUNE, %s); return LAB.traceShape("%s", %s, %d, "new"); }' % (json.dumps(t), scene, dt, ev)])
out = subprocess.run(['python3', '-I', 'lab.py', json.dumps(ops), '', '200', '200'], capture_output=True, text=True, timeout=175).stdout.split('\n')
rows = [json.loads(l) for l in out if l.startswith('[[')]
pick = [0, 8, 9, 10, 6, 11, 2]; names = ['skirt', 'shawl', 'VEIL', 'top', 'kerR', 'fallR', 'tier1']
print('t    ' + ''.join(f'{n:>{6 + 6 * len(tunes)}}' for n in names))
for i in range(0, len(rows[0]), 2):
    print(f'{rows[0][i][0]:<5}' + ''.join('  ' + f'{rows[0][i][1][k][q]:4.2f}|' + ' '.join(f'{r[i][1][k][q]:4.2f}' for r in rows[1:]) + ' ' for k in pick))
