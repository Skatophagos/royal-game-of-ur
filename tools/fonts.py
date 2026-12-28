#!/usr/bin/env python3
"""Make fonts/*.woff2 and fonts/fonts.css from the @fontsource packages (npm install first; needs fonttools and brotli).
The basic Latin files are taken whole; from the extended Latin files only the characters the page uses are kept."""
import glob, os, re
from fontTools import subset
from fontTools.ttLib import TTFont
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
text = ''.join(open(f, encoding='utf8').read() for f in glob.glob(here + '/src/*'))
used = {ord(c) for c in text}
WANT = [('Alegreya Sans', 'alegreya-sans', 400, 'normal'), ('Alegreya Sans', 'alegreya-sans', 400, 'italic'), ('Alegreya Sans', 'alegreya-sans', 700, 'normal'),
        ('Alegreya Sans', 'alegreya-sans', 800, 'normal'), ('Gentium Book Plus', 'gentium-book-plus', 400, 'normal'), ('Gentium Book Plus', 'gentium-book-plus', 400, 'italic')]
rng = lambda s: ','.join(f'U+{c:X}' for c in sorted(s))
css, total, got = [], 0, {}
signs = {ord(c) for c in text + open(here + '/workbench/hurrian-h6.html', encoding='utf8').read() if 0x12000 <= ord(c) <= 0x1254f} # cuneiform, for the records and for the workbench of the hymn
for old in glob.glob(here + '/fonts/*.woff2'): os.remove(old)
for fam, pkg, w, st in WANT:
    for part in ('latin', 'latin-ext'):
        src = f'{here}/node_modules/@fontsource/{pkg}/files/{pkg}-{part}-{w}-{st}.woff2'
        f = TTFont(src); have = set(f.getBestCmap())
        keep = have if part == 'latin' else (have & used) - got[(fam, w, st)]
        got[(fam, w, st)] = got.get((fam, w, st), set()) | keep
        if not keep: continue
        name = f'{pkg}-{part}-{w}-{st}.woff2'; out = f'{here}/fonts/{name}'
        if part == 'latin': open(out, 'wb').write(open(src, 'rb').read())
        else:
            o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.name_IDs = ['*']; o.notdef_outline = True
            s = subset.Subsetter(o); s.populate(unicodes=keep); s.subset(f); f.flavor = 'woff2'; f.save(out)
        total += os.path.getsize(out)
        css.append(f'@font-face{{font-family:"{fam}";font-weight:{w};font-style:{st};font-display:swap;src:url({name}) format("woff2");unicode-range:{rng(keep)}}}')
f = TTFont(f'{here}/node_modules/@fontsource/noto-sans-cuneiform/files/noto-sans-cuneiform-cuneiform-400-normal.woff2'); lost = signs - set(f.getBestCmap())
if lost: print('no such sign in Noto Sans Cuneiform:', ' '.join(chr(c) for c in sorted(lost)))
o = subset.Options(); o.flavor = 'woff2'; o.layout_features = ['*']; o.name_IDs = ['*']; o.notdef_outline = True
s = subset.Subsetter(o); s.populate(unicodes=signs | {32}); s.subset(f); f.flavor = 'woff2'; f.save(here + '/fonts/noto-sans-cuneiform.woff2'); total += os.path.getsize(here + '/fonts/noto-sans-cuneiform.woff2')
css.append(f'@font-face{{font-family:"Noto Sans Cuneiform";font-weight:400;font-style:normal;font-display:swap;src:url(noto-sans-cuneiform.woff2) format("woff2");unicode-range:{rng(signs)}}}')
open(here + '/fonts/fonts.css', 'w').write('\n'.join(css) + '\n')
print(len(css), 'files', total, 'bytes'); 
for fam in ('Alegreya Sans', 'Gentium Book Plus'):
    miss = sorted(c for c in used if 0x7f < c < 0x2e80 and c not in got[(fam, 400, 'normal')]); print(fam, 'lacks', ' '.join(chr(c) for c in miss))
