"""The fox form shares the witch form's colour script (CHAR=europa-fox picks the fox's boxes): ../europa/ramps.py."""
import os, runpy
os.environ.setdefault('CHAR', 'europa-fox')
runpy.run_path(os.path.join(os.path.dirname(os.path.abspath(__file__)), '../europa/ramps.py'), run_name='__main__')
