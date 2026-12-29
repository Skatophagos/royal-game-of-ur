#!/usr/bin/env python3
"""Portraits of the opponents, made ready for the page.

    python3 tools/portraits.py FOLDER

FOLDER holds one picture for each opponent, named after the keys in src/foes.js (pupil.png, shulgi.png …); a name with
-caught after it (pupil-caught.png) is shown while that opponent has been caught. The pictures are upright, 2 : 3, on a
transparent ground. Their margins are kept, as the page puts them into a frame of the same shape, so that whatever is cut
off at an edge ends at the frame. They are written to img/foes/ as WebP of 480 x 720. Needs Pillow."""
import os, re, sys
from PIL import Image
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv) < 2: sys.exit(__doc__)
ids = ['pupil', 'shulgi', 'siduri', 'assur', 'hammurabi', 'eanasir', 'scribe', 'gilgamesh', 'ea']
out = here + '/img/foes'; os.makedirs(out, exist_ok=True); total = 0; got = set()
for f in sorted(os.listdir(sys.argv[1])):
    m = re.fullmatch(r'([a-z]+)(-caught)?\.(png|webp|jpe?g)', f, re.I)
    if not m or m.group(1).lower() not in ids: print('left out:', f); continue
    im = Image.open(os.path.join(sys.argv[1], f)).convert('RGBA'); w0, h0 = im.size
    clear = im.getchannel('A').getextrema()[0] < 250
    if abs(w0 / h0 - 2 / 3) > .01: print('  not 2 : 3:', f)
    im.thumbnail((480, 720), Image.LANCZOS); name = (m.group(1) + (m.group(2) or '')).lower()
    im.save(f'{out}/{name}.webp', quality=80, method=6); n = os.path.getsize(f'{out}/{name}.webp'); total += n; got.add(name)
    print(f'{name}: {w0}x{h0} -> {im.width}x{im.height}, {n // 1024} KB' + ('' if clear else ', NOT transparent'))
print(total // 1024, 'KB in all; missing:', ', '.join(i for i in ids if i not in got) or 'none')
