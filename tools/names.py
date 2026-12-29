#!/usr/bin/env python3
"""Make src/names.js: the opponents' names in cuneiform, each set in a typeface of its own period and kept as outlines.

    python3 tools/names.py FONTS

FONTS is a folder with Assurbanipal, Santakku, SantakkuM and Esagil (as .woff2 or .ttf), the typefaces by Sylvie Vanséveren
from the Hethitologie Portal Mainz (https://www.hethport.uni-wuerzburg.de/cuneifont/). They are not in this repository, and
the page does not carry them: it carries the drawn names only, as it would carry a picture. Noto Sans Cuneiform comes from
node_modules. Needs fonttools and brotli. The signs are given by name and looked up by their Unicode names, so that a
wrong code point cannot slip in."""
import json, os, sys, unicodedata
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.boundsPen import BoundsPen
here = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
if len(sys.argv) < 2: sys.exit(__doc__)
def face(name):
    for ext in ('.woff2', '.ttf'):
        p = os.path.join(sys.argv[1], name + ext)
        if os.path.exists(p): return TTFont(p)
    sys.exit('no file for ' + name + ' in ' + sys.argv[1])
FACES = {'noto': ('Noto Sans Cuneiform', lambda: TTFont(here + '/node_modules/@fontsource/noto-sans-cuneiform/files/noto-sans-cuneiform-cuneiform-400-normal.woff2')),
         'na': ('Assurbanipal', lambda: face('Assurbanipal')), 'ob': ('Santakku', lambda: face('Santakku')),
         'obm': ('SantakkuM', lambda: face('SantakkuM')), 'nb': ('Esagil', lambda: face('Esagil'))}
# who: [language, typeface, signs by Unicode name, transliteration]
NAMES = {
    'pupil': [['sux', 'ob', 'TUR E2 DUB BA A', 'dumu é-dub-ba-a']],
    'ea': [['sux', 'noto', 'AN EN KI', '{d}en-ki'], ['akk', 'na', 'AN E2 A', '{d}é-a']],
    'gilgamesh': [['sux', 'noto', 'AN/GISH/NE SHESHIG/GA/MES', '{d}bil₃-ga-mes'], ['akk', 'na', 'AN/GISH/DUN3 GUNU/MASH', '{d}GIŠ-gím-maš']],
    'assur': [['akk', 'na', 'DISH AN SHAR2 KAK A', '{m}AN.ŠÁR-DÙ-A']],
    'eanasir': [['akk', 'ob', 'E2 A NA ZE2 IR', 'é-a-na-ṣi-ir']],
    'shulgi': [['sux', 'noto', 'AN DUN GI', '{d}šul-gi']],
    'hammurabi': [['akk', 'obm', 'HA/GUD TIMES KUR/MU/RA/BI', 'ḫa-am-mu-ra-pí']],
    'siduri': [['akk', 'na', 'AN SI DU RI', '{d}ší-du-ri']],
    'scribe': [['akk', 'nb', 'DISH KI AN SHU2 DIN', '{m}KI-{d}ŠÚ-TIN']],
}
def sign(n): return unicodedata.lookup('CUNEIFORM SIGN ' + n)
def split(s): return s.split('/') if '/' in s else s.split()
out, fonts = {}, {}
for who, forms in NAMES.items():
    out[who] = []
    for lang, key, signs, tl in forms:
        if key not in fonts: fonts[key] = FACES[key][1]()
        f = fonts[key]; cmap, gs, upm = f.getBestCmap(), f.getGlyphSet(), f['head'].unitsPerEm
        text = ''.join(sign(n) for n in split(signs)); k = 200 / upm; x = 0
        pen, box = SVGPathPen(gs, ntos=lambda v: ('%.0f' % v)), BoundsPen(gs)
        for ch in text:
            if ord(ch) not in cmap: sys.exit(f'{FACES[key][0]} has no {unicodedata.name(ch)}')
            g = gs[cmap[ord(ch)]]; t = (k, 0, 0, -k, x * k, 0)
            b = BoundsPen(gs); g.draw(b)
            if not b.bounds: sys.exit(f'{FACES[key][0]} draws nothing for {unicodedata.name(ch)}')
            g.draw(TransformPen(pen, t)); g.draw(TransformPen(box, t)); x += g.width
        x0, y0, x1, y1 = box.bounds
        out[who].append({'l': lang, 'f': FACES[key][0], 't': text, 'tl': tl, 'box': [round(x0) - 2, round(y0) - 2, round(x1 - x0) + 4, round(y1 - y0) + 4], 'd': pen.getCommands()})
js = '/* The opponents\' names in cuneiform, as outlines. Made by tools/names.py: do not edit by hand.\n   l: language (sux Sumerian, akk Akkadian), f: the typeface the outline was taken from, t: the signs, tl: their transliteration. */\nconst NAMES = ' + json.dumps(out, ensure_ascii=False, separators=(',', ':')) + ';\nif (typeof module !== \'undefined\') module.exports = NAMES;\n'
open(here + '/src/names.js', 'w', encoding='utf8').write(js)
print(len(js), 'bytes;', ', '.join(f"{w}: {' + '.join(x['t'] + ' ' + x['f'] for x in v)}" for w, v in out.items()))
