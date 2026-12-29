# Cuts the recorded videos into Game Info clips: crop, ~6 fps, 480 wide, looping WebP.
import json, subprocess, sys, glob, os, shutil
from PIL import Image
tag = sys.argv[1]; OUT = sys.argv[2]
BOARD = (300, 40, 680, 570); PANEL = (10, 40, 970, 570); BEE = (300, 40, 950, 570)
# name: (source recording, crop, start offset from t0, end: ('t1', pad) or ('t0', secs) or ('bt', pad))
C = {
  'wax_lock':  ('wax_lock',  BOARD, -0.2, ('t1', 0.8)),
  'wax_spill': ('wax_spill', BOARD, -0.2, ('t1', 0.8)),
  'breach':    ('breach',    BOARD, -0.2, ('t1', 0.6)),
  'zombee':    ('breach',    BEE,   -0.2, ('bt', 0.9)),
  'bloom':     ('bloom',     BOARD, -0.2, ('t1', 0.6)),
  'sticky':    ('sticky',    BOARD, -0.3, ('t1', 1.2)),
  'days':      ('days',      PANEL, -0.2, ('t1', 0.6)),
  'shield':    ('shield',    PANEL, -0.3, ('t1', 1.0)),
  'knock':     ('knock',     BOARD, -0.3, ('t1', 0.8)),
  'max_hold':  ('max_hold',  BOARD, -0.2, ('t0', 9.5)),
  'max_broke': ('max_broke', BOARD, -0.2, ('t1', 0.3)),
}
for name, (src, (x, y, w, h), so, (ek, ev)) in C.items():
    m = json.load(open(f'clips/{tag}/{src}/meta.json'))
    s = max(0, m['t0'] + so); e = m['t0'] + ev if ek == 't0' else m[ek] + ev
    e = min(e, s + 9.5)
    d = f'clips/frames/{tag}_{name}'; shutil.rmtree(d, ignore_errors=True); os.makedirs(d)
    subprocess.run(['ffmpeg', '-v', 'error', '-ss', f'{s:.2f}', '-t', f'{e - s:.2f}', '-i', m['video'],
                    '-vf', f'crop={w}:{h}:{x}:{y},fps=6,scale=480:-1:flags=lanczos', f'{d}/%03d.png'], check=True)
    fr = [Image.open(f) for f in sorted(glob.glob(f'{d}/*.png'))]
    out = f'{OUT}/{name}.webp'
    fr[0].save(out, 'WEBP', save_all=True, append_images=fr[1:], duration=166, loop=0, quality=55, method=6)
    print(name, fr[0].size, len(fr), f'{os.path.getsize(out) // 1024}K')
