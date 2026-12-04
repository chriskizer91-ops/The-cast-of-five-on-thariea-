"""The hare's colour ramps: the same script as the witch's (tools/characters/callisto/ramps.py), run for this folder."""
import os, runpy
os.environ['CHAR'] = 'callisto-hare'
runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../callisto/ramps.py'), run_name='__main__')
